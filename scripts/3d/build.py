# Makes Kozin's 3D pictures with Blender, from code only:
#
#   blender -b -P scripts/3d/build.py -- preview <out>   quick look, day and night
#   blender -b -P scripts/3d/build.py -- kos <out>       the kos for the live viewer
#   blender -b -P scripts/3d/build.py -- icons <out>     feature icons, roadside things
#
# "kos" writes kos.glb (shapes), day.png and night.png (all light and shadow
# painted onto one picture, so a phone has nothing to calculate), poster-*.png
# (the same view as a still) and kos.json (camera and room positions).
# scripts/3d/finish.mjs then shrinks everything into public/landing.
import json
import math
import os
import sys
import time

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import icons
import kit
import kos

ARGS = sys.argv[sys.argv.index("--") + 1:]
JOB, OUT = ARGS[0], ARGS[1]
FAST = "fast" in ARGS
os.makedirs(OUT, exist_ok=True)
START = time.time()

# The first view of the house; the viewer on the page starts from exactly here.
VIEW = dict(target=(0.0, -0.6, 2.86), turn=-15.0, rise=9.5, distance=27.0, fov=21.8, aspect=1.25)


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
    b.margin = 6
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
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "kos.glb"), export_format="GLB", use_selection=True, export_normals=False,
                              export_materials="NONE", export_animations=False, export_skins=False, export_morph=False, export_attributes=False)
    with open(os.path.join(OUT, "kos.json"), "w") as f:
        json.dump(dict(view=VIEW, front=round(kos.FRONT, 3), floor=kos.H, rooms=kos.spots(), halos=kit.HALOS), f)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if JOB in ("preview", "kos"):
        sun = setup(48 if JOB == "preview" else 256)
        kos.build()
        say("built", len(bpy.data.objects), "objects")
        if JOB == "preview":
            camera(1100)
            for name, night in (("day", False), ("night", True)):
                light(sun, night)
                shoot(f"preview-{name}.png")
            return
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "kos.blend"))
        camera(1500)
        for name, night in (("day", False), ("night", True)):
            light(sun, night)
            if not FAST:
                shoot(f"poster-{name}.png")
        ob, parts = join()
        drop_hidden(ob)
        size = 1024 if FAST else 2048
        unwrap(ob, 1.5 / size)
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
    with kit.at(turn=-24 if name in ("road-scooter", "road-house") else -16 if road else -20):
        draw()
    light(sun, False)
    corners = [o.matrix_world @ Vector(c) for o in bpy.data.objects if o.type == "MESH" for c in o.bound_box]
    # road things stand on the bottom edge; icons sit in the middle
    fit = camera(240 if road else 224)
    way = (Vector((0, -math.cos(math.radians(16)), math.sin(math.radians(16))))).normalized()
    fit.data.type = "ORTHO"
    fit.rotation_euler = (-way).to_track_quat("-Z", "Y").to_euler()
    flat = [fit.rotation_euler.to_matrix().inverted() @ c for c in corners]
    x0, x1 = min(c.x for c in flat), max(c.x for c in flat)
    y0, y1 = min(c.y for c in flat), max(c.y for c in flat)
    side = max(x1 - x0, y1 - y0) * (1.02 if road else 1.08)
    fit.data.sensor_fit = "AUTO"
    fit.data.ortho_scale = side
    mid = Vector(((x0 + x1) / 2, y0 + side / 2 - side * 0.01 if road else (y0 + y1) / 2, 0))
    fit.location = fit.rotation_euler.to_matrix() @ mid + way * 20
    s.render.resolution_x = s.render.resolution_y = 240 if road else 224
    shoot(name + ".png")


main()
