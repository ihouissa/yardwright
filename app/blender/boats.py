"""Boats. Each function fills a Part. Origin: middle of the length, on the centre line, at the waterline. Shapes are our own, not a copy of a real boat."""
import math
from mathutils import Vector

lerp = lambda a, b, t: a + (b - a) * t
clamp = lambda x: max(0., min(1., x))


class Hull:
    """A hull made from level lines. Each level has its own width, length and sharpness, which gives a raked bow, flare and a V bottom."""
    #        height, width, stern in, bow in, sharpness p, q   (height: below water in drafts, above water in freeboards; in: share of length / rake)
    MOTOR = [(-1, .012, .015, 1.55, 2, 1), (-.6, .55, .01, 1.3, 1.7, 1.35), (-.14, .9, .004, 1.08, 1.8, 1.25), (0, .93, 0, 1., 1.8, 1.2), (.09, .95, 0, .94, 1.85, 1.15), (.5, .99, 0, .52, 2.1, 1.05), (.8, 1.02, 0, .2, 2.35, 1.), (1, 1., .002, 0, 2.6, .95)]
    SAIL = [(-1, .012, .13, 2.1, 2, 1), (-.88, .42, .12, 1.8, 1.7, 1.2), (-.5, .74, .085, 1.35, 1.75, 1.15), (0, .93, .03, 1., 1.85, 1.1), (.1, .95, .026, .93, 1.9, 1.08), (.5, 1., .012, .5, 2., 1.05), (.85, .995, .004, .15, 2.1, 1.), (1, .975, 0, 0, 2.15, 1.)]
    WORK = [(-1, .02, .06, 1.6, 2.4, 1), (-.7, .72, .04, 1.35, 2.1, 1.1), (-.25, .95, .01, 1.12, 2.4, 1.), (0, .98, 0, 1., 2.5, 1.), (.12, .985, 0, .9, 2.6, .95), (.5, 1., 0, .5, 2.8, .9), (.8, 1.02, 0, .2, 3., .85), (1, 1.02, 0, 0, 3.1, .82)]

    def __init__(s, b, L, B, D, F, Fb, form=None, rake=.1, tran=.84, tm=.4, bulwark=.45, colors=None, deck='Teak', st=28):
        s.L, s.B, s.F, s.Fb, s.D, s.rows, s.tran, s.tm, s.bul, s.rk = L, B, F, Fb, D, form or Hull.MOTOR, tran, tm, bulwark, L * rake
        c = {'bottom': 'Antifoul red', 'boot': 'Boot stripe', 'side': 'Hull white', 'top': 'Hull white', 'cap': 'Hull white', **(colors or {})}
        T = [1 - (1 - i / st) ** 1.35 for i in range(st + 1)]
        s.T = T
        for sd in (1, -1):
            rows = [[s.level(r, t, sd) for t in T] for r in range(len(s.rows))]
            top = rows[-1]; inn = [s.inside(t, sd, 0) for t in T]; low = [s.inside(t, sd, s.bul) for t in T]
            b.loft(rows + [inn, low], [c['bottom']] * 3 + [c['boot'], c['side'], c['side'], c['top'], c['cap'], c['top']], ring=False)
        P, S = [s.inside(t, 1, s.bul) for t in T], [s.inside(t, -1, s.bul) for t in T]
        b.loft([P, S], deck, ring=False)
        for r in range(len(s.rows) - 1):
            m = c['bottom'] if r < 3 else c['boot'] if r == 3 else c['side']
            b.add([s.level(r, 0, 1), s.level(r, 0, -1), s.level(r + 1, 0, -1), s.level(r + 1, 0, 1)], [(0, 1, 2, 3)], m)
        b.add([s.level(-1, 0, 1), s.level(-1, 0, -1), s.inside(0, -1, 0), s.inside(0, 1, 0), s.inside(0, -1, s.bul), s.inside(0, 1, s.bul)], [(0, 1, 2, 3), (3, 2, 4, 5)], c['side'])

    def sheer(s, t): return s.F + (s.Fb - s.F) * clamp((t - .2) / .8) ** 1.7

    def plan(s, t, p, q):
        if t < s.tm: return s.tran + (1 - s.tran) * math.sin(math.pi / 2 * t / s.tm)
        return max(.004, (1 - ((t - s.tm) / (1 - s.tm)) ** p)) ** q

    def level(s, r, t, sd):
        h, w, a, f, p, q = s.rows[r]
        z = h * s.D * (1 - .25 * clamp((t - .55) / .45) ** 2) if h < 0 else h * s.sheer(t)
        return (lerp(-s.L / 2 + a * s.L, s.L / 2 - f * s.rk, t), sd * w * s.B / 2 * s.plan(t, p, q), z)

    def inside(s, t, sd, down):
        x, y, z = s.level(-1, t, sd); return (min(x, s.L / 2 - .25), sd * max(.01, abs(y) - .13), z - down)

    def skin(s, h, t, sd, out=.015):
        """A point on the side, h from 0 (water) to 1 (top edge)."""
        k = next(i for i in range(3, len(s.rows) - 1) if s.rows[i + 1][0] >= h - 1e-9); a, c = s.level(k, t, sd), s.level(k + 1, t, sd); u = (h - s.rows[k][0]) / (s.rows[k + 1][0] - s.rows[k][0])
        p = [lerp(i, j, u) for i, j in zip(a, c)]; return (p[0], p[1] + sd * out, p[2])

    def section(s, x):
        """The outline of the hull at x: (y, z) points from the keel to the widest part, both sides."""
        P = []
        for r in range(len(s.rows)):
            a, f = s.level(r, 0, 1)[0], s.level(r, 1, 1)[0]
            if a <= x <= f: _, y, z = s.level(r, (x - a) / (f - a), 1); P += [(y, z), (-y, z)]
        return P

    def t_at(s, x): return clamp((x + s.L / 2) / s.L)
    def deck_z(s, x): return s.sheer(s.t_at(x)) - s.bul
    def half(s, x): return abs(s.inside(s.t_at(x), 1, 0)[1])

    def window(s, b, h0, h1, t0, t1, m='Glass', n=5):
        for sd in (1, -1):
            T = [lerp(t0, t1, i / n) for i in range(n + 1)]; b.loft([[s.skin(h0, t, sd) for t in T], [s.skin(h1, t, sd) for t in T]], m, ring=False)

    def ports(s, b, h, ts, r=.17):
        for sd in (1, -1):
            for t in ts: c = s.skin(h, t, sd, .0); b.lathe([(r * 1.25, 0), (r * 1.25, sd * .03), (r, sd * .035)], ['Steel', 'Steel'], c, 'y', 10); b.lathe([(r, sd * .036), (0, sd * .037)], 'Glass', c, 'y', 10)

    def edge(s, t0, t1, n, z=0, inset=0):
        return [[(p[0], p[1] - sd * inset, p[2] + z) for p in (s.inside(lerp(t0, t1, i / n), sd, 0) for i in range(n + 1))] for sd in (1, -1)]

    def bow_rail(s, b, t0, h=.75, r=.018, n=7):
        P, S = s.edge(t0, .985, n); b.rail(P + S[::-1], h, r=r, gap=1.5)

    def fenders(s, b, ts, r=.16, l=.75, m='Hull navy'):
        for sd in (1, -1):
            for t in ts:
                x, y, z = s.skin(.8, t, sd, r); z = max(z - .15, l * .6 + .1); b.lathe([(0, z - l / 2), (r * .7, z - l / 2 + .05), (r, z - l / 2 + .16), (r, z + l / 2 - .16), (r * .7, z + l / 2 - .05), (0, z + l / 2)], m, (x, y, 0), seg=8); b.tube((x, y, z + l / 2), s.inside(t, sd, 0), .012, 'Rope', 3)


