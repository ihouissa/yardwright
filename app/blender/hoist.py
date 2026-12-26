"""A travel lift of our own design, from separate named parts. All sizes are made up and follow from length, width, height and load.
x = along the lift, + is the closed end with the cross beam. y = left. z = up from the ground under the wheels."""
import math
from mathutils import Vector
from kit import Part

PI = math.pi
FRAME, BEAM, DARK, MARK = 'Blue', 'White paint', 'Dark steel', 'White paint'


class Assembly:
    """Parts with their own place and turning point. The same Part can be used many times as a linked copy."""
    def __init__(s, name): s.name, s.items = name, []
    def put(s, name, part, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)): s.items.append((name, part, loc, rot, scale))


def tight(points):
    """The path of a tight strap from the first to the last point, under all points between them."""
    path = []
    for p in sorted(points):
        while len(path) > 1 and (path[-1][0] - path[-2][0]) * (p[1] - path[-2][1]) - (path[-1][1] - path[-2][1]) * (p[0] - path[-2][0]) <= 0: path.pop()
        path.append(p)
    return path


def sling(y, z, hull, w):
    """A strap from hook to hook. With a hull it lies tight under it. Without one it hangs free."""
    b = Part()
    if hull: line = tight([(-y, z), (y, z)] + [(a * 1.004, c - .015) for a, c in hull])
    else: line = [(y * math.sin(a), z - min(4.5, y) * math.cos(a) ** .7) for a in (PI / 2 * i / 9 for i in range(-9, 10))]
    out = []
    for i, p in enumerate(line): a, c = Vector(line[max(0, i - 1)]), Vector(line[min(len(line) - 1, i + 1)]); d = (c - a).normalized(); out.append((p[0] + d.y * .05, p[1] - d.x * .05))
    rows = [[(-w / 2, *p) for p in line], [(w / 2, *p) for p in line], [(w / 2, *p) for p in out], [(-w / 2, *p) for p in out]]
    b.loft([[r[i] for r in rows] for i in range(len(line))], 'Rubber'); return b


