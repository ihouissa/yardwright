"""Harbour Yard: a made-up yard for the demo. The layout is invented; it is not a copy of a real place, and no map or height data was used.
Build: blender -b -t 2 --python harbour.py -- "What changed" [--draft]      YARD_OUT=folder writes the model somewhere else.
Places are written as (x, y): x metres to the east, y metres to the south of the north-west corner. The boats keep the numbers that the demo data uses (demo.js)."""
import bpy, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
bpy.ops.wm.read_factory_settings(use_empty=True)
import kit, gear, hoist, stock

random.seed(7)
PI = math.pi; NORTH, EAST, SOUTH, WEST = PI / 2, 0, -PI / 2, PI
LAND, TIDE, DOCK, PIER_TOP = 3., -.9, .85, 2.85 # heights: ground, water now, floating docks above the water, fixed piers
P = lambda x, y: (x, -y)
MATS = {}


def mat(name, colour, rough=.6, metal=0.):
    if name not in MATS: kit.PALETTE.setdefault(name, (colour, rough, metal, 0)); MATS[name] = kit.mat(name)
    return MATS[name]


CONCRETE, ASPHALT, WATER, PIER = mat('Concrete', 'bcbab2', .9), mat('Asphalt', '6b6e71', .95), mat('Water', '1d6f78', .12), mat('Pier', 'a9a59b', .9)
WALL, DARK, ROOF, ROOF2, GLASS = mat('White cladding', 'e6e7e3'), mat('Shed dark', '4a4f54', .5, .2), mat('Roof light', 'd5d9d9', .5, .2), mat('Roof blue grey', '7b8c86', .5, .2), mat('Glass', '1c2a33', .12, .1)
STEEL, PILE, GRASS, LINE, SKYLIGHT, BRICK, KERB = mat('Steel', '8d9599', .4, .6), mat('Pile', '3f4346', .8), mat('Grass', '7b9b56', .95), mat('Line paint', 'dfe0da', .8), mat('Skylight', 'cbd3cf', .4), mat('Brick', '9c5f49', .9), mat('Kerb', '8f8d86', .9)


def mesh(name, verts, faces, mats, where, index=None):
    d = bpy.data.meshes.new(name); d.from_pydata(verts, [], faces); [d.materials.append(m) for m in (mats if isinstance(mats, list) else [mats])]
    if index: d.polygons.foreach_set('material_index', index)
    import bmesh
    b = bmesh.new(); b.from_mesh(d); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(d); b.free()
    o = bpy.data.objects.new(name, d); stock.coll(where).objects.link(o); return o


def prism(name, outline, z0, z1, m, where, top=None):
    n = len(outline); return mesh(name, [(*P(*p), z) for z in (z0, z1) for p in outline], [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)], [m, top or m], where, [0, 1] + [0] * n)


def rect(x0, y0, x1, y1): return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def panel(name, a, b, u0, u1, z0, z1, d0, d1, m, where='Buildings'):
    """A flat piece on the wall from a to b, d0 to d1 metres outside it. Walk round a building clockwise: north, east, south, west wall."""
    L = math.dist(a, b); tx, ty = (b[0] - a[0]) / L, (b[1] - a[1]) / L; nx, ny = ty, -tx
    q = lambda u, d: (a[0] + (b[0] - a[0]) * u + nx * d, a[1] + (b[1] - a[1]) * u + ny * d); return prism(name, [q(u0, d0), q(u1, d0), q(u1, d1), q(u0, d1)], z0, z1, m, where)


def door(a, b, u0, u1, h, opened=False):
    """A big folding door with its frame and track. Open: the leaves hang under the track."""
    w = .4 / math.dist(a, b); [panel('Door frame', a, b, p, q, LAND, LAND + h + .4, 0, .3, DARK) for p, q in ((u0 - w, u0), (u1, u1 + w))]; panel('Door track', a, b, u0 - w, u1 + w, LAND + h, LAND + h + .6, 0, .45, DARK)
    if opened: [panel('Door leaf', a, b, u0, u1, LAND + h - 2.2 + i * .55, LAND + h - 1.75 + i * .55, -.1, .18, STEEL) for i in range(4)]; return
    panel('Door leaf', a, b, u0, u1, LAND, LAND + h, 0, .12, STEEL); [panel('Door line', a, b, u0, u1, LAND + h * i / 8, LAND + h * i / 8 + .1, 0, .2, DARK) for i in range(1, 8)]


