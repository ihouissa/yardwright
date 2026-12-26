"""Lifts, stands, machines, dock parts, vehicles and people. Origin: middle, on the ground (dock parts: at the deck)."""
import math
from mathutils import Vector

PI = math.pi


def lean_stand(b, pad, out, ground, lean=.36):
    """Boat stand: a three-leg base and a post that leans in to the hull, with a screw and a pad flat on the hull. pad: the point on the hull. out: direction away from the hull there."""
    pad, out = Vector(pad), Vector(out).normalized(); flat = Vector((out.x, out.y, 0)); flat = flat.normalized() if flat.length > .01 else Vector((0, 1, 0)); side = flat.cross(Vector((0, 0, 1))); h = pad.z - ground; tip = pad + out * .07
    foot = Vector((pad.x, pad.y, ground)) + flat * (h * math.tan(lean) + .05); P = lambda u: foot.lerp(tip, u); r = min(.62, .22 + h * .2); L = [foot + flat * r * .9, foot - flat * r * .5 + side * r * .8, foot - flat * r * .5 - side * r * .8]
    for p in L: b.tube(p + Vector((0, 0, .03)), P(.6), .03, 'Yellow', 6); b.box((p.x, p.y, ground + .015), (.15, .15, .03), 'Yellow')
    M = [p.lerp(P(.6), .3) for p in L]; b.path(M, .02, 'Yellow', 5, True)
    b.tube(P(.42), P(.72), .045, 'Yellow', 8); b.tube(P(.66), P(.98), .024, 'Steel', 6); a = P(.74); b.tube(a + side * .17, a - side * .17, .014, 'Steel', 4); b.box(tip - out * .035, (.3, .3, .06), 'Timber', out.to_track_quat('Z', 'Y').to_euler())


def stand(b, h=1.7): lean_stand(b, (0, 0, h), (0, .72, -.7), 0)


def blocks(b, h=1.2):
    n = max(1, round(h / .2)); d = h / n
    for i in range(n): [b.box((q, 0, d * (i + .5)) if i % 2 == 0 else (0, q, d * (i + .5)), (.22, 1.2, d * .97) if i % 2 == 0 else (1.2, .22, d * .97), 'Timber') for q in (-.42, 0, .42)]


def cradle(b, L=12., W=4.2):
    """Steel cradle on wheels for the slipway."""
    for sd in (1, -1):
        y = sd * W / 2; b.box((0, y, .72), (L, .26, .1), 'Blue'); b.box((0, y, .5), (L, .1, .4), 'Blue'); b.box((0, y, .28), (L, .26, .08), 'Blue')
        for i in range(5): x = -L / 2 + .7 + i * (L - 1.4) / 4; b.lathe([(.24, -.14), (.3, -.14), (.3, -.1), (.24, -.1), (.24, .1)], 'Dark steel', (x, y, .28), 'y', 14)
        for x in (-L * .36, 0, L * .36): b.box((x, sd * (W / 2 - .05), 1.75), (.22, .22, 2.2), 'Blue'); b.tube((x - 1.1, y, .75), (x, y, 2.3), .06, 'Blue', 6); b.box((x, sd * (W / 2 - .3), 2.75), (1., .14, .5), 'Timber', (sd * -.45, 0, 0)); b.tube((x, y * .98, 2.6), (x, sd * (W / 2 - .28), 2.7), .06, 'Steel', 6)
    for i in range(5): x = -L / 2 + .7 + i * (L - 1.4) / 4; b.box((x, 0, .66), (.24, W, .24), 'Blue'); b.box((x, 0, .98), (.3, 1.3, .38), 'Timber')
    b.tube((L / 2, -W / 2, .6), (L / 2 + 1.6, 0, .6), .07, 'Blue', 6); b.tube((L / 2, W / 2, .6), (L / 2 + 1.6, 0, .6), .07, 'Blue', 6)


