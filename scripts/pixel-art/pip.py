"""Draws Pip, the Lab Mango pixel buddy, and writes src/features/pixel-buddy/sprite.ts.

Pip is a small chibi lab scientist: a big round purple sprout head with goggles pushed up on the
forehead, a white lab coat, sleeves with purple hands, and dark boots.

Run from anywhere:  python3 scripts/pixel-art/pip.py

This script draws the body (head, coat, boots) and the arm poses. Eyes and mouths are small
hand-drawn stamps in sprite.template.ts.txt.
"""
import json
import math
import os

N = 32
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'src', 'features', 'pixel-buddy', 'sprite.ts')

# Light comes from the top left, a little in front.
LIGHT = (-0.55, -0.7, 0.45)
_len = math.sqrt(sum(c * c for c in LIGHT))
LIGHT = tuple(c / _len for c in LIGHT)


class Canvas:
    def __init__(self, rows=None):
        self.g = [list(r) for r in rows] if rows else [['.'] * N for _ in range(N)]

    def set(self, x, y, k):
        if 0 <= x < N and 0 <= y < N:
            self.g[y][x] = k

    def get(self, x, y):
        return self.g[y][x] if 0 <= x < N and 0 <= y < N else '.'

    def rows(self):
        return [''.join(r) for r in self.g]

    def copy(self):
        return Canvas(self.rows())


def ellipse(cx, cy, rx, ry):
    """Pixels whose centres fall inside the ellipse, with the offset from the centre in radii."""
    for y in range(N):
        for x in range(N):
            dx = (x + 0.5 - cx) / rx
            dy = (y + 0.5 - cy) / ry
            if dx * dx + dy * dy <= 1.0:
                yield x, y, dx, dy


def lit(dx, dy):
    nz = math.sqrt(max(0.0, 1 - dx * dx - dy * dy))
    return dx * LIGHT[0] + dy * LIGHT[1] + nz * LIGHT[2]


