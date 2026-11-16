"""Draw the home-screen icons (a doorway within a doorway) as PNGs. Standard library only.

Run once after changing the design; build.py ships whatever is in icons/.
"""
from pathlib import Path
import struct, zlib, math

ROOT = Path(__file__).resolve().parent
OUT = ROOT / 'icons'


def png(path, size, pixels):
    rows = b''.join(b'\x00' + bytes(pixels[y * size * 3:(y + 1) * size * 3]) for y in range(size))
    chunk = lambda tag, data: struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)
    path.write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(rows, 9)) + chunk(b'IEND', b''))


def mix(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def arch(u, v, left, right, spring, bottom):
    """Inside a round-topped doorway: a rectangle under a semicircle."""
    cx, r = (left + right) / 2, (right - left) / 2
    if left <= u <= right and spring <= v <= bottom:
        return True
    return v < spring and (u - cx) ** 2 + (v - spring) ** 2 <= r * r


GOLD, GOLD_DARK = (223, 189, 126), (138, 106, 62)
STONE, STONE_DARK = (34, 48, 50), (16, 24, 26)
GLOW, EMBER = (246, 214, 150), (150, 86, 44)


def colour(u, v):
    # Background: dark industrial slate with a soft vignette (full bleed; iOS rounds the corners).
    bg = mix((31, 45, 47), (11, 17, 19), v)
    bg = mix(bg, (8, 12, 13), min(1, ((u - .5) ** 2 + (v - .45) ** 2) * 1.6))
    if .15 <= u <= .85 and .80 <= v <= .845:  # threshold stone
        return mix(GOLD_DARK, (96, 74, 44), (v - .80) / .045)
    if arch(u, v, .2, .8, .44, .80):
        if not arch(u, v, .27, .73, .44, .80):  # outer gold frame
            return mix(GOLD, GOLD_DARK, max(0, min(1, (v - .14) / .7)))
        if arch(u, v, .37, .63, .55, .80):  # inner doorway: the second dungeon, lit from below
            if not arch(u, v, .41, .59, .55, .80):
                return mix(GOLD_DARK, (98, 76, 46), (v - .4) / .4)
            glow = max(0, min(1, (v - .42) / .38))
            return mix(EMBER, GLOW, glow ** 1.4)
        return mix(STONE, STONE_DARK, (v - .2) / .6)
    return bg


def draw(size, samples=3):
    out = bytearray(size * size * 3)
    for y in range(size):
        for x in range(size):
            acc = [0.0, 0.0, 0.0]
            for sy in range(samples):
                for sx in range(samples):
                    c = colour((x + (sx + .5) / samples) / size, (y + (sy + .5) / samples) / size)
                    acc[0] += c[0]; acc[1] += c[1]; acc[2] += c[2]
            n = samples * samples
            i = (y * size + x) * 3
            out[i:i + 3] = bytes(int(round(min(255, a / n))) for a in acc)
    return out


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    for name, size in [('apple-touch-icon.png', 180), ('icon-192.png', 192), ('icon-512.png', 512)]:
        png(OUT / name, size, draw(size, 2 if size > 256 else 3))
        print('wrote', OUT / name)