def forklift(b, s=1., mast=2.2, forks=1.15, color='Yellow', lift=.12):
    with b.at(scale=(s, s, s)):
        b.side([(-1.25, .35), (-1.35, .9), (-1.15, 1.15), (-.45, 1.12), (-.4, .72), (.35, .72), (.42, 1.05), (.7, 1.05), (.85, .35)], -.52, .52, color); b.side([(-1.38, .3), (-1.5, .75), (-1.38, 1.), (-1.1, 1.), (-1.1, .3)], -.54, .54, 'Dark steel')
        for y in (-.5, .5): b.wheel((.55, y, .34), .34, .25, 'White paint', 16); b.wheel((-.92, y * .94, .27), .27, .2, 'White paint', 14); b.path([(-1.05, y * .92, 1.1), (-.85, y * .92, 2.12), (.35, y * .92, 2.12), (.62, y * .92, 1.05)], .035, 'Dark steel', 5)
        for i in range(6): b.box((-.8 + i * .22, 0, 2.13), (.05, .95, .04), 'Dark steel')
        b.box((-.42, 0, 1.2), (.5, .48, .13), 'Rubber'); b.box((-.68, 0, 1.45), (.12, .46, .5), 'Rubber', (0, -.15, 0)); b.tube((.5, 0, 1.), (.25, 0, 1.35), .025, 'Dark steel'); b.lathe([(.15, -.012), (.17, 0), (.15, .012)], 'Rubber', (.23, 0, 1.38), 'x', 12); b.lathe([(.07, 0), (.07, .1)], 'Orange', (-.8, .3, 2.15), seg=8)
        m = mast / s
        for y in (-.36, .36): b.box((.98, y, m / 2 + .1), (.13, .1, m), 'Dark steel'); b.box((1.06, y * .82, m / 2 + .16), (.1, .08, m), 'Steel')
        for z in (.25, m * .55, m + .06): b.box((.98, 0, z), (.1, .74, .1), 'Dark steel')
        b.tube((1., 0, .2), (1., 0, m * .9), .045, 'Steel', 8); z = lift / s
        b.box((1.16, 0, z + .45), (.07, .95, .1), 'Dark steel'); b.box((1.16, 0, z + .12), (.07, .95, .1), 'Dark steel'); f = forks / s
        for y in (-.27, .27): b.box((1.22, y, z + .3), (.05, .12, .62), 'Dark steel'); b.box((1.2 + f / 2, y, z + .01), (f, .12, .045), 'Dark steel', top=(.99, 1))
        for q in range(5): y = -.4 + q * .2; b.tube((1.18, y, z + .5), (1.18, y, z + 1.05), .015, 'Dark steel', 4)
        b.tube((1.18, -.4, z + 1.05), (1.18, .4, z + 1.05), .02, 'Dark steel', 4)


def scissor(b, h=4.6):
    b.box((0, 0, .5), (2.3, 1.1, .42), 'Orange'); b.box((0, 0, .27), (1.6, 1., .1), 'Dark steel'); [b.wheel((x, y, .23), .23, .2, 'White paint', 14) for x in (-.8, .8) for y in (-.48, .48)]
    n = 4; dz = (h - .8) / n
    for i in range(n):
        z = .75 + i * dz
        for y in (-.42, .42): b.tube((-.95, y, z), (.95, y * .86, z + dz), .045, 'Orange', 5); b.tube((.95, y, z), (-.95, y * .86, z + dz), .045, 'Orange', 5)
        [b.tube((x, -.42, z), (x, .42, z), .03, 'Steel', 5) for x in (-.95, .95)]
    b.tube((-.3, 0, .8), (.35, 0, .8 + dz * 1.6), .06, 'Steel', 8); b.box((.1, 0, h), (2.6, 1.15, .13), 'Orange'); P = [(-1.18, -.54, h + .06), (1.38, -.54, h + .06), (1.38, .54, h + .06), (-1.18, .54, h + .06)]; b.rail(P, 1.05, 'Orange', .022, 1, .9, True); b.box((1.2, -.45, h + .95), (.25, .25, .3), 'Dark steel')