def shed(name, x0, y0, x1, y1, eave, ridge, bays, gate, wall, roof, along='x'):
    """A hall with gable roofs side by side. gate: (wall number, from, to, height, opened), walls 0 to 3 = north, east, south, west."""
    c = rect(x0, y0, x1, y1); side = [(c[i], c[(i + 1) % 4]) for i in range(4)]
    for i, (a, b) in enumerate(side):
        g = gate if gate[0] == i else None
        for u0, u1, z0 in ([(0, g[1], LAND), (g[2], 1, LAND), (g[1], g[2], LAND + g[3])] if g else [(0, 1, LAND)]): panel('Shed wall', a, b, u0, u1, z0, eave, -.4, 0, wall)
        if g: door(a, b, *g[1:])
        n = round(math.dist(a, b) / 3); [panel('Rib', a, b, k / n - .0015, k / n + .0015, LAND, eave, 0, .12, DARK) for k in range(1, n) if not g or not g[1] - .01 < k / n < g[2] + .01]; panel('Gutter', a, b, 0, 1, eave - .35, eave, 0, .3, STEEL)
    for i in range(bays): # the ridges run along x or y
        t0, t1 = i / bays, (i + 1) / bays; e = .6
        if along == 'x': ya, yb = y0 + (y1 - y0) * t0, y0 + (y1 - y0) * t1; q = lambda u, v: P(x0 - e + (x1 - x0 + 2 * e) * u, ya + (yb - ya) * v)
        else: xa, xb = x0 + (x1 - x0) * t0, x0 + (x1 - x0) * t1; q = lambda u, v: P(xa + (xb - xa) * v, y0 - e + (y1 - y0 + 2 * e) * u)
        mesh(f'Shed roof {name} {i + 1}', [(*q(0, 0), eave), (*q(1, 0), eave), (*q(1, .5), ridge), (*q(0, .5), ridge), (*q(1, 1), eave), (*q(0, 1), eave)], [(0, 1, 2, 3), (3, 2, 4, 5), (0, 3, 5), (1, 4, 2)], [roof, wall], 'Buildings', [0, 0, 1, 1])
        for k in range(5):
            for v0, v1 in ((.12, .4), (.6, .88)): z = lambda v: eave + (ridge - eave) * (1 - abs(v - .5) * 2) + .06; u = .1 + k * .18; mesh('Roof vent', [(*q(u, v0), z(v0)), (*q(u + .05, v0), z(v0)), (*q(u + .05, v1), z(v1)), (*q(u, v1), z(v1))], [(0, 1, 2, 3)], SKYLIGHT, 'Buildings')


# ---- Ground, water and quays
LAND_SHAPE = [(0, 0), (420, 0), (420, 330), (345, 330), (345, 170), (44, 170), (44, 128), (28, 128), (28, 170), (0, 170)]
prism('Water', rect(-25, 165, 420, 352), -6, TIDE, WATER, 'Ground'); prism('Yard hardstand', LAND_SHAPE, -6, LAND, PILE, 'Ground', CONCRETE)
prism('North car park', rect(100, 4, 144, 36), LAND - .5, LAND + .06, ASPHALT, 'Ground'); prism('Road', rect(345, 60, 420, 184), LAND - .5, LAND + .05, ASPHALT, 'Ground'); prism('Grass strip', rect(0, 0, 98, 7), LAND - .5, LAND + .12, GRASS, 'Ground')
SLOPE = 5.9 / 64; low = lambda y: 2.9 - (y - 128) * SLOPE # the slipway goes down into the water
mesh('Slipway floor', [(*P(x, y), z) for x, y, z in ((28, 128, low(128)), (44, 128, low(128)), (44, 192, low(192)), (28, 192, low(192)), (28, 128, -6), (44, 128, -6), (44, 192, -6), (28, 192, -6))], [(0, 1, 2, 3), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], CONCRETE, 'Ground')
for x in (33.2, 38.8): mesh('Slipway rail', [(*P(a, y), low(y) + z) for y in (128, 192) for a, z in ((x - .1, 0), (x + .1, 0), (x + .1, .2), (x - .1, .2))], [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], DARK, 'Ground')
for x in (115, 132):
    prism(f'Fixed pier {x}', rect(x - 1.7, 169.5, x + 1.7, 224), PIER_TOP - 1.2, PIER_TOP, PIER, 'Piers'); b = kit.Part()
    for i in range(8): b.lathe([(.45, -6), (.45, PIER_TOP - 1.2)], 'Pile', (*P(x, 174 + i * 7), 0), seg=10)
    o = bpy.data.objects.new('Pile', b.mesh('Pile')); stock.coll('Piers').objects.link(o); out = 1.5 if x > 120 else -1.5
    b = kit.Part(); b.rail([(*P(x + out, 171), PIER_TOP), (*P(x + out, 223.5), PIER_TOP)], 1.05, 'Alloy', .03, 1, 2.4); o = bpy.data.objects.new('Lift pier rail', b.mesh('Lift pier rail')); stock.coll('Quay parts').objects.link(o)