def travel_lift(name, L, W, H, load, pairs=1, hoists=2, hull=None, water=4., shift=0.):
    """L, W, H: length, distance between the legs and height. pairs: wheels side by side at each corner. hull: a boats.Hull in the slings, or None. water: height of its waterline above the ground."""
    A = Assembly(name); k = H / 10; X = L * .36; r = .7 * k ** .75; top = H - .1; deep = .62 * k; f = Part()
    for sd in (1, -1):
        y = sd * W / 2; o = lambda d: y + sd * d
        f.box((0, y, top - deep / 2), (L, .5 * k, deep), FRAME); f.box((0, y, top + .03), (L * .9, .4 * k, .05), DARK); f.rail([(-L * .44, o(.2 * k), top), (L * .44, o(.2 * k), top)], .9, 'Alloy', .025, 1, 2.6)
        for x in (-X, X):
            f.loft([[(x + a * w, y + c * .24 * k, z) for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z, w in ((2 * r + .3, .3 * k), (top - deep, .48 * k))], FRAME, caps=(FRAME, FRAME))
            f.side([(x, H * .72), (x, H * .67), (x - math.copysign(H * .16, x), top - deep), (x - math.copysign(H * .2, x), top - deep)], y - .12 * k, y + .12 * k, FRAME) # brace
            f.lathe([(.36 * k, 2 * r + .1), (.36 * k, 2 * r + .34)], DARK, (x, y, 0), seg=18)
        low = H * .27; f.box((0, y, low), (2 * X, .4 * k, .5 * k), FRAME); f.box((0, o(.42 * k), low - .2 * k), (2 * X - .6, .5, .06), DARK); f.rail([(-X + .4, o(.42 * k + .22), low - .2 * k), (X - .4, o(.42 * k + .22), low - .2 * k)], 1., 'Alloy', .022, 1, 1.8)
        for i in range(hoists): # winches on the low beam
            x = (i - (hoists - 1) / 2) * 1.5 * k; f.lathe([(.32 * k, -.4 * k), (.32 * k, -.34 * k), (.2 * k, -.34 * k), (.2 * k, .34 * k), (.32 * k, .34 * k), (.32 * k, .4 * k)], [FRAME, FRAME, 'Rope', FRAME, FRAME], (x, y, low + .6 * k), 'x', 18)
        for i in range(12): f.box(((i - 5.5) * L * .06, o(.255 * k), top - deep * .8), (.05, .02, .25), MARK) # marks for the slings
        f.text(f'{load} t', (-L * .4, o(.262 * k), top - deep / 2), deep * .62, MARK, (PI / 2, 0, PI if sd > 0 else 0))
    # one cross beam at the closed end; the other end stays open for a mast or a high bow
    f.box((X, 0, top + .32 * k), (.62 * k, W + .5 * k, .64 * k), BEAM)
    # engine box and a control stand at one leg
    f.box((0, -W / 2, 2 * r * .9 + .2), (3.2 * k ** .6, 1.1, 1.25), BEAM); [f.box((-.9 + i * .9, -W / 2 - .56, 2 * r * .9 + .2), (.75, .03, .9), DARK) for i in range(3)]; f.tube((1.2, -W / 2, 2 * r * .9 + .8), (1.2, -W / 2, 2 * r * .9 + 1.8), .06, 'Steel', 8)
    f.ladder((X - .7 * k, W / 2 + .3 * k, .5), (X - .7 * k, W / 2 + .3 * k, low), BEAM); f.lathe([(.12, 0), (.12, .2)], 'Orange', (-X, -W / 2, top + .02), seg=10)
    A.put('Frame', f)
    yoke, tyre, wide = Part(), Part(), .62 * k ** .6; gap = wide * 1.15 if pairs > 1 else 0; half = gap / 2 + wide / 2 + .14
    yoke.box((0, 0, 2 * r + .1), (r * 1.1, 2 * half + .1, .2), FRAME)
    for sd in (1, -1): yoke.side([(-r * .5, 2 * r + .18), (-r * .32, r * .8), (r * .32, r * .8), (r * .5, 2 * r + .18)], sd * half - .06, sd * half + .06, FRAME); yoke.lathe([(r * .24, 0), (r * .24, sd * .12)], DARK, (0, sd * (half + .06), r), 'y', 12)
    for y in ((-gap / 2, gap / 2) if gap else (0,)): tyre.wheel((0, y, 0), r, wide, BEAM, 24)
    tyre.lathe([(.1, -half), (.1, half)], DARK, (0, 0, 0), 'y', 10); n = 0
    for sd in (1, -1):
        for x in (-X, X): n += 1; A.put(f'Yoke {n}', yoke, (x, sd * W / 2, 0)); A.put(f'Tyres {n}', tyre, (x, sd * W / 2, r))
    trolley, ropes, block = Part(), Part(), Part(); s = .55 * k; hy = W / 2 - .55 * k; zt = top - deep - .05; z = H * .70
    trolley.box((0, 0, -.12), (1.7 * s, .45 * s, .24), DARK); [trolley.lathe([(.24 * s, -.12 * s), (.24 * s, .12 * s)], BEAM, (q * s, 0, -.3 * s), 'y', 14) for q in (-.55, 0, .55)]
    [ropes.tube((q * s, e * s, 0), (q * s * .8, e * s, -1), .016 * k, DARK, 4) for q in (-.5, .5) for e in (-.12, .12)]
    block.side([(-.8 * s, .4 * s), (.8 * s, .4 * s), (.95 * s, 0), (.35 * s, -.6 * s), (-.35 * s, -.6 * s), (-.95 * s, 0)], -.16 * s, .16 * s, 'Yellow'); block.lathe([(.12 * s, -.22 * s), (.12 * s, .22 * s)], DARK, (0, 0, .05 * s), 'y', 10); block.box((0, 0, -.75 * s), (.5 * s, .24 * s, .34 * s), DARK)
    w = .3 * k ** .6; reach = L * .27
    for i in range(hoists):
        x = -reach + 2 * reach * i / (hoists - 1)
        for sd in (1, -1): q = f"{i + 1}{'L' if sd > 0 else 'R'}"; A.put(f'Trolley {q}', trolley, (x, sd * hy, zt)); A.put(f'Ropes {q}', ropes, (x, sd * hy, zt - .3 * s), scale=(1, 1, zt - .3 * s - z - .3 * s)); A.put(f'Hoist block {q}', block, (x, sd * hy, z))
        under = hull and [(y, c + water) for d in (-w / 2, 0, w / 2) for y, c in hull.section(x + d - shift)]
        A.put(f'Sling {i + 1}', sling(hy, z - .9 * s, under, w), (x, 0, 0))
    return A
