"""Every asset is stored once, in two versions: full detail, and a simple one for far away. The yard is made of placed copies.
yard.glb holds the simple versions and all places. yard-detail.glb holds the full versions once each. The page loads that file only when somebody looks from close by.
Each placed thing has its own id, kind and name (glTF extras), so the app can select, move or remove it."""
import bpy, math
from mathutils import Vector
import kit, boats, gear

P = 'Hull paint' # this material takes the colour of each copy
S = lambda L: lambda b: boats.sailing(b, L, P)
MAKE = {
    'Small boat 7 m': (7, lambda b: boats.smallboat(b, P)), 'Hardtop cruiser 11 m': (11, lambda b: boats.dayboat(b, P)), 'Motor cruiser 14 m': (14, lambda b: boats.cruiser(b, P)), 'Motor yacht 18 m': (18, lambda b: boats.motor18(b, P)),
    'Motor yacht 24 m': (24, lambda b: boats.yacht24(b, P)), 'Motor yacht 45 m': (45, lambda b: boats.yacht45(b, P)), 'Catamaran 14 m': (14, lambda b: boats.catamaran(b, P)),
    'Sailing yacht 13 m': (13, S(13.)), 'Sailing yacht 16 m': (16, S(16.)), 'Sailing yacht 22 m': (22, S(22.)), 'Sailing yacht 38 m': (38, S(38.)), 'Covered yacht 54 m': (54, lambda b: boats.covered(b, P)),
    'Passenger ferry 35 m': (35, boats.ferry), 'Harbour tug 20 m': (20, boats.tug),
    'Forklift': (3, gear.forklift), 'Rack forklift': (9, lambda b: gear.forklift(b, 2.1, 9., 5.5, 'Red', 2.)), 'Scissor lift': (3, gear.scissor), 'Boom lift': (8, gear.boom), 'Slipway cradle': (12, lambda b: gear.cradle(b, 12., 5.5)),
    'Container': (6, lambda b: gear.container(b, P)), 'Water tank': (4, gear.tank), 'Yard building': (15, gear.shelter), 'Boat stand': (2, gear.stand), 'Keel blocks': (2, gear.blocks),
    'Van': (5, lambda b: gear.car(b, 'van', P)), 'Ute': (5, lambda b: gear.car(b, 'ute', P)), 'Car': (4, lambda b: gear.car(b, 'hatch', P)),
    'Person standing': (2, lambda b: gear.person(b, 'stand', P)), 'Person walking': (2, lambda b: gear.person(b, 'walk', P, 'Yellow')), 'Person working': (2, lambda b: gear.person(b, 'work', P, 'White paint')),
    'Dock post': (4, lambda b: gear.post(b, up=3.4, down=6.)), 'Bollard': (1, gear.bollard), 'Dock ladder': (2, gear.dock_ladder), 'Power post': (2, gear.power), 'Street tree': (7, gear.tree), 'Boat rack': (8, gear.rack), 'Fuel pump': (2, gear.pump), 'Quay fender': (2, gear.fender),
}
NEAR, FAR, HULL, GROUND, COUNT = {}, {}, {}, {}, {}


def keep(name, part, sharp=32):
    NEAR[name] = part.mesh(name, sharp); FAR[name] = part.far(name + ' far', .3 if name not in MAKE or MAKE[name][0] > 2.5 else .09, 9 if name not in MAKE or MAKE[name][0] > 6 else 22); return name


def get(name):
    """Makes the asset the first time it is used."""
    if name not in NEAR: b = kit.Part(); HULL[name] = MAKE[name][1](b); keep(name, b)
    return NEAR[name]


def stands(name):
    """Keel blocks and stands for one type of boat, made once."""
    n = 'Stands for ' + name
    if n not in NEAR:
        m = get(name); h = HULL[name]; sail = 'Sailing' in name; b = kit.Part(); GROUND[name] = gear.stands(b, m, h.L, h.B, h.D, (2.3, -2.3) if 'Catamaran' in name else (0,), sail); keep(n, b)
    return n


def coll(n):
    c = bpy.data.collections.get(n)
    if not c: c = bpy.data.collections.new(n); bpy.context.scene.collection.children.link(c)
    return c


def copy(asset, label, where, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), parent=None, size=None):
    if asset not in NEAR: get(asset)
    o = bpy.data.objects.new(label, NEAR[asset]); coll(where).objects.link(o); o.location, o.rotation_euler, o.scale = loc, rot, scale if hasattr(scale, '__len__') else (scale,) * 3
    if parent: o.parent = parent
    o['asset'] = asset; o['size'] = round(float(size or max(NEAR[asset].vertices, key=lambda v: v.co.length_squared).co.length * max(o.scale)), 1); return o


def item(letter, kind, name, where, loc, turn, scale=1., paint=None, assets=(), tilt=0., **more):
    """One thing with its own id. assets: names of the stored parts it is made of. turn: direction of its front, from east, in radians."""
    COUNT[letter] = COUNT.get(letter, 0) + 1; i = f'{letter}{COUNT[letter]:02d}'
    e = bpy.data.objects.new(f'{i} {name}', None); coll(where).objects.link(e); e.location = loc; e.rotation_euler = (0, tilt, turn); e.scale = (scale,) * 3
    e['id'], e['kind'], e['name'] = i, kind, name
    if paint: e['paint'] = '#' + kit.PALETTE[paint][0]
    for k, v in more.items(): e[k] = v
    for a in assets: copy(a, f'{i} {a}', where, parent=e)
    return e


def assembly(a, letter, kind, name, where, loc, turn, **more):
    """A machine made of separate named parts (lifts.Assembly)."""
    e = item(letter, kind, name, where, loc, turn, **more); made = {}
    size = max(max(v) - min(v) for v in zip(*[p.v[k] for _, p, *_ in a.items[:1] for k in range(len(p.v))]))
    for n, part, l, r, s in a.items:
        if id(part) not in made: made[id(part)] = keep(f'{a.name}: {n}', part)
        copy(made[id(part)], f"{e['id']} {n}", where, l, r, s, e, size)
    return e


def publish(what):
    """Writes both files. Nothing is swapped in before both are ready."""
    empty = bpy.data.meshes.new('far away: nothing'); placed = [o for o in bpy.data.objects if 'asset' in o]; used = sorted({o['asset'] for o in placed})
    show = [o for o in bpy.data.objects if o not in placed]; samples = []
    for n in used: o = bpy.data.objects.new('asset ' + n, NEAR[n]); bpy.context.scene.collection.objects.link(o); o['asset'] = n; samples.append(o)
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in samples]; kit.export('yard-detail', use_selection=True)
    for o in samples: bpy.data.objects.remove(o)
    for o in placed: o.data = FAR[o['asset']] or empty
    kit.publish('yard', what, 'changes.json', ('yard-detail',))
    t = lambda m: kit.tris(m) if m else 0
    print('COPIES', len(placed), 'of', len(used), 'assets. Full detail', sum(t(NEAR[n]) for n in used), 'triangles once,', sum(t(NEAR[o['asset']]) for o in placed), 'if all are near; simple', sum(t(FAR[n]) for n in used), 'once,', sum(t(FAR[o['asset']]) for o in placed), 'for all')
    for n in sorted(used, key=lambda n: -t(NEAR[n]))[:24]: print('  ', n, t(NEAR[n]), t(FAR[n]), 'x', sum(o['asset'] == n for o in placed))