def outline(xa, xf, w, nose, p=2.4, pillar=1.6, n=7, post=.13):
    """Plan of a deck house: flat stern, straight sides with window posts, curved front. Returns points and which gaps are posts."""
    xs, post_at = [xa], []; x1 = xf - nose; k = max(1, round((x1 - xa) / pillar)); g = (x1 - xa) / k
    for i in range(k): xs += [xa + i * g + post, xa + (i + 1) * g]; post_at += [True, False]
    side = [(x, w / 2) for x in xs]; q = 2 / p
    front = [(x1 + nose * math.sin(a) ** q, w / 2 * max(0, math.cos(a)) ** q) for a in (math.pi / 2 * i / n for i in range(1, n))]
    right = [(x, -y) for x, y in side + front]; left = [(x, y) for x, y in side + front][::-1]
    return right + [(xf, 0)] + left, post_at + [False] * n + [False] * n + post_at[::-1] + [True]


def house(b, xa, xf, w, z, h, nose=2., frake=.7, arake=0., tum=.06, band=(.36, .84), pillar=1.6, wall='Gelcoat', glass='Glass', p=2.4, roof=.25, aft=.4, thick=.16, door=True, front_glass=True, hull=None):
    """One level of a boat's cabin: walls that lean in, a band of windows with posts, and a roof that overhangs."""
    pts, posts = outline(xa, xf, w, nose, p, pillar); N = len(pts)
    if hull: pts = [(x, max(-hull.half(x) + .45, min(hull.half(x) - .45, y))) for x, y in pts]
    def move(q, u, grow=0, back=0):
        f = (q[0] - xa) / (xf - xa); k = 1 - tum * u; wide = 1 + 2 * grow / w
        return (q[0] - frake * h * u * f ** 3 + arake * h * u * (1 - f) ** 3 + grow * f - back * (1 - f) ** 6, q[1] * k * wide)
    rows = [[(*move(q, u), z + h * u) for q in pts] for u in (0, *band, 1)]
    fr = lambda i: len(posts) // 2 - 7 <= i < len(posts) // 2 + 7
    b.loft(rows, lambda r, i: glass if r == 1 and not posts[i] and (front_glass or not fr(i)) else wall)
    if roof is not None:
        o = [[(*move(q, 1, g, aft), z + h + dz) for q in pts] for g, dz in ((roof * .7, 0), (roof, thick * .35), (roof * .8, thick), (roof * .4, thick * 1.15))]; b.loft(o, wall, caps=(wall, wall))
    if door: b.box((xa + arake * h * .5 - .01, 0, z + h * .46), (.06, w * .5, h * .84), glass); [b.box((xa - .03, y, z + h * .46), (.05, .05, h * .84), 'Steel') for y in (-w * .125, w * .125)]
    return z + h + thick * 1.15


def bench(b, x, y, z, l, w, back=1, turn=0):
    with b.at((x, y, z), (0, 0, turn)):
        b.box((0, 0, .2), (w, l, .4), 'Gelcoat'); b.box((0, 0, .45), (w * .96, l * .97, .12), 'Cushion')
        if back: b.box((-w / 2 + .06, 0, .68), (.14, l * .97, .4), 'Cushion')


def table(b, x, y, z, l, w): b.tube((x, y, z), (x, y, z + .68), .06, 'Steel'); b.box((x, y, z + .7), (l, w, .05), 'Teak')


def dome(b, c, r): b.lathe([(r * .55, 0), (r * .95, r * .35), (r, r * .8), (r * .8, r * 1.35), (r * .4, r * 1.65), (0, r * 1.72)], 'Hull white', c, seg=12)


def radar(b, c, w=1.3): b.lathe([(.16, 0), (.16, .18), (.1, .24)], 'Hull white', c, seg=8); b.box((c[0], c[1], c[2] + .3), (.12, w, .13), 'Hull white', (0, 0, .5))