def along(a, b, step, name, z, back=0., turn=0.):
    a, b = Vector(P(*a)), Vector(P(*b)); n = max(1, round((b - a).length / step)); t = math.atan2(b.y - a.y, b.x - a.x)
    for i in range(n): q = a.lerp(b, (i + .5) / n); stock.copy(name, name, 'Quay parts', (q.x - math.sin(t) * back, q.y + math.cos(t) * back, z), (0, 0, t + turn))


for a, b in (((46, 170), (112, 170)), ((136, 170), (345, 170)), ((345, 330), (345, 172))): # the water is on the right when you walk from a to b
    b, a = (b, a) if a[1] != b[1] else (a, b)
    if a[1] != b[1]: a, b = b, a
    side = [a, b] if a[1] == b[1] else [b, a]; panel('Quay kerb', side[1], side[0], 0, 1, LAND, LAND + .22, -.38, -.02, KERB, 'Ground')
along((46, 170), (112, 170), 6, 'Quay fender', LAND - .25); along((136, 170), (228, 170), 6, 'Quay fender', LAND - .25); along((240, 170), (345, 170), 6, 'Quay fender', LAND - .25); along((345, 172), (345, 330), 6, 'Quay fender', LAND - .25, 0, PI)
along((46, 170), (112, 170), 15, 'Bollard', LAND, .9); along((136, 170), (345, 170), 15, 'Bollard', LAND, .9); along((345, 172), (345, 330), 15, 'Bollard', LAND, -.9)

# ---- Floating docks: one walkway to the south, four fingers on each side
DECK = TIDE + DOCK; WALK = 233.5
prism('Floating dock walkway', rect(WALK - 1.6, 184, WALK + 1.6, 318), DECK - 1.1, DECK, PIER, 'Floating')
FINGERS = (200, 232, 264, 296)
for y in FINGERS:
    for x0, x1 in ((184, WALK - 1.6), (WALK + 1.6, 283)): prism('Floating dock finger', rect(x0, y - 1.1, x1, y + 1.1), DECK - 1.1, DECK, PIER, 'Floating'); far = x0 if x0 < WALK - 2 else x1; [stock.copy('Dock post', 'Dock post', 'Posts', (*P(x, y), .3)) for x in (far + (-.6 if far == x0 else .6),)]; along((x0 + 4, y), (x1 - 4, y), 14, 'Power post', DECK, .7)