def boom(b, reach=9., up=.95):
    b.box((0, 0, .72), (2.9, 1.5, .5), 'Blue'); [b.wheel((x, y, .46), .46, .36, 'White paint', 16) for x in (-1.05, 1.05) for y in (-.98, .98)]; [b.box((x, 0, .5), (.3, 1.8, .25), 'Dark steel') for x in (-1.05, 1.05)]
    b.lathe([(.55, 0), (.55, .18)], 'Dark steel', (0, 0, .97), seg=16); b.box((-.55, 0, 1.55), (2.4, 1.6, .75), 'Blue', top=(.94, .92)); b.box((-1.72, 0, 1.55), (.5, 1.5, .85), 'Dark steel'); b.text('BOOM', (-.4, -.79, 1.55), .4, 'White paint')
    a, d = Vector((-.9, 0, 2.05)), Vector((math.cos(up), 0, math.sin(up))); B = lambda q: a + d * q
    for q0, q1, w in ((0, reach * .55, .36), (reach * .5, reach * .82, .28), (reach * .78, reach, .2)): m = B((q0 + q1) / 2); b.box(tuple(m), (q1 - q0, w, w), 'Blue' if w > .3 else 'White paint', (0, -up, 0))
    b.tube((.35, 0, 1.75), B(reach * .3), .08, 'Steel', 8); e = B(reach); b.box((e.x + .3, 0, e.z - .1), (.7, .15, .15), 'Blue'); x, z = e.x + 1.05, e.z - .35; b.box((x, 0, z), (.8, 1.8, .07), 'Dark steel')
    b.rail([(x - .4, -.9, z), (x + .4, -.9, z), (x + .4, .9, z), (x - .4, .9, z)], 1.1, 'Blue', .024, 1, .9, True); b.box((x - .3, 0, z + .95), (.2, .55, .28), 'Dark steel')


def scaffold(b, bays=3, levels=3, lx=2.4, w=1.25, lh=2.):
    for i in range(bays + 1):
        for y in (0, w): b.tube((i * lx, y, .05), (i * lx, y, levels * lh + 1.05), .026, 'Alloy', 6); b.box((i * lx, y, .025), (.16, .16, .03), 'Dark steel')
        for k in range(levels + 1): b.tube((i * lx, -.1, .25 + k * lh if k == 0 else k * lh), (i * lx, w + .1, .25 + k * lh if k == 0 else k * lh), .024, 'Alloy', 5)
    X = bays * lx
    for k in range(1, levels + 1):
        for y in (0, w): [b.tube((-.1, y, k * lh + q), (X + .1, y, k * lh + q), .024, 'Alloy', 5) for q in ((0, .5, 1.) if y == 0 or k == levels else (0,))]
        for i in range(bays): [b.box((i * lx + lx / 2, .13 + j * .245, k * lh + .055), (lx - .05, .225, .045), 'Timber') for j in range(5)]
        b.box((X / 2, 0, k * lh + .15), (X, .03, .16), 'Timber')
    for k in range(levels): i = k % bays; b.tube((i * lx, 0, k * lh + .2), ((i + 1) * lx, 0, (k + 1) * lh), .022, 'Alloy', 5); b.ladder((X - lx + .5, w * .6, k * lh + .1), (X - .5, w * .6, (k + 1) * lh + .7), 'Alloy')