def outline(cv, key='o'):
    """A one-pixel outline around everything drawn so far (4-neighbour, so corners stay round)."""
    add = []
    for y in range(N):
        for x in range(N):
            if cv.get(x, y) != '.':
                continue
            if any(cv.get(x + a, y + b) not in ('.', key) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                add.append((x, y))
    for x, y in add:
        cv.set(x, y, key)


def stamp(cv, x0, y0, rows):
    for j, r in enumerate(rows):
        for i, ch in enumerate(r):
            if ch != ' ':
                cv.set(x0 + i, y0 + j, ch)


# ---------------------------------------------------------------- body

HEAD = (16.0, 13.6, 11.0, 8.9)  # cx, cy, rx, ry


def draw_boots(cv):
    for x0 in (10, 17):
        stamp(cv, x0, 28, [
            ' SSSS',
            'SsSSS',
            'SSSSS',
        ])


def draw_coat(cv):
    # A short white coat that flares a little toward the hem. The head covers its top row.
    spans = {
        21: (11, 20), 22: (10, 21), 23: (10, 21), 24: (10, 21),
        25: (9, 22), 26: (9, 22), 27: (9, 22), 28: (9, 22),
    }
    for y, (x0, x1) in spans.items():
        for x in range(x0, x1 + 1):
            # Shadow down the right side and along the hem.
            cv.set(x, y, 'Y' if x >= x1 - 1 or y == 28 else 'W')
    # Lapels open in a V over a dark shirt, which keeps the head apart from the coat, then the coat's front edge runs down to the hem.
    stamp(cv, 12, 22, [
        'ZggggZ',
        ' ZggZ ',
        '  ZZ  ',
    ])
    for y in range(25, 28):
        cv.set(16, y, 'Z')
    # A pen in the left pocket and a little mango ID badge on the right.
    stamp(cv, 11, 24, [
        ' l',
        'ZlZ',
    ])
    stamp(cv, 18, 24, [
        ' v ',
        'MMN',
        'MNN',
    ])


def draw_head(cv):
    """Crescent shading, as a pixel artist would paint it: a shadow along the lower right, a lit
    patch toward the top left and one glossy highlight, instead of bands from a lighting formula."""
    cx, cy, rx, ry = HEAD

    def inside(x, y, ox=0.0, oy=0.0, sx=1.0, sy=1.0):
        dx = (x + 0.5 - (cx + ox)) / (rx * sx)
        dy = (y + 0.5 - (cy + oy)) / (ry * sy)
        return dx * dx + dy * dy <= 1.0

    for x, y, _, _ in ellipse(cx, cy, rx, ry):
        if not inside(x, y, -0.9, -0.9):
            k = '1'
        elif not inside(x, y, -2.6, -2.4):
            k = '2'
        elif inside(x, y, -3.2, -2.6, 0.62, 0.6):
            k = '4'
        else:
            k = '3'
        cv.set(x, y, k)
    # The glossy highlight on the upper left, below where the goggles sit.
    stamp(cv, 6, 11, [
        ' 5',
        '55',
        '5 ',
    ])


def draw_goggles(cv):
    y = 8
    # Strap across the forehead.
    for x in range(N):
        if cv.get(x, y) in '12345':
            cv.set(x, y, 'G')
        if cv.get(x, y + 1) in '12345':
            cv.set(x, y + 1, 'g')
    for x0 in (8, 18):
        stamp(cv, x0, y - 2, [
            ' ffff ',
            'fLLlnf',
            'fLllnf',
            'fllnnf',
            ' ffff ',
        ])
    stamp(cv, 14, 8, ['ffff'])
    # The goggles cast a soft shadow on the forehead just below them.
    darker = {'5': '4', '4': '3', '3': '2', '2': '1', '1': '1'}
    for x in range(N):
        for yy in range(y, y + 4):
            if cv.get(x, yy) in 'fgG' and cv.get(x, yy + 1) in darker:
                cv.set(x, yy + 1, darker[cv.get(x, yy + 1)])
                break


def draw_sprout(cv):
    # A big leaf and a small one on a short stem, light on top and dark underneath.
    stamp(cv, 8, 1, [
        ' bbbb          ',
        'bbbbbba    bb  ',
        'abbbbbbav bbbba',
        ' aaaaaaavbbaaa ',
    ])


def base():
    cv = Canvas()
    draw_boots(cv)
    draw_coat(cv)
    draw_head(cv)
    draw_goggles(cv)
    draw_sprout(cv)
    outline(cv)
    return cv


# ---------------------------------------------------------------- arms

# Each arm is a white sleeve and a purple hand, hand-placed per pose. Pip's right arm is on our left.
def mirror(x0, rows):
    """The same arm on the other side of Pip, with the shading kept on the shadow side."""
    width = max(len(r) for r in rows)
    swap = str.maketrans({'W': 'Y', 'Y': 'W', '4': '3', '5': '4', '3': '4', '2': '3'})
    out = [r.ljust(width)[::-1].translate(swap) for r in rows]
    return N - x0 - width, out


REST_R = (22, 22, [
    'WW  ',
    'WWY ',
    'ZWY ',
    'ZWY ',
    '334 ',
    ' 32 ',
])
# A raised arm: the upper arm out from the shoulder, the forearm straight up beside the head.
WAVE_A = (22, 11, [
    '      44 ',
    '     4543',
    '     4332',
    '      32 ',
    '     WWY ',
    '     WWY ',
    '     WWY ',
    '     WWY ',
    '     WWY ',
    '    WWWY ',
    'WWWWWWY  ',
    'WWWWWY   ',
])
# The next wave frame: the same arm with the hand turned out.
WAVE_B = (22, 11, [
    '       4 ',
    '     4454',
    '     4332',
    '      32 ',
    '     WWY ',
    '     WWY ',
    '     WWY ',
    '     WWY ',
    '     WWY ',
    '    WWWY ',
    'WWWWWWY  ',
    'WWWWWY   ',
])
SHRUG_R = (22, 21, [
    '     34',
    'WWWW433',
    'WWWY332',
    ' ZY    ',
])


def left(spec):
    x0, y0, rows = spec
    mx, mrows = mirror(x0, rows)
    return (mx, y0, mrows)


# Each arm is a white sleeve and a purple hand. 'R' is the arm on our right.
ARMS = {
    'restL': left(REST_R),
    'restR': REST_R,
    'waveA': WAVE_A,
    'waveB': WAVE_B,
    'cheerL': left(WAVE_A),
    'cheerR': WAVE_A,
    'shrugL': left(SHRUG_R),
    'shrugR': SHRUG_R,
}


def with_arm(b, spec):
    x0, y0, rows = spec
    arm = Canvas()
    stamp(arm, x0, y0, rows)
    outline(arm)
    c = b.copy()
    # The arm sits in front of the body: its outline only covers empty space and the body's own
    # outline, so the sleeve never cuts into the coat.
    for y in range(N):
        for x in range(N):
            k = arm.get(x, y)
            if k == '.':
                continue
            if k == 'o':
                if c.get(x, y) in ('.', 'o'):
                    c.set(x, y, 'o')
            else:
                c.set(x, y, k)
    return c


def diff_stamp(b, c):
    br, cr = b.rows(), c.rows()
    pts = [(x, y) for y in range(N) for x in range(N) if br[y][x] != cr[y][x]]
    x0 = min(p[0] for p in pts)
    x1 = max(p[0] for p in pts)
    y0 = min(p[1] for p in pts)
    y1 = max(p[1] for p in pts)
    rows = [''.join(cr[y][x] if br[y][x] != cr[y][x] else ' ' for x in range(x0, x1 + 1)) for y in range(y0, y1 + 1)]
    return {'x': x0, 'y': y0, 'rows': rows}


def main():
    b = base()
    arms = {name: diff_stamp(b, with_arm(b, spec)) for name, spec in ARMS.items()}

    def stamp_ts(s):
        rows = ',\n'.join(f"      {json.dumps(r)}" for r in s['rows'])
        return f"{{\n    x: {s['x']},\n    y: {s['y']},\n    rows: [\n{rows},\n    ],\n  }}"

    base_ts = ',\n'.join("  " + json.dumps(r).replace('"', "'") for r in b.rows())
    arms_ts = ',\n'.join(f"  {k}: {stamp_ts(v)}" for k, v in arms.items())
    with open(os.path.join(HERE, 'sprite.template.ts.txt')) as f:
        src = f.read()
    src = src.replace('/*BASE*/', base_ts).replace('/*ARMS*/', arms_ts)
    with open(OUT, 'w') as f:
        f.write(src)
    print('wrote', os.path.relpath(OUT))


if __name__ == '__main__':
    main()