def props(b, x, y, D, r, rudder=True):
    for sd in ((1, -1) if y else (1,)):
        c = (x, sd * y, -D * .78); b.tube((x + 2.6 * r * 2, sd * y, -D * .45), c, .06 + r * .06, 'Steel'); b.lathe([(r * .22, .12), (r * .18, -.12), (0, -.24)], 'Bronze', c, 'x', 8)
        for k in range(4):
            a = k * math.pi / 2; q = lambda R, d, e: (c[0] + d, c[1] + R * math.cos(a + e), c[2] + R * math.sin(a + e)); b.add([q(r * .15, .05, -.2), q(r * .75, .1, -.42), q(r, 0, 0), q(r * .75, -.1, .42), q(r * .15, -.05, .2)], [(0, 1, 2, 3, 4)], 'Bronze')
        if rudder: b.box((x - r * 1.5, sd * y, -D * .62), (r * 1.1, .1, D * .66), 'Antifoul red', top=(1.25, 1))


def cruiser(b, hull='Hull white'):
    """14 m flybridge cruiser."""
    L, B = 14., 4.3; h = Hull(b, L, B, 1.05, 1.35, 2.0, rake=.12, bulwark=.35, colors={'side': hull}, deck='Gelcoat')
    h.window(b, .52, .74, .5, .72); h.ports(b, .62, (.76, .81), .13)
    zc = .75; b.box((-4.9, 0, zc), (3.7, 3.4, .08), 'Teak'); b.box((-7.35, 0, .32), (1.15, 3.7, .12), 'Teak'); b.box((-7.35, 0, .22), (1.2, 3.8, .1), 'Gelcoat')
    b.box((-6.75, 0, 1.02), (.12, 3.3, .7), 'Gelcoat'); bench(b, -6.35, 0, zc, 2.6, .6); table(b, -5.4, 0, zc, .7, 1.2)
    t = house(b, -3.2, 3.5, 3.25, .95, 1.75, hull=h, nose=2.6, frake=1.25, aft=2.6, band=(.38, .86), pillar=1.9)
    for y in (-1.45, 1.45): b.tube((-5.5, y, .95), (-5.7, y, t - .15), .04, 'Steel')
    b.slab([(2.3, -1.15), (5.0, -.6), (5.35, 0), (5.0, .6), (2.3, 1.15)], 1.35, 1.95, 'Gelcoat', inset=.22); b.box((3.9, 0, 1.97), (.6, .6, .05), 'Glass'); b.box((3.1, 0, 1.98), (.9, 1.5, .1), 'Cushion')
    house(b, -3.0, 1.0, 2.7, t - .05, .62, nose=1.2, frake=.9, roof=None, band=(.55, 1), door=False, pillar=9); bench(b, -1.9, 0, t, 2.3, .6); bench(b, -.2, .5, t, .9, .5); b.box((.45, .5, t + .5), (.35, .9, .55), 'Gelcoat'); b.lathe([(.2, 0), (.2, .03)], 'Dark steel', (.2, .5, t + .75), 'x', 10)
    for y in (-1.25, 1.25): b.side([(-3.1, t), (-2.5, t), (-1.6, t + 1.75), (-2.1, t + 1.75)], y - .06, y + .06, 'Gelcoat'); b.tube((.3, y * .9, t + .6), (-.1, y * .9, t + 1.8), .03, 'Steel')
    b.slab([(-3.1, -1.4), (0, -1.25), (.45, 0), (0, 1.25), (-3.1, 1.4)], t + 1.75, t + 1.88, 'Gelcoat', inset=.08); dome(b, (-1.7, .6, t + 1.88), .26); radar(b, (-1.7, -.4, t + 1.88), 1.); b.tube((-2.4, 0, t + 1.9), (-2.7, 0, t + 3.5), .02, 'Hull white', 4)
    h.bow_rail(b, .52, .65); b.rail([(-5.6, -1.5, t), (-5.6, 1.5, t)], .8); [b.rail([(-5.6, y, t), (-3.1, y, t)], .8) for y in (-1.5, 1.5)]
    b.box((6.2, 0, 1.85), (.5, .35, .2), 'Steel'); h.fenders(b, (.22, .4)); props(b, -5.4, .85, 1.05, .33); return h


def smallboat(b, hull='Hull white'):
    """7 m open boat with an outboard, the kind that stands in the racks."""
    L, B = 7., 2.5; h = Hull(b, L, B, .5, .8, 1.15, rake=.13, bulwark=.35, tran=.92, colors={'side': hull}, deck='Deck grey', st=14)
    b.box((-3.3, 0, .72), (.25, 2., .5), 'Gelcoat'); bench(b, -2.6, 0, .45, 1.9, .5, 0); b.box((-.5, 0, .95), (.7, .9, 1.), 'Gelcoat', top=(.8, .9)); bench(b, -1.4, 0, .45, .9, .5)
    b.loft([[(.1, -.8, 1.3), (.75, -.45, 1.3), (.9, 0, 1.3), (.75, .45, 1.3), (.1, .8, 1.3)], [(-.35, -.7, 1.85), (.2, -.4, 1.85), (.32, 0, 1.85), (.2, .4, 1.85), (-.35, .7, 1.85)]], 'Glass', ring=False); b.slab([(1., -.75), (2.6, -.4), (2.9, 0), (2.6, .4), (1., .75)], .8, 1.12, 'Gelcoat', inset=.15)
    b.box((-3.75, 0, 1.25), (.55, .42, .62), 'Hull black', (0, -.08, 0), (.8, .8)); b.box((-3.72, 0, .45), (.24, .16, 1.1), 'Hull black'); b.box((-3.78, 0, -.18), (.5, .12, .16), 'Hull black'); b.lathe([(.17, -.02), (.17, .02)], 'Steel', (-4.06, 0, -.18), 'x', 8); h.bow_rail(b, .62, .35, .014, 5); return h


