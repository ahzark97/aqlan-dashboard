# Building blocks for Kozin's 3D pictures, run inside Blender (see build.py).
# Everything is made from code, so any colour or shape can be changed here and
# built again. Sizes are in metres-ish units; front is -Y, up is +Z.
import math
import bmesh
import bpy
from mathutils import Matrix, Vector

# ---------------------------------------------------------------- colours

HEX = {
    "teal": "0e4b50", "teal_mid": "1f7a73", "teal_soft": "4fa79c", "gold": "d29a3c", "gold_soft": "e8c27a",
    "cream": "f6f0e5", "cream_dark": "e4d6bc", "wood": "c8935a", "wood_dark": "7a5233", "floor": "dcb98a",
    "white": "fbf8f2", "ink": "22302f", "steel": "9aa7a6", "grass": "86b06c", "grass_dark": "6b9657",
    "soil": "8a6244", "path": "d8cdb8", "road": "5d6c6c", "leaf": "4c9468", "leaf_light": "74b57f", "trunk": "7d5a3e",
    "coral": "e07f6c", "coral_soft": "eba697", "sky": "a8dbe0", "blue": "5f9bbd", "sage": "a7c0a5", "pink": "eda6ae",
    "violet": "8f7cc4", "skin": "f0c19a", "skin_tan": "d49a6c", "hair": "33241f", "green": "2fa36b", "red": "d6493c", "smoke": "bccbc6", "mint": "bfe3da",
}
# Lights: colour, strength by day, strength at night.
GLOW = {
    "bulb": ("ffd99a", 1.6, 9.0), "bulb_soft": ("ffd9a0", 0.9, 3.2), "bulb_red": ("ff8a70", 0.9, 4.0), "bulb_off": ("e9e4d8", 0.0, 0.05),
    "street": ("ffd07a", 0.8, 14.0), "fairy": ("ffcf7a", 0.7, 12.0), "window": ("bfe6ea", 0.55, 0.05), "screen": ("8fe0d2", 0.8, 1.6),
}
MATS = {}
HALOS = []  # [x, y, z, size] of bulbs that get a soft glow at night
HALO_SIZE = {"fairy": 0.34, "street": 0.9, "bulb": 0.8}


def linear(hexa):
    rgb = [int(hexa[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb] + [1.0]


def mat(name):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    if m.node_tree is None:
        m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    p.inputs["Roughness"].default_value = 0.62
    p.inputs["Specular IOR Level"].default_value = 0.3
    if name in GLOW:
        colour, _, _ = GLOW[name]
        p.inputs["Base Color"].default_value = linear(colour)
        p.inputs["Emission Color"].default_value = linear(colour)
    else:
        p.inputs["Base Color"].default_value = linear(HEX[name])
    MATS[name] = m
    return m


def set_glow(night):
    for name, (_, day, dark) in GLOW.items():
        if name in MATS:
            p = next(n for n in MATS[name].node_tree.nodes if n.type == "BSDF_PRINCIPLED")
            p.inputs["Emission Strength"].default_value = dark if night else day


# ---------------------------------------------------------------- placing

# Everything drawn lands at STACK[-1]; "part" names the piece it belongs to, so
# pieces that move on the page (people, tree tops, laundry) can be cut loose.
STACK = [Matrix.Identity(4)]
PART = ["house"]
PIVOTS = {"house": (0, 0, 0)}
PARENTS = {}  # part: the part it hangs on
AWAY = {}     # part: how far it is pulled out while the light is painted (see build.py)


class at:
    def __init__(self, x=0, y=0, z=0, turn=0, size=1, flip=False):
        s = Matrix.Diagonal((-size if flip else size, size, size, 1))
        self.m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(turn), 4, "Z") @ s

    def __enter__(self):
        STACK.append(STACK[-1] @ self.m)

    def __exit__(self, *_):
        STACK.pop()


class part:
    """Pieces drawn inside belong to `name` and turn around the current spot."""
    def __init__(self, name, away=(0, 0, 0)):
        self.name, self.away = name, away

    def __enter__(self):
        PARENTS[self.name], AWAY[self.name] = PART[-1], self.away
        PART.append(self.name)
        PIVOTS[self.name] = tuple(STACK[-1].translation)

    def __exit__(self, *_):
        PART.pop()


def _put(bm, material, local=None):
    m = STACK[-1] @ (local or Matrix.Identity(4))
    bm.transform(m)
    if m.determinant() < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(38):
            e.smooth = False
    me = bpy.data.meshes.new(material)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat(material))
    ob = bpy.data.objects.new(material, me)
    ob["part"] = PART[-1]
    bpy.context.scene.collection.objects.link(ob)
    return ob


