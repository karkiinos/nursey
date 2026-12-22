"""Build the Nursely bear, everything it can wear, and the daily crate. Blender 5.x.

    blender --background --factory-startup --python scripts/build-bear.py -- [--export] [--renders DIR]

--export writes public/bear/*.glb. --renders writes PNG pictures (item thumbnails, crate, fallback poses)
for scripts/pack-bear-art.py. Coordinates use the viewer's +Y up, +Z forward convention.
The daily chest replaced the crate (src/components/chestScene.ts), and scripts/build-extras.mjs now makes the wings,
dandelion, paper hat and twig: run it after --export, or the old wings come back.
Material names Fur, FurLight and Shirt are recoloured in the browser (src/components/bearScene.ts).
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


# name: hex, roughness, metal, glow
P = {
    "Fur": ("C4692F", .85), "FurLight": ("F6C48F", .85), "Blush": ("FF6F6A",), "Shirt": ("A9C8FA",), "Trim": ("86AEF2",),
    "Eye": ("1B1413", .25), "Shine": ("FFFFFF", .3), "Nose": ("5B2C19", .6), "Mouth": ("2A1510", .7),
    "White": ("FFFDF8",), "Cream": ("FFF0D2",), "Red": ("F2545B",), "DeepRed": ("CF3646",),
    "Pink": ("FF9CC2",), "HotPink": ("F25C97",), "Lilac": ("C7A8F5",), "Violet": ("8F68DC",),
    "Sky": ("8CC9FF",), "Blue": ("3F82F0",), "Navy": ("2F3F73",), "Mint": ("9BE3C0",),
    "Green": ("6CC46A",), "Leaf": ("3F9C50",), "Yellow": ("FFD25E",), "Gold": ("FFC53D", .32, .25),
    "Orange": ("FF9A48",), "Brown": ("8A5433",), "DarkBrown": ("553021",), "Bun": ("F4A340", .4),
    "Black": ("2B2833", .5), "Steel": ("D5DCEA", .3, .3), "Tube": ("53648C", .5),
    "Wood": ("E3A86B",), "WoodDark": ("BF7F48",), "Tea": ("D9A273", .35), "Glass": ("DFF1FF", .2),
    "Denim": ("6C97D8",), "DenimDark": ("4A73B8",),
    "NeonOrange": ("FF5A1F", .45, 0, .25), "NeonYellow": ("F6FF4A", .45, 0, .3), "NeonGreen": ("7DFF6A", .35, 0, .55),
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


def edge(n):
    """Hand-painted look: colour deepens where the form turns away."""
    return .80 + .20 * min(1, max(0, n.z) * 1.5)


def head_paint(p, n):
    k = edge(n) * (1 + .035 * noise(p, 6))
    return [k * 1.03, k * k ** .25, k * k ** .35]


def fur_paint(p, n):
    k = edge(n) * (1 + .04 * noise(p, 8))
    return [k, k * k ** .2, k * k ** .3]


def sleeve_paint(p, n):
    k = (.90 + .10 * max(0, n.z)) * (1 + .03 * noise(p, 9))
    return [k, k, k ** .6]


def knit(p, n):
    k = 1 - .05 * (1 - cos(atan2(p.x, p.z) * 34)) / 2 + .035 * noise(p, 6)
    k *= .88 + .12 * max(0, n.z)
    if abs(p.y - .475) < .012:                                         # stitched hem
        k *= .84
    return [k, k, k ** .6]


bear = group("Bear")
head = group("Head", bear, (0, 1.72, 0))
EYE = (.335, 2.215)
SHOULDER = (.66, 1.38, .02)
PAW = (.98, .70, .10)
armL = group("ArmL", bear, (-SHOULDER[0], SHOULDER[1], SHOULDER[2]))
armR = group("ArmR", bear, SHOULDER)
book = group("OpenBook", bear, (0, 1.0, .9))

# Simple storybook face: small plain eyes close together, a big low muzzle and one little smile.
face = loft(head, "Fur", [
    (1.48, .26, .24, .02), (1.51, .62, .54, .02), (1.64, .89, .76, .03), (1.90, 1.02, .87, .03),
    (2.22, 1.045, .90, .03), (2.54, .99, .85, .02), (2.81, .84, .72, 0), (3.00, .60, .52, -.02),
    (3.08, .28, .24, -.03),
], n=44, sub=3, sq=2.2, shade=head_paint)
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
    add(head, "Blush", me, shade=lambda p, _: [1, 1, 1, .24 * max(0, 1 - ((p.x - at[0]) / r[0]) ** 2 - ((p.y - at[1]) / r[1]) ** 2) ** 1.2])


for s in (-1, 1):
    ball(head, "Fur", (s * .76, 2.93, -.06), (.35, .35, .21), (0, 0, -s * 16), n=24, shade=fur_paint)
    ball(head, "Fur", (s * .765, 2.915, .085), (.215, .215, .13), (0, s * 8, -s * 16), n=20, shade=lambda p, n: [.80, .70, .66])
    e, en = on_face(s * EYE[0], EYE[1])
    turn = atan2(en.x, en.z) * 180 / pi
    eye = group("EyeL" if s < 0 else "EyeR", head, e)
    ball(eye, "Eye", e, (.088, .110, .042), (0, turn, 0), n=20)
    q = Euler((0, radians(turn), 0)).to_matrix()
    ball(eye, "Shine", e + q @ Vector((-.022, .040, .034)), (.018, .021, .010), (0, turn, 0), n=10)
    cheek((s * .62, 1.95), (.27, .20))
ball(head, "FurLight", (0, 1.915, .80), (.42, .26, .225), n=28, shade=lambda p, n: [1, 1 - .10 * (1 - max(0, n.z)), 1 - .2 * (1 - max(0, n.z))])
ball(head, "Nose", (0, 2.055, .995), (.118, .070, .052), n=20)
tube(head, "Mouth", [(-.165, 1.905, 1.008), (-.09, 1.842, 1.020), (0, 1.818, 1.022), (.09, 1.842, 1.020), (.165, 1.905, 1.008)], .0165, res=5)

# Big plain sweater with a flat collar.
shirt_body = loft(bear, "Shirt", [
    (.28, .66, .52), (.29, .86, .69), (.35, .945, .76), (.455, .965, .775), (.475, .965, .775), (.495, .965, .775),
    (.75, .955, .745), (1.05, .90, .675), (1.32, .80, .57), (1.53, .62, .455), (1.66, .34, .30),
], n=68, sub=2, sq=2.35, shade=knit)
for s in (-1, 1):
    flap = [(0, .12), (.50, .16), (.60, .04), (.30, -.20), (.02, -.03)]
    shape(bear, "Shirt", [(s * x, y) for x, y in flap][::s], .012, xf((0, 1.455, .60), (-26, s * 24, 0)), .018)
    # Stubby legs and paws with painted toe lines.
    loft(bear, "Fur", [(.02, .22, .30, .14), (.0, .30, .40, .14), (.09, .345, .455, .14), (.24, .31, .40, .10),
                       (.42, .25, .28, 0), (.50, .20, .22, 0)], n=22, sub=2, sq=2.4, T=xf((s * .43, 0, 0)), shade=fur_paint)
    for t in (-.11, .11):
        x = s * .43 + t
        tube(bear, "Nose", [(x, .185, .568), (x, .13, .594), (x, .075, .59)], .009)

d = Vector(PAW) - Vector(SHOULDER)
for s, arm in ((-1, armL), (1, armR)):
    tilt = s * 25.2
    # Built pointing down from the shoulder, then swung outwards.
    T = xf((s * SHOULDER[0], SHOULDER[1], SHOULDER[2]), (-7, 0, tilt))
    loft(arm, "Shirt", [(.20, .06, .06), (.16, .20, .20), (.02, .275, .275), (-.25, .275, .28), (-.46, .265, .27), (-.60, .27, .275), (-.625, .22, .225)],
         n=24, sub=2, sq=2.3, T=T, shade=sleeve_paint)
    loft(arm, "Fur", [(-.56, .18, .18), (-.66, .215, .22), (-.78, .225, .235), (-.89, .175, .19), (-.93, .08, .08)],
         n=22, sub=2, sq=2.3, T=T, shade=fur_paint)
    for k in (-.075, .075):
        tube(arm, "Nose", [(k, -.79, .232), (k, -.85, .208), (k, -.89, .165)], .008, T=T)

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
        T = xf((s * .345, 2.215, .955), (0, s * 11, 0))
        tube(g, "DarkBrown", [(.215 * sin(a), .215 * cos(a), 0) for a in (2 * pi * i / 14 for i in range(14))], .026, True, T=T)
        tube(g, "DarkBrown", [(s * .55, 2.25, .90), (s * .89, 2.32, .60), (s * 1.04, 2.36, .10)], .022)
    tube(g, "DarkBrown", [(-.135, 2.24, .995), (0, 2.275, 1.01), (.135, 2.24, .995)], .024)


def shades(g, outline, m, lens):
    for s in (-1, 1):
        T = xf((s * .35, 2.215, .975), (0, s * 11, 0))
        puff(g, m, outline(.28), .022, T, .03)
        puff(g, lens, outline(.215), .012, T @ Matrix.Translation((0, 0, .045)), .01)
        tube(g, m, [(s * .58, 2.26, .92), (s * .90, 2.32, .61), (s * 1.04, 2.36, .10)], .024)
    tube(g, m, [(-.12, 2.26, 1.01), (0, 2.28, 1.02), (.12, 2.26, 1.01)], .026)


@item("face")
def hearts(g):
    shades(g, heart, "HotPink", "Pink")


@item("face")
def stars(g):
    shades(g, lambda s: star(s * 1.18, .58), "Yellow", "Orange")


@item("face")
def facemask(g):
    crease = lambda a, t: .0
    ball(g, "Sky", (0, 1.90, .85), (.47, .315, .30), n=28)
    for y, z, w in ((2.00, 1.142, .24), (1.90, 1.157, .27), (1.80, 1.142, .24)):
        tube(g, "White", [(-w, y, z - .10), (-w * .5, y, z - .02), (0, y, z), (w * .5, y, z - .02), (w, y, z - .10)], .012)
    for s in (-1, 1):
        tube(g, "White", [(s * .40, 1.99, .96), (s * .82, 2.10, .70), (s * 1.055, 2.28, .10)], .018)
        tube(g, "White", [(s * .40, 1.80, .93), (s * .82, 1.82, .62), (s * 1.02, 1.93, .10)], .018)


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


# Jackets go over the shirt, which still shows down the open front. Parts named On<Pivot> are hung on that
# pivot by the app, so sleeves swing with the arms.
TORSO = [(.28, .66, .52), (.35, .945, .76), (.495, .965, .775), (.75, .955, .745), (1.05, .90, .675), (1.32, .80, .57), (1.53, .62, .455), (1.66, .34, .30)]


def torso(y):
    for (y0, a0, b0), (y1, a1, b1) in zip(TORSO, TORSO[1:]):
        if y <= y1:
            t = max(0, (y - y0) / (y1 - y0))
            return a0 + (a1 - a0) * t, b0 + (b1 - b0) * t
    return TORSO[-1][1:]


def coat(g, m, bottom, top, off, gap=(.30, .46), rows=22, n=56, thick=.035, shade=None):
    """An open-fronted shell around the body. off(t) = how far it stands off the shirt, gap = front opening (hem, neck)."""
    pts, faces = [], []
    for inner in (0, 1):
        for j in range(rows):
            t = j / (rows - 1)
            y = bottom + (top - bottom) * t
            rx, rz = torso(y)
            o = off(t) - inner * thick
            half = gap[0] + (gap[1] - gap[0]) * t
            for i in range(n):
                a = half + (2 * pi - 2 * half) * i / (n - 1)
                s, c = sin(a), cos(a)
                pts.append(((rx + o) * copysign(abs(s) ** (2 / 2.35), s), y, (rz + o) * copysign(abs(c) ** (2 / 2.35), c)))
    k = rows * n
    for j in range(rows - 1):
        for i in range(n - 1):
            a = j * n + i
            faces += [(a, a + 1, a + n + 1, a + n), (k + a, k + a + n, k + a + n + 1, k + a + 1)]
    rim = list(range(n)) + [j * n + n - 1 for j in range(1, rows)] + [(rows - 1) * n + i for i in range(n - 2, -1, -1)] + [j * n for j in range(rows - 2, 0, -1)]
    for a, b in zip(rim, rim[1:] + rim[:1]):
        faces.append((b, a, a + k, b + k))
    return add(g, m, pydata(pts, faces), shade=shade)


def sleeves(g, m, cuff, off=.035, rings=None, ripple=None):
    for s in (-1, 1):
        arm = group("OnArmL" if s < 0 else "OnArmR", g, (s * SHOULDER[0], SHOULDER[1], SHOULDER[2]))
        T = xf((s * SHOULDER[0], SHOULDER[1], SHOULDER[2]), (-7, 0, s * 25.2))
        r = rings or [(.22, .06, .06), (.18, .20, .20), (.02, .275, .275), (-.25, .275, .28), (-.46, .265, .27), (-.56, .265, .27)]
        loft(arm, m, [(y, a + off, b + off) for y, a, b in r], n=28, sub=2 if not rings else 3, sq=2.3, T=T, shade=sleeve_paint, ripple=ripple)
        loft(arm, cuff, [(-.54, .25 + off, .255 + off), (-.56, .285 + off, .29 + off), (-.65, .28 + off, .285 + off), (-.67, .20 + off, .205 + off)], n=28, sub=2, sq=2.3, T=T)


def front(y, x, lift):
    """A spot on the front of a jacket: position and how it leans."""
    rx, rz = torso(y)
    k = min(.98, abs(x) / (rx + lift))
    z = (rz + lift) * (1 - k ** 2.35) ** (1 / 2.35)
    return Vector((x, y, z)), atan2(x * 1.1, z * 1.6) * 180 / pi


def collar(g, m, s=1.0):
    for d in (-1, 1):
        flap = [(0, .13), (.46, .20), (.66, .06), (.46, -.22), (.10, -.10)]
        shape(g, m, [(d * x * s, y * s) for x, y in flap][::d], .018, xf((d * .10, 1.45, .645), (-28, d * 26, 0)), .03)


@item("top")
def denim(g):
    coat(g, "Denim", .56, 1.60, lambda t: .045, shade=sleeve_paint)
    coat(g, "DenimDark", .50, .62, lambda t: .062, (.30, .306), rows=5)
    sleeves(g, "Denim", "DenimDark")
    collar(g, "DenimDark")
    for s in (-1, 1):
        p, yaw = front(1.02, s * .56, .062)
        rbox(g, "DenimDark", p, (.30, .26, .035), .015, (-12, yaw, 0))
        rbox(g, "Denim", p + Vector((0, .10, .015)), (.32, .09, .04), .015, (-12, yaw, 0))
        ball(g, "Gold", p + Vector((0, .085, .045)), (.022, .022, .014), n=8)
    for y in (.56, .74, .92, 1.10):
        p, yaw = front(y, .345, .075)
        ball(g, "Gold", p, (.028, .028, .016), (0, yaw, 0), n=10)
    p, yaw = front(.76, -.60, .07)
    puff(g, "HotPink", heart(.095), .006, xf(p, (-6, yaw, -8)), .014)


@item("top")
def puffer(g):
    rolls = 5
    coat(g, "Lilac", .48, 1.58, lambda t: .035 + .085 * abs(sin(pi * rolls * t)) ** .6, rows=46, shade=sleeve_paint)
    r = []
    for i in range(25):
        t = i / 24
        y = .20 - .76 * t
        base = .275 * min(1, (t * 6 + .12)) ** .5
        r.append((y, base + .055 * abs(sin(pi * 4 * t)) ** .6, base + .055 * abs(sin(pi * 4 * t)) ** .6))
    sleeves(g, "Lilac", "Violet", .02, r[::-1])
    tube(g, "Lilac", [(.40, 1.46, .60), (.66, 1.53, .32), (.70, 1.56, -.05), (.45, 1.56, -.46), (0, 1.56, -.58), (-.45, 1.56, -.46), (-.70, 1.56, -.05), (-.66, 1.53, .32), (-.40, 1.46, .60)], .125)
    for s in (-1, 1):
        tube(g, "Violet", [front(y, s * x, .075)[0] for y, x in ((.50, .31), (.80, .33), (1.10, .34), (1.36, .34))], .026)


@item("top")
def varsity(g):
    coat(g, "Red", .56, 1.60, lambda t: .045, shade=sleeve_paint)
    coat(g, "Cream", .47, .62, lambda t: .062, (.30, .306), rows=6)
    sleeves(g, "Cream", "Red")
    tube(g, "Cream", [(.36, 1.40, .64), (.62, 1.51, .34), (.67, 1.54, -.05), (.44, 1.54, -.44), (0, 1.54, -.55), (-.44, 1.54, -.44), (-.67, 1.54, -.05), (-.62, 1.51, .34), (-.36, 1.40, .64)], .062)
    p, yaw = front(1.04, .56, .065)
    T = xf(p, (-12, yaw, 0))
    for q in (((-.085, -.12, .02), (-.085, .12, .02)), ((-.085, .12, .02), (.085, -.12, .02)), ((.085, -.12, .02), (.085, .12, .02))):   # N for Nursely
        tube(g, "White", list(q), .036, T=T)
    for y in (.56, .74, .92, 1.10):
        p, yaw = front(y, .345, .075)
        ball(g, "White", p, (.032, .032, .018), (0, yaw, 0), n=10)


chest = BVHTree.FromPolygons(*[[f(x) for x in seq] for f, seq in ((lambda v: back(v.co + origins[bear]), shirt_body.data.vertices), (lambda p: p.vertices[:], shirt_body.data.polygons))])


def sticker(g, draw):
    """One on the sweater and a small one by the eye."""
    hit, n, *_ = chest.ray_cast(Vector((-.45, .70, 4)), Vector((0, 0, -1)))
    yaw, lean = atan2(n.x, n.z) * 180 / pi, -atan2(n.y, (n.x ** 2 + n.z ** 2) ** .5) * 180 / pi
    draw(g, xf(hit + n * .035, (lean, yaw, 9), 1))
    on = group("OnHead", g, (0, 1.72, 0))
    p, n = on_face(-.60, 2.55, .022)
    yaw, lean = atan2(n.x, n.z) * 180 / pi, -atan2(n.y, (n.x ** 2 + n.z ** 2) ** .5) * 180 / pi
    draw(on, xf(p, (lean, yaw, 14), .62))


def burst(r, n=12, k=.84):
    return [(r * (1 if i % 2 == 0 else k) * sin(pi * i / n), r * (1 if i % 2 == 0 else k) * cos(pi * i / n)) for i in range(2 * n)]


@item("sticker")
def hot(g):
    def draw(p, T):
        puff(p, "White", burst(.275), .004, T, .012)
        puff(p, "NeonOrange", burst(.245), .008, T @ Matrix.Translation((0, 0, .008)), .014)
        up = T @ Matrix.Translation((0, 0, .032))
        for line in (((-.155, -.065, 0), (-.155, .065, 0)), ((-.085, -.065, 0), (-.085, .065, 0)), ((-.155, 0, 0), (-.085, 0, 0)),
                     ((.085, .065, 0), (.175, .065, 0)), ((.13, .065, 0), (.13, -.065, 0))):
            tube(p, "NeonYellow", list(line), .0185, T=up)
        tube(p, "NeonYellow", [(.045 * sin(a), .065 * cos(a), 0) for a in (2 * pi * i / 10 for i in range(10))], .0185, True, T=up)
    sticker(g, draw)


@item("sticker")
def smiley(g):
    def draw(p, T):
        round_ = lambda r: [(r * sin(2 * pi * i / 30), r * cos(2 * pi * i / 30)) for i in range(30)]
        puff(p, "White", round_(.225), .004, T, .012)
        puff(p, "Yellow", round_(.20), .008, T @ Matrix.Translation((0, 0, .008)), .014)
        up = T @ Matrix.Translation((0, 0, .03))
        for s in (-1, 1):
            ball(p, "Eye", up @ Vector((s * .065, .05, 0)), (.02, .034, .012), n=10)
        tube(p, "Eye", [(-.105, -.02, 0), (-.06, -.08, 0), (0, -.1, 0), (.06, -.08, 0), (.105, -.02, 0)], .014, T=up)
    sticker(g, draw)


@item("sticker")
def goldstar(g):
    def draw(p, T):
        puff(p, "White", star(.275, .60), .004, T, .012)
        puff(p, "Gold", star(.235, .56), .010, T @ Matrix.Translation((0, 0, .008)), .02)
    sticker(g, draw)


@item("neck")
def bandana(g):
    tube(g, "Sky", [(.50 * sin(a) * 1.22, 1.485 - .05 * cos(a), .50 * cos(a) * 1.18 + .04) for a in (2 * pi * i / 16 for i in range(16))], .075, True)
    T = xf((0, 1.40, .672), (-19, 0, 0))
    puff(g, "Sky", [(-.50, .06), (0, .10), (.50, .06), (.30, -.18), (.06, -.45), (0, -.48), (-.06, -.45), (-.30, -.18)][::-1], .012, T, .022)
    for x, y in ((-.30, -.02), (-.10, .0), (.10, .0), (.30, -.02), (-.19, -.14), (0, -.14), (.19, -.14), (-.09, -.27), (.09, -.27), (0, -.38)):
        ball(g, "White", T @ Vector((x, y, .030)), (.026, .026, .010), (-19, 0, 0), n=8)


@item("neck")
def kandi(g):
    colours = ("HotPink", "NeonYellow", "Sky", "Mint", "Orange", "Violet", "White")
    for k, (w, drop, lift) in enumerate(((.50, .40, 0), (.56, .56, .02))):
        n = 23 + 4 * k
        for i in range(n):
            t = -1 + 2 * i / (n - 1)
            y = 1.52 - drop * cos(t * 1.5) - .02 * k
            ball(g, colours[(i + 3 * k) % 7], (w * sin(t * 1.5), y, torso(y)[1] * (1 - .30 * abs(t) ** 2.2) + .05 + lift), .046, n=8)
    puff(g, "Yellow", star(.14, .56), .014, xf((0, .86, .80), (-8, 0, 0)), .035)


@item("hat")
def headphones(g):
    tube(g, "White", [(-1.13, 2.30, .06), (-1.10, 2.66, .16), (-.86, 3.00, .24), (-.45, 3.19, .25), (0, 3.235, .25), (.45, 3.19, .25), (.86, 3.00, .24), (1.10, 2.66, .16), (1.13, 2.30, .06)], .062, res=6)
    tube(g, "HotPink", [(-.45, 3.135, .25), (0, 3.175, .25), (.45, 3.135, .25)], .075, res=6)
    for s in (-1, 1):
        ball(g, "Cream", (s * 1.075, 2.22, .05), (.10, .27, .27), n=20)
        ball(g, "HotPink", (s * 1.175, 2.22, .05), (.12, .235, .235), n=20)
        puff(g, "White", heart(.12), .008, xf((s * 1.292, 2.22, .05), (0, s * 90, 0)), .016)


@item("hat")
def bunny(g):
    tube(g, "White", [(-.98, 2.62, .12), (-.80, 2.95, .20), (-.42, 3.13, .22), (0, 3.16, .22), (.42, 3.13, .22), (.80, 2.95, .20), (.98, 2.62, .12)], .05, res=6)
    ball(g, "White", (-.30, 3.56, .18), (.165, .47, .10), (0, 0, 9), n=22)
    ball(g, "Pink", (-.295, 3.55, .255), (.092, .34, .045), (0, 0, 9), n=18)
    ball(g, "White", (.30, 3.36, .18), (.165, .28, .10), (0, 0, -12), n=22)        # one ear flops over
    ball(g, "Pink", (.30, 3.36, .255), (.092, .20, .045), (0, 0, -12), n=18)
    ball(g, "White", (.52, 3.53, .26), (.27, .145, .10), (0, 0, -24), n=22)
    flower(g, (-.02, 3.22, .29), (-8, 0, 0), "Pink", 1.1)


@item("hold")
def glowstick(g):
    x, y, z = HOLD + Vector((0, 0, .20))
    T = xf((x, y, z), (0, 0, -16))
    tube(g, "NeonGreen", [(0, -.12, 0), (0, .30, 0), (0, .74, 0)], .062, T=T)
    ball(g, "NeonGreen", T @ Vector((0, .75, 0)), .064, n=12)
    tube(g, "HotPink", [(0, -.26, 0), (0, -.08, 0)], .075, T=T)
    tube(g, "White", [(0, -.28, 0), (-.06, -.40, 0), (0, -.50, .02), (.06, -.40, 0), (0, -.28, 0)], .014, T=T)
    for a in (-55, -20, 20, 55):                                    # little light rays
        r = radians(a)
        tube(g, "NeonYellow", [(.17 * sin(r), .74 + .17 * cos(r), 0), (.27 * sin(r), .74 + .27 * cos(r), 0)], .017, T=T)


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
bake(body, [o for o in body if o.data.materials[0].name not in ("Blush", "Eye", "Shine", "Nose", "Mouth")])   # no smudges around the features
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
        shot(f"item-{name}", [o for o in g.children if o.type == "MESH"] if slot == "sticker" else [g], 320, {"back": (.35, .15, -1 if name == "backpack" else 1), "hold": (-.2, .35, 1), "sticker": (-.35, .05, 1)}.get(slot, (-.35, .28, 1)))
        pose(f"worn-{name}", [name], 360, frame=((0, 1.9, 0), 4.4))
    kit = ["cap", "stethoscope"]
    pose("sky-idle", kit, 418)
    pose("sky-read", kit, 418, reading=True)
    for n, c in (("Shirt", "FFB3D1"),):
        x = next(k for k in mats[n].node_tree.nodes if k.type == "MIX")
        x.inputs[6].default_value = [((int(c[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (0, 2, 4)] + [1]
    pose("blush-idle", kit, 418)
    pose("blush-read", kit, 418, reading=True)
    cf = ((0, 1.12, -.1), 3.3)
    shot("crate-closed", [crate], 560, (-.45, .42, 1), cf)
    lid.rotation_euler.x = radians(-100)
    shot("crate-open", [crate], 560, (-.45, .42, 1), cf)
print("BEAR DONE", len(built))