prism('Floating fuel dock', rect(WALK - 9, 318, WALK + 9, 330), DECK - 1.1, DECK, PIER, 'Floating'); [stock.copy('Dock post', 'Dock post', 'Posts', (*P(x, y), .3)) for x, y in ((WALK - 9.6, 319), (WALK + 9.6, 319), (WALK - 9.6, 329), (WALK + 9.6, 329), (WALK + 2.2, 186))]
b = kit.Part(); hut = [P(*p) for p in rect(WALK - 8, 319.5, WALK - 2, 323.5)]; b.slab(hut, DECK, DECK + 2.9, 'White paint', 'Lift grey'); [b.box((*P(WALK - 7 + i * 1.6, 323.52), DECK + 1.6), (1.2, .06, 1.1), 'Glass') for i in range(4)]
for x, y in ((WALK + .5, 320), (WALK + 7.5, 320), (WALK + .5, 325.5), (WALK + 7.5, 325.5)): b.tube((*P(x, y), DECK), (*P(x, y), DECK + 3.4), .08, 'Dark steel', 8)
b.slab([P(*p) for p in rect(WALK - .2, 319.2, WALK + 8.2, 326.3)], DECK + 3.4, DECK + 3.7, 'Blue', 'White paint'); b.text('FUEL', (*P(WALK + 4, 326.34), DECK + 4.3), 1., 'Blue'); o = bpy.data.objects.new('Fuel dock roof', b.mesh('Fuel dock roof')); stock.coll('Fuel dock').objects.link(o)
for x in (WALK + 2.5, WALK + 5.5): stock.copy('Fuel pump', 'Fuel pump', 'Quay parts', (*P(x, 322.8), DECK), (0, 0, SOUTH))
b = kit.Part(); G = 15.; m = round(G / 1.5) # the bridge down to the docks
for sd in (.8, -.8): b.box((G / 2, sd, .02), (G, .1, .2), 'Alloy'); b.box((G / 2, sd, 1.08), (G, .07, .07), 'Alloy'); [b.tube((G * i / m, sd, .1), (G * i / m, sd, 1.08), .03, 'Alloy', 5) for i in range(m + 1)]
b.box((G / 2, 0, .05), (G, 1.5, .06), 'Deck grey'); o = bpy.data.objects.new('Gangway', b.mesh('Gangway')); stock.coll('Gangway').objects.link(o); o.location = (*P(WALK, 170), LAND + .05); o.rotation_euler = (0, math.asin((LAND - DECK - .1) / G), SOUTH)

# ---- Buildings
shed('1', 232, 16, 306, 60, 23, 27, 2, (3, .14, .72, 18.5, True), DARK, ROOF2); shed('2', 318, 16, 372, 50, 16, 19.5, 1, (2, .22, .78, 12, True), WALL, ROOF); shed('workshop', 62, 14, 98, 40, 9, 11.5, 3, (2, .1, .4, 5.5, False), WALL, ROOF, 'y')
prism('Offices', rect(12, 11, 50, 25), LAND, LAND + 7.4, BRICK, 'Buildings', DARK); c = rect(12, 11, 50, 25)
for i, n in ((0, 10), (1, 4), (2, 10), (3, 4)):
    a, b = c[i], c[(i + 1) % 4]
    for k in range(n):
        for f in range(2):
            if f == 0 and i == 2 and k == 4: panel('Office door', a, b, (k + .2) / n, (k + .8) / n, LAND + .05, LAND + 2.5, 0, .08, GLASS); panel('Office canopy', a, b, (k + .05) / n, (k + .95) / n, LAND + 2.7, LAND + 2.85, 0, 1.5, DARK)
            else: panel('Window', a, b, (k + .16) / n, (k + .84) / n, LAND + 1 + f * 3.5, LAND + 2.6 + f * 3.5, 0, .06, GLASS)
for x, y in ((20, 15), (31, 21), (42, 16)): b = kit.Part(); b.box((0, 0, .6), (2.2, 1.5, 1.2), 'Lift grey'); o = bpy.data.objects.new('Roof unit', b.mesh('Roof unit')); stock.coll('Buildings').objects.link(o); o.location = (*P(x, y), LAND + 7.4)

# ---- Lifts and boats
def boat(number, kind, length, at, turn, paint='Hull white', ashore=False, z=None, **more):
    """A boat with the number that the demo data uses. The nearest stored size is scaled to the length."""
    s = length / stock.MAKE[kind][0]; stock.get(kind); parts = [kind]
    if ashore: parts.append(stock.stands(kind))
    if not .78 < s < 1.22: print('SCALE', number, round(s, 2))
    e = stock.item('B', 'boat', kind.rsplit(' ', 2)[0] + f' {length:.0f} m', 'Boats ashore' if ashore else 'Boats afloat' if z is None else 'Boats in lifts', (*P(*at), LAND - stock.GROUND[kind] * s if ashore else TIDE if z is None else z), turn, s, paint, parts, length=length, **more)
    e['id'] = number; e.name = f"{number} {e['name']}"; return e


