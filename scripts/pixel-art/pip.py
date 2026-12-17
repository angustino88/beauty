"""Builds Pip's shaded 32x32 body and arm stamps, then writes src/features/pixel-buddy/sprite.ts.

Run from the repo root:  python3 scripts/pixel-art/pip.py
Faces (eyes, mouths) are drawn by hand in sprite.template.ts.txt.
"""
import json, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from pixel import *

def rot_ellipse(cx, cy, rx, ry, ang):
    ca, sa = math.cos(ang), math.sin(ang)
    for y in range(N):
        for x in range(N):
            px, py = x + 0.5 - cx, y + 0.5 - cy
            u = (px*ca + py*sa) / rx; v = (-px*sa + py*ca) / ry
            if u*u + v*v <= 1:
                # return screen-space normal approx
                yield x, y, px/rx, py/ry

def goggles(cv, y, lx, rx, strap_x0, strap_x1, r=2.9):
    for x in range(strap_x0, strap_x1+1):
        if cv.get(x, y) not in '.': cv.set(x, y, 'G')
        if cv.get(x, y+1) not in '.': cv.set(x, y+1, 'g')
    for cx in (lx, rx):
        pts = list(ellipse_pixels(cx, y+1, r, r))
        for x, yy, dx, dy in pts:
            d = dx*dx + dy*dy
            if d > 0.5: cv.set(x, yy, 'f')
            else: cv.set(x, yy, 'n' if (dx + dy) > 0.25 else 'l')
        cv.set(int(cx - 1), y, 'L'); cv.set(int(cx), y, 'L') if False else None
        cv.set(int(cx - 1), y, 'L')

BODY = set('12345')

def base():
    cv = Canvas()
    tones = ['1', '2', '3', '4', '5']
    for cx in (11.5, 20.5):
        for x, y, dx, dy in ellipse_pixels(cx, 29.2, 3.2, 1.8): cv.set(x, y, '1')
    for x, y, dx, dy in ellipse_pixels(16, 19, 12, 10.6): cv.set(x, y, shade(dx, dy, tones))
    for x, y, dx, dy in rot_ellipse(12.6, 4.6, 3.6, 1.5, math.radians(28)): cv.set(x, y, 'a' if dy > 0.0 else 'b')
    for x, y, dx, dy in rot_ellipse(19.6, 4.0, 3.8, 1.6, math.radians(-28)): cv.set(x, y, 'a' if dy > 0.0 else 'b')
    for y in range(5, 9): cv.set(16, y, 'v')
    goggles(cv, 10, 11.5, 20.5, 5, 26)
    outline(cv, 'o')
    return cv

def arm(cv, cx, cy, rx, ry, ang):
    pts = [(x, y, dx, dy) for x, y, dx, dy in rot_ellipse(cx, cy, rx, ry, math.radians(ang))]
    mine = set()
    for x, y, dx, dy in pts:
        if cv.get(x, y) in ('.', 'o'):
            cv.set(x, y, '3' if dy < 0 else '2'); mine.add((x, y))
    for x, y in list(mine):
        for a, b in ((1,0),(-1,0),(0,1),(0,-1)):
            if cv.get(x+a, y+b) == '.': cv.set(x+a, y+b, 'o')

def diff_stamp(b, c):
    br, cr = b.rows(), c.rows()
    pts = [(x, y) for y in range(N) for x in range(N) if br[y][x] != cr[y][x]]
    x0 = min(p[0] for p in pts); x1 = max(p[0] for p in pts); y0 = min(p[1] for p in pts); y1 = max(p[1] for p in pts)
    rows = []
    for y in range(y0, y1+1):
        rows.append(''.join(cr[y][x] if br[y][x] != cr[y][x] else ' ' for x in range(x0, x1+1)))
    return {'x': x0, 'y': y0, 'rows': rows}

ARMS = {
  'restL': (4.0, 21.6, 2.4, 1.8, 0), 'restR': (28.0, 21.6, 2.4, 1.8, 0),
  'waveA': (28.6, 14.6, 1.7, 3.2, -18), 'waveB': (29.6, 16.4, 1.7, 3.2, 28),
  'cheerL': (2.9, 15.8, 1.7, 3.1, 38), 'cheerR': (29.1, 15.8, 1.7, 3.1, -38),
  'shrugL': (2.4, 19.0, 3.0, 1.6, 25), 'shrugR': (29.6, 19.0, 3.0, 1.6, -25),
}
b = base()
out = {'base': b.rows(), 'arms': {}}
for name, spec in ARMS.items():
    c = Canvas(); c.g = [r[:] for r in b.g]
    arm(c, *spec)
    out['arms'][name] = diff_stamp(b, c)

def stamp_ts(s):
    rows = ',\n'.join(f"      {json.dumps(r)}" for r in s['rows'])
    return f"{{\n    x: {s['x']},\n    y: {s['y']},\n    rows: [\n{rows},\n    ],\n  }}"

base_ts = ',\n'.join("  " + json.dumps(r).replace('"', "'") for r in out['base'])
arms_ts = ',\n'.join(f"  {k}: {stamp_ts(v)}" for k, v in out['arms'].items())
src = open(os.path.join(HERE, 'sprite.template.ts.txt')).read()
src = src.replace('/*BASE*/', base_ts).replace('/*ARMS*/', arms_ts)
open(os.path.join(HERE, '..', '..', 'src', 'features', 'pixel-buddy', 'sprite.ts'), 'w').write(src)
print('wrote sprite.ts')
