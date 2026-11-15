import pathlib
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / 'dev'))
from bootstrap_guard import validate_identity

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


if __name__ == '__main__':
    unittest.main()