M18, M24, M45, CR, HT, SM, CAT = 'Motor yacht 18 m', 'Motor yacht 24 m', 'Motor yacht 45 m', 'Motor cruiser 14 m', 'Hardtop cruiser 11 m', 'Small boat 7 m', 'Catamaran 14 m'; S13, S16, S22, S38 = (f'Sailing yacht {n} m' for n in (13, 16, 22, 38)); NAVY, BLACK, GREY = 'Hull navy', 'Hull black', 'Hull grey'
stock.get(M45); AT = (123.5, 197); WATERLINE = 4.6
stock.assembly(hoist.travel_lift('Travel lift 600 t', 27., 17., 17.6, 600, 2, 4, stock.HULL[M45], WATERLINE, 1.), 'L', 'lift', 'Travel lift 600 t', 'Lifts', (*P(*AT), PIER_TOP + .02), NORTH)
boat('B01', M45, 45., (AT[0], AT[1] - 1), NORTH, NAVY, z=PIER_TOP + WATERLINE, lift='L01')
stock.assembly(hoist.travel_lift('Travel lift 85 t', 11.5, 8.8, 10.2, 85), 'L', 'lift', 'Travel lift 85 t', 'Lifts', (*P(136, 96), LAND + .02), SOUTH)
stock.assembly(hoist.travel_lift('Travel lift 75 t', 10., 8., 9.4, 75), 'L', 'lift', 'Travel lift 75 t', 'Lifts', (*P(122, 62), LAND + .02), NORTH + .12)
for n, k, l, x, y, *paint in (('B53', M18, 16.1, 154, 34, NAVY), ('B54', M18, 18., 166, 34), ('B55', M24, 22., 179, 35), ('B56', CAT, 15.8, 193, 33), ('B59', M18, 17.8, 207, 34),
                              ('B45', CR, 14.5, 153, 67, NAVY), ('B46', HT, 11.4, 161.5, 67), ('B47', HT, 11.2, 169.5, 67, NAVY), ('B48', HT, 11.6, 177.5, 67), ('B02', CR, 15.4, 187, 67), ('B49', CR, 12.8, 196.5, 67), ('B50', M18, 16.4, 207, 67),
                              ('B60', S13, 12., 154, 98, NAVY), ('B61', M18, 17.3, 165, 98), ('B58', S16, 16., 177, 98), ('B63', 'Harbour tug 20 m', 19.5, 190, 98)): boat(n, k, l, (x, y), NORTH, *paint, ashore=True)
boat('B62', M45, 50.1, (187, 128), EAST, GREY, ashore=True)
boat('B07', S38, 42.7, (207, 207.4), WEST, NAVY); boat('B03', S38, 38.4, (207, 271.2), WEST, BLACK); boat('B08', 'Passenger ferry 35 m', 36.2, (260, 207.6), EAST); boat('B06', 'Covered yacht 54 m', 55.5, (336.5, 250), NORTH)
for i, (k, l, x, y, t, *paint) in enumerate(((S22, 22., 206, 228, EAST, GREY), (M18, 18., 214, 236.6, WEST), (CR, 14., 195, 236.2, WEST, NAVY), (S16, 15.5, 250, 228.4, WEST), (S13, 13., 272, 228.6, WEST), (CAT, 14., 250, 237.4, EAST), (HT, 11., 268, 235.9, EAST), (M24, 24., 252, 259, WEST, NAVY), (HT, 11., 275, 260.2, EAST),
        (CR, 14.6, 246, 268.2, EAST), (M18, 17., 268, 268.8, EAST), (S16, 16., 222, 292.4, EAST), (S13, 12.5, 201, 292.6, EAST, NAVY), (CR, 13.5, 219, 300.2, WEST), (HT, 11.5, 200, 299.8, WEST), (SM, 7., 243, 293.6, EAST), (SM, 7., 253, 293.6, EAST, 'Blue'), (SM, 6.6, 263, 293.6, WEST), (SM, 7., 273, 293.6, EAST), (S16, 15.8, 250, 300., WEST), (HT, 11., 270, 299.8, EAST), (SM, 6.8, 62, 173.4, EAST), (SM, 7., 74, 173.4, EAST, 'Red'))): boat(f'B{10 + i}', k, l, (x, y), t, *paint)

# ---- Boat racks on the east arm, open to the sky
stock.MAKE['Boat rack, 3 levels'] = (8, lambda b: gear.rack(b, levels=3)); PAINTS = ['Hull white'] * 4 + [NAVY, GREY, 'Red', BLACK, 'Blue']
for x, out, nm in ((361, WEST, 'W'), (404, EAST, 'E')):
    for i in range(24):
        at = P(x, 198 + i * 3.); stock.copy('Boat rack, 3 levels', 'Rack', 'Racks', (*at, LAND + .02), (0, 0, out))
        for k in range(3):
            if random.random() < .82: stock.item('R', 'boat', 'Boat in the racks', 'Racks', (*at, LAND + .28 + k * 3.05 + .52), out, random.uniform(.86, .98), random.choice(PAINTS), [SM], place=f'{nm}{i + 1:02d}-{k + 1}', up=1)
