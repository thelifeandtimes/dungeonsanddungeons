"""Security boundaries of the one-use local login bridge."""
import http.client
import http.cookiejar
import http.server
import importlib.util
from pathlib import Path
import sys
import threading
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'dev'))
spec = importlib.util.spec_from_file_location('judge_launcher', ROOT / 'release/judge/launcher.py')
launcher = importlib.util.module_from_spec(spec)
spec.loader.exec_module(launcher)


class Upstream(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.server.received_cookie = self.headers.get('Cookie')
        self.server.received_path = self.path
        status = 200 if self.server.received_cookie == 'urbauth-~wes=test-value' else 403
        self.send_response(status)
        self.send_header('Content-Length', '0')
        self.end_headers()

    def log_message(self, *args):
        pass


class GatewayTests(unittest.TestCase):
    def setUp(self):
        self.upstream = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Upstream)
        self.upstream.received_cookie = None
        self.ship = launcher.LocalShip(self.upstream.server_port, Path('/unused'))
        self.ship.cookies.set_cookie(http.cookiejar.Cookie(0, 'urbauth-~wes', 'test-value',
            None, False, '127.0.0.1', False, False, '/', True, False, None, True, None, None, {}))
        self.gateway = launcher.Gateway(self.ship)
        self.threads = []
        for server in (self.upstream, self.gateway):
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            self.threads.append(thread)

    def tearDown(self):
        for server in (self.gateway, self.upstream):
            server.shutdown()
            server.server_close()
        for thread in self.threads:
            thread.join(2)

    def request(self, path, headers=None, method='GET'):
        connection = http.client.HTTPConnection('127.0.0.1', self.gateway.server_port)
        connection.request(method, path, headers=headers or {})
        response = connection.getresponse()
        result = response.status, dict(response.getheaders()), response.read()
        connection.close()
        return result

    def test_one_use_cookie_redirect(self):
        path = '/launch?token=' + self.gateway.token
        status, headers, _ = self.request(path)
        self.assertEqual(status, 303)
        self.assertIn('HttpOnly', headers['Set-Cookie'])
        self.assertIn('SameSite=Strict', headers['Set-Cookie'])
        self.assertEqual(headers['Location'], '/apps/dungeons/play?world=~wes')
        self.assertEqual(self.request(path)[0], 403)

    def test_no_global_admin_cookie_injection(self):
        self.assertEqual(self.request('/apps/dungeons/play')[0], 403)
        self.assertIsNone(self.upstream.received_cookie)
        self.assertEqual(self.request('/apps/dungeons/play', {'Cookie': 'urbauth-~wes=test-value'})[0], 200)

    def test_rebinding_and_cross_origin_do_not_consume_token(self):
        path = '/launch?token=' + self.gateway.token
        for headers in ({'Host': 'attacker.example'}, {'Origin': 'https://attacker.example'},
                        {'Sec-Fetch-Site': 'cross-site'}):
            self.assertEqual(self.request(path, headers)[0], 403)
        self.assertEqual(self.request(path)[0], 303)

    def test_invalid_token_and_method(self):
        self.assertEqual(self.request('/launch?token=wrong')[0], 403)
        self.assertEqual(self.request('/launch?token=' + self.gateway.token, method='POST')[0], 403)
        self.assertIsNotNone(self.gateway.token)

    def test_vendor_traversal_and_proxy_absolute_url_rejected(self):
        self.assertEqual(self.request('/vendor/%2e%2e/launcher.py')[0], 404)
        self.assertEqual(self.request('http://example.com/')[0], 403)

    def test_solo_art_uses_authenticated_local_source(self):
        self.gateway.instance = '/apps/judge/dungeons.dungeons_app'
        path = '/apps/dungeons/asset/~wes/hearth/hash'
        self.assertEqual(self.request(path)[0], 403)
        self.assertEqual(self.request(path, {'Cookie': 'urbauth-~wes=test-value'})[0], 200)
        self.assertEqual(self.upstream.received_path,
            '/grubbery/api/peek/apps/judge/dungeons.dungeons_app/sources/hearth.png')
        foreign = '/apps/dungeons/asset/~nec/hearth/hash'
        self.request(foreign, {'Cookie': 'urbauth-~wes=test-value'})
        self.assertEqual(self.upstream.received_path, foreign)


if __name__ == '__main__':
    unittest.main()
