"""Build the Nursely bear, everything it can wear, and the daily crate. Blender 5.x.

    blender --background --factory-startup --python scripts/build-bear.py -- [--export] [--renders DIR]

--export writes public/bear/*.glb. --renders writes PNG pictures (item thumbnails, crate, fallback poses)
for scripts/pack-bear-art.py. Coordinates use the viewer's +Y up, +Z forward convention.
Material names Fur, FurLight, Shirt and Trim are recoloured in the browser (src/components/bearScene.ts).
"""
import sys
from math import cos, sin, pi, radians, copysign, atan2
from pathlib import Path

import bpy
from mathutils import Vector, Matrix, Euler
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
EXPORT = "--export" in args
RENDERS = Path(args[args.index("--renders") + 1]) if "--renders" in args else None
ONLY = args[args.index("--only") + 1].split(",") if "--only" in args else None
OUT = Path(__file__).resolve().parents[1] / "public" / "bear"

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def vec(p):
    return Vector((p[0], -p[2], p[1]))


def back(p):
    return Vector((p[0], p[2], -p[1]))


origins = {None: Vector((0, 0, 0))}


def group(name, parent=None, center=(0, 0, 0)):
    o = bpy.data.objects.new(name, None)
    scene.collection.objects.link(o)
    origins[o] = vec(center)
    o.parent = parent
    o.location = origins[o] - origins[parent]
    return o


mats = {}