def dayboat(b, hull='Hull white'):
    """11 m hardtop cruiser, one level."""
    L, B = 11., 3.6; h = Hull(b, L, B, .8, 1.1, 1.65, rake=.12, bulwark=.28, colors={'side': hull}, deck='Gelcoat', st=20); h.window(b, .5, .72, .52, .72)
    b.box((-3.7, 0, .86), (3., 2.8, .06), 'Teak'); b.box((-5.75, 0, .28), (.9, 3., .14), 'Teak'); b.box((-5.3, 0, .95), (.1, 2.7, .5), 'Gelcoat'); bench(b, -4.9, 0, .88, 2.2, .5)
    t = house(b, -2.2, 2.7, 2.75, .85, 1.6, hull=h, nose=2.1, frake=1.1, aft=1.7, band=(.4, .88), pillar=1.7, roof=.16, thick=.13); [b.tube((-3.7, y, .9), (-3.8, y, t - .12), .035, 'Steel') for y in (-1.2, 1.2)]
    b.slab([(1.6, -.95), (3.7, -.5), (4., 0), (3.7, .5), (1.6, .95)], 1.1, 1.55, 'Gelcoat', inset=.2); b.box((3., 0, 1.57), (.5, .5, .05), 'Glass'); radar(b, (-1., 0, t), .9); b.tube((-1.6, .5, t), (-1.8, .5, t + 1.8), .015, 'Hull white', 4)
    h.bow_rail(b, .5, .6); h.fenders(b, (.24, .44), .13, .6); props(b, -4.3, .6, .8, .26); return h


def motor18(b, hull='Hull white'):
    """18 m motor yacht with an open top deck under a hard top."""
    L, B = 18., 5.; h = Hull(b, L, B, 1.3, 1.7, 2.5, rake=.115, bulwark=.45, colors={'side': hull}, deck='Teak', st=24)
    h.window(b, .45, .7, .36, .5); h.window(b, .48, .72, .56, .7); h.ports(b, .6, (.76, .81), .14)
    zc = 1.27; b.box((-9.4, 0, .34), (1.4, 4.3, .14), 'Teak'); b.box((-9.4, 0, .22), (1.5, 4.4, .12), 'Gelcoat'); b.box((-8.7, 0, 1.3), (.12, 3.9, .8), 'Gelcoat'); bench(b, -8.2, 0, zc, 3., .7); table(b, -7.1, 0, zc, .8, 1.6)
    t = house(b, -5.2, 4.1, 4.05, 1.27, 2., hull=h, nose=3., frake=1.2, aft=3., band=(.37, .85), pillar=2.3, roof=.27); [b.tube((-8., y, 1.3), (-8.1, y, t - .16), .045, 'Steel') for y in (-1.8, 1.8)]
    b.slab([(3., -1.4), (6., -.8), (6.5, 0), (6., .8), (3., 1.4)], 1.75, 2.42, 'Gelcoat', inset=.26); b.box((4.7, 0, 2.46), (1.3, 1.7, .12), 'Cushion'); b.box((5.8, 0, 2.44), (.5, .5, .06), 'Glass')
    house(b, -4.2, 1.4, 3.3, t - .05, .7, nose=1.6, frake=.9, roof=None, band=(.55, 1), door=False, pillar=9); bench(b, -2.8, 0, t, 2.6, .65); bench(b, -.2, .6, t, 1., .55); b.box((.5, .6, t + .52), (.4, 1., .6), 'Gelcoat')
    for y in (-1.5, 1.5): b.side([(-4.2, t), (-3.4, t), (-2.3, t + 1.9), (-2.9, t + 1.9)], y - .07, y + .07, 'Gelcoat'); b.tube((.4, y * .9, t + .65), (0, y * .9, t + 1.95), .035, 'Steel')
    b.slab([(-4., -1.7), (0, -1.5), (.6, 0), (0, 1.5), (-4., 1.7)], t + 1.9, t + 2.05, 'Gelcoat', inset=.1); z = t + 2.05; dome(b, (-2.3, .8, z), .32); radar(b, (-2.3, -.4, z), 1.2); b.tube((-3.1, 0, z), (-3.4, 0, z + 1.9), .025, 'Hull white', 4)
    b.rail([(-4.2, -1.85, t), (-8., -1.8, t), (-8., 1.8, t), (-4.2, 1.85, t)], .85); h.bow_rail(b, .55, .68); b.box((8., 0, 2.2), (.55, .4, .25), 'Steel'); h.fenders(b, (.2, .36, .5), .17, .8); props(b, -7., 1., 1.3, .4); return h


def catamaran(b, hull='Hull white'):
    """14 m power catamaran."""
    L, B = 14., 6.6
    for sd in (1, -1):
        with b.at((0, sd * 2.3, 0)): h = Hull(b, L, 2., .85, 1.45, 1.9, rake=.07, tran=.93, tm=.5, bulwark=.02, colors={'side': hull}, deck='Gelcoat', st=18); h.window(b, .5, .72, .45, .65); props(b, -5.8, 0, .85, .28); b.box((-7.2, 0, .3), (.7, 1.5, .12), 'Teak')
    b.box((-.8, 0, 1.12), (11.5, 3.6, .55), 'Gelcoat'); b.slab([(-6.6, -3.2), (3.8, -3.2), (5.2, -2.3), (5.2, 2.3), (3.8, 3.2), (-6.6, 3.2)], 1.36, 1.5, 'Gelcoat', 'Teak'); b.box((5.7, 0, 1.35), (1., 2.6, .04), 'Canvas'); b.box((6.3, 0, 1.4), (.2, 3.6, .2), 'Alloy')
    bench(b, -5.9, 0, 1.5, 3.4, .7); table(b, -4.9, 0, 1.5, .8, 1.8); t = house(b, -3.6, 3.5, 5.1, 1.48, 1.95, nose=2., frake=1., aft=2.6, band=(.38, .85), pillar=1.8, roof=.25); [b.tube((-5.9, y, 1.5), (-6., y, t - .15), .045, 'Steel') for y in (-2.3, 2.3)]
    house(b, -2.6, 1.2, 3., t - .05, .65, nose=1.2, frake=.8, roof=None, band=(.55, 1), door=False, pillar=9); bench(b, -1.6, 0, t, 2.4, .6); [b.tube((x, y, t), (x, y * .95, t + 1.9), .035, 'Steel') for x in (-2.6, .2) for y in (-1.4, 1.4)]; b.slab([(-3., -1.6), (.5, -1.5), (.5, 1.5), (-3., 1.6)], t + 1.85, t + 1.97, 'Gelcoat', inset=.08); radar(b, (-1.6, 0, t + 1.97), 1.1)
    b.rail([(3.4, -3.05, 1.5), (-3.5, -3.05, 1.5)], .65); b.rail([(3.4, 3.05, 1.5), (-3.5, 3.05, 1.5)], .65); b.rail([(3.4, -3.05, 1.5), (6.6, -2.4, 1.85), (6.6, 2.4, 1.85), (3.4, 3.05, 1.5)], .65); h.L, h.B = L, B; return h