def container(b, color='Blue'):
    L, W, H = 6.06, 2.44, 2.59
    def zig(n, l, d=.035):
        p = []; g = l / n
        for i in range(n): x = -l / 2 + i * g; p += [(x, 0), (x + g * .35, 0), (x + g * .5, -d), (x + g * .85, -d)]
        return p + [(l / 2, 0)]
    for sd in (1, -1): b.loft([[(x, sd * (W / 2 - .02 + d), z) for x, d in zig(18, L - .3)] for z in (.16, H - .1)], color, ring=False)
    b.loft([[(-L / 2 + .02 - d, y, z) for y, d in zig(7, W - .3)] for z in (.16, H - .1)], color, ring=False); b.loft([[(x, y, H - .02 + d * .6) for x, d in zig(18, L - .2)] for y in (-W / 2 + .06, W / 2 - .06)], color, ring=False)
    for x in (-L / 2 + .08, L / 2 - .08):
        for y in (-W / 2 + .08, W / 2 - .08): b.box((x, y, H / 2), (.16, .16, H), color); [b.box((x, y, z), (.19, .17, .13), 'Dark steel') for z in (.065, H - .065)]
        [b.box((x, 0, z), (.12, W - .2, .13), color) for z in (.09, H - .07)]
    for y in (-W / 2 + .05, W / 2 - .05): [b.box((0, y, z), (L - .2, .09, .13), color) for z in (.09, H - .07)]
    for y in (-.56, .56): b.box((L / 2 - .05, y, H / 2), (.06, 1.09, H - .3), color); [b.tube((L / 2 + .02, y + q, .15), (L / 2 + .02, y + q, H - .15), .018, 'Steel', 5) for q in (-.28, .28)]; [b.box((L / 2 + .03, y + q, 1.05), (.03, .3, .05), 'Steel') for q in (-.18, .18)]


def tank(b, r=1.7, h=2.7):
    p = [(r, 0)]
    for i in range(6): z = h * .92 / 6; p += [(r, z * i + z * .7), (r * .975, z * i + z * .8), (r * .975, z * i + z * .95), (r, z * (i + 1))]
    b.lathe(p + [(r * .9, h), (r * .3, h * 1.12), (r * .3, h * 1.16), (0, h * 1.17)], 'Tank green', seg=28); b.tube((r * .95, 0, .25), (r + .35, 0, .25), .05, 'Steel', 8); b.box((r + .3, 0, .33), (.08, .2, .04), 'Red'); b.tube((r * 1.02, .4, .1), (r * 1.02, .4, h), .04, 'White paint', 6)


def bollard(b): b.lathe([(.3, 0), (.3, .05), (.17, .09), (.15, .38), (.27, .47), (.28, .56), (.2, .62), (0, .64)], 'Dark steel', seg=16); [b.lathe([(.03, .05), (.03, .08)], 'Steel', (.24 * math.cos(a), .24 * math.sin(a), 0), seg=6) for a in (0, PI / 2, PI, 3 * PI / 2)]


def post(b, r=.36, up=3.4, down=6.):
    """Dock post with a white cone."""
    b.lathe([(r, -down), (r, up), (r * 1.06, up), (r * 1.06, up + .06), (.05, up + .5), (0, up + .5)], ['Pile', 'White paint', 'White paint', 'White paint', 'White paint'], seg=16); b.lathe([(r * 1.35, -.18), (r * 1.35, .18)], 'Dark steel', seg=16); b.lathe([(r + .005, up - .9), (r + .005, up - .6)], 'Silver tape', seg=16)


def dock_ladder(b, h=2.6):
    b.ladder((0, 0, -h), (0, 0, .15), 'Yellow'); [b.path([(0, y, .1), (.02, y, .95), (-.35, y, .95), (-.6, y, 0)], .025, 'Yellow', 5) for y in (-.21, .21)]


def power(b): b.box((0, 0, .05), (.5, .5, .1), 'Concrete light'); b.box((0, 0, .65), (.3, .34, 1.1), 'White paint', top=(.9, .9)); b.box((0, 0, 1.24), (.28, .32, .1), 'Blue lamp'); b.box((0, 0, 1.32), (.34, .38, .06), 'Dark steel'); [b.box((sd * .15, y, .85), (.04, .1, .13), 'Blue') for sd in (1, -1) for y in (-.08, .08)]; b.lathe([(.16, -.05), (.2, -.05), (.2, .05), (.16, .05)], 'Yellow', (.16, 0, .45), 'x', 12)


