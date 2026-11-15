import pathlib
import sys
import unittest
import tempfile
from unittest.mock import Mock

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / 'dev'))
from bootstrap_guard import validate_identity, commit_framework

COMET = 'sampel-palnet-sampel-palnet--sampel-palnet-sampel-palnet'


class BootstrapIdentity(unittest.TestCase):
    def test_selected_comet(self):
        validate_identity(COMET, 200, ('~' + COMET).encode(), comet=True)

    def test_fake_requires_matching_identity_and_explicit_kind(self):
        validate_identity('zod', 200, b'~zod', fake=True)
        for kwargs in ({}, {'fake': True, 'comet': True}, {'comet': True}):
            with self.assertRaises(ValueError):
                validate_identity('zod', 200, b'~zod', **kwargs)

    def test_wrong_endpoint_or_kind_is_refused(self):
        for status, identity, kwargs in (
            (200, b'~nec', {'comet': True}),
            (302, ('~' + COMET).encode(), {'comet': True}),
            (200, ('~' + COMET).encode(), {'fake': True}),
        ):
            with self.assertRaises(ValueError):
                validate_identity(COMET, status, identity, **kwargs)

    def test_non_comets_are_refused(self):
        for name in ('zod', 'marzod', 'sampel-palnet', 'sampel-palnet-sampel-palnet', 'abcdef-ghiJKL-mnopqr-stuvwx-abcdef'):
            with self.assertRaises(ValueError):
                validate_identity(name, 200, ('~' + name).encode(), comet=True)


class FrameworkMountLifetime(unittest.TestCase):
    def test_source_mount_closed_after_commit_or_lost_response(self):
        for fail_commit in (False, True):
            with self.subTest(fail_commit=fail_commit), tempfile.TemporaryDirectory() as tmp:
                root = pathlib.Path(tmp)
                desk = root / 'source' / 'desk'
                desk.mkdir(parents=True)
                (desk / 'sys.kelvin').write_text('[%zuse 408]')
                mount = root / 'grubbery'
                mount.mkdir()
                (mount / 'sys.kelvin').write_text('[%zuse 408]')
                ship = Mock()
                def lens(expression, *args):
                    if fail_commit and expression == '[%grubbery %.n]':
                        raise TimeoutError('lost administrative response')
                ship.lens.side_effect = lens
                if fail_commit:
                    with self.assertRaises(TimeoutError):
                        commit_framework(ship, desk.parent, mount)
                else:
                    commit_framework(ship, desk.parent, mount)
                self.assertEqual(ship.lens.call_args.args, ('+hood/unmount %grubbery', 'hood'))

    def test_unmount_failure_is_not_reported_as_success(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = pathlib.Path(tmp)
            (root / 'desk').mkdir()
            (root / 'mount').mkdir()
            (root / 'mount' / 'sys.kelvin').write_text('[%zuse 408]')
            ship = Mock()
            ship.lens.side_effect = [None, RuntimeError('unmount unconfirmed')]
            with self.assertRaisesRegex(RuntimeError, 'unmount unconfirmed'):
                commit_framework(ship, root, root / 'mount')


if __name__ == '__main__':
    unittest.main()