def covered(b, hull='Hull white'):
    """54 m sailing yacht under a white work cover, mast out."""
    L, B, D, F = 54., 9.6, 2., 2.5; h = Hull(b, L, B, D, F, 3.6, Hull.SAIL, rake=.1, tran=.6, tm=.45, bulwark=.1, colors={'side': hull, 'cap': 'Teak'}, st=30)
    b.loft([[(x + (z + D) * .12, y * w, z) for x, y in ((-4, 0), (-2, .3), (1.5, .42), (3.4, .2), (3.9, 0), (3.4, -.2), (1.5, -.42), (-2, -.3))] for z, w in ((-D * .9, 1), (-D * 1.5, .9), (-D * 2.1, 1.3))], 'Antifoul red', caps=(None, 'Antifoul red')); b.box((-19, 0, -D * .95), (2.2, .3, D * 1.5), 'Antifoul red', top=(1.3, 1.1))
    T = [i / 16 * .9 + .01 for i in range(17)]; rows = []
    for i, t in enumerate(T):
        P, S = h.inside(t, 1, -.02), h.inside(t, -1, -.02); up = (2.6 + .25 * (i % 2)) * min(1, .35 + 3 * t, .25 + 3.2 * (1 - t)); rows.append([P] + [(P[0], P[1] * k, P[2] + up * u) for k, u in ((.93, .55), (.55, .85), (0, 1.), (-.55, .85), (-.93, .55))] + [S])
    b.loft(rows, 'White paint', ring=False); b.add(rows[0], [tuple(range(7))], 'White paint'); b.add(rows[-1], [tuple(range(7))], 'White paint'); b.tube((L * .47, 0, 3.6), (L * .5 + 1.6, 0, 3.9), .14, 'Alloy', 8, .07); return h


def yacht24(b, hull='Hull navy'):
    """24 m motor yacht with a closed top deck."""
    L, B = 24., 6.1; h = Hull(b, L, B, 1.6, 2.1, 3.1, rake=.11, bulwark=.55, colors={'side': hull}, deck='Teak')
    h.window(b, .42, .68, .34, .5); h.window(b, .45, .7, .56, .68); h.ports(b, .58, (.73, .78, .83), .16)
    b.box((-12.5, 0, .38), (1.7, 5.2, .16), 'Teak'); b.box((-12.5, 0, .24), (1.8, 5.3, .16), 'Gelcoat')
    for y in (-2.1, 2.1): [b.box((-11.75 + i * .27, y, .55 + i * .24), (.3, .9, .24), 'Teak') for i in range(4)]
    zd = 1.58; bench(b, -10.9, 0, zd, 3.2, .8); table(b, -9.6, 0, zd, 1., 2.2)
    t = house(b, -7.2, 5.4, 5.0, 1.6, 2.3, hull=h, nose=3.6, frake=1.1, aft=3.6, band=(.36, .84), pillar=2.6, roof=.32)
    for y in (-2.15, 2.15): b.tube((-10.6, y, 1.6), (-10.6, y, t - .2), .05, 'Steel')
    b.slab([(4.3, -1.7), (7.6, -1.1), (8.3, 0), (7.6, 1.1), (4.3, 1.7)], 2.2, 2.95, 'Gelcoat', inset=.3); b.box((6.1, 0, 3.0), (1.7, 2., .14), 'Cushion'); [b.box((7.4, y, 2.97), (.5, .5, .06), 'Glass') for y in (-.5, .5)]
    t2 = house(b, -4.6, 2.7, 4.0, t - .05, 2.05, nose=2.4, frake=1.1, aft=2.8, band=(.4, .86), pillar=2.2, roof=.28)
    P = [(-10.3, y, t) for y in (-2.35, 2.35)]; b.rail([(-4.8, -2.4, t), P[0], P[1], (-4.8, 2.4, t)], .95); bench(b, -9.4, 0, t, 2.8, .7); table(b, -8.3, 0, t, .9, 1.8); b.box((-6.6, 1.6, t + .5), (1.5, .7, 1.), 'Gelcoat')
    b.side([(-3.4, t2), (-1.6, t2), (-2.0, t2 + 1.2), (-3.2, t2 + 1.2)], -.45, .45, 'Gelcoat'); [dome(b, (-2.6, y, t2 + .02), .42) for y in (-1.15, 1.15)]; radar(b, (-2.5, 0, t2 + 1.2), 1.6); b.tube((-3., 0, t2 + 1.2), (-3.3, 0, t2 + 3.), .04, 'Hull white', 5)
    h.bow_rail(b, .58, .7, n=8); b.box((10.6, 0, 2.75), (.7, .5, .3), 'Steel'); h.fenders(b, (.18, .33, .5), .2, .95, 'Hull white' if hull != 'Hull white' else 'Hull navy'); props(b, -9.3, 1.3, 1.6, .5); return h