def car(b, kind='hatch', color='Red'):
    """Car, van or ute: a body from cross sections, a glass top, wheel arches, lights."""
    k = {'hatch': (4.2, 1.78, [(-2.1, .55), (-2.05, .92), (-1.5, .98), (.75, .95), (1.65, .83), (2.02, .68), (2.1, .5)], (-1.95, .98, .5, 1.46), .33),
         'van': (5.3, 1.98, [(-2.65, .6), (-2.62, 1.12), (-1.5, 1.15), (1.6, 1.12), (2.3, .98), (2.58, .75), (2.65, .5)], (-2.6, 1.9, 1.15, 2.25), .35),
         'ute': (5.3, 1.88, [(-2.65, .65), (-2.62, 1.02), (-1., 1.05), (1.3, 1.05), (2.2, 1.), (2.58, .85), (2.65, .55)], (-.75, 1.45, .7, 1.82), .39)}[kind]
    L, W, top, (ga, gf, gt, gz), r = k; w = W / 2
    b.loft([[(x, y * w * (1 - .06 * abs(x / (L / 2)) ** 4), z) for y, z in ((-.88, .28), (-1, .42), (-1, h * .75), (-.95, h), (.95, h), (1, h * .75), (1, .42), (.88, .28))] for x, h in top], color, caps=(color, color))
    base = next(h for x, h in top if x >= -1.6)
    side = [(ga, base - .03), (ga + (.1 if kind != 'van' else .03), gz - .08), (ga + .35, gz), (gt, gz), (gf, base - .03)]; glass = 'Glass'
    rows = [[(x, y * (w * (.93 if z < gz - .3 else .8)), z) for x, z in side] for y in (-1, 1)]; b.loft(rows, lambda q, i: color if i in (1, 2) or (kind == 'van' and i == 0) else glass, caps=(glass, glass))
    for sd in (1, -1):
        y = sd * w * .885
        if kind == 'van': b.side([(ga + .03, base), (ga + .08, gz - .1), (.55, gz - .1), (.55, base)], y - sd * .06, y + sd * .035, color)
        for x in ((-.35,) if kind == 'hatch' else (.35,) if kind == 'ute' else (.6,)): b.tube((x, y + sd * .03, base), (x - .03, sd * w * .82, gz - .05), .04, color, 4)
        b.box((gf - .45, sd * (w + .08), base + .08), (.12, .2, .14), color); [b.box((x, sd * w, .62), (.012, .02, .62), 'Dark steel') for x in ((-.95, .1, 1.05) if kind == 'hatch' else (.1, 1.2))]
        b.box((L / 2 - .1, sd * w * .72, .68 if kind == 'hatch' else .82), (.16, .36, .14), 'Lamp'); b.box((-L / 2 + .02, sd * w * .82, .82), (.08, .18, .24), 'Red')
        for x in (-L * .3, L * .31): b.lathe([(r * 1.2, 0), (r * 1.2, sd * .012)], 'Rubber', (x, sd * w * .985, r), 'y', 18); b.wheel((x, sd * (w - .08), r), r, .22, 'Alloy', 16)
    b.box((L / 2 - .03, 0, .42), (.14, W * .84, .2), 'Dark steel'); b.box((-L / 2 + .02, 0, .42), (.14, W * .84, .2), 'Dark steel'); b.box((L / 2 + .045, 0, .43), (.01, .4, .11), 'White paint')
    if kind == 'ute': b.box((-1.72, 0, 1.055), (1.72, W * .8, .02), 'Rubber'); b.box((-1.72, w * .86, 1.12), (1.8, .08, .14), color); b.box((-1.72, -w * .86, 1.12), (1.8, .08, .14), color); b.box((-2.6, 0, 1.05), (.08, W * .86, .26), color); b.path([(-.85, -w * .7, 1.1), (-.85, -w * .7, 1.8), (-.85, w * .7, 1.8), (-.85, w * .7, 1.1)], .035, 'Dark steel'); b.box((-1.7, .2, 1.22), (.9, .6, .3), 'Timber')
    if kind == 'van': [b.box((x, 0, gz + .06), (.05, W * .75, .05), 'Alloy') for x in (-1.9, -.6, .6)]; [b.tube((-2.2, y, gz + .1), (.9, y, gz + .1), .03, 'Alloy', 5) for y in (-.35, .05)]


