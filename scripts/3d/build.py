# Makes Kozin's 3D pictures with Blender, from code only:
#
#   blender -b -P scripts/3d/build.py -- kos <out>       the kos for the live viewer
#   blender -b -P scripts/3d/build.py -- home <out>      the house on the Dashboard
#   blender -b -P scripts/3d/build.py -- cat <out>       the cat on the Dashboard
#   blender -b -P scripts/3d/build.py -- icons <out>     icons, roadside things, the four steps
#
# Add "fast" for a rough draft, "look" to stop after the stills. Each of the first three writes model.glb
# (shapes), day.png and night.png (all light and shadow painted onto one
# picture, so a phone has nothing to calculate), poster-*.png (the same view as
# a still) and model.json (camera, parts and room positions).
# scripts/3d/finish.mjs then shrinks everything into public/landing.
import json
import math
import os
import sys
import time

import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import friends
import icons
import kit
import kos

ARGS = sys.argv[sys.argv.index("--") + 1:]
JOB, OUT = ARGS[0], ARGS[1]
FAST = "fast" in ARGS
os.makedirs(OUT, exist_ok=True)
START = time.time()

# The first view of each model; the viewer on the page starts from exactly here.
VIEWS = dict(
    kos=dict(target=(0.22, -0.8, 2.78), turn=-15.0, rise=9.5, distance=28.4, fov=21.8, aspect=1.25),
    home=dict(target=(0.03, 0.0, 0.99), turn=-16.0, rise=12.0, distance=12.0, fov=15.4, aspect=1.1),
    cat=dict(target=(0.0, 0.0, 0.72), turn=14.0, rise=12.0, distance=12.0, fov=11.2, aspect=1.1),
)
VIEW = VIEWS.get(JOB, VIEWS["kos"])


def say(*a):
    print(f"[{time.time() - START:6.1f}s]", *a, flush=True)


def eye(turn, rise, distance=VIEW["distance"]):
    a, e = math.radians(turn), math.radians(rise)
    t = Vector(VIEW["target"])
    return t + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * distance


def setup(samples):
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            for d in prefs.devices:
                d.use = d.type == kind
            s.cycles.device = "GPU"
            break
        except TypeError:
            continue
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 6
    s.cycles.sample_clamp_indirect = 4
    s.render.film_transparent = True
    # keeps the brand colours as they are
    try:
        s.view_settings.view_transform = "Khronos PBR Neutral"
    except TypeError:
        s.view_settings.view_transform = "Standard"
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA"
    s.world = s.world or bpy.data.worlds.new("w")
    if s.world.node_tree is None:
        s.world.use_nodes = True
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    s.collection.objects.link(sun)
    return sun


def light(sun, night):
    s = bpy.context.scene
    bg = next(n for n in s.world.node_tree.nodes if n.type == "BACKGROUND")
    if night:
        bg.inputs[0].default_value = (0.07, 0.17, 0.23, 1)
        bg.inputs[1].default_value = 1.0
        sun.data.energy, sun.data.color, sun.data.angle = 0.8, (0.72, 0.86, 1.0), 0.2
    else:
        bg.inputs[0].default_value = (0.80, 0.93, 1.0, 1)
        bg.inputs[1].default_value = 0.95
        sun.data.energy, sun.data.color, sun.data.angle = 3.0, (1.0, 0.92, 0.78), 0.12
    # from the front left, high enough to throw a shadow into the rooms
    sun.rotation_euler = Vector((0.55, 0.95, -0.72)).to_track_quat("-Z", "Y").to_euler()
    for o in s.objects:
        if o.name.startswith("lamp"):
            o.data.energy = o["night"] if night else o["day"]
    kit.set_glow(night)