def yacht45(b, hull='Hull navy'):
    """45 m motor yacht, three decks and a sun deck."""
    L, B = 45., 9.0; h = Hull(b, L, B, 2.7, 3.3, 5.4, rake=.1, bulwark=.95, tran=.9, colors={'side': hull}, st=34)
    h.window(b, .5, .68, .3, .37); h.window(b, .5, .68, .4, .47); h.window(b, .5, .68, .5, .57); h.ports(b, .6, (.61, .65, .69, .73, .77, .81), .2)
    b.box((-23.3, 0, .55), (2.6, 7.6, .2), 'Teak'); b.box((-23.3, 0, .36), (2.7, 7.8, .22), 'Gelcoat'); b.box((-22.52, 0, 1.75), (.06, 3.6, 1.6), 'Glass')
    for y in (-3.2, 3.2): [b.box((-22.3 + i * .3, y, .75 + i * .22), (.32, 1.1, .22), 'Teak') for i in range(8)]
    zd = 2.35; bench(b, -19.6, 0, zd, 4.6, 1.); table(b, -17.9, 0, zd, 1.3, 3.2); [bench(b, -16.6, y, zd, .8, .7, turn=math.pi) for y in (-1.2, 0, 1.2)]
    t = house(b, -14.2, 11.6, 7.4, 2.35, 2.55, hull=h, nose=6.5, frake=.7, aft=6., band=(.3, .84), pillar=4.2, roof=.45, thick=.22)
    for y in (-3.4, 3.4): [b.tube((x, y, 2.35), (x, y, t - .3), .08, 'Steel', 8) for x in (-19.2, -16.2)]
    t2 = house(b, -10.8, 7.4, 6.4, t - .05, 2.35, nose=4.4, frake=.95, aft=5., band=(.34, .84), pillar=3.6, roof=.4, thick=.2)
    P = [(-13.8, -3.55, t), (-19.6, -3.4, t), (-19.6, 3.4, t), (-13.8, 3.55, t)]; b.rail(P, 1., r=.026); table(b, -15.6, 0, t, 2.6, 1.3); [bench(b, -15.6 + k * 1.1, sd * 1.15, t, .8, .55, turn=-sd * math.pi / 2) for k in (-.8, 0, .8) for sd in (1, -1)]
    P, S = [[(x, sd * w, t) for x, w in ((-13.8, 3.55), (-4, 3.6), (4, 3.45), (8.2, 2.7), (10., 1.4))] for sd in (1, -1)]; b.rail(P + S[::-1], .95, r=.024, gap=2)
    b.slab([(9.2, -2.3), (13.6, -1.7), (14.6, 0), (13.6, 1.7), (9.2, 2.3)], 3.4, 4.4, 'Gelcoat', inset=.35); b.box((12.2, 0, 4.47), (2.6, 2.6, .16), 'Cushion')
    # sun deck: screens, pool, seats, hard top on two arches, mast
    house(b, -8.4, 3.2, 5.2, t2 - .02, .95, nose=2.8, frake=.9, roof=None, band=(.55, 1), door=False, pillar=20); b.rail([(-8.4, -2.6, t2), (-15.2, -2.6, t2), (-15.2, 2.6, t2), (-8.4, 2.6, t2)], .95, r=.024)
    b.lathe([(1.15, 0), (1.15, .6), (.95, .62), (.95, .45)], 'Gelcoat', (-.2, 0, t2), seg=18); b.lathe([(.95, .5), (0, .5)], 'Blue lamp', (-.2, 0, t2), seg=18); [bench(b, -12.8, y, t2, .75, 1.9, 0) for y in (-1.5, -.5, .5, 1.5)]; b.box((-6.8, 1.4, t2 + .55), (2.2, .8, 1.1), 'Gelcoat')
    for y in (-2.35, 2.35): b.side([(-7.8, t2), (-5.6, t2), (-4.2, t2 + 2.3), (-6., t2 + 2.3)], y - .14, y + .14, 'Gelcoat'); b.tube((-1.6, y * .9, t2 + .9), (-2.2, y * .9, t2 + 2.35), .06, 'Steel')
    b.slab([(-8., -2.6), (-2.4, -2.45), (-1.2, -1.2), (-1., 0), (-1.2, 1.2), (-2.4, 2.45), (-8., 2.6)], t2 + 2.3, t2 + 2.55, 'Gelcoat', inset=.12); z = t2 + 2.55
    b.side([(-6.2, z), (-4., z), (-4.7, z + 2.2), (-5.7, z + 2.2)], -.55, .55, 'Gelcoat'); b.box((-5.1, 0, z + 1.25), (.5, 3.4, .16), 'Gelcoat'); [dome(b, (-5.1, y, z + 1.33), .55) for y in (-1.45, 1.45)]; radar(b, (-4.4, 0, z + 1.4), 2.2); radar(b, (-5.2, 0, z + 2.2), 1.5); b.tube((-5.4, 0, z + 2.2), (-5.8, 0, z + 5.), .05, 'Hull white', 6)
    h.bow_rail(b, .74, .45, .025, 6); [b.box((18.4, y, 4.25), (1., .55, .5), 'Steel') for y in (-.7, .7)]; [b.box((16.4, y, 4.15), (.7, .7, .1), 'Glass') for y in (-.8, .8)]
    props(b, -17.6, 2., 2.7, .85)
    for sd in (1, -1): b.box((-2, sd * 3.6, -1.75), (2.2, 1.4, .12), 'Antifoul red', (sd * .9, 0, 0))
    return h


