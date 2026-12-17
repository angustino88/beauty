import math
N = 32
L = (-0.45, -0.65, 0.62)
ln = math.sqrt(sum(c*c for c in L)); L = tuple(c/ln for c in L)

class Canvas:
    def __init__(s): s.g = [['.']*N for _ in range(N)]
    def set(s, x, y, k):
        if 0 <= x < N and 0 <= y < N: s.g[y][x] = k
    def get(s, x, y):
        return s.g[y][x] if 0 <= x < N and 0 <= y < N else '.'
    def rows(s): return [''.join(r) for r in s.g]

def ellipse_pixels(cx, cy, rx, ry):
    for y in range(N):
        for x in range(N):
            dx = (x + 0.5 - cx) / rx; dy = (y + 0.5 - cy) / ry
            if dx*dx + dy*dy <= 1.0:
                yield x, y, dx, dy

def shade(dx, dy, tones, bias=0.0):
    nz = math.sqrt(max(0.0, 1 - dx*dx - dy*dy))
    d = -dx*L[0]*-1 if False else (dx*L[0] + dy*L[1] + nz*L[2])
    d += bias
    # tones: list from darkest to brightest
    cuts = [0.02, 0.33, 0.7, 0.9][:len(tones)-1]
    i = sum(1 for c in cuts if d > c)
    return tones[min(i, len(tones)-1)]

def outline(cv, key, inside=lambda k: k != '.', diag=False):
    add = []
    for y in range(N):
        for x in range(N):
            if cv.get(x, y) != '.': continue
            nb = [(1,0),(-1,0),(0,1),(0,-1)] + ([(1,1),(1,-1),(-1,1),(-1,-1)] if diag else [])
            if any(inside(cv.get(x+a, y+b)) for a, b in nb):
                add.append((x, y))
    for x, y in add: cv.set(x, y, key)

def stamp(cv, x0, y0, rows, mapping=None):
    for j, r in enumerate(rows):
        for i, ch in enumerate(r):
            if ch == ' ' : continue
            cv.set(x0+i, y0+j, mapping.get(ch, ch) if mapping else ch)
