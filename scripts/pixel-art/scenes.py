"""Draws the pixel scenes (props only; Pip is drawn on top at render time) and writes
src/features/pixel-buddy/scenes.ts.  Run from the repo root:  python3 scripts/pixel-art/scenes.py
"""
import json, math, os
HERE = os.path.dirname(os.path.abspath(__file__))
W, H = 80, 44

class C:
    def __init__(s): s.g = [['.']*W for _ in range(H)]
    def set(s, x, y, k):
        if 0 <= x < W and 0 <= y < H: s.g[y][x] = k
    def get(s, x, y): return s.g[y][x] if 0 <= x < W and 0 <= y < H else '.'
    def rect(s, x0, y0, x1, y1, k):
        for y in range(y0, y1+1):
            for x in range(x0, x1+1): s.set(x, y, k)
    def ell(s, cx, cy, rx, ry, k):
        for y in range(H):
            for x in range(W):
                if ((x+.5-cx)/rx)**2 + ((y+.5-cy)/ry)**2 <= 1: s.set(x, y, k)
    def stamp(s, x0, y0, rows):
        for j, r in enumerate(rows):
            for i, ch in enumerate(r):
                if ch != ' ': s.set(x0+i, y0+j, ch)
    def outline(s, keys=None, key='o', region=None):
        add = []
        for y in range(H):
            for x in range(W):
                if s.get(x, y) != '.': continue
                for a, b in ((1,0),(-1,0),(0,1),(0,-1)):
                    k = s.get(x+a, y+b)
                    if k != '.' and (keys is None or k in keys):
                        add.append((x, y)); break
        for x, y in add: s.set(x, y, key)
    def rows(s): return [''.join(r) for r in s.g]

