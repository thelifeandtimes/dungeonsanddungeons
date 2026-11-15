"""Identity checks for the explicitly disposable framework installer."""
import re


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
