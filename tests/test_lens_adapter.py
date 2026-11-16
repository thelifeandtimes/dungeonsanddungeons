import pathlib
import io
import json
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / 'dev'))
from lens_adapter import loopback_port, main


class PrivateListener(unittest.TestCase):
    def test_uses_recorded_port_not_member_sort_order(self):
        self.assertEqual(loopback_port('12323 insecure loopback\n8081 insecure public\n'), 12323)
        self.assertEqual(loopback_port('8082 insecure public\n12322 insecure loopback\n'), 12322)

    def test_refuses_missing_ambiguous_or_privileged_listener(self):
        for ports in ('8081 insecure public', '12321 loopback\n12322 loopback', '80 loopback'):
            with self.assertRaises(ValueError):
                loopback_port(ports)

    def test_wrong_ship_never_receives_the_administrative_payload(self):
        with tempfile.TemporaryDirectory() as tmp:
            config = pathlib.Path(tmp) / 'private.json'
            config.write_text(json.dumps({'members':{'dnd-zod':{'ship':'~zod'}}}))
            container = {'Id':'selected-container', 'State':{'Running':True},
                         'Config':{'Labels':{'org.urbit-runner.project.instance':'dnd-zod'}}}
            request = b'{"source":{"dojo":"+hood/new-desk %grubbery"},"sink":{"app":"hood"}}'
            with patch('sys.argv', ['lens_adapter.py','--config',str(config),'--member','dnd-zod']), \
                 patch('sys.stdin', SimpleNamespace(buffer=io.BytesIO(request))), \
                 patch('lens_adapter.validate_config'), \
                 patch('lens_adapter.inspect_project', return_value=(['docker'],[],[container])), \
                 patch('lens_adapter.subprocess.check_output', return_value='12322 insecure loopback\n'), \
                 patch('lens_adapter.subprocess.run', return_value=SimpleNamespace(stdout=b'"~nec\\n"')) as run:
                with self.assertRaisesRegex(ValueError, 'identity differs'):
                    main()
                self.assertEqual(run.call_count, 1)
                self.assertEqual(json.loads(run.call_args.kwargs['input'])['source'], {'dojo':'our'})