def camera(width):
    s = bpy.context.scene
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    s.collection.objects.link(cam)
    s.camera = cam
    cam.location = eye(VIEW["turn"], VIEW["rise"])
    cam.rotation_euler = (Vector(VIEW["target"]) - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.sensor_fit = "VERTICAL"
    cam.data.angle = math.radians(VIEW["fov"])
    cam.data.clip_end = 100
    s.render.resolution_x, s.render.resolution_y = width, round(width / VIEW["aspect"])
    return cam


def shoot(name):
    s = bpy.context.scene
    s.render.filepath = os.path.join(OUT, name)
    bpy.ops.render.render(write_still=True)
    say("wrote", name)


def join():
    """All shapes into one mesh; every face remembers which part it belongs to."""
    parts = sorted({o["part"] for o in bpy.data.objects if o.type == "MESH"}, key=lambda p: (p != "house", p))
    obs = [o for o in bpy.data.objects if o.type == "MESH"]
    for o in obs:
        a = o.data.attributes.new("part", "INT", "FACE")
        a.data.foreach_set("value", [parts.index(o["part"])] * len(o.data.polygons))
    bpy.ops.object.select_all(action="DESELECT")
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply()  # the first one may have been pulled out
    ob.name = "kos"
    m = ob.modifiers.new("n", "WEIGHTED_NORMAL")
    m.keep_sharp = True
    bpy.ops.object.modifier_apply(modifier="n")
    return ob, parts


def drop_hidden(ob):
    """Cut away faces no visitor can see; they stay in the scene as shadow casters."""
    me = ob.data
    verts = [v.co.copy() for v in me.vertices]
    polys = [tuple(p.vertices) for p in me.polygons]
    tree = BVHTree.FromPolygons(verts, polys)
    eyes = [eye(t, r) for t in range(-42, 43, 12) for r in (1, 12, 26)]
    keep = []
    for p in me.polygons:
        c, n = p.center, p.normal
        points = [c + n * 0.004] + [c.lerp(verts[v], 0.85) + n * 0.004 for v in p.vertices]
        seen = False
        for e in eyes:
            if (e - c).dot(n) <= 0:
                continue
            for q in points:
                if tree.ray_cast(q, (e - q).normalized())[0] is None:
                    seen = True
                    break
            if seen:
                break
        keep.append(seen)
    cut(ob, keep)


def drop_buried(ob):
    """For the small models, whose parts turn: cut only what is buried inside its own part."""
    me = ob.data
    verts = [v.co.copy() for v in me.vertices]
    ids = [0] * len(me.polygons)
    me.attributes["part"].data.foreach_get("value", ids)
    round_about = [Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e))) for e in (-0.5, 0.1, 0.6, 1.1) for a in (k * math.pi / 6 for k in range(12))]
    trees = {i: BVHTree.FromPolygons(verts, [tuple(p.vertices) for p, j in zip(me.polygons, ids) if j == i]) for i in set(ids)}
    keep = []
    for p, i in zip(me.polygons, ids):
        c, n = p.center, p.normal
        points = [c + n * 0.003] + [c.lerp(verts[v], 0.9) + n * 0.003 for v in p.vertices]
        ahead = sorted((d for d in round_about if d.dot(n) > 0), key=lambda d: -d.dot(n))
        keep.append(any(trees[i].ray_cast(q, d)[0] is None for d in ahead for q in points))
    cut(ob, keep)


def cut(ob, keep):
    me = ob.data
    say("faces", len(keep), "visible", sum(keep))
    # face mode first: by corner points, hiding the back of a plain box would
    # take its front along
    bpy.context.tool_settings.mesh_select_mode = (False, False, True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="DESELECT")
    bpy.ops.object.mode_set(mode="OBJECT")
    me.polygons.foreach_set("select", [not k for k in keep])
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.separate(type="SELECTED")
    bpy.ops.object.mode_set(mode="OBJECT")


def unwrap(ob, margin):
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    for uv in list(ob.data.uv_layers):
        ob.data.uv_layers.remove(uv)
    ob.data.uv_layers.new(name="light")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0, area_weight=0.0)
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, margin_method="FRACTION", margin=margin, shape_method="CONCAVE")
    bpy.ops.object.mode_set(mode="OBJECT")
    say("unwrapped")


def bake(ob, name, size, samples):
    s = bpy.context.scene
    img = bpy.data.images.new(name, size, size, alpha=False, float_buffer=True)
    for m in ob.data.materials:
        nodes = m.node_tree.nodes
        n = nodes.get("bake") or nodes.new("ShaderNodeTexImage")
        n.name = "bake"
        n.image = img
        nodes.active = n
    s.cycles.samples = samples
    b = s.render.bake
    b.use_pass_direct = b.use_pass_indirect = b.use_pass_diffuse = b.use_pass_emit = True
    b.use_pass_glossy = b.use_pass_transmission = False
    b.margin = 6 if JOB == "kos" else 16
    bpy.ops.object.bake(type="COMBINED")
    s.render.image_settings.color_mode = "RGB"
    img.save_render(os.path.join(OUT, name + ".png"), scene=s)
    s.render.image_settings.color_mode = "RGBA"
    say("baked", name)


def export(ob, parts):
    """One mesh per part, turned around its own spot, without materials."""
    me = ob.data
    plain = bpy.data.materials.new("light")
    me.materials.clear()
    me.materials.append(plain)
    ids = [0] * len(me.polygons)
    me.attributes["part"].data.foreach_get("value", ids)
    pieces = []
    for i, name in enumerate(parts):
        if i not in ids:
            continue
        o = ob.copy()
        o.data = me.copy()
        bpy.context.scene.collection.objects.link(o)
        import bmesh
        bm = bmesh.new()
        bm.from_mesh(o.data)
        layer = bm.faces.layers.int["part"]
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f[layer] != i], context="FACES")
        pivot = Vector(kit.PIVOTS[name])
        bmesh.ops.translate(bm, vec=-pivot, verts=bm.verts)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        bm.to_mesh(o.data)
        say(name, len(bm.faces), "triangles")
        bm.free()
        o.data.attributes.remove(o.data.attributes["part"])
        o.location = pivot
        o.name = o.data.name = name
        pieces.append(o)
    bpy.ops.object.select_all(action="DESELECT")
    for o in pieces:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "model.glb"), export_format="GLB", use_selection=True, export_normals=False,
                              export_materials="NONE", export_animations=False, export_skins=False, export_morph=False, export_attributes=False)
    info = dict(view=VIEW, halos=kit.HALOS, parents={k: v for k, v in kit.PARENTS.items() if v != "house"}, away={k: v for k, v in kit.AWAY.items() if any(v)})
    if JOB == "kos":
        info.update(front=round(kos.FRONT, 3), rooms=kos.spots())
    with open(os.path.join(OUT, "model.json"), "w") as f:
        json.dump(info, f)