def floor(c, y0=36):
    # floor drawn after outline so it isn't outlined
    for y in range(y0, H):
        for x in range(W):
            if c.get(x, y) == '.':
                c.set(x, y, 'F' if y > y0 else 'D')
    for x in range(0, W, 7):
        c.set(x + (3 if (x // 7) % 2 else 0), y0 + 4, 'D')

QMARK = [' ppp ', 'p   p', '    p', '   p ', '  p  ', '     ', '  p  ']

def flask(c, x0, y0, liquid):
    # 9 wide x 12 tall erlenmeyer
    shape = ['   qqq   ', '   qQq   ', '   qQq   ', '  qqQqq  ', '  qQqqq  ', ' qQqqqqq ', ' qLLLLLq ', 'qLLLLLLLq', 'qLLLLLLLq', 'qLLLLLLLq', ' qqqqqqq ']
    for j, r in enumerate(shape):
        for i, ch in enumerate(r):
            if ch == ' ': continue
            c.set(x0+i, y0+j, liquid if ch == 'L' else ch)
    c.set(x0+2, y0+8, 'Q')

def tube(c, x, y0, h, liquid):
    for y in range(y0, y0+h):
        c.set(x, y, 'q'); c.set(x+1, y, liquid if y > y0 + h//3 else 'q')
    c.set(x, y0+h, 'q'); c.set(x+1, y0+h, 'q')

def bubble(c, x, y, k='q'): c.set(x, y, k)

def not_found():
    c = C()
    # bench on the right
    c.rect(48, 24, 79, 25, 'T'); c.rect(48, 26, 79, 26, 'U')
    c.rect(51, 27, 52, 36, 'Y'); c.rect(75, 27, 76, 36, 'Y')
    flask(c, 52, 13, 'P'); bubble(c, 56, 10, 'P'); bubble(c, 58, 7, 'P')
    # test tube rack
    c.rect(63, 19, 74, 20, 'M'); c.rect(63, 23, 74, 23, 'M')
    for i, liq in enumerate(['C', 'Z', 'P', 'C']):
        tube(c, 64 + i*3, 15, 8, liq)
    # microscope on the left
    c.rect(4, 33, 17, 35, 'M'); c.rect(4, 33, 17, 33, 'N')
    c.rect(13, 20, 15, 32, 'M'); c.rect(13, 20, 13, 32, 'N')
    c.rect(7, 27, 14, 28, 'N')
    for i in range(8):
        c.set(7 + i // 2, 10 + i, 'M'); c.set(8 + i // 2, 10 + i, 'M'); c.set(9 + i // 2, 10 + i, 'N')
    c.rect(6, 8, 9, 9, 'N'); c.rect(11, 17, 13, 19, 'M')
    c.outline(key='o')
    c.stamp(19, 3, QMARK); c.stamp(60, 2, QMARK)
    floor(c)
    return c, {'x': 22, 'y': 7, 'pose': 'confused'}

def server_error():
    c = C()
    c.rect(52, 8, 71, 35, 'R'); c.rect(52, 8, 71, 9, 'S')
    for i, y in enumerate(range(12, 34, 4)):
        c.rect(54, y, 69, y+2, 'S'); c.rect(55, y+1, 63, y+1, 'R')
        c.set(66, y+1, 'X' if i in (1, 3) else 'C'); c.set(68, y+1, 'A' if i == 2 else 'C')
    # cable
    for x in range(40, 52): c.set(x, 34 + (1 if x < 46 else 0), 'R')
    c.outline(key='o')
    # smoke above the rack, sparks
    for cx, cy, r in [(57, 5, 2.6), (62, 3.5, 3.2), (67, 5.5, 2.4), (60, 1.2, 1.6)]:
        c.ell(cx, cy, r, r*0.8, 'K')
    for x, y in [(50, 10), (49, 9), (51, 9), (50, 8), (74, 14), (75, 13), (73, 13), (74, 12)]:
        c.set(x, y, 'A')
    # dizzy stars over Pip
    for sx, sy in [(16, 4), (34, 1), (44, 5)]:
        c.stamp(sx, sy, [' A ', 'AAA', ' A '])
    floor(c)
    return c, {'x': 12, 'y': 7, 'pose': 'dizzy'}

def access_denied():
    c = C()
    c.rect(50, 3, 75, 35, 'J'); c.rect(52, 5, 73, 35, 'H'); c.rect(52, 5, 53, 35, 'I')
    c.rect(56, 22, 69, 31, 'I'); c.rect(57, 23, 68, 30, 'H')
    c.rect(69, 20, 70, 21, 'A')
    c.ell(62.5, 13.5, 5.5, 5.5, 'X'); c.rect(59, 13, 66, 14, 'w')
    # keypad on the wall
    c.rect(43, 18, 47, 25, 'M'); c.rect(44, 19, 46, 19, 'X')
    for y in (21, 23):
        c.set(44, y, 'N'); c.set(46, y, 'N')
    c.outline(key='o')
    floor(c)
    return c, {'x': 8, 'y': 7, 'pose': 'shrug'}

def empty():
    c = C()
    # open cardboard box
    c.rect(44, 24, 72, 35, 'B'); c.rect(44, 24, 72, 25, 'E')
    c.rect(46, 22, 70, 23, 'V')
    for i in range(6):  # flaps
        c.rect(40 + i, 18 + i, 44 + i, 18 + i, 'B')
        c.rect(68 - i + 3, 18 + i, 72 - i + 3, 18 + i, 'B')
    c.rect(55, 28, 61, 29, 'E')
    c.outline(key='o')
    # a moth flying out
    c.stamp(60, 9, ['k k', ' k '])
    c.stamp(66, 5, ['k k', ' k '])
    floor(c)
    return c, {'x': 8, 'y': 7, 'pose': 'confused'}

def sign_in():
    c = C()
    # open lab door with warm light inside
    c.rect(52, 3, 77, 35, 'J'); c.rect(54, 5, 75, 35, 'W')
    c.rect(54, 5, 75, 6, 'O')
    # door swung inwards, seen edge-on against the right of the frame
    c.rect(71, 5, 75, 35, 'H'); c.rect(71, 5, 71, 35, 'I')
    c.rect(72, 20, 72, 21, 'A')
    # mango sign on the wall
    c.ell(45.5, 12.5, 4.2, 3.8, 'A'); c.ell(46.6, 13.6, 2.6, 2.4, 'G')
    c.ell(44.2, 11.2, 1.4, 1.1, 'w')
    c.stamp(45, 6, ['  ZZ', ' ZZ ', ' n  '])
    # badge reader with a green light
    c.rect(44, 20, 48, 27, 'M'); c.rect(45, 21, 47, 21, 'Z'); c.rect(45, 23, 47, 25, 'N')
    c.outline(key='o')
    # sparkles of welcome
    for sx, sy in [(4, 6), (38, 2), (2, 27)]:
        c.stamp(sx, sy, [' C ', 'CwC', ' C '])
    floor(c)
    # light spilling onto the floor from the doorway
    for y in range(36, H):
        spread = (y - 36)
        for x in range(54 - spread, 76):
            if c.get(x, y) in ('F', 'D'): c.set(x, y, 'O')
    return c, {'x': 8, 'y': 7, 'pose': 'waveA'}

SCENES = {'notFound': not_found, 'serverError': server_error, 'accessDenied': access_denied, 'empty': empty, 'signIn': sign_in}
out = {}
for k, f in SCENES.items():
    c, pip = f(); out[k] = {'rows': c.rows(), 'pip': pip}

NAMES = {'o': 'outline', 'F': 'floor', 'D': 'floor-dark', 'T': 'bench', 'U': 'bench-dark', 'Y': 'bench-leg',
         'q': 'glass', 'Q': 'glass-shine', 'P': 'pink', 'C': 'cyan', 'Z': 'green', 'M': 'metal', 'N': 'metal-light',
         'p': 'accent', 'R': 'rack', 'S': 'rack-light', 'X': 'red', 'A': 'amber', 'K': 'smoke', 'J': 'door-frame',
         'H': 'door', 'I': 'door-light', 'w': 'white', 'B': 'box', 'E': 'box-dark', 'V': 'box-inside', 'k': 'ink',
         'W': 'door-glow', 'O': 'floor-glow', 'G': 'mango-dark', 'n': 'stem'}
used = sorted({ch for s in out.values() for r in s['rows'] for ch in r} - {'.'})
assert all(u in NAMES for u in used), used
lines = ['/* Generated by scripts/pixel-art/scenes.py. Edit the script, not this file. */', '',
         "import type { BuddyPose } from './sprite';", '',
         f'export const SCENE_WIDTH = {W};', f'export const SCENE_HEIGHT = {H};', '',
         '/** Scene palette keys. Colours live in PixelScene.module.css. */',
         'export const SCENE_PALETTE: Record<string, string> = {']
for k in used:
    lines.append(f"  {k}: '{NAMES[k]}',")
lines += ['};', '', 'export type SceneName = ' + ' | '.join(f"'{k}'" for k in out) + ';', '',
          'export interface SceneDefinition {', '  rows: readonly string[];',
          '  /** Where Pip stands (top-left of its 32 x 32 sprite) and which pose it strikes. */',
          '  pip: { x: number; y: number; pose: BuddyPose };', '}', '',
          'export const SCENES: Record<SceneName, SceneDefinition> = {']
for k, s in out.items():
    lines.append(f'  {k}: {{')
    lines.append(f"    pip: {{ x: {s['pip']['x']}, y: {s['pip']['y']}, pose: '{s['pip']['pose']}' }},")
    lines.append('    rows: [')
    for r in s['rows']:
        lines.append("      " + json.dumps(r).replace('"', "'") + ',')
    lines += ['    ],', '  },']
lines += ['};', '']
open(os.path.join(HERE, '..', '..', 'src', 'features', 'pixel-buddy', 'scenes.ts'), 'w').write('\n'.join(lines))
print('wrote scenes.ts')