def person(b, pose='stand', vest='Hi-vis', hat='White paint'):
    a = .32 if pose == 'walk' else .06
    for sd in (1, -1):
        hip, knee, foot = (0, sd * .1, .9), (sd * a * .55 + .03, sd * .105, .48), (sd * a - (.08 if pose == 'walk' and sd < 0 else 0), sd * .11, .08)
        b.tube(hip, knee, .088, 'Workwear', 7, .065); b.tube(knee, foot, .065, 'Workwear', 7, .05); b.box((foot[0] + .05, foot[1], .045), (.28, .1, .09), 'Rubber')
        sh = (0, sd * .2, 1.42)
        if pose == 'work': el, hn = (.2, sd * .24, 1.25), (.45, sd * .14, 1.36)
        else: el, hn = (-sd * a * .5, sd * .25, 1.14), (-sd * a * .8 + .06, sd * .24, .9)
        b.tube(sh, el, .055, 'Workwear', 6, .045); b.tube(el, hn, .045, 'Workwear', 6, .035); b.lathe([(0, -.05), (.042, 0), (0, .05)], 'Skin', hn, seg=6)
    ring = lambda z, x, y: [(x * math.cos(t), y * math.sin(t), z) for t in (2 * PI * i / 10 for i in range(10))]
    b.loft([ring(.86, .11, .165), ring(1.02, .115, .17), ring(1.07, .118, .175), ring(1.2, .125, .19), ring(1.25, .126, .195), ring(1.42, .115, .21), ring(1.5, .06, .1)], ['Workwear', 'Silver tape', vest, 'Silver tape', vest, vest], caps=('Workwear', vest))
    b.tube((0, 0, 1.48), (.01, 0, 1.58), .05, 'Skin', 7); b.lathe([(0, 1.53), (.075, 1.57), (.092, 1.65), (.085, 1.73), (0, 1.77)], 'Skin', (.015, 0, 0), seg=10); b.lathe([(.13, 1.69), (.105, 1.7), (.1, 1.77), (.06, 1.82), (0, 1.835)], hat, (.02, 0, 0), seg=12)


def stands(b, mesh, L, B, D, keels=(0,), sail=False, lift=1.):
    """Keel blocks and leaning stands that fit one type of boat. mesh: the boat. The ground is at the lowest keel minus lift. Returns the height of the ground."""
    from mathutils.bvhtree import BVHTree
    tree = BVHTree.FromPolygons([v.co for v in mesh.vertices], [p.vertices[:] for p in mesh.polygons]); low = [tree.ray_cast(Vector((0, y + .09, -30)), Vector((0, 0, 1)))[0].z for y in keels]; g = min(low) - lift; n = max(3, round(L / 5.5))
    for i in range(n):
        x = L * (-.33 + .56 * i / (n - 1))
        for sd in (1, -1):
            hit, nn, _, _ = tree.ray_cast(Vector((x, sd * B, -D * .4)), Vector((0, -sd, 0)))
            if hit: lean_stand(b, hit, nn if nn.y * sd > 0 else -nn, g)
        for y in keels:
            q = tree.ray_cast(Vector((x, y + .09, -30)), Vector((0, 0, 1)))[0]
            if q and (not sail or q.z < g + lift + .15):
                with b.at((x, y, g)): blocks(b, q.z - g)
    if sail:
        for x in (-.02 * L, .02 * L):
            q = tree.ray_cast(Vector((x, .09, -30)), Vector((0, 0, 1)))[0]
            with b.at((x, 0, g)): blocks(b, q.z - g)
    return g