def spread():
    """Pull the moving parts a little out of each other before the light is
    painted. Where two parts touch no light comes in, and the page would show
    black there as soon as one of them moves. The viewer puts them back."""
    def total(name):
        own = Vector(kit.AWAY.get(name, (0, 0, 0)))
        return own + total(kit.PARENTS[name]) if name in kit.PARENTS else own
    for o in bpy.data.objects:
        if o.type == "MESH":
            o.matrix_world = Matrix.Translation(total(o["part"]))
    for name in kit.PIVOTS:
        kit.PIVOTS[name] = tuple(Vector(kit.PIVOTS[name]) + total(name))


def rest(on):
    """Put the parts in their resting place for the still, and back again."""
    pose = friends.REST.get(JOB, dict(turn={}, hide=[]))
    for o in bpy.data.objects:
        name = o.get("part")
        if name in pose["turn"]:
            p = Matrix.Translation(kit.PIVOTS[name])
            o.matrix_world = p @ Matrix.Rotation(math.radians(pose["turn"][name]), 4, "Z") @ p.inverted() if on else Matrix.Identity(4)
        if name in pose["hide"]:
            o.hide_render = on


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if JOB in VIEWS:
        big = JOB == "kos"
        sun = setup(32 if FAST else 256)
        {"kos": kos.build, "home": friends.home, "cat": friends.cat}[JOB]()
        say("built", len(bpy.data.objects), "objects")
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, JOB + ".blend"))
        camera(1500 if big else 640)
        rest(True)
        for name, night in (("day", False), ("night", True)):
            light(sun, night)
            shoot(f"poster-{name}.png")
        if "look" in ARGS:
            return
        rest(False)
        spread()
        ob, parts = join()
        (drop_hidden if big else drop_buried)(ob)
        size = 2048 if big and not FAST else 1024
        # the small models are shown small: more room between the pieces, or their edges mix
        unwrap(ob, (1.5 if big else 7) / size)
        for name, night in (("day", False), ("night", True)):
            light(sun, night)
            bake(ob, name, size, 64 if FAST else 420)
        export(ob, parts)
    if JOB == "icons":
        sun = setup(24 if FAST else 160)
        only = [a for a in ARGS[2:] if a in icons.ALL]
        for name, draw in icons.ALL.items():
            if not only or name in only:
                still(sun, name, draw)
    say("done")


def still(sun, name, draw):
    """One object alone on a clear background, filling the picture."""
    s = bpy.context.scene
    for o in list(bpy.data.objects):
        if o != sun:
            bpy.data.objects.remove(o, do_unlink=True)
    road = name.startswith("road-")
    step = name in icons.STEPS
    size = 600 if step else 240 if road else 144 if name in icons.SMALL else 224
    wide = icons.STEP_SHAPE if step else 1.0  # width against height
    with kit.at(turn=-24 if name in ("road-scooter", "road-house", "road-bicycle", "road-cart") else -16 if road else -14 if step else -20):
        draw()
    light(sun, False)
    corners = [o.matrix_world @ Vector(c) for o in bpy.data.objects if o.type == "MESH" for c in o.bound_box]
    # road things stand on the bottom edge; icons sit in the middle
    fit = camera(size)
    way = (Vector((0, -math.cos(math.radians(16)), math.sin(math.radians(16))))).normalized()
    fit.data.type = "ORTHO"
    fit.rotation_euler = (-way).to_track_quat("-Z", "Y").to_euler()
    flat = [fit.rotation_euler.to_matrix().inverted() @ c for c in corners]
    x0, x1 = min(c.x for c in flat), max(c.x for c in flat)
    y0, y1 = min(c.y for c in flat), max(c.y for c in flat)
    side = max(x1 - x0, (y1 - y0) * wide) * (1.02 if road or step else 1.08)
    fit.data.sensor_fit = "AUTO"
    fit.data.ortho_scale = side
    mid = Vector(((x0 + x1) / 2, y0 + side / 2 - side * 0.01 if road else (y0 + y1) / 2, 0))
    fit.location = fit.rotation_euler.to_matrix() @ mid + way * 20
    s.render.resolution_x, s.render.resolution_y = size, round(size / wide)
    shoot(name + ".png")


main()