t = NORTH + .4; at = P(382, 232); stock.item('M', 'machine', 'Rack forklift', 'Machines', (*at, LAND + .01), t, 1, None, ['Rack forklift']); stock.item('R', 'boat', 'Boat on the forklift', 'Racks', (at[0] + 6.4 * math.cos(t), at[1] + 6.4 * math.sin(t), LAND + 2.66), t, .95, 'Red', [SM], up=1)

# ---- Machines, containers, vehicles and people
def thing(letter, kind, asset, at, turn, paint=None, where='Machines', name=None, scale=1., z=LAND + .01): return stock.item(letter, kind, name or asset, where, (*P(*at), z), turn, scale, paint, [asset])


for at, t in (((112, 108), .4), ((84, 52), -1.8), ((222, 84), 2.), ((372, 292), 1.2)): thing('M', 'machine', 'Forklift', at, t)
thing('M', 'machine', 'Scissor lift', (224, 28), EAST); thing('M', 'machine', 'Boom lift', (200, 150), 2.6); thing('M', 'machine', 'Boom lift', (148, 148), .3)
stock.item('M', 'machine', 'Slipway cradle', 'Machines', (*P(36, 151), low(151) + .22), NORTH, 1, None, ['Slipway cradle'], -math.atan(SLOPE), up=1)
for i, (at, c) in enumerate((((60, 66), 'Blue'), ((60, 69), 'White paint'), ((60, 72), 'Orange'), ((69, 66), 'Hull grey'), ((69, 69), 'Blue'), ((60, 92), 'Red'), ((60, 95), 'White paint'), ((250, 156), 'Blue'), ((258, 156), 'White paint'), ((266, 156), 'Hull grey'), ((330, 76), 'Blue'), ((330, 79), 'Orange'))): thing('C', 'container', 'Container', at, EAST, c, 'Quay', 'Container 20 ft')
thing('C', 'container', 'Yard building', (90, 66), EAST, None, 'Quay')
for x in (54, 59.5, 65): thing('T', 'tank', 'Water tank', (x, 112), 0, None, 'Quay', scale=1.2)
CARS = ['White paint', GREY, BLACK, 'White paint', NAVY, 'Red', 'Dark steel', 'Blue', 'Alloy']; car = lambda kind, at, t, c=None: thing('V', 'vehicle', kind, at, t, c or random.choice(CARS), 'Vehicles', z=LAND + .07)
for y in (9, 30):
    for i in range(13):
        if random.random() < .8: car(random.choice(('Car', 'Car', 'Ute', 'Van')), (105 + i * 2.9, y), NORTH if random.random() < .7 else SOUTH)
for k, at, t, c in (('Ute', (80, 130), .1, 'White paint'), ('Van', (106, 82), 1.5, 'White paint'), ('Ute', (218, 112), 1.6, 'Dark steel'), ('Van', (226, 146), .1, 'White paint'), ('Car', (302, 72), 0, 'Red'), ('Car', (302, 76), 0, 'Alloy'), ('Van', (302, 80.5), 0, 'White paint'), ('Ute', (318, 110), .05, 'Blue'), ('Ute', (290, 140), 3.1, 'White paint'), ('Car', (356, 312), 1.57, 'White paint'), ('Car', (360, 312), 1.57, BLACK), ('Ute', (364, 312), 1.57, 'Red'), ('Van', (384, 120), 1.5, 'White paint'), ('Car', (24, 34), 0, NAVY), ('Car', (32, 34), 0, 'Alloy')): car(k, at, t, c)
for kind, at, t, vest in (('walking', (146, 82), 1.2, 'Hi-vis'), ('walking', (147, 84), 1.2, 'Hi-vis orange'), ('standing', (136, 112), .5, 'Hi-vis'), ('working', (172, 114), 1.6, 'Hi-vis orange'), ('working', (185, 47), 1.6, 'Hi-vis'), ('standing', (113.8, 180), 0, 'Hi-vis orange'), ('standing', (133.2, 212), 3.1, 'Hi-vis'), ('walking', (216, 98), -1.4, 'Hi-vis'), ('standing', (228, 40), 0, 'Hi-vis'), ('working', (201, 80), 1.5, 'Hi-vis orange'), ('walking', (240, 142), .2, 'Hi-vis'), ('standing', (46.5, 140), 3.1, 'Hi-vis'), ('working', (76, 46), 1.5, 'Hi-vis orange'), ('walking', (380, 250), 1.5, 'Hi-vis'), ('standing', (33, 29), -1.5, 'Hi-vis')): n = 'Person ' + kind; thing('P', 'person', n, at, t, vest, 'People', z=(PIER_TOP if at[1] > 172 and at[0] < 140 else LAND) + .01)
for i in range(13): stock.copy('Street tree', 'Street tree', 'Trees', (*P(4 + i * 7.4, 3.6), LAND + .1), (0, 0, i * 1.7), .8 + (i * 7 % 5) / 12)
for y0, y1 in ((5, 12), (26, 34)): [prism('Line', rect(103.5 + i * 2.9, y0, 103.62 + i * 2.9, y1), LAND + .06, LAND + .09, LINE, 'Ground') for i in range(14)]
for x in (112.2, 134.8): prism('Line', rect(x, 60, x + .15, 168), LAND, LAND + .03, LINE, 'Ground') # the way of the big lift

