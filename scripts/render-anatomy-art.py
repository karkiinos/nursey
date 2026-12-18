"""Render the Visual Study lesson pictures and sidebar icon from public/anatomy/*.glb. Blender 5.x.

    blender --background --factory-startup --python scripts/render-anatomy-art.py -- SETS_JSON OUT_DIR

SETS_JSON is the SETS list from src/lib/anatomy.ts saved as JSON, with `around` filled in and `view` = the first part's view.
Writes 00.png, 01.png... and icon.png. They are packed (5 across, 240px each) into public/anatomy/sets.webp and icon.webp;
test.png (the Test banner) becomes test.webp.
"""
import json
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sets_file, out = sys.argv[-2:]
root = Path(__file__).resolve().parents[1] / "public" / "anatomy"
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
for layer in ("bones", "muscles", "tissue"):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(root / f"{layer}.glb"))
    for o in set(bpy.data.objects) - before:
        o["layer"] = layer
scene.render.engine = "BLENDER_WORKBENCH"
scene.render.film_transparent = True
scene.render.resolution_x = scene.render.resolution_y = 480
shading = scene.display.shading
shading.light, shading.color_type, shading.show_cavity = "STUDIO", "OBJECT", True
scene.view_settings.view_transform = "Standard"
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
cam.data.type = "ORTHO"
scene.collection.objects.link(cam)
scene.camera = cam

FROM = {"front": (-.25, .1, 1), "back": (.2, .15, -1), "side": (-1, .1, .35), "inner": (1, .1, .3), "corner": (-.68, .12, .78)}
COLOR = {"bones": (.9, .72, .4, 1), "muscles": (.74, .13, .12, 1), "tissue": (.1, .42, .78, 1)}
# Same list as in src/components/anatomyScene.ts
WHOLE = {"true-ribs", "false-ribs", "floating-ribs", "hip-bone", "costal-cartilage", "levator-ani"}
PLAIN = (.82, .8, .75, 1)


def shoot(name, parts, around, one_side, view, green=None):
    shown, lo, hi = [], [9] * 3, [-9] * 3
    for o in bpy.data.objects:
        if o.type != "MESH":
            continue
        part, _, side = o.name.partition("_")
        o.hide_render = part not in set(parts) | set(around) or bool(one_side and side == "L" and part not in WHOLE)
        o.color = COLOR[o["layer"]] if part in parts else PLAIN
        if green:  # the Test banner: one glowing bone in a pale skull
            o.color = (.1, .75, .38, 1) if part == green else (.9, .91, .93, 1)
        if part in parts and not o.hide_render:
            shown.append(o)
    for o in shown:
        for c in o.bound_box:
            p = o.matrix_world @ Vector(c)
            lo, hi = [min(a, b) for a, b in zip(lo, p)], [max(a, b) for a, b in zip(hi, p)]
    middle = (Vector(lo) + Vector(hi)) / 2
    x, y, z = FROM.get(view, FROM["corner"])
    away = Vector((x, -z, y)).normalized()
    cam.location = middle + away * 4
    cam.rotation_euler = away.to_track_quat("Z", "Y").to_euler()
    cam.data.ortho_scale = max(b - a for a, b in zip(lo, hi)) * 1.12
    scene.render.filepath = str(Path(out) / f"{name}.png")
    bpy.ops.render.render(write_still=True)


sets = json.loads(Path(sets_file).read_text())
for i, s in enumerate(sets):
    if s["id"] == "joints":  # spread over the whole body: show the chest, or nothing can be made out
        s["parts"], s["oneSide"] = ["costal-cartilage", "intervertebral-discs"], False
    shoot(f"{i:02d}", s["parts"], s["around"], s.get("oneSide"), s["view"])
for c in COLOR:
    COLOR[c] = (.93, .88, .78, 1)
shoot("icon", sets[0]["parts"], sets[0]["around"], False, "corner")
shoot("test", sets[0]["parts"], sets[0]["around"], False, "corner", "sphenoid")