def shelter(b, L=15.6, W=4.4, H=2.9):
    """Portable yard building."""
    b.box((0, 0, H / 2 + .12), (L, W, H - .24), 'White paint'); b.box((0, 0, .12), (L - .3, W - .3, .24), 'Dark steel'); b.box((0, 0, H + .03), (L + .25, W + .25, .1), 'Hull grey')
    n = round(L / 2.6)
    for i in range(n):
        x = -L / 2 + (i + .5) * L / n
        if i % 3 == 1: b.box((x, W / 2 + .02, 1.2), (.95, .06, 2.05), 'Boot stripe'); b.box((x, W / 2 + .5, .12), (1.3, 1., .2), 'Dark steel')
        else: b.box((x, W / 2 + .02, 1.65), (1.5, .05, .95), 'Glass'); b.box((x, W / 2 + .03, 1.14), (1.6, .1, .06), 'Alloy')
        b.box((x, -W / 2 - .02, 1.65), (1.5, .05, .95), 'Glass')


def boat_scaffold(b, L, W, levels=2):
    """Work decks along both sides of a boat, with a deck across the end. W: the clear width."""
    bays = max(2, round(L / 2.4)); X = bays * 2.4
    with b.at((-X / 2, W / 2, 0)): scaffold(b, bays, levels)
    with b.at((X / 2, -W / 2, 0), (0, 0, PI)): scaffold(b, bays, levels)


def tree(b):
    """Street tree, 7 m."""
    b.tube((0, 0, 0), (.1, .05, 3.2), .17, 'Bark', 7, .1); b.tube((.1, .05, 2.4), (1., .3, 4.2), .08, 'Bark', 5, .04); b.tube((.1, .05, 2.6), (-.9, -.4, 4.1), .08, 'Bark', 5, .04)
    for x, y, z, r in ((0, 0, 5.3, 1.75), (1.05, .4, 4.5, 1.25), (-.95, -.5, 4.4, 1.3), (.1, 1., 4.3, 1.15), (.2, -1.1, 4.9, 1.1)):
        b.lathe([(0, z - r * .8)] + [(r * math.sin(a) * (1 + .1 * math.sin(k * 5 + x * 9)), z - r * .8 * math.cos(a)) for k, a in enumerate(PI * i / 6 for i in range(1, 6))] + [(0, z + r * .8)], 'Leaves', (x, y, 0), seg=9)


def rack(b, w=3., d=7.4, levels=5, h=3.05):
    """One bay of the boat racks. x = in, from the middle aisle to the wall."""
    for x in (-d / 2, 0, d / 2):
        for y in (-w / 2, w / 2): b.box((x, y, levels * h / 2 + .4), (.2, .16, levels * h + .8), 'Alloy')
    for k in range(levels):
        z = k * h + .1
        for x in (-d / 2 + .12, 0, d / 2 - .12): b.box((x, 0, z), (.12, w - .1, .2), 'Alloy')
        for y in (-.55, .55): b.box((0, y, z + .16), (d, .2, .12), 'Rack timber')
    for k in range(levels): b.tube((-d / 2, w / 2, k * h + .3), (d / 2, w / 2, (k + 1) * h), .03, 'Alloy', 4)


def pump(b): b.box((0, 0, .06), (.7, .9, .12), 'Concrete light'); b.box((0, 0, .85), (.45, .7, 1.5), 'White paint'); b.box((.23, 0, 1.25), (.02, .5, .35), 'Boot stripe'); b.box((0, 0, 1.68), (.5, .76, .18), 'Red'); [b.path([(.1, sd * .38, 1.2), (.12, sd * .5, .7), (.12, sd * .46, .35), (.1, sd * .4, .9)], .025, 'Rubber', 5) or b.box((.1, sd * .4, 1.2), (.08, .06, .25), 'Dark steel') for sd in (1, -1)]


def fender(b): b.box((0, -.2, -.95), (.4, .32, 1.9), 'Rubber'); [b.box((0, -.22, z), (.5, .3, .08), 'Dark steel') for z in (-.1, -1.8)]
