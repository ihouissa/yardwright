"""Shared tools for the yard model: materials, a mesh builder, and a safe way to save a file that the live page watches. 1 unit = 1 metre."""
import bpy, bmesh, math, os, json, datetime
from contextlib import contextmanager
from mathutils import Matrix, Vector, Euler

OUT = os.path.abspath(os.environ.get('YARD_OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
# name: colour, roughness, metallic, glow
PALETTE = {
    'Hull white': ('f3f5f5', .18, 0, 0), 'Hull navy': ('14223f', .15, 0, 0), 'Hull black': ('1d2023', .3, 0, 0), 'Hull grey': ('8d99a0', .3, 0, 0), 'Hull paint': ('f3f5f5', .18, 0, 0), # the page gives each boat its own colour for Hull paint
   
    'Gelcoat': ('f7f7f4', .3, 0, 0), 'Deck grey': ('c9cdcb', .8, 0, 0), 'Teak': ('b98a58', .75, 0, 0), 'Antifoul red': ('8c2f2a', .85, 0, 0), 'Antifoul blue': ('274a78', .85, 0, 0),
    'Boot stripe': ('20303d', .3, 0, 0), 'Glass': ('111c25', .06, .1, 0), 'Steel': ('a9b1b5', .3, .8, 0), 'Dark steel': ('4b5358', .5, .5, 0), 'Alloy': ('d2d7da', .35, .5, 0),
    'Rubber': ('1a1b1c', .92, 0, 0), 'Rope': ('d8cfb6', .9, 0, 0), 'Canvas': ('2d4a66', .95, 0, 0), 'Sail': ('ebe8de', .9, 0, 0), 'Cushion': ('dcd6c8', .95, 0, 0),
    'Lift teal': ('0f7789', .4, .1, 0), 'Lift grey': ('d5d8d6', .45, .1, 0), 'Yellow': ('e8b21c', .45, 0, 0), 'Orange': ('e2631f', .5, 0, 0), 'Red': ('b8322a', .45, 0, 0), 'Blue': ('1f5fa8', .45, 0, 0),
    'Timber': ('a67c4d', .9, 0, 0), 'Concrete light': ('b9b8b1', .92, 0, 0), 'Pile': ('33383b', .85, 0, 0), 'White paint': ('eeefec', .5, 0, 0), 'Lamp': ('fff0c0', .4, 0, 1.2), 'Blue lamp': ('8cc8ff', .4, 0, 1.2),
    'Hi-vis': ('d6ea2c', .8, 0, 0), 'Hi-vis orange': ('f2702a', .8, 0, 0), 'Workwear': ('25344b', .95, 0, 0), 'Skin': ('b98563', .8, 0, 0), 'Silver tape': ('d5dadd', .4, .3, 0), 'Bronze': ('a9793c', .35, .8, 0), 'Tank green': ('4d6b57', .7, 0, 0), 'Leaves': ('55793f', .95, 0, 0), 'Rack timber': ('c4813f', .85, 0, 0), 'Bark': ('6d5a45', .95, 0, 0),
}


def mat(name):
    m = bpy.data.materials.get(name)
    if m: return m
    hexa, rough, metal, glow = PALETTE[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    c = [int(hexa[i:i + 2], 16) / 255 for i in (0, 2, 4)]; c = [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]
    b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if glow: b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = glow
    return m


class Part:
    """Collects simple shapes into one mesh. x = forward, y = left, z = up."""
    def __init__(s): s.v, s.f, s.m, s.M, s.thick, s.size = [], [], [], Matrix(), [], None

    @contextmanager
    def at(s, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
        old = s.M; s.M = old @ Matrix.LocRotScale(Vector(loc), Euler(rot), Vector(scale))
        yield s
        s.M = old

    def add(s, v, f, m):
        o = len(s.v); s.v += [s.M @ Vector(p) for p in v]; s.thick += [(s.size if s.size is not None else sorted(max(p[i] for p in v) - min(p[i] for p in v) for i in range(3))[1]) * max(s.M.to_scale())] * len(f); s.f += [tuple(i + o for i in q) for q in f]; s.m += m if isinstance(m, list) else [m] * len(f)

    def box(s, c, size, m, rot=(0, 0, 0), top=(1, 1)):
        x, y, z = [a / 2 for a in size]
        v = [(a * x * (top[0] if d > 0 else 1), b * y * (top[1] if d > 0 else 1), d * z) for d in (-1, 1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        with s.at(c, rot): s.add(v, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], m)

    def loft(s, rows, m, ring=True, caps=(None, None)):
        """rows: lists of points of the same length. m: one name, one per gap, or a function(gap, segment)."""
        n = len(rows[0]); k = n if ring else n - 1; f, mm = [], []
        for r in range(len(rows) - 1):
            for i in range(k):
                j = (i + 1) % n; f.append((r * n + i, r * n + j, (r + 1) * n + j, (r + 1) * n + i)); mm.append(m(r, i) if callable(m) else m[r] if isinstance(m, (list, tuple)) else m)
        for c, r in zip(caps, (0, len(rows) - 1)):
            if c: f.append(tuple(range(r * n, r * n + n))); mm.append(c)
        s.add([p for r in rows for p in r], f, mm)

    def lathe(s, prof, m, c=(0, 0, 0), axis='z', seg=16):
        rows = []
        for r, h in prof:
            row = []
            for i in range(seg):
                a = 2 * math.pi * i / seg; u, w = r * math.cos(a), r * math.sin(a)
                p = (u, w, h) if axis == 'z' else (w, h, u) if axis == 'y' else (h, u, w)
                row.append(tuple(a + b for a, b in zip(p, c)))
            rows.append(row)
        ms = m if isinstance(m, (list, tuple)) else [m] * (len(prof) - 1)
        s.loft(rows, list(ms), caps=(ms[0] if prof[0][0] > 0 else None, ms[-1] if prof[-1][0] > 0 else None))

    def tube(s, a, b, r, m, seg=6, r2=None):
        a, b = Vector(a), Vector(b); d = b - a
        if d.length < 1e-6: return
        q = d.to_track_quat('Z', 'Y'); r2 = r if r2 is None else r2
        rows = [[p + q @ Vector((R * math.cos(2 * math.pi * i / seg), R * math.sin(2 * math.pi * i / seg), 0)) for i in range(seg)] for p, R in ((a, r), (b, r2))]
        s.size = 2 * max(r, r2); s.loft(rows, m, caps=(m, m) if seg > 4 else (None, None)); s.size = None

    def path(s, pts, r, m, seg=5, close=False):
        for a, b in zip(pts, pts[1:] + (pts[:1] if close else [])): s.tube(a, b, r, m, seg)

    def slab(s, outline, z0, z1, m, top=None, inset=0):
        """A plate with any outline, (x, y) points in order."""
        cx = sum(p[0] for p in outline) / len(outline); cy = sum(p[1] for p in outline) / len(outline)
        k = lambda p: (p[0] - math.copysign(min(inset, abs(p[0] - cx)), p[0] - cx), p[1] - math.copysign(min(inset, abs(p[1] - cy)), p[1] - cy))
        s.loft([[(*p, z0) for p in outline], [(*k(p), z1) for p in outline]], m, caps=(m, top or m))

    def side(s, prof, y0, y1, m):
        """A side view, (x, z) points, stretched from y0 to y1."""
        s.loft([[(x, y0, z) for x, z in prof], [(x, y1, z) for x, z in prof]], m, caps=(m, m))

    def rail(s, pts, h=1., m='Steel', r=.022, mid=1, gap=1.6, close=False):
        """Posts and wires along points at deck level."""
        P = [Vector(p) for p in pts]; P += P[:1] if close else []; up = Vector((0, 0, h))
        for a, b in zip(P, P[1:]):
            n = max(1, round((b - a).length / gap))
            for i in range(n): q = a.lerp(b, i / n); s.tube(q, q + up, r, m, 4)
            for k in range(mid + 1): s.tube(a + up * ((k + 1) / (mid + 1)), b + up * ((k + 1) / (mid + 1)), r * (1 if k == mid else .6), m, 4)
        if not close: s.tube(P[-1], P[-1] + up, r, m, 4)

    def ladder(s, a, b, m='Alloy', w=.42, r=.025, step=.3):
        a, b = Vector(a), Vector(b); d = (b - a).normalized(); y = d.cross(Vector((0, 0, 1)) if abs(d.z) < .8 else Vector((1, 0, 0))).normalized() * w / 2
        for q in (y, -y): s.tube(a + q, b + q, r, m, 5)
        for i in range(1, int((b - a).length / step)): p = a + d * step * i; s.tube(p - y, p + y, r * .8, m, 4)

    def wheel(s, c, r, w, rim='Alloy', seg=20):
        """A tyre with a rim. The axle runs along y."""
        h = w / 2; s.lathe([(r * .55, -h * .75), (r * .62, -h), (r * .93, -h), (r, -h * .7), (r, h * .7), (r * .93, h), (r * .62, h), (r * .55, h * .75)], 'Rubber', c, 'y', seg)
        s.lathe([(r * .12, -h * .8), (r * .2, -h * .45), (r * .56, -h * .7), (r * .56, h * .7), (r * .2, h * .45), (r * .12, h * .8)], rim, c, 'y', seg)

    def text(s, t, c, size, m, rot=(math.pi / 2, 0, 0)):
        d = bpy.data.curves.new('t', 'FONT'); d.body = t; d.size = size; d.align_x = 'CENTER'; d.align_y = 'CENTER'; d.resolution_u = 2; o = bpy.data.objects.new('t', d)
        bpy.context.scene.collection.objects.link(o); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
        s.size = 0
        with s.at(c, rot): s.add([tuple(v.co) for v in e.vertices], [tuple(p.vertices) for p in e.polygons], m)
        s.size = None
        bpy.data.objects.remove(o); bpy.data.curves.remove(d)

    def mesh(s, name, sharp=32):
        d = bpy.data.meshes.new(name); d.from_pydata([tuple(p) for p in s.v], [], s.f); names = list(dict.fromkeys(s.m))
        for n in names: d.materials.append(mat(n))
        d.polygons.foreach_set('material_index', [names.index(n) for n in s.m])
        b = bmesh.new(); b.from_mesh(d); bmesh.ops.remove_doubles(b, verts=b.verts, dist=.0005); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(d); b.free()
        d.validate(); d.shade_smooth(); d.set_sharp_from_angle(angle=math.radians(sharp)); d.update()
        return d

    def far(s, name, least=.3, flat=9):
        """The simple version for a distance: thin things (rails, wires, letters) go, nearly flat faces become one."""
        keep = [i for i, t in enumerate(s.thick) if t >= least]
        if not keep: return None
        d = bpy.data.meshes.new(name); d.from_pydata([tuple(p) for p in s.v], [], [s.f[i] for i in keep]); names = list(dict.fromkeys(s.m[i] for i in keep))
        for n in names: d.materials.append(mat(n))
        d.polygons.foreach_set('material_index', [names.index(s.m[i]) for i in keep])
        b = bmesh.new(); b.from_mesh(d); bmesh.ops.remove_doubles(b, verts=b.verts, dist=.02); bmesh.ops.recalc_face_normals(b, faces=b.faces)
        bmesh.ops.dissolve_limit(b, angle_limit=math.radians(flat), verts=b.verts, edges=b.edges, delimit={'MATERIAL'}); bmesh.ops.triangulate(b, faces=b.faces); bmesh.ops.delete(b, geom=[v for v in b.verts if not v.link_faces], context='VERTS'); b.to_mesh(d); b.free()
        d.validate(); d.shade_smooth(); d.set_sharp_from_angle(angle=math.radians(35)); d.update()
        return d


def tris(d): return sum(len(p.vertices) - 2 for p in d.polygons)


def export(name, **kw):
    new = f'{OUT}/.{name}-new.glb'; bpy.ops.export_scene.gltf(filepath=new, export_format='GLB', export_yup=True, export_extras=True, export_texcoords=False, export_animations=False, **kw); return new


def publish(name, what, log_name, extra=()):
    """Write the whole new file first, then swap it in one step, so the live page never reads half a model."""
    new = export(name)
    try: log = json.load(open(f'{OUT}/{log_name}'))
    except FileNotFoundError: log = []
    with open(f'{OUT}/.{log_name}-new', 'w') as f: json.dump([{'what': what, 'when': datetime.datetime.now().astimezone().isoformat(timespec='seconds')}] + log[:49], f, indent=1)
    for n in extra: os.replace(f'{OUT}/.{n}-new.glb', f'{OUT}/{n}.glb'); print('SAVED', n, os.path.getsize(f'{OUT}/{n}.glb') // 1024, 'KB')
    os.replace(f'{OUT}/.{log_name}-new', f'{OUT}/{log_name}'); os.replace(new, f'{OUT}/{name}.glb')
    print('SAVED', name, os.path.getsize(f'{OUT}/{name}.glb') // 1024, 'KB')