def sailing(b, L=30., hull='Hull white', cover='Canvas'):
    """Cruising sloop with standing rigging, a furled front sail and a covered main sail."""
    k = L / 30; B = 6.9 * k ** .75; F = 1.75 * k ** .8; D = 1.05 * k; h = Hull(b, L, B, D, F, F * 1.3, Hull.SAIL, rake=.1, tran=.66, tm=.45, bulwark=.1, colors={'side': hull, 'cap': 'Teak'}, st=30)
    rad = lambda x: x * k ** .6; dk = h.deck_z
    # keel with bulb, rudder
    b.loft([[(x * k + (z + D) * .12, y * k * w, z) for x, y in ((-2.1, 0), (-1.2, .17), (.6, .24), (1.7, .12), (2., 0), (1.7, -.12), (.6, -.24), (-1.2, -.17))] for z, w in ((-D * .9, 1), (-D * 1.8, .9), (-D * 2.75, .95))], 'Antifoul red', caps=(None, 'Antifoul red'))
    b.lathe([(0, -2.7 * k), (.26 * k, -1.8 * k), (.42 * k, .2 * k), (.34 * k, 1.5 * k), (0, 2.3 * k)], 'Antifoul red', (-.25 * k, 0, -D * 2.8), 'x', 12)
    b.box((-10.2 * k, 0, -D * 1.02), (1.05 * k, .13 * k, D * 1.7), 'Antifoul red', top=(1.35, 1.2))
    h.ports(b, .62, (.4, .46, .52, .58, .64, .7), .14 * k ** .5)
    # deck house, cockpit, wheels
    zd = dk(0); house(b, -3.8 * k, 5.6 * k, B * .56, zd - .05, .95 * k ** .5, nose=3.4 * k, frake=1.6, band=(.38, .82), pillar=2.2 * k, roof=.06, aft=0, thick=.08, p=2.1); top = zd + .95 * k ** .5
    b.box((-6.6 * k, 0, zd + .02), (5.2 * k, B * .5, .05), 'Teak')
    for sd in (1, -1): b.box((-6.6 * k, sd * B * .29, zd + .2), (5.4 * k, .22, .42), 'Gelcoat'); b.box((-5.9 * k, sd * B * .21, zd + .25), (3. * k, .55, .4), 'Gelcoat'); b.box((-5.9 * k, sd * B * .21, zd + .48), (2.9 * k, .5, .08), 'Cushion'); b.lathe([(.42, -.02), (.46, 0), (.42, .02)], 'Steel', (-8.2 * k, sd * B * .14, zd + .95), 'x', 14); b.box((-8. * k, sd * B * .14, zd + .5), (.25, .3, .95), 'Gelcoat'); [b.lathe([(.16, 0), (.11, .1), (.13, .24), (.06, .26)], 'Steel', (x * k, sd * B * .3, zd + .41), seg=10) for x in (-4.6, -6.2, -7.6)]
    b.lathe([(B * .27, 0), (B * .26, .35), (B * .2, .62), (0, .75)], cover, (-3.6 * k, 0, top - .1), seg=12)
    for x in (7.5, 9.6): b.box((x * k, 0, dk(x * k) + .05), (.65, .65, .09), 'Glass')
    b.box((13.2 * k, 0, dk(13.2 * k) + .12), (.6 * k, .35 * k, .24), 'Steel')
    # mast, boom and wires
    mx, H = 2.1 * k, 38 * k; r = .19 * k ** .8; m0 = Vector((mx, 0, top - .3)); m1 = Vector((mx - .5 * k, 0, H)); M = lambda u: m0.lerp(m1, u)
    b.tube(m0, M(.75), r, 'Alloy', 10); b.tube(M(.75), m1, r, 'Alloy', 10, r * .55); wire = .016 * k ** .5 + .006
    levels = (.27, .5, .73); reach = (.4, .33, .25)
    for sd in (1, -1):
        ch = Vector((mx - .5 * k, sd * h.half(mx) * .98, dk(mx) + .1)); tips = [M(u) + Vector((-.7 * k * q, sd * B * q, .15)) for u, q in zip(levels, reach)]
        for u, t in zip(levels, tips): b.tube(M(u), t, .06 * k, 'Alloy', 5, .035 * k)
        b.path([ch, *tips, M(.96)], wire, 'Steel', 4)
        for a, u in zip([ch, *tips], (levels[0], levels[1], levels[2], .96)): b.tube(a, M(u), wire * .8, 'Steel', 3)
        b.tube((-L * .47, sd * B * .2, dk(-L * .47)), M(.55) if False else m1, wire, 'Steel', 4)
    bow = Vector((L * .485, 0, dk(L * .485) + .15)); head = M(.93); b.tube(bow, head, wire, 'Steel', 4); b.lathe([(.05, 0), (.16 * k, .06), (.16 * k, .16), (.05, .2)], 'Dark steel', tuple(bow + Vector((-.1, 0, .2))), seg=8)
    b.tube(bow.lerp(head, .025), bow.lerp(head, .5), .13 * k, 'Sail', 7, .1 * k); b.tube(bow.lerp(head, .5), bow.lerp(head, .95), .1 * k, 'Sail', 7, .035 * k)
    g = Vector((mx - .3 * k, 0, top + 1.25 * k ** .5)); e = g + Vector((-12.6 * k, 0, .25 * k)); b.tube(g, e, .15 * k, 'Alloy', 8)
    n = 9; b.loft([[(lerp(g.x, e.x, i / n), .27 * k * w * math.sin(a), lerp(g.z, e.z, i / n) + .12 * k + (.75 - .4 * i / n) * k * (1 + math.cos(a)) / 2) for a in (2 * math.pi * j / 8 for j in range(8))] for i, w in zip(range(n + 1), (.6, 1, 1, .95, .9, .85, .8, .75, .7, .4))], cover, caps=(cover, cover))
    b.tube(e, m1, wire * .6, 'Steel', 3); b.tube(g.lerp(e, .3), (mx - .2 * k, 0, top), .06 * k, 'Alloy', 5); b.tube(g.lerp(e, .75), (-7.4 * k, 0, zd + .3), wire, 'Rope', 3); radar(b, tuple(M(.36) + Vector((.45 * k, 0, 0))), .5)
    P, S = h.edge(.02, .97, 13, -.02, .02); b.rail(P, .7, r=.015, gap=9); b.rail(S, .7, r=.015, gap=9); b.rail([P[0], S[0]], .7, r=.018); b.rail([P[-1], bow, S[-1]], .7, r=.018)
    return h