# ---------------------------------------------------------------- shapes

def box(c, s, m, b=0.03, seg=2, tilt=(0, 0, 0)):
    """A box around centre c with full sizes s and rounded edges b."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=s, verts=bm.verts)
    b = min(b, min(s) * 0.45)
    if b > 0.004:
        bmesh.ops.bevel(bm, geom=bm.edges[:] + bm.verts[:], offset=b, segments=seg, profile=0.5, affect="EDGES")
    r = Matrix.Rotation(math.radians(tilt[2]), 4, "Z") @ Matrix.Rotation(math.radians(tilt[1]), 4, "Y") @ Matrix.Rotation(math.radians(tilt[0]), 4, "X")
    return _put(bm, m, Matrix.Translation(c) @ r)


def cyl(c, r, h, m, r2=None, seg=18, axis="z", b=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    if b:
        rim = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > 1]
        bmesh.ops.bevel(bm, geom=rim, offset=b, segments=2, profile=0.5, affect="EDGES")
    turn = {"z": Matrix.Identity(4), "x": Matrix.Rotation(math.pi / 2, 4, "Y"), "y": Matrix.Rotation(math.pi / 2, 4, "X")}[axis]
    return _put(bm, m, Matrix.Translation(c) @ turn)


def ball(c, r, m, sub=2, squash=(1, 1, 1)):
    if m in HALO_SIZE:
        HALOS.append([round(v, 3) for v in STACK[-1] @ Vector(c)] + [HALO_SIZE[m]])
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    return _put(bm, m, Matrix.Translation(c) @ Matrix.Diagonal((*squash, 1)))


def lathe(outline, m, c=(0, 0, 0), seg=18):
    """Spin an outline of (radius, height) points around the Z axis."""
    bm = bmesh.new()
    rings = []
    for r, z in outline:
        if r < 0.001:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(2 * math.pi * k / seg), r * math.sin(2 * math.pi * k / seg), z)) for k in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for k in range(seg):
            quad = [a[k % len(a)], a[(k + 1) % len(a)], b[(k + 1) % len(b)], b[k % len(b)]]
            quad = [v for i, v in enumerate(quad) if v not in quad[:i]]
            if len(quad) > 2:
                bm.faces.new(quad)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _put(bm, m, Matrix.Translation(c))


def slab(points, depth, m, c=(0, 0, 0), b=0.0, flat=False):
    """Extrude a drawn outline. Points are (x, z) seen from the front, or (x, y) seen from above when flat."""
    bm = bmesh.new()
    front = [bm.verts.new((x, y, 0) if flat else (x, 0, y)) for x, y in points]
    face = bm.faces.new(front)
    out = bmesh.ops.extrude_face_region(bm, geom=[face])
    move = (0, 0, depth) if flat else (0, depth, 0)
    bmesh.ops.translate(bm, vec=move, verts=[v for v in out["geom"] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if b:
        rim = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > 0.6]
        bmesh.ops.bevel(bm, geom=rim, offset=b, segments=2, profile=0.5, affect="EDGES", clamp_overlap=True)
    return _put(bm, m, Matrix.Translation(c))


def rod(a, b, r, m, seg=10, ends=True):
    a, b = Vector(a), Vector(b)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=(b - a).length)
    turn = (b - a).to_track_quat("Z", "Y").to_matrix().to_4x4()
    ob = _put(bm, m, Matrix.Translation((a + b) / 2) @ turn)
    if ends:
        ball(a, r, m, 2)
        ball(b, r, m, 2)
    return ob


def path(points, r, m, seg=8):
    for i, (a, b) in enumerate(zip(points, points[1:])):
        rod(a, b, r, m, seg, ends=False)
        if i:
            ball(a, r, m, 1)


def tube(points, r, m, seg=14, steps=5):
    """A smooth bent pipe through all points, closed with round ends."""
    p = [Vector(q) for q in points]
    ring = (p[0] - p[-1]).length < 0.001  # a closed loop
    p = [p[-2]] + p + [p[1]] if ring else [2 * p[0] - p[1]] + p + [2 * p[-1] - p[-2]]
    line = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        for k in range(steps):
            t = k / steps
            line.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    line.append(p[-2])
    bm = bmesh.new()
    rings, side = [], None
    for i, q in enumerate(line):
        ahead = (line[1] - line[-2] if ring and i in (0, len(line) - 1) else line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)]).normalized()
        side = (side or ahead.orthogonal())
        side = (side - ahead * side.dot(ahead)).normalized()
        up = ahead.cross(side)
        rings.append([bm.verts.new(q + r * (side * math.cos(2 * math.pi * k / seg) + up * math.sin(2 * math.pi * k / seg))) for k in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for k in range(seg):
            bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    _put(bm, m)
    for end in () if ring else (line[0], line[-1]):
        ball(end, r, m, 3 if r > 0.05 else 2)


def arch(w, h, steps=10):
    """Outline of a door with a round top, standing on z = 0."""
    r = w / 2
    top = [(r * math.cos(math.pi * k / steps), h - r + r * math.sin(math.pi * k / steps)) for k in range(steps + 1)]
    return [(-r, 0), (r, 0)] + top


def rounded(w, d, r, steps=6):
    pts = []
    for cx, cy, a in ((w / 2 - r, d / 2 - r, 0), (-w / 2 + r, d / 2 - r, 90), (-w / 2 + r, -d / 2 + r, 180), (w / 2 - r, -d / 2 + r, 270)):
        pts += [(cx + r * math.cos(math.radians(a + 90 * k / steps)), cy + r * math.sin(math.radians(a + 90 * k / steps))) for k in range(steps + 1)]
    return pts


def lamp(c, colour, day, night, radius=0.12):
    """A light that is only there while baking and rendering."""
    li = bpy.data.lights.new("lamp", "POINT")
    li.color = linear(colour)[:3]
    li.shadow_soft_size = radius
    ob = bpy.data.objects.new("lamp", li)
    ob.location = STACK[-1] @ Vector(c)
    ob["day"], ob["night"] = day, night
    bpy.context.scene.collection.objects.link(ob)


# ---------------------------------------------------------------- little things

def logo(size=1.0):
    """The Kozin mark: a teal K on a cream tile, with a gold door in its upright."""
    with at(size=size):
        box((0, 0, 0.5), (1, 0.16, 1), "cream", 0.2 * 0.8, 4)
        box((-0.165, -0.085, 0.5), (0.27, 0.05, 0.6), "teal", 0.06, 3)
        slab([(x - 0.165, z + 0.2) for x, z in arch(0.13, 0.245, 8)], -0.03, "gold", (0, -0.12, 0))
        for a, b in (((0.24, -0.1, 0.74), (0.04, -0.1, 0.5)), ((0.04, -0.1, 0.5), (0.24, -0.1, 0.26))):
            rod(a, b, 0.06, "teal", 12)


def person(top, skin="skin", hair="hair", scarf=None):
    lathe([(0, 0), (0.17, 0.0), (0.19, 0.05), (0.17, 0.25), (0.11, 0.42), (0.05, 0.47), (0, 0.48)], top, seg=16)
    for side in (-1, 1):
        rod((0.13 * side, -0.02, 0.36), (0.19 * side, -0.07, 0.18), 0.042, top, 8)
        ball((0.195 * side, -0.075, 0.15), 0.045, skin, 1)
    ball((0, 0, 0.6), 0.155, skin, 3)
    if scarf:
        ball((0, 0.035, 0.615), 0.175, scarf, 3)
        lathe([(0.12, 0.52), (0.19, 0.42), (0.2, 0.33), (0.15, 0.36), (0, 0.4)], scarf, seg=16)
    else:
        ball((0, 0.035, 0.645), 0.158, hair, 3)
        ball((0, 0.12, 0.74), 0.07, hair, 2)
    for side in (-1, 1):
        ball((0.052 * side, -0.146, 0.605), 0.02, "ink", 1)


def cat(fur="gold", dark="wood_dark"):
    ball((0, 0, 0.13), 0.13, fur, 2, (0.95, 1.05, 1.1))
    ball((0, -0.06, 0.31), 0.105, fur, 2)
    for side in (-1, 1):
        cyl((0.06 * side, -0.05, 0.42), 0.042, 0.08, fur, 0.004, 6)
        ball((0.038 * side, -0.158, 0.325), 0.014, "ink", 1)
        ball((0.055 * side, -0.12, 0.03), 0.04, fur, 1)
    ball((0, -0.166, 0.295), 0.012, dark, 1)
    path([(0, 0.12, 0.06), (0.12, 0.19, 0.08), (0.19, 0.17, 0.2), (0.17, 0.14, 0.31)], 0.03, fur, 6)
    cyl((0, -0.045, 0.225), 0.082, 0.025, "teal_soft", seg=12)


def pot(leaf="leaf", tall=0.42, base="coral"):
    lathe([(0, 0), (0.09, 0), (0.13, 0.17), (0.11, 0.17), (0, 0.15)], base, seg=12)
    for k in range(6):
        a = k * 1.05
        with at(0, 0, 0.14, math.degrees(a)):
            ball((0.09, 0, tall * 0.5), 0.1, leaf, 2, (0.55, 0.3, tall * 2.2))
    ball((0, 0, tall * 0.62), 0.09, "leaf_light", 2, (0.6, 0.6, tall * 2.6))


def tree(tall=1.0, name=None):
    cyl((0, 0, 0.45 * tall), 0.11, 0.9 * tall, "trunk", 0.08, 10)
    crown = [((-0.33, 0, 1.12), 0.42, "leaf"), ((0.35, 0.06, 1.16), 0.4, "leaf"), ((0.02, -0.16, 1.2), 0.42, "leaf_light"), ((0, 0.05, 1.62), 0.46, "leaf_light")]

    def top():
        for (x, y, z), r, m in crown:
            ball((x * tall, y * tall, z * tall), r * tall, m, 3)
    if name:
        with part(name):
            top()
    else:
        top()


def street_lamp():
    cyl((0, 0, 0.06), 0.13, 0.12, "teal", seg=14, b=0.02)
    rod((0, 0, 0.1), (0, 0, 1.95), 0.045, "teal", 10)
    path([(0, 0, 1.95), (-0.04, 0, 2.08), (-0.16, 0, 2.15), (-0.34, 0, 2.15)], 0.04, "teal", 8)
    lathe([(0.04, 0.2), (0.09, 0.18), (0.2, 0), (0.17, 0), (0, 0.1)], "gold", (-0.36, 0, 1.97), 14)
    ball((-0.36, 0, 1.98), 0.095, "street", 2)
    lamp((-0.36, -0.05, 1.82), "ffd793", 0, 42, 0.1)


def scooter(body="gold"):
    for x in (-0.44, 0.5):
        cyl((x, 0, 0.19), 0.19, 0.12, "ink", seg=20, axis="y", b=0.03)
        cyl((x, 0, 0.19), 0.08, 0.135, "cream", seg=14, axis="y")
    slab([(-0.68, 0.3), (-0.62, 0.52), (-0.42, 0.62), (-0.12, 0.6), (-0.06, 0.3), (0.26, 0.24), (0.36, 0.3), (0.3, 0.16), (-0.2, 0.14), (-0.5, 0.26)], 0.3, body, (0, -0.15, 0), 0.05)
    slab([(0.28, 0.2), (0.4, 0.22), (0.34, 0.85), (0.24, 0.85)], 0.34, body, (0, -0.17, 0), 0.05)
    box((-0.35, 0, 0.66), (0.62, 0.27, 0.11), "wood_dark", 0.05, 3)
    rod((0.42, 0, 0.3), (0.29, 0, 0.95), 0.035, "steel", 8)
    rod((0.25, -0.24, 0.98), (0.25, 0.24, 0.98), 0.03, "ink", 8)
    box((0.31, 0, 0.93), (0.16, 0.2, 0.17), body, 0.05, 3)
    ball((0.4, 0, 0.93), 0.065, "street", 2)
    box((-0.62, 0, 0.74), (0.24, 0.26, 0.2), "teal_mid", 0.04)


def laundry(name=None, wide=1.5):
    w = wide / 2
    for x in (-w, w):
        rod((x, 0, 0), (x, 0, 1.25), 0.035, "wood", 8)
    path([(-w, 0, 1.18), (-w * 0.35, 0, 1.12), (w * 0.35, 0, 1.12), (w, 0, 1.18)], 0.012, "ink", 5)

    def clothes():
        with at(-w * 0.52, 0, 1.13):
            slab([(-0.1, 0), (0.1, 0), (0.26, -0.13), (0.19, -0.23), (0.13, -0.19), (0.13, -0.52), (-0.13, -0.52), (-0.13, -0.19), (-0.19, -0.23), (-0.26, -0.13)], 0.05, "white", (0, -0.025, 0), 0.012)
        with at(0.06, 0, 1.12):
            box((0, 0, -0.24), (0.3, 0.04, 0.48), "teal_soft", 0.015)
            box((0, 0, -0.38), (0.305, 0.045, 0.05), "cream", 0.01)
        with at(w * 0.62, 0, 1.14):
            slab([(-0.14, 0), (0.14, 0), (0.17, -0.55), (0.04, -0.55), (0, -0.2), (-0.04, -0.55), (-0.17, -0.55)], 0.05, "gold", (0, -0.025, 0), 0.012)
    if name:
        with at(0, 0, 1.13), part(name), at(0, 0, -1.13):
            clothes()
    else:
        clothes()


def bicycle(body="teal_mid"):
    """An old-fashioned bicycle with a basket, on its stand."""
    r, back, front = 0.4, (-0.62, 0, 0.4), (0.62, 0, 0.4)
    for x, _, z in (back, front):
        ring = [(x + r * math.cos(2 * math.pi * k / 20), 0, z + r * math.sin(2 * math.pi * k / 20)) for k in range(20)]
        tube(ring + ring[:1], 0.045, "ink", 10, 3)
        for k in range(8):
            a = 2 * math.pi * k / 8
            rod((x, 0, z), (x + 0.37 * math.cos(a), 0, z + 0.37 * math.sin(a)), 0.009, "steel", 6, ends=False)
        cyl((x, 0, z), 0.05, 0.12, "steel", seg=12, axis="y")
    crank, seat, head = (-0.08, 0, 0.36), (-0.26, 0, 0.88), (0.4, 0, 0.92)
    for a, b in ((back, crank), (back, seat), (crank, seat), (crank, (0.42, 0, 0.8)), (front, (0.36, 0, 1.06))):
        rod(a, b, 0.036, body, 10)
    tube([(-0.24, 0, 0.8), (-0.02, 0, 0.62), (0.22, 0, 0.66), head], 0.036, body, 12)
    cyl(crank, 0.12, 0.05, "gold", seg=18, axis="y", b=0.01)
    rod((-0.08, -0.08, 0.36), (0.02, -0.1, 0.2), 0.022, "steel", 6)
    box((0.03, -0.13, 0.19), (0.14, 0.1, 0.035), "ink", 0.01)
    rod((-0.27, 0, 0.88), (-0.29, 0, 0.97), 0.025, "steel", 8)
    box((-0.31, 0, 1.0), (0.3, 0.18, 0.08), "wood_dark", 0.035, 3, (0, 4, 0))
    tube([(0.24, -0.26, 1.1), (0.3, -0.2, 1.14), (0.36, 0, 1.08), (0.3, 0.2, 1.14), (0.24, 0.26, 1.1)], 0.026, "steel", 8)
    for y in (-0.25, 0.25):
        rod((0.16, y, 1.09), (0.25, y, 1.11), 0.036, "wood_dark", 8)
    with at(0.58, 0, 0.86):
        slab([(-0.15, 0), (0.17, 0), (0.22, 0.28), (-0.17, 0.28)], 0.32, "wood", (0, -0.16, 0), 0.02)
        box((0.025, 0, 0.285), (0.33, 0.27, 0.02), "wood_dark", 0.005)
        ball((-0.03, -0.02, 0.32), 0.1, "leaf", 2, (1, 1, 0.8))
        ball((0.09, 0.02, 0.31), 0.085, "leaf_light", 2)
    ball((0.45, -0.03, 0.78), 0.05, "street", 2)
    rod((-0.86, 0, 0.84), (-0.3, 0, 0.84), 0.02, "steel", 6)
    rod((-0.8, 0, 0.84), (-0.62, 0, 0.4), 0.016, "steel", 6)
    rod((-0.12, 0.02, 0.34), (-0.2, 0.2, 0.02), 0.022, "steel", 6)


def rack():
    """The folding clothes rack in front of every kos room."""
    for x in (-0.72, 0.72):
        rod((x, -0.42, 0.02), (x, 0.34, 1.02), 0.026, "steel", 8)
        rod((x, 0.42, 0.02), (x, -0.34, 1.02), 0.026, "steel", 8)
    for y, z in ((-0.42, 0.05), (0.42, 0.05), (-0.34, 1.02), (-0.12, 1.02), (0.12, 1.02), (0.34, 1.02)):
        rod((-0.76, y, z), (0.76, y, z), 0.02, "steel", 8)
    slab([(-0.1, 0), (0.1, 0), (0.25, -0.12), (0.19, -0.23), (0.13, -0.19), (0.13, -0.52), (-0.13, -0.52), (-0.13, -0.19), (-0.19, -0.23), (-0.25, -0.12)], 0.05, "white", (-0.42, -0.37, 1.03), 0.012)
    box((0.06, -0.345, 0.77), (0.34, 0.05, 0.56), "teal_soft", 0.018)
    box((0.06, -0.345, 0.6), (0.345, 0.055, 0.05), "cream", 0.01)
    box((0.5, -0.12, 0.8), (0.32, 0.05, 0.5), "gold", 0.018)
    box((-0.3, 0.12, 0.84), (0.42, 0.05, 0.42), "coral_soft", 0.018)
    for x in (0.4, 0.56):
        box((x, -0.35, 0.93), (0.09, 0.04, 0.2), "sage", 0.018)
        box((x + 0.03, -0.35, 0.84), (0.13, 0.04, 0.07), "sage", 0.018)


def gallon():
    """The blue drinking-water bottle by the door."""
    lathe([(0, 0), (0.2, 0), (0.23, 0.04), (0.23, 0.2), (0.21, 0.23), (0.23, 0.26), (0.23, 0.42), (0.2, 0.5), (0.08, 0.57), (0.08, 0.66), (0, 0.66)], "sky", seg=22)
    cyl((0, 0, 0.67), 0.095, 0.07, "blue", seg=18, b=0.015)
    box((0, -0.225, 0.33), (0.2, 0.03, 0.12), "white", 0.01)


def cart():
    """A gerobak: the food cart that stops in front of the kos."""
    for x in (-0.3, 0.42):
        cyl((x, -0.3, 0.2), 0.2, 0.07, "ink", seg=20, axis="y", b=0.02)
        cyl((x, -0.3, 0.2), 0.07, 0.09, "cream", seg=14, axis="y")
        cyl((x, 0.3, 0.2), 0.2, 0.07, "ink", seg=20, axis="y", b=0.02)
    box((0.05, 0, 0.5), (1.3, 0.62, 0.42), "teal_mid", 0.03)
    box((0.05, -0.315, 0.5), (1.12, 0.02, 0.26), "cream", 0.01)
    for x in (-0.3, 0.05, 0.4):
        box((x, -0.33, 0.5), (0.2, 0.02, 0.14), "gold", 0.01)
    box((0.05, 0, 0.73), (1.4, 0.7, 0.05), "wood", 0.015)
    for x in (-0.6, 0.7):
        for y in (-0.3, 0.3):
            rod((x, y, 0.73), (x, y, 1.42), 0.022, "wood_dark", 6)
    for k, colour in enumerate(("gold", "cream", "gold", "cream", "gold", "cream", "gold")):
        box((-0.59 + k * 0.215, -0.02, 1.47), (0.215, 0.98, 0.05), colour, 0.012, 1, (-9, 0, 0))
        box((-0.59 + k * 0.215, -0.505, 1.34), (0.2, 0.03, 0.14), colour, 0.02, 1)
    cyl((-0.25, -0.02, 0.86), 0.17, 0.24, "steel", seg=20, b=0.02)
    cyl((-0.25, -0.02, 1.0), 0.18, 0.04, "steel", seg=20, b=0.01)
    ball((-0.25, -0.02, 1.04), 0.03, "ink", 2)
    for x, m in ((0.18, "coral"), (0.32, "gold"), (0.46, "leaf_light")):
        cyl((x, -0.1, 0.83), 0.055, 0.16, m, seg=14, b=0.01)
    rod((0.1, -0.1, 1.42), (0.1, -0.1, 1.3), 0.01, "ink", 5)
    ball((0.1, -0.1, 1.25), 0.065, "street", 3)
    rod((0.7, -0.2, 0.62), (1.02, -0.2, 0.68), 0.025, "wood_dark", 8)
    rod((0.7, 0.2, 0.62), (1.02, 0.2, 0.68), 0.025, "wood_dark", 8)


def bench():
    """A wooden bench, a glass of tea left on it."""
    for y in (-0.16, 0, 0.16):
        box((0, y, 0.44), (1.4, 0.13, 0.05), "wood", 0.015)
    for z in (0.66, 0.83):
        box((0, 0.27, z), (1.4, 0.05, 0.12), "wood", 0.015, 2, (-8, 0, 0))
    for x in (-0.56, 0.56):
        box((x, 0, 0.21), (0.08, 0.44, 0.42), "teal", 0.02)
        rod((x, 0.23, 0.42), (x, 0.3, 0.92), 0.03, "teal", 8)
    cyl((0.34, -0.06, 0.54), 0.05, 0.14, "gold_soft", r2=0.06, seg=16)


def gas():
    """The green three-kilo canister of every kitchen."""
    lathe([(0, 0.05), (0.2, 0.05), (0.25, 0.14), (0.25, 0.34), (0.19, 0.46), (0, 0.5)], "leaf_light", seg=22)
    cyl((0, 0, 0.03), 0.17, 0.06, "leaf", seg=20)
    for k in range(4):
        a = k * math.pi / 2 + 0.7
        rod((0.13 * math.cos(a), 0.13 * math.sin(a), 0.44), (0.13 * math.cos(a), 0.13 * math.sin(a), 0.6), 0.016, "leaf", 6)
    tube([(0.13 * math.cos(2 * math.pi * k / 16), 0.13 * math.sin(2 * math.pi * k / 16), 0.61) for k in range(16)] + [(0.13, 0, 0.61)], 0.02, "leaf", 8, 3)
    cyl((0, 0, 0.53), 0.04, 0.08, "gold", seg=12)


def signpost():
    rod((0, 0, 0), (0, 0, 1.3), 0.05, "wood_dark", 10)
    slab([(-0.5, 0.86), (0.42, 0.86), (0.66, 1.09), (0.42, 1.32), (-0.5, 1.32)], 0.1, "gold", (0, -0.12, 0), 0.03)
    slab([(-0.22, 0.95), (0.12, 0.95), (0.12, 1.1), (-0.05, 1.24), (-0.22, 1.1)], -0.03, "teal", (0, -0.115, 0), 0.006)


def mailbox():
    rod((0, 0, 0), (0, 0, 0.62), 0.05, "wood_dark", 10)
    slab([(x, z + 0.6) for x, z in arch(0.4, 0.42)], 0.62, "teal_mid", (0, -0.36, 0), 0.03)
    slab([(x, z + 0.63) for x, z in arch(0.33, 0.36)], -0.03, "teal", (0, -0.355, 0), 0.01)
    box((0, -0.39, 0.86), (0.16, 0.02, 0.03), "gold", 0.008)
    rod((0.22, 0.05, 0.75), (0.22, 0.05, 1.15), 0.02, "gold", 6)
    box((0.22, 0.14, 1.1), (0.03, 0.2, 0.13), "gold", 0.01)


def water_tank():
    """The blue "toren" that stands beside nearly every Indonesian house."""
    for x in (-0.32, 0.32):
        for y in (-0.32, 0.32):
            rod((x, y, 0), (x * 0.9, y * 0.9, 2.5), 0.035, "steel", 6)
    for z in (0.9, 1.75):
        for a, b in (((-0.31, -0.31), (0.31, -0.31)), ((0.31, -0.31), (0.31, 0.31)), ((-0.31, 0.31), (-0.31, -0.31))):
            rod((*a, z), (*b, z), 0.022, "steel", 6, ends=False)
    box((0, 0, 2.52), (0.86, 0.86, 0.07), "wood", 0.015)
    lathe([(0, 0), (0.4, 0), (0.42, 0.05), (0.42, 0.24), (0.39, 0.28), (0.42, 0.32), (0.42, 0.52), (0.39, 0.56), (0.42, 0.6), (0.41, 0.78), (0.26, 0.92), (0.15, 0.94), (0.15, 1.0), (0, 1.0)], "blue", (0, 0, 2.56), 22)