def paint(name, color, rough=.7, metal=0, glow=0):
    if name in mats:
        return mats[name]
    rgb = [((int(color[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (0, 2, 4)]
    m = bpy.data.materials.new(name)
    if not m.node_tree:
        m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = rgb + [1]
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if glow:
        b.inputs["Emission Color"].default_value = rgb + [1]
        b.inputs["Emission Strength"].default_value = glow
    mats[name] = m
    return m


# name: hex, roughness, metal
P = {
    "Fur": ("D98F52",), "FurLight": ("FFE3BE",), "Blush": ("FF7F8E",), "Shirt": ("A9C8FA",), "Trim": ("86AEF2",),
    "Eye": ("1B1413", .25), "Shine": ("FFFFFF", .3), "Nose": ("5A2D22", .35), "Mouth": ("3B2019", .6),
    "White": ("FFFDF8",), "Cream": ("FFF0D2",), "Red": ("F2545B",), "DeepRed": ("CF3646",),
    "Pink": ("FF9CC2",), "HotPink": ("F25C97",), "Lilac": ("C7A8F5",), "Violet": ("8F68DC",),
    "Sky": ("8CC9FF",), "Blue": ("3F82F0",), "Navy": ("2F3F73",), "Mint": ("9BE3C0",),
    "Green": ("6CC46A",), "Leaf": ("3F9C50",), "Yellow": ("FFD25E",), "Gold": ("FFC53D", .32, .25),
    "Orange": ("FF9A48",), "Brown": ("8A5433",), "DarkBrown": ("553021",), "Bun": ("F4A340", .4),
    "Black": ("2B2833", .5), "Steel": ("D5DCEA", .3, .3), "Tube": ("53648C", .5),
    "Wood": ("E3A86B",), "WoodDark": ("BF7F48",), "Tea": ("D9A273", .35), "Glass": ("DFF1FF", .2),
}


def mat(n):
    return paint(n, *P[n])


def xf(at=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    if isinstance(scale, (int, float)):
        scale = (scale,) * 3
    return (Matrix.Translation(at) @ Euler([radians(a) for a in rot]).to_matrix().to_4x4()
            @ Matrix.Diagonal((*scale, 1)))


shade_fns = {}


def add(parent, m, me, T=Matrix(), shade=None, flat=False):
    """me holds viewer-space points; move them by T, then into Blender space."""
    me.transform(T)
    for v in me.vertices:
        v.co = vec(v.co) - origins[parent]
    if T.determinant() < 0:
        me.flip_normals()
    me.update()
    me.materials.clear()
    me.materials.append(mat(m))
    me.polygons.foreach_set("use_smooth", [not flat] * len(me.polygons))
    o = bpy.data.objects.new(m, me)
    scene.collection.objects.link(o)
    o.parent = parent
    if shade:
        shade_fns[o.name] = shade
    return o


def pydata(points, faces):
    me = bpy.data.meshes.new("m")
    me.from_pydata([tuple(p) for p in points], [], faces)
    me.update()
    return me


def smooth_rings(rings, sub):
    """Catmull-Rom through the control rings so a handful of numbers gives a soft shape."""
    if sub < 2:
        return rings
    out = []
    for i in range(len(rings) - 1):
        p0, p1, p2, p3 = rings[max(i - 1, 0)], rings[i], rings[i + 1], rings[min(i + 2, len(rings) - 1)]
        for s in range(sub):
            t = s / sub
            out.append([.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t
                              + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(p0, p1, p2, p3)])
    return out + [list(rings[-1])]


def loft(parent, m, rings, n=28, sub=3, sq=2.0, T=Matrix(), shade=None, ripple=None):
    """Stack of rounded rings: (height, half width, half depth, depth offset). sq > 2 = boxier."""
    rings = [list(r) + [0] * (4 - len(r)) for r in rings]
    if rings[0][0] > rings[-1][0]:             # always build upwards so faces point out
        rings.reverse()
    rings = smooth_rings(rings, sub)
    pts = []
    for j, (y, rx, rz, z) in enumerate(rings):
        for i in range(n):
            a = 2 * pi * i / n
            k = 1 + (ripple(a, j / (len(rings) - 1)) if ripple else 0)
            s, c = sin(a), cos(a)
            pts.append((max(rx, .001) * copysign(abs(s) ** (2 / sq), s) * k, y,
                        max(rz, .001) * copysign(abs(c) ** (2 / sq), c) * k + z))
    faces = [tuple(reversed(range(n))), tuple(range(len(pts) - n, len(pts)))]
    for j in range(len(rings) - 1):
        for i in range(n):
            a, b = j * n + i, j * n + (i + 1) % n
            faces.append((a, b, b + n, a + n))
    return add(parent, m, pydata(pts, faces), T, shade)


def ball(parent, m, at, r, rot=(0, 0, 0), n=20, shade=None):
    if isinstance(r, (int, float)):
        r = (r, r, r)
    h = n // 2
    pts = [(0, -1, 0)] + [(sin(pi * j / h) * sin(2 * pi * i / n), -cos(pi * j / h), sin(pi * j / h) * cos(2 * pi * i / n))
                          for j in range(1, h) for i in range(n)] + [(0, 1, 0)]
    f = [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)]
    for j in range(h - 2):
        for i in range(n):
            a, b = 1 + j * n + i, 1 + j * n + (i + 1) % n
            f.append((a, b, b + n, a + n))
    top = len(pts) - 1
    f += [(top, top - n + i, top - n + (i + 1) % n) for i in range(n)]
    return add(parent, m, pydata(pts, f), xf(at, rot, r), shade)


def from_object(o):
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    return me


def rbox(parent, m, at, size, r, rot=(0, 0, 0), seg=3):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    b = o.modifiers.new("b", "BEVEL")
    b.width, b.segments, b.harden_normals = r, seg, False
    o.modifiers.new("w", "WEIGHTED_NORMAL").keep_sharp = True
    o.data.polygons.foreach_set("use_smooth", [True] * 6)
    return add(parent, m, from_object(o), xf(at, rot))


def tube(parent, m, points, r, closed=False, res=4, T=Matrix()):
    cu = bpy.data.curves.new("c", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth, cu.bevel_resolution, cu.resolution_u, cu.use_fill_caps = r, 1, res, True
    s = cu.splines.new("BEZIER")
    s.bezier_points.add(len(points) - 1)
    for bp, co in zip(s.bezier_points, points):
        bp.co = co
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    s.use_cyclic_u = closed
    o = bpy.data.objects.new("c", cu)
    scene.collection.objects.link(o)
    bpy.context.view_layer.update()
    return add(parent, m, from_object(o), T)


def shape(parent, m, outline, depth, T, bevel=.03):
    """A flat outline (x, y) puffed into a rounded slab facing +Z."""
    cu = bpy.data.curves.new("s", "CURVE")
    cu.dimensions, cu.fill_mode = "2D", "BOTH"
    cu.extrude, cu.bevel_depth, cu.bevel_resolution = depth, bevel, 2
    s = cu.splines.new("POLY")
    s.points.add(len(outline) - 1)
    for p, co in zip(s.points, outline):
        p.co = (*co, 0, 1)
    s.use_cyclic_u = True
    o = bpy.data.objects.new("s", cu)
    scene.collection.objects.link(o)
    bpy.context.view_layer.update()
    me = from_object(o)
    ob = add(parent, m, me, T)
    return ob


def puff(parent, m, outline, depth, T, bevel=.03):
    """Like shape(), but domed on both sides. Keeps the points of hearts and stars clean."""
    n, size = len(outline), max(abs(c) for p in outline for c in p)
    pts = []
    for j in range(7):
        a = pi * (j + .5) / 7 - pi / 2
        k = cos(a) ** .45 * (1 + bevel / size)
        pts += [(x * k, y * k, (depth + bevel) * sin(a)) for x, y in outline]
    faces = [tuple(reversed(range(n))), tuple(range(6 * n, 7 * n))]
    for j in range(6):
        for i in range(n):
            a, b = j * n + i, j * n + (i + 1) % n
            faces.append((a, b, b + n, a + n))
    me = pydata(pts, faces)
    area = sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(outline, outline[1:] + outline[:1]))
    if area < 0:
        me.flip_normals()
    return add(parent, m, me, T)


def ring(r, y=0, z=0, n=12, rz=None):
    return [(r * sin(2 * pi * i / n), y, (rz or r) * cos(2 * pi * i / n) + z) for i in range(n)]


def heart(s=1, n=28):
    return [(s * 16 * sin(t) ** 3 / 17, s * (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)) / 17)
            for t in (2 * pi * (i + .5) / n for i in range(n))]     # half a step: no point lands on a sharp cusp


def star(s=1, inner=.52):
    out = []
    for i in range(10):
        a = pi * i / 5
        for k in ((-.07, .07) if i % 2 == 0 else (0,)):     # blunt tips
            r = s * (.96 if i % 2 == 0 else inner)
            out.append((r * sin(a + k), r * cos(a + k)))
    return out


# ------------------------------------------------------------------ the bear
def noise(p, f):
    """Cheap brush-stroke wobble, so flat colour looks hand painted."""
    return sin(p.x * f + p.y * f * .6) * sin(p.y * f * 1.3 - p.z * f) * sin(p.z * f * .8 + p.x * f * 1.7)


def mix(a, b, t):
    t = max(0, min(1, t))
    return [x + (y - x) * t for x, y in zip(a, b)]


def head_paint(p, n):
    c = mix([1, 1, 1], (.93, .87, .83), (p.y - 2.6) / .6)
    k = 1 + .02 * noise(p, 7)
    return [x * k for x in c]


def fur_paint(p, n):
    k = 1 + .04 * noise(p, 8)
    return [k, k, k]


def knit(p, n):
    k = 1 - .045 * (1 - cos(atan2(p.x, p.z) * 34)) / 2 + .03 * noise(p, 6)
    k *= .90 + .10 * min(1, max(0, (p.y - .35) / .7))
    return [k, k, k * 1.01]


bear = group("Bear")
head = group("Head", bear, (0, 1.72, 0))
EYE = (.42, 2.235)
SHOULDER = (.60, 1.42, .02)
PAW = (1.03, .80, .10)
armL = group("ArmL", bear, (-SHOULDER[0], SHOULDER[1], SHOULDER[2]))
armR = group("ArmR", bear, SHOULDER)
book = group("OpenBook", bear, (0, 1.0, .9))

# Soft marshmallow head: round cheeks, big low eyes, tiny muzzle.
face = loft(head, "Fur", [
    (1.50, .24, .22, .02), (1.53, .56, .50, .02), (1.66, .88, .75, .03), (1.90, 1.09, .90, .03),
    (2.20, 1.13, .94, .03), (2.52, 1.05, .88, .02), (2.80, .88, .74, 0), (3.00, .64, .54, -.02),
    (3.09, .30, .26, -.03),
], n=44, sub=3, sq=2.12, shade=head_paint)
surface = BVHTree.FromPolygons([back(v.co + origins[head]) for v in face.data.vertices], [p.vertices[:] for p in face.data.polygons])


def on_face(x, y, lift=0):
    hit, normal, *_ = surface.ray_cast(Vector((x, y, 4)), Vector((0, 0, -1)))
    return hit + normal * lift, normal


def cheek(at, r):
    """A see-through airbrushed circle that hugs the face, so it stays pink on any fur colour."""
    rings, n = 7, 24
    pts = [on_face(*at, .010)[0]]
    for j in range(1, rings + 1):
        for i in range(n):
            t = 2 * pi * i / n
            pts.append(on_face(at[0] + r[0] * j / rings * sin(t), at[1] + r[1] * j / rings * cos(t), .010)[0])
    faces = [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)]
    for j in range(rings - 1):
        for i in range(n):
            a, b = 1 + j * n + i, 1 + j * n + (i + 1) % n
            faces.append((a, b, b + n, a + n))
    me = pydata(pts, faces)
    add(head, "Blush", me, shade=lambda p, _: [1, 1, 1, .78 * max(0, 1 - ((p.x - at[0]) / r[0]) ** 2 - ((p.y - at[1]) / r[1]) ** 2) ** 1.2])


for s in (-1, 1):
    ball(head, "Fur", (s * .80, 2.93, -.06), (.37, .37, .22), (0, 0, -s * 18), n=24, shade=fur_paint)
    ball(head, "FurLight", (s * .81, 2.915, .085), (.235, .235, .15), (0, s * 10, -s * 18), n=20)
    e, en = on_face(s * EYE[0], EYE[1])
    turn = atan2(en.x, en.z) * 180 / pi
    eye = group("EyeL" if s < 0 else "EyeR", head, e)
    ball(eye, "Eye", e, (.118, .155, .055), (0, turn, 0), n=24)
    q = Euler((0, radians(turn), 0)).to_matrix()
    ball(eye, "Shine", e + q @ Vector((-.035, .058, .046)), (.044, .050, .016), (0, turn, 0), n=14)
    ball(eye, "Shine", e + q @ Vector((.040, -.062, .046)), (.021, .023, .012), (0, turn, 0), n=10)
    cheek((s * .70, 1.985), (.25, .17))
ball(head, "FurLight", (0, 1.985, .88), (.315, .215, .155), n=26)
loft(head, "Nose", [(-.055, .02, .02), (-.035, .05, .045), (.015, .100, .06), (.048, .088, .052), (.062, .04, .025)],
     n=20, sub=3, sq=2.1, T=xf((0, 2.075, 1.005), (-8, 0, 0)))
tube(head, "Mouth", [(-.115, 1.965, 1.016), (-.060, 1.925, 1.030), (0, 1.958, 1.036), (.060, 1.925, 1.030), (.115, 1.965, 1.016)], .0135, res=5)

# Chunky knit polo.
loft(bear, "Shirt", [
    (.30, .55, .46), (.31, .80, .67), (.40, .915, .77), (.65, .905, .765), (1.0, .82, .68),
    (1.35, .68, .55), (1.62, .50, .42), (1.70, .30, .28),
], n=68, sub=2, sq=2.35, shade=knit)
loft(bear, "Trim", [(.275, .74, .61), (.28, .87, .73), (.345, .945, .80), (.43, .93, .785), (.45, .86, .72)],
     n=36, sub=2, sq=2.35)
for s in (-1, 1):
    # Collar points folding over the chest.
    flap = [(0, .10), (.40, .16), (.47, .03), (.22, -.20), (.03, -.01)]
    shape(bear, "Trim", [(s * x, y) for x, y in flap][::s], .018, xf((0, 1.46, .575), (-24, s * 22, 0)), .022)
    ball(bear, "White", (0, 1.30 - .17 * (s + 1) / 2, .605 + .035 * (s + 1)), (.034, .034, .018), n=12)
    # Stubby legs and paws with painted toe lines.
    loft(bear, "Fur", [(.02, .22, .30, .14), (.0, .30, .40, .14), (.09, .345, .455, .14), (.24, .31, .40, .10),
                       (.42, .25, .28, 0), (.50, .20, .22, 0)], n=22, sub=2, sq=2.4, T=xf((s * .43, 0, 0)), shade=fur_paint)
    for t in (-.11, .11):
        x = s * .43 + t
        tube(bear, "Nose", [(x, .205, .555), (x, .14, .592), (x, .075, .59)], .011)

d = Vector(PAW) - Vector(SHOULDER)
for s, arm in ((-1, armL), (1, armR)):
    tilt = s * 90 - s * (90 - 34.7)
    # Built pointing down from the shoulder, then swung outwards.
    T = xf((s * SHOULDER[0], SHOULDER[1], SHOULDER[2]), (-7, 0, tilt))
    loft(arm, "Shirt", [(.16, .06, .06), (.13, .19, .20), (0, .275, .28), (-.25, .285, .29), (-.47, .275, .28), (-.53, .24, .245)],
         n=24, sub=2, sq=2.3, T=T, shade=fur_paint)
    loft(arm, "Trim", [(-.45, .25, .255), (-.46, .295, .30), (-.52, .305, .31), (-.575, .29, .295), (-.585, .22, .225)],
         n=24, sub=1, sq=2.3, T=T)
    loft(arm, "Fur", [(-.52, .20, .20), (-.62, .235, .235), (-.76, .245, .25), (-.88, .19, .20), (-.92, .08, .08)],
         n=22, sub=2, sq=2.3, T=T, shade=fur_paint)
    for k in (-.075, .075):
        tube(arm, "Nose", [(k, -.765, .248), (k, -.83, .232), (k, -.88, .185)], .010, T=T)

# Open book for the reading pose; both paws swing in to hold it.
for s in (-1, 1):
    rbox(book, "Violet", (s * .36, 1.02, 1.135), (.74, .64, .05), .022, (-14, s * 14, 0))
    rbox(book, "Cream", (s * .345, 1.03, 1.085), (.67, .58, .075), .03, (-14, s * 14, 0))
puff(book, "Yellow", heart(.13), .008, xf((.37, 1.03, 1.18), (-14, 14, 0)), .012)
puff(book, "Yellow", heart(.13), .008, xf((-.37, 1.03, 1.18), (-14, -14, 0)), .012)


# ------------------------------------------------------------------ things to wear
HOLD = Vector((1.00, 1.04, .64))      # where the right paw ends up when it holds something
items = {}


def item(slot):
    def wrap(fn):
        items[fn.__name__] = (slot, fn)
        return fn
    return wrap


def flower(g, at, rot, petal="White", s=1.0, middle="Yellow", n=6):
    T = xf(at, rot, s)
    for i in range(n):
        a = 2 * pi * i / n
        c = T @ Vector((.1 * sin(a), .1 * cos(a), 0))
        ball(g, petal, c, (.075 * s, .075 * s, .035 * s), rot, n=10)
    ball(g, middle, T @ Vector((0, 0, .02)), (.06 * s, .06 * s, .045 * s), rot, n=10)


def cross(g, m, at, rot, s):
    rbox(g, m, at, (s, s * .34, .04), .012, rot, 2)
    rbox(g, m, at, (s * .34, s, .041), .012, rot, 2)


@item("hat")
def cap(g):
    loft(g, "White", [(2.98, .40, .34, .06), (3.02, .53, .42, .06), (3.22, .60, .46, .06), (3.36, .57, .42, .05), (3.42, .42, .30, .04)],
         n=32, sub=3, sq=2.6)
    loft(g, "Sky", [(3.0, .52, .41, .06), (3.01, .575, .455, .06), (3.09, .60, .475, .06), (3.11, .54, .43, .06)], n=32, sub=2, sq=2.6)
    cross(g, "Red", (0, 3.245, .535), (-4, 0, 0), .17)


@item("hat")
def beanie(g):
    rib = lambda a, t: .018 * cos(a * 18)
    loft(g, "Pink", [(2.93, .70, .59, 0), (3.10, .70, .58, -.01), (3.34, .60, .50, -.02), (3.52, .38, .32, -.03), (3.58, .10, .09, -.03)], n=54, sub=3, ripple=rib)
    loft(g, "HotPink", [(2.80, .78, .66, .01), (2.82, .845, .725, .01), (2.94, .855, .73, .01), (3.05, .80, .68, .01), (3.06, .70, .58, .01)], n=54, sub=2, ripple=rib)
    for i in range(16):
        z = 1 - 2 * (i + .5) / 16
        r = (1 - z * z) ** .5
        ball(g, "White", (r * cos(i * 2.4) * .10, 3.66 + z * .10, r * sin(i * 2.4) * .10 - .03), .085, n=8)


@item("hat")
def bow(g):
    for s in (-1, 1):
        loft(g, "Red", [(0, .05, .05), (.10, .12, .10), (.28, .20, .13), (.38, .17, .11), (.42, .05, .04)], n=20, sub=3,
             T=xf((.62, 3.10, .30), (0, 15, -s * 82 - 14)))
        ball(g, "DeepRed", Vector((.62, 3.10, .42)) + Vector((s * .19, -s * .05, 0)), (.09, .022, .03), (0, 0, -14))
    ball(g, "DeepRed", (.62, 3.10, .34), (.095, .105, .11), n=16)


@item("hat")
def strawberry(g):
    loft(g, "Red", [(2.86, .70, .58, 0), (2.92, .80, .68, 0), (3.10, .76, .64, 0), (3.36, .58, .48, -.02), (3.55, .32, .26, -.03), (3.60, .08, .08, -.03)], n=36, sub=3, sq=2.2)
    for y, r, rz, n, o in ((2.98, .80, .685, 11, 0), (3.17, .735, .62, 10, .3), (3.35, .59, .49, 8, 0)):
        for i in range(n):
            a = 2 * pi * i / n + o
            ball(g, "Cream", (r * sin(a), y, rz * cos(a) - .01), (.028, .042, .02), (0, a * 180 / pi, 0), n=8)
    for i in range(6):
        a = i * 60
        ball(g, "Leaf", Vector((.19 * sin(radians(a)), 3.575, .19 * cos(radians(a)) - .03)), (.085, .03, .19), (22, a, 0), n=12)
    tube(g, "Leaf", [(0, 3.57, -.03), (.02, 3.70, -.03), (.08, 3.79, -.03)], .035)


@item("hat")
def frog(g):
    loft(g, "Green", [(2.83, .78, .66, 0), (2.86, .86, .74, 0), (3.02, .83, .71, 0), (3.22, .70, .59, -.01), (3.36, .44, .36, -.02), (3.39, .1, .1, -.02)], n=36, sub=3, sq=2.3)
    for s in (-1, 1):
        ball(g, "Green", (s * .38, 3.36, .20), (.21, .22, .19))
        ball(g, "White", (s * .385, 3.38, .315), (.14, .145, .10))
        ball(g, "Eye", (s * .375, 3.375, .395), (.07, .08, .035), n=14)
        ball(g, "Shine", (s * .375 - .02, 3.41, .425), .018, n=8)
        ball(g, "Pink", (s * .47, 3.05, .60), (.085, .05, .03), (0, s * 35, 0), n=12)
    tube(g, "Leaf", [(-.20, 3.10, .672), (0, 3.04, .725), (.20, 3.10, .672)], .018)


@item("hat")
def flowers(g):
    tube(g, "Leaf", ring(.79, 2.97, -.01, 14, .655), .045, True)
    for i, p in enumerate(("Pink", "White", "Lilac", "Yellow", "White", "Pink", "Lilac", "White", "Pink", "Yellow")):
        a = radians(i * 36)
        flower(g, (.81 * sin(a), 2.99, .68 * cos(a)), (-18 * cos(a), i * 36, 0), p, 1.25 if i % 2 == 0 else 1.0, "Orange" if p == "Yellow" else "Yellow")


@item("hat")
def party(g):
    T = xf((.05, 3.05, 0), (0, 0, -7))
    loft(g, "Sky", [(0, .42, .38), (.02, .44, .40), (.86, .05, .05), (.88, .02, .02)], n=32, sub=1, T=T)
    for y, r, m in ((.12, .395, "HotPink"), (.36, .28, "Yellow"), (.58, .18, "HotPink")):
        tube(g, m, ring(r, y, 0, 12, r * .92), .035, True, T=T)
    for i in range(12):
        z = 1 - 2 * (i + .5) / 12
        r = (1 - z * z) ** .5
        ball(g, "Yellow", T @ Vector((r * cos(i * 2.4) * .08, .93 + z * .08, r * sin(i * 2.4) * .08)), .062, n=8)


@item("hat")
def gradcap(g):
    loft(g, "Navy", [(2.95, .58, .48), (2.97, .64, .54), (3.16, .62, .52), (3.24, .5, .42)], n=32, sub=2, sq=2.3)
    rbox(g, "Navy", (0, 3.27, 0), (1.32, .075, 1.32), .03, (6, 45, 0))
    ball(g, "Gold", (0, 3.325, 0), (.06, .035, .06), n=12)
    tube(g, "Gold", [(0, 3.33, 0), (.38, 3.31, .28), (.62, 3.20, .46), (.64, 2.98, .49)], .02)
    loft(g, "Gold", [(0, .075, .075), (.03, .08, .08), (.20, .045, .045), (.25, .05, .05), (.29, .02, .02)], n=12, sub=2, T=xf((.64, 2.72, .49)))


@item("hat")
def chef(g):
    puff = lambda a, t: .06 * cos(a * 8) * min(1, t * 3)
    loft(g, "White", [(3.15, .50, .42), (3.28, .60, .52), (3.48, .74, .65), (3.66, .70, .62), (3.78, .42, .38), (3.80, .1, .1)], n=56, sub=3, ripple=puff)
    loft(g, "Cream", [(2.93, .56, .46), (2.95, .61, .51), (3.20, .60, .50), (3.23, .5, .42)], n=36, sub=2, sq=2.3)


@item("hat")
def crown(g):
    n = 40
    pts, f = [], []
    T = xf((0, 3.04, 0), (-3, 0, 0))
    for i in range(n):
        a = 2 * pi * i / n
        top = .20 + .20 * abs(cos(a * 2.5))
        for r, y in ((.56, 0), (.61, top), (.54, top), (.49, 0)):
            pts.append((r * sin(a), y, r * .86 * cos(a)))
    for i in range(n):
        j = (i + 1) % n
        for k in range(4):
            l = (k + 1) % 4
            f.append((i * 4 + k, j * 4 + k, j * 4 + l, i * 4 + l))
    add(g, "Gold", pydata(pts, f), T)
    tube(g, "Gold", ring(.57, .03, 0, 14, .57 * .86), .045, True, T=T)
    for i in range(5):
        a = 2 * pi * i / 5
        ball(g, "Gold", T @ Vector((.615 * sin(a), .42, .615 * .86 * cos(a))), .058, n=10)
        a += pi / 5
        ball(g, ("HotPink", "Sky", "Mint")[i % 3], T @ Vector((.585 * sin(a), .12, .585 * .86 * cos(a))), (.062, .062, .05), n=10)
    ball(g, "Red", T @ Vector((0, .17, .55)), (.09, .105, .05), n=14)


@item("hat")
def halo(g):
    tube(g, "Gold", ring(.50, 3.55, -.03, 16, .42), .062, True, T=xf((0, .02, 0), (0, 0, 0)))


@item("hat")
def bucket(g):
    loft(g, "Mint", [(2.98, .68, .57), (3.02, .70, .59), (3.28, .60, .51), (3.36, .50, .42), (3.38, .1, .1)], n=36, sub=3, sq=2.2)
    loft(g, "Mint", [(2.78, .98, .85), (2.76, 1.03, .90), (2.80, 1.02, .89), (3.02, .72, .61), (3.06, .64, .53)], n=40, sub=2, sq=2.1)
    tube(g, "White", ring(.715, 3.06, 0, 16, .605), .025, True)
    flower(g, (.30, 3.16, .545), (-12, 22, 0), "White", .95)


@item("face")
def glasses(g):
    for s in (-1, 1):
        T = xf((s * .42, 2.235, .955), (0, s * 14, 0))
        tube(g, "DarkBrown", [(.245 * sin(a), .245 * cos(a), 0) for a in (2 * pi * i / 14 for i in range(14))], .026, True, T=T)
        tube(g, "DarkBrown", [(s * .65, 2.27, .90), (s * .97, 2.33, .62), (s * 1.12, 2.36, .10)], .022)
    tube(g, "DarkBrown", [(-.18, 2.26, 1.005), (0, 2.295, 1.02), (.18, 2.26, 1.005)], .024)


def shades(g, outline, m, lens):
    for s in (-1, 1):
        T = xf((s * .42, 2.235, .975), (0, s * 14, 0))
        puff(g, m, outline(.28), .022, T, .03)
        puff(g, lens, outline(.215), .012, T @ Matrix.Translation((0, 0, .045)), .01)
        tube(g, m, [(s * .64, 2.28, .91), (s * .97, 2.33, .62), (s * 1.12, 2.36, .10)], .024)
    tube(g, m, [(-.18, 2.28, 1.02), (0, 2.30, 1.03), (.18, 2.28, 1.02)], .026)


@item("face")
def hearts(g):
    shades(g, heart, "HotPink", "Pink")


@item("face")
def stars(g):
    shades(g, lambda s: star(s * 1.18, .58), "Yellow", "Orange")


@item("face")
def facemask(g):
    crease = lambda a, t: .0
    ball(g, "Sky", (0, 1.95, .86), (.45, .285, .30), n=28)
    for y, z, w in ((2.04, 1.15, .24), (1.95, 1.166, .27), (1.86, 1.15, .24)):
        tube(g, "White", [(-w, y, z - .10), (-w * .5, y, z - .02), (0, y, z), (w * .5, y, z - .02), (w, y, z - .10)], .012)
    for s in (-1, 1):
        tube(g, "White", [(s * .38, 2.04, .97), (s * .86, 2.14, .72), (s * 1.14, 2.28, .10)], .018)
        tube(g, "White", [(s * .38, 1.84, .95), (s * .88, 1.86, .64), (s * 1.10, 1.95, .10)], .018)


@item("neck")
def stethoscope(g):
    tube(g, "Tube", [(-.34, 1.10, .735), (-.42, 1.32, .66), (-.50, 1.56, .40), (-.40, 1.66, .0), (0, 1.68, -.30), (.40, 1.66, .0), (.50, 1.56, .40),
                     (.42, 1.32, .66), (.36, 1.02, .76)], .040)
    tube(g, "Steel", [(-.34, 1.12, .735), (-.36, 1.0, .77), (-.45, .90, .785)], .026)
    tube(g, "Steel", [(-.34, 1.12, .735), (-.31, 1.0, .78), (-.23, .90, .80)], .026)
    ball(g, "White", (-.465, .88, .79), .045, n=10)
    ball(g, "White", (-.215, .88, .80), .045, n=10)
    for m, z, r in (("Steel", .80, .15), ("White", .835, .105)):
        ball(g, m, (.36, .92, z), (r, r, .05), (-8, 0, 0), n=20)


@item("neck")
def scarf(g):
    rib = lambda a, t: .02 * cos(a * 20)
    loft(g, "Red", [(1.36, .58, .52), (1.35, .74, .68), (1.46, .82, .76), (1.60, .80, .74), (1.66, .68, .62)], n=60, sub=3, ripple=rib)
    for y, m in ((.80, "White"), (.95, "Red"), (1.10, "White"), (1.25, "Red")):
        rbox(g, m, (.36, y, .80 - (y - .8) * .12), (.29, .17, .11), .04, (-7, 14, -4))
    rbox(g, "Red", (.35, .66, .815), (.29, .17, .11), .04, (-7, 14, -4))
    ball(g, "DeepRed", (.36, 1.41, .72), (.19, .16, .13), n=14)


@item("neck")
def bowtie(g):
    for s in (-1, 1):
        loft(g, "Violet", [(0, .04, .05), (.08, .09, .07), (.24, .15, .085), (.30, .13, .07), (.32, .04, .03)], n=20, sub=3, T=xf((0, 1.34, .74), (0, 0, -s * 90)))
        for x, y in ((.13, .03), (.22, -.06), (.23, .07)):
            ball(g, "Yellow", (s * x, 1.34 + y, .818), (.018, .018, .01), n=8)
    ball(g, "Lilac", (0, 1.34, .77), (.06, .07, .07), n=12)


@item("neck")
def locket(g):
    n = 21
    for i in range(n):
        t = -1 + 2 * i / (n - 1)
        ball(g, "White", (.50 * sin(t * 1.5), 1.12 + .40 * (1 - cos(t * 1.5)), .745 - .20 * abs(t) ** 2.2), .045, n=8)
    puff(g, "HotPink", heart(.16), .02, xf((0, .97, .775), (-8, 0, 0)), .04)


def cup(g, m, at, r=.17, h=.40):
    loft(g, m, [(0, r * .70, r * .70), (.01, r * .78, r * .78), (h, r, r), (h + .005, r * .9, r * .9)], n=24, sub=1, T=xf(at))


@item("hold")
def coffee(g):
    x, y, z = HOLD + Vector((-.02, -.13, .20))
    cup(g, "White", (x, y, z), .19, .44)
    loft(g, "Brown", [(.11, .163, .163), (.12, .175, .175), (.31, .193, .193), (.32, .18, .18)], n=24, sub=1, T=xf((x, y, z)))
    loft(g, "White", [(.43, .20, .20), (.44, .215, .215), (.49, .21, .21), (.53, .16, .16), (.54, .05, .05)], n=24, sub=2, T=xf((x, y, z)))
    puff(g, "Pink", heart(.085), .006, xf((x, y + .215, z + .19), (-3, 0, 0)), .008)


@item("hold")
def boba(g):
    x, y, z = HOLD + Vector((-.02, -.13, .20))
    cup(g, "Tea", (x, y, z), .20, .46)
    for i in range(17):
        a, h = i * 2.4, .05 + .055 * (i % 3)
        r = .142 + h * .12
        ball(g, "DarkBrown", (x + r * sin(a), y + h, z + r * cos(a)), .036, n=8)
    loft(g, "Cream", [(.36, .19, .19), (.37, .2, .2), (.46, .208, .208), (.465, .19, .19)], n=24, sub=1, T=xf((x, y, z)))
    loft(g, "Glass", [(.455, .21, .21), (.46, .225, .225), (.50, .22, .22), (.59, .14, .14), (.61, .04, .04)], n=24, sub=2, T=xf((x, y, z)))
    tube(g, "HotPink", [(x, y + .45, z), (x + .07, y + .92, z - .01)], .036)


@item("hold")
def daisy(g):
    x, y, z = HOLD + Vector((0, 0, .19))
    tube(g, "Leaf", [(x + .02, y - .28, z), (x, y, z + .02), (x - .02, y + .42, z)], .026)
    ball(g, "Leaf", (x + .10, y + .16, z), (.11, .035, .055), (0, 0, 35), n=12)
    flower(g, (x - .02, y + .52, z + .05), (-10, 0, 0), "White", 2.0, n=9)


@item("hold")
def balloon(g):
    x, y, z = HOLD + Vector((0, 0, .10))
    tube(g, "White", [(x, y - .15, z + .12), (x + .03, y + .5, z), (x + .22, y + 1.32, z - .15)], .012)
    puff(g, "Red", heart(.44, 40), .05, xf((x + .24, y + 1.74, z - .15), (0, -12, -6)), .13)
    ball(g, "White", (x + .06, y + 1.93, z + .055), (.055, .09, .02), (0, 0, -30), n=10)


@item("hold")
def plushie(g):
    x, y, z = HOLD + Vector((-.06, .10, .21))
    T = xf((x, y, z), (0, -8, 6))
    puff(g, "Red", heart(.30, 36), .04, T, .10)
    for s in (-1, 1):
        ball(g, "Eye", T @ Vector((s * .09, .04, .145)), (.024, .032, .014), n=10)
        ball(g, "Pink", T @ Vector((s * .155, -.03, .14)), (.038, .024, .012), n=10)
    tube(g, "Mouth", [T @ Vector(p) for p in ((-.04, -.015, .15), (0, -.04, .153), (.04, -.015, .15))], .009)


@item("hold")
def buns(g):
    y = .86
    z = 1.10
    rbox(g, "Mint", (0, y, z), (1.16, .24, .62), .07)
    rbox(g, "Cream", (0, y + .105, z), (1.04, .06, .50), .02)
    for s in (-1, 1):
        tube(g, "Mint", [(s * .56, y + .05, z - .12), (s * .68, y + .07, z), (s * .56, y + .05, z + .12)], .032)
    for i in range(4):
        for j in range(3):
            ball(g, "Bun", (-.375 + i * .25, y + .165, z - .165 + j * .165), (.135, .11, .095), n=14)


@item("back")
def wings(g):
    for s in (-1, 1):
        for i, (l, a) in enumerate(((1.22, 52), (1.08, 73), (.86, 95), (.60, 120))):
            r = radians(a)
            c = (s * (.45 + sin(r) * l * .62), 1.22 + cos(r) * l * .62 + .05, -.56 - .03 * i)
            ball(g, "White", c, (.20, l * .60, .085), (0, 0, -s * a), n=16)
        ball(g, "Cream", (s * .45, 1.22, -.60), (.20, .24, .10), n=14)


@item("back")
def backpack(g):
    rbox(g, "Yellow", (0, 1.02, -.80), (1.02, 1.0, .46), .16)
    rbox(g, "Orange", (0, .84, -1.06), (.66, .44, .14), .06)
    for s in (-1, 1):
        tube(g, "Orange", [(s * .40, 1.50, -.62), (s * .47, 1.60, -.15), (s * .47, 1.52, .42), (s * .50, 1.22, .70), (s * .60, .85, .72), (s * .80, .60, .40), (s * .78, .55, -.45)], .058)
    tube(g, "Orange", [(-.14, 1.50, -.80), (0, 1.66, -.80), (.14, 1.50, -.80)], .04)


@item("back")
def cape(g):
    n, m = 25, 12
    pts, f = [], []
    for side in (0, .05):
        for j in range(m):
            t = j / (m - 1)
            for i in range(n):
                u = -1 + 2 * i / (n - 1)
                a = u * (1.35 + .12 * t)
                r = .62 + .86 * t ** .8 + .035 * t * cos(u * 16) - side
                pts.append((r * sin(a) * 1.02, 1.58 - 1.36 * t, -r * cos(a) * .92 + .05))
    k = n * m
    for j in range(m - 1):
        for i in range(n - 1):
            a = j * n + i
            f.append((a, a + n, a + n + 1, a + 1))
            f.append((k + a, k + a + 1, k + a + n + 1, k + a + n))
    edge = [i for i in range(n)] + [j * n + n - 1 for j in range(1, m)] + [(m - 1) * n + i for i in range(n - 2, -1, -1)] + [j * n for j in range(m - 2, 0, -1)]
    for a, b in zip(edge, edge[1:] + edge[:1]):
        f.append((a, b, b + k, a + k))
    add(g, "Red", pydata(pts, f))
    tube(g, "Gold", [(-.58, 1.52, .28), (-.34, 1.44, .60), (0, 1.38, .72), (.34, 1.44, .60), (.58, 1.52, .28)], .045)
    ball(g, "Gold", (0, 1.37, .76), (.10, .10, .05), n=14)


# ------------------------------------------------------------------ the crate
def build_crate():
    g = group("Crate")
    lid = group("Lid", g, (0, 1.02, -.62))
    for y in (.17, .49, .81):
        rbox(g, "Wood", (0, y, 0), (1.5, .30, 1.2), .045)
    for sx in (-1, 1):
        for sz in (-1, 1):
            rbox(g, "Sky", (sx * .72, .49, sz * .57), (.19, 1.02, .19), .05)
    rbox(lid, "Sky", (0, 1.08, 0), (1.70, .20, 1.38), .07)
    rbox(lid, "White", (0, 1.095, 0), (.28, .215, 1.42), .05)
    rbox(g, "White", (0, .49, .60), (.28, 1.0, .06), .025)
    puff(lid, "HotPink", heart(.27, 36), .03, xf((0, 1.02, .75)), .055)
    for s in (-1, 1):
        loft(lid, "HotPink", [(0, .05, .05), (.10, .13, .10), (.30, .21, .14), (.42, .17, .11), (.46, .05, .04)], n=20, sub=3, T=xf((0, 1.26, 0), (0, 0, -s * 68)))
    ball(lid, "Pink", (0, 1.27, .02), (.12, .12, .13), n=16)
    rbox(g, "DarkBrown", (0, .965, 0), (1.34, .012, 1.04), .004)
    return g, lid


# ------------------------------------------------------------------ bake, export, render
RAYS = []
for i in range(56):
    z = (i + .5) / 28 - 1
    r = (1 - z * z) ** .5
    RAYS.append(Vector((r * cos(i * 2.4), r * sin(i * 2.4), z)))


def family(root):
    return [root, *root.children_recursive]


def bake(objs, against, strength=1.0, reach=.5):
    """Soft contact shadows and painted tones go into vertex colours; the app multiplies them by the material."""
    bpy.context.view_layer.update()
    pts, faces = [], []
    for o in against:
        off = len(pts)
        pts += [o.matrix_world @ v.co for v in o.data.vertices]
        faces += [[off + i for i in p.vertices] for p in o.data.polygons]
    tree = BVHTree.FromPolygons(pts, faces)
    for o in objs:
        fn = shade_fns.get(o.name)
        attr = o.data.color_attributes.new("Shade", "BYTE_COLOR", "POINT")
        for v in o.data.vertices:
            w = o.matrix_world @ v.co
            nrm = v.normal
            dark = 0
            for ray in RAYS:
                k = nrm.dot(ray)
                if k > 0:
                    dist = tree.ray_cast(w + nrm * .012, ray, reach)[3]
                    if dist is not None:
                        dark += k * (1 - dist / reach)
            occ = min(.58, dark / 15) * strength
            c = fn(back(w), back(nrm)) if fn else [1, 1, 1]
            alpha = c[3] if len(c) > 3 else 1
            if alpha < 1 or o.data.materials[0].name == "Blush":
                attr.data[v.index].color = [1, 1, 1, alpha]
                continue
            attr.data[v.index].color = [max(0, min(1, x * y)) for x, y in zip(c, (1 - .86 * occ, 1 - occ, 1 - .98 * occ))] + [1]
        o.data.color_attributes.active_color = attr


def meshes(root):
    return [o for o in family(root) if o.type == "MESH"]


def join(root):
    for node in [o for o in family(root) if o.type == "EMPTY"]:
        parts = [o for o in node.children if o.type == "MESH"]
        if not parts:
            continue
        bpy.ops.object.select_all(action="DESELECT")
        for o in parts:
            o.select_set(True)
        bpy.context.view_layer.objects.active = parts[0]
        if len(parts) > 1:
            bpy.ops.object.join()
        bpy.context.object.name = node.name + "Mesh"


def export(root, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in family(root):
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(OUT / f"{name}.glb"), export_format="GLB", use_selection=True, export_vertex_color="ACTIVE",
        export_texcoords=False, export_yup=True, export_animations=False, export_cameras=False, export_lights=False)


body = [o for o in meshes(bear) if o.parent != book]
bake(body, [o for o in body if o.data.materials[0].name not in ("Blush", "Eye", "Shine")])   # no smudges around the eyes
bake(meshes(book), meshes(book))
built = {}
for name, (slot, fn) in items.items():
    if ONLY and name not in ONLY:
        continue
    g = group(name)
    fn(g)
    bake(meshes(g), meshes(g) + (body if slot != "hold" else []), .8, .3)
    join(g)
    built[name] = (slot, g)
crate, lid = build_crate()
bake(meshes(crate), meshes(crate), .9)
join(bear)
join(crate)

if EXPORT:
    OUT.mkdir(parents=True, exist_ok=True)
    export(bear, "bear")
    for name, (slot, g) in built.items():
        export(g, name)

if RENDERS:
    RENDERS.mkdir(parents=True, exist_ok=True)
    for m in mats.values():                       # show the baked tones, as the app does
        nt = m.node_tree
        b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
        a = nt.nodes.new("ShaderNodeVertexColor")
        a.layer_name = "Shade"
        x = nt.nodes.new("ShaderNodeMix")
        x.data_type, x.blend_type = "RGBA", "MULTIPLY"
        x.inputs[0].default_value = 1
        x.inputs[6].default_value = b.inputs["Base Color"].default_value
        nt.links.new(a.outputs[0], x.inputs[7])
        nt.links.new(x.outputs[2], b.inputs["Base Color"])
        if m.name == "Blush":
            nt.links.new(a.outputs[1], b.inputs["Alpha"])
            m.surface_render_method = "BLENDED"
    for e in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
        try:
            scene.render.engine = e
            break
        except TypeError:
            pass
    scene.render.film_transparent = True
    scene.view_settings.view_transform = "Standard"
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    w = bpy.data.worlds.new("w")
    scene.world = w
    if not w.node_tree:
        w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value, bg.inputs[1].default_value = (1, .97, .95, 1), .62
    for at, e, c, ang in (((-3, 5, 6), 2.5, (1, .95, .88), 35), ((4, 3, -4), 1.6, (.85, .92, 1), 20), ((4, 2, 5), .6, (1, .95, 1), 60)):
        l = bpy.data.lights.new("l", "SUN")
        l.energy, l.color, l.angle = e, c, radians(ang)
        o = bpy.data.objects.new("l", l)
        o.rotation_euler = (-vec(at)).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(o)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type = "ORTHO"
    scene.collection.objects.link(cam)
    scene.camera = cam

    def shot(name, show, size, look=(0, .12, 1), frame=None, pad=1.08):
        show = [o for r in show for o in meshes(r)]
        for o in scene.objects:
            if o.type == "MESH":
                o.hide_render = o not in show
        bpy.context.view_layer.update()
        d = vec(look).normalized()
        q = d.to_track_quat("Z", "Y")
        if frame:
            c, s = vec(frame[0]), frame[1]
        else:
            m = q.to_matrix().inverted()
            pts = [m @ (o.matrix_world @ v.co) for o in show for v in o.data.vertices]
            lo = Vector([min(p[i] for p in pts) for i in range(3)])
            hi = Vector([max(p[i] for p in pts) for i in range(3)])
            c, s = q @ ((lo + hi) / 2), max(hi.x - lo.x, hi.y - lo.y) * pad
        cam.location, cam.rotation_euler, cam.data.ortho_scale = c + d * 15, q.to_euler(), s
        scene.render.resolution_x = scene.render.resolution_y = size
        scene.render.filepath = str(RENDERS / f"{name}.png")
        bpy.ops.render.render(write_still=True)

    def swing(arm, s, to):
        a = vec(Vector(PAW) - Vector(SHOULDER))
        b = vec(Vector(to) - Vector(SHOULDER))
        a.x, b.x = a.x * s, b.x * s
        arm.rotation_mode = "QUATERNION"
        arm.rotation_quaternion = a.rotation_difference(b)

    def rest():
        for arm in (armL, armR):
            arm.rotation_mode = "QUATERNION"
            arm.rotation_quaternion = (1, 0, 0, 0)

    F = ((0, 1.71, 0), 3.76)
    bear_only = [bear]
    book_meshes = meshes(book)

    def pose(name, wear, size=420, look=(-.14, .12, 1), reading=False, frame=F):
        rest()
        slots = {built[w][0] for w in wear if w in built}
        if reading or "buns" in wear:
            for a, s in ((armL, -1), (armR, 1)):
                swing(a, s, (.72, 1.0, .80))
        elif "hold" in slots:
            swing(armR, 1, HOLD)
        for o in book_meshes:
            o.location.z = 0 if reading else -50
        shot(name, bear_only + [built[w][1] for w in wear if w in built], size, look, frame)

    book_meshes = meshes(book)
    if ONLY:
        pose("look-front", [], 800)
        pose("look-side", [], 500, (-.8, .2, 1))
        pose("look-read", [], 500, reading=True)
    for name, (slot, g) in built.items():
        shot(f"item-{name}", [g], 320, {"back": (.35, .15, -1 if name == "backpack" else 1), "hold": (-.2, .35, 1)}.get(slot, (-.35, .28, 1)))
        pose(f"worn-{name}", [name], 360, frame=((0, 1.9, 0), 4.4))
    kit = ["cap", "stethoscope"]
    pose("sky-idle", kit, 418)
    pose("sky-read", kit, 418, reading=True)
    for n, c in (("Shirt", "FFB3D1"), ("Trim", "F48AB5")):
        x = next(k for k in mats[n].node_tree.nodes if k.type == "MIX")
        x.inputs[6].default_value = [((int(c[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (0, 2, 4)] + [1]
    pose("blush-idle", kit, 418)
    pose("blush-read", kit, 418, reading=True)
    cf = ((0, 1.12, -.1), 3.3)
    shot("crate-closed", [crate], 560, (-.45, .42, 1), cf)
    lid.rotation_euler.x = radians(-100)
    shot("crate-open", [crate], 560, (-.45, .42, 1), cf)
print("BEAR DONE", len(built))