def ferry(b):
    """35 m passenger catamaran."""
    L, B = 35., 9.6
    for sd in (1, -1):
        with b.at((0, sd * 3.45, 0)): h = Hull(b, L, 2.5, 1.5, 2.1, 2.9, rake=.07, tran=.95, tm=.5, bulwark=.02, colors={'side': 'Hull white', 'bottom': 'Antifoul blue', 'boot': 'Blue'}, deck='Deck grey', st=22); props(b, -15.8, 0, 1.5, .5, False)
    b.box((-1.2, 0, 1.85), (31.5, 8., .9), 'Gelcoat'); b.slab([(-17.4, -4.7), (10.5, -4.7), (15.2, -3.2), (16., 0), (15.2, 3.2), (10.5, 4.7), (-17.4, 4.7)], 2.2, 2.5, 'Gelcoat', 'Deck grey')
    for sd in (1, -1): b.box((-3, sd * 4.72, 2.3), (28.6, .16, .3), 'Rubber'); b.box((-3, sd * 4.5, 3.05), (26, .05, .32), 'Blue')
    t = house(b, -13.4, 11.6, 8.6, 2.5, 2.45, nose=4.5, frake=.9, band=(.4, .84), pillar=1.75, roof=.2, aft=3.6, thick=.2)
    for y in (-3.9, 3.9): b.tube((-16.4, y, 2.5), (-16.4, y, t - .2), .07, 'White paint', 8)
    t2 = house(b, -3., 6.6, 6.2, t - .03, 2.3, nose=3., frake=.8, band=(.42, .86), pillar=1.7, roof=.3, aft=.6, thick=.16)
    b.rail([(-3., -4.1, t), (-16.4, -4.1, t), (-16.4, 4.1, t), (-3., 4.1, t)], 1.05, 'White paint', .03, 2)
    for i in range(6): [b.box((-14.8 + i * 1.7, y, t + .42), (.45, 2.6, .08), 'Blue') or b.box((-15.05 + i * 1.7, y, t + .7), (.07, 2.6, .5), 'Blue') or [b.box((-14.8 + i * 1.7, y + q, t + .2), (.3, .06, .4), 'Dark steel') for q in (-1, 1)] for y in (-1.9, 1.9)]
    b.rail([(9.5, -4.4, 2.5), (14.6, -3.1, 2.5), (15.5, 0, 2.5), (14.6, 3.1, 2.5), (9.5, 4.4, 2.5)], 1.05, 'White paint', .03, 2); b.rail([(-13.4, -4.5, 2.5), (-17.2, -4.5, 2.5), (-17.2, 4.5, 2.5), (-13.4, 4.5, 2.5)], 1.05, 'White paint', .03, 2)
    b.side([(-1.5, t2), (.6, t2), (0, t2 + 1.9), (-1., t2 + 1.9)], -.4, .4, 'Gelcoat'); b.box((-.4, 0, t2 + 1.3), (.3, 3., .12), 'Gelcoat'); radar(b, (0, 0, t2 + 1.9), 1.8); [dome(b, (-.4, y, t2 + 1.36), .32) for y in (-1.3, 1.3)]; b.tube((-.6, 0, t2 + 1.9), (-.8, 0, t2 + 4.2), .04, 'White paint', 5)
    [b.lathe([(.38, -.7), (.42, -.6), (.42, .6), (.38, .7)], 'White paint', (-5.2 - i * 1.7, sd * 3.6, t + .45), 'x', 10) for i in range(2) for sd in (1, -1)]; return h


def tug(b):
    """20 m harbour tug."""
    L, B = 20., 7.4; h = Hull(b, L, B, 2.5, 1.5, 3.3, Hull.WORK, rake=.05, tran=.82, tm=.45, bulwark=.8, colors={'side': 'Hull black', 'boot': 'White paint', 'top': 'Hull black', 'cap': 'Yellow'}, deck='Tank green', st=26)
    for sd in (1, -1):
        b.path([h.skin(.86, t / 14, sd, .12) for t in range(15)], .19, 'Rubber', 7)
        for t in (.16, .27, .38, .49, .6, .7): x, y, z = h.skin(.55, t, sd, .16); b.lathe([(.28, -.13), (.45, -.15), (.5, 0), (.45, .15), (.28, .13), (.28, -.13)], 'Rubber', (x, y, z), 'y', 12); b.tube((x, y, z + .4), h.inside(t, sd, 0), .025, 'Steel', 3)
    b.lathe([(0, -.55), (.55, -.5), (.62, 0), (.55, .5), (0, .55)], 'Rubber', (9.75, 0, 2.9), 'y', 12)
    t = house(b, -2.2, 5.6, 4.7, .9, 2.4, nose=2.2, frake=.12, tum=.02, band=(.52, .8), pillar=1.7, wall='White paint', roof=.2, aft=.3, p=3)
    t2 = house(b, .6, 4.6, 3.6, t, 2.4, nose=1.3, frake=-.25, tum=-.06, band=(.4, .86), pillar=1.1, wall='White paint', roof=.35, aft=.35, p=3)
    b.rail([(.4, -2.3, t), (-2.3, -2.3, t), (-2.3, 2.3, t), (.4, 2.3, t)], 1., 'White paint', .03, 2)
    for y in (-1.5, 1.5): b.lathe([(.42, 0), (.38, 1.7), (.44, 1.75), (.44, 2.), (.34, 2.05)], ['Yellow', 'Hull black', 'Hull black', 'Hull black'], (-1.2, y, t), seg=12)
    b.lathe([(.9, -.85), (.9, -.75), (.42, -.75), (.42, .75), (.9, .75), (.9, .85)], ['Yellow', 'Yellow', 'Rope', 'Yellow', 'Yellow'], (-4.3, 0, 1.65), 'y', 16); b.box((-4.3, 0, 1.0), (1.6, 2.1, .5), 'Yellow'); [b.tube((-6.6, y, .7), (-6.6, y, 1.9), .14, 'Yellow', 8) for y in (-.8, .8)]; b.tube((-6.6, -1.3, 1.75), (-6.6, 1.3, 1.75), .13, 'Yellow', 8)
    b.tube((1.6, 0, t2), (1.2, 0, t2 + 4.2), .11, 'Yellow', 8, .06); b.box((1.4, 0, t2 + 1.9), (.12, 2., .1), 'Yellow'); radar(b, (2.4, 0, t2), 1.7); [b.lathe([(.12, 0), (.14, .12), (.1, .2)], 'Lamp', (3.9, y, t2), seg=8) for y in (-1.2, 1.2)]
    [b.lathe([(.36, -.07), (.42, 0), (.36, .07), (.28, 0), (.36, -.07)], 'Hi-vis orange', (.6, sd * 2.42, 2.3), 'y', 12) for sd in (1, -1)]; props(b, -7.6, 1.6, 2.5, .8); return h
