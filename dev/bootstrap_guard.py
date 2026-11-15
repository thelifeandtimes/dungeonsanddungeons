"""Identity checks for the explicitly disposable framework installer."""
import re
import pathlib
import shutil
import time


def commit_framework(ship, source, mount, *, timeout=60):
    """Keep the Unix import surface open only for this one source commit.

    Always unmount, including after a lost commit response. A mounted source
    tree can otherwise keep generating multi-megabyte %into events indefinitely.
    Application deployment afterward uses the framework API, not Unix sync.
    """
    mount = pathlib.Path(mount)
    try:
        if not mount.exists():
            ship.lens('+hood/new-desk %grubbery', 'hood')
            ship.lens('+hood/mount %grubbery', 'hood')
        deadline = time.monotonic() + timeout
        while not (mount / 'sys.kelvin').is_file():
            if time.monotonic() >= deadline:
                raise TimeoutError('framework desk mount')
            time.sleep(0.2)
        if mount.is_symlink():
            raise ValueError('framework mount must not be a symlink')
        shutil.copytree(pathlib.Path(source) / 'desk', mount, dirs_exist_ok=True)
        ship.lens('[%grubbery %.n]', 'hood', 'kiln-commit')
    finally:
        # Do not suppress failure: an unconfirmed unmount needs operator review.
        ship.lens('+hood/unmount %grubbery', 'hood')


def validate_identity(name, status, identity, *, fake=False, comet=False):
    if fake == comet:
        raise ValueError('select exactly one disposable ship kind')
    if status != 200 or identity != ('~' + name).encode():
        raise ValueError('running ship identity does not match selected configuration')
    if fake:
        if not re.fullmatch(r'[a-z]{3}', name):
            raise ValueError('fake bootstrap only supports disposable fake galaxies')
    else:
        # /~/host supplies the canonical spelling; >4 six-letter words rules
        # out planets and moons. The explicit flag attests to disposability.
        words = name.replace('--', '-').split('-')
        if not (5 <= len(words) <= 8 and all(re.fullmatch(r'[a-z]{6}', w) for w in words)):
            raise ValueError('comet bootstrap requires a disposable comet identity')