# ---- Check: nothing goes through something else (a strap may touch its boat), everything stands on the ground
bpy.context.view_layer.update(); things = {}
for o in bpy.data.objects:
    if o.type == 'MESH' and o.users_collection[0].name not in ('Ground', 'Racks', 'Quay parts', 'Posts') and ' Sling ' not in o.name: things.setdefault(o.parent or o, []).append(o)
def solid(objects):
    V, F = [], []
    for o in objects: d = o.data if 'Stands' in o.get('asset', '') else stock.FAR.get(o.get('asset')) or o.data; k = len(V); V += [o.matrix_world @ v.co for v in d.vertices]; F += [tuple(i + k for i in p.vertices) for p in d.polygons]
    return BVHTree.FromPolygons(V, F), [min(v[i] for v in V) for i in range(3)], [max(v[i] for v in V) for i in range(3)]
S = [(e.name, e.users_collection[0].name, *solid(o)) for e, o in things.items()]; bad = 0
for i, a in enumerate(S):
    for b in S[i + 1:]:
        if a[1] == b[1] and a[1] in ('Buildings', 'Floating', 'Piers', 'Trees') or {a[1], b[1]} in ({'Floating', 'Fuel dock'}, {'Floating', 'Gangway'}) or any(a[3][k] > b[4][k] or b[3][k] > a[4][k] for k in range(3)): continue
        if a[2].overlap(b[2]): bad += 1; print('OVERLAP', a[0], '|', b[0])
    if a[1] in ('Boats ashore', 'Vehicles', 'People', 'Quay') and not a[0].startswith('P0') and abs(a[3][2] - LAND) > .25: print('NOT ON THE GROUND', a[0], round(a[3][2] - LAND, 2))
print('OVERLAPS', bad, 'in', len(S), 'things')

# ---- Join repeated pieces, hang the floating things under one part, write the files
JOIN = {'Rib', 'Line', 'Window', 'Gutter', 'Roof vent', 'Shed wall', 'Door line', 'Door leaf', 'Door frame', 'Door track', 'Roof unit', 'Office door', 'Office canopy', 'Quay kerb', 'Slipway rail', 'Pile'}
for c in list(bpy.data.collections):
    groups = {}
    for o in c.objects:
        n = o.name.split('.')[0]
        if o.type == 'MESH' and not o.parent and n in JOIN: groups.setdefault(n, []).append(o)
    for g in groups.values():
        if len(g) > 1: bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in g]; bpy.context.view_layer.objects.active = g[0]; bpy.ops.object.join()
F = bpy.data.objects.new('Floating', None); bpy.context.scene.collection.objects.link(F); F.location.z = TIDE; bpy.context.view_layer.update()
afloat = [o for o in bpy.data.objects if not o.parent and o is not F and (o.users_collection[0].name in ('Floating', 'Fuel dock', 'Boats afloat') or o.name.startswith(('Power post', 'Fuel pump', 'Water')) and not o.name.startswith('Water tank'))]
for o in afloat: o.parent = F; o.location.z -= TIDE
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if '--draft' not in args: stock.publish(' '.join(a for a in args if not a.startswith('--')) or 'Harbour Yard built again')
