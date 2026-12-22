"""Build the Visual Study anatomy models (public/anatomy/*.glb). Blender 5.x.

    blender --background --factory-startup --python scripts/build-anatomy.py -- SOURCE_DIR

SOURCE_DIR holds two files from https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html
(BodyParts3D, (c) The Database Center for Life Science, CC BY 4.0: the credit line on the page must stay):
    isa_BP3D_4.0_obj_99.zip   isa_element_parts.txt

Each part becomes one mesh per side, named <id>_R, <id>_L or <id> (midline). The ids match src/lib/anatomy.ts.
BodyParts3D has no lats, abs, jaw muscles or knee ligaments, so those are modelled here on top of its bones.
Output: metres, +Y up, +Z front, the body's right side at -X.
"""
import json
import struct
import sys
import zipfile
from collections import defaultdict
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index("--") + 1:]
SRC = Path(args[0])
OUT = Path(__file__).resolve().parents[1] / "public" / "anatomy"

# The "zone of ..." groups in BodyParts3D can leave pieces out (trapezius, pec major): list the pieces instead.
# file: {id: (BodyParts3D names, triangles per source piece)}. An earlier id keeps a piece that two ids share.
PARTS = {
    "bones": {
        "frontal": ("frontal bone", 4500), "parietal": ("parietal bone", 2500), "temporal": ("temporal bone", 4500),
        "occipital": ("occipital bone", 4000), "zygomatic": ("zygomatic bone", 1500), "maxilla": ("maxilla", 3500),
        "mandible": ("mandible", 4500), "nasal": ("nasal bone", 500), "sphenoid": ("sphenoid bone", 6000),
        "ethmoid": ("ethmoid", 4000), "vomer": ("vomer", 900), "lacrimal": ("lacrimal bone", 500),
        "palatine": ("palatine bone", 1400), "concha": ("inferior nasal concha", 900), "teeth": ("tooth", 220),
        "hyoid": ("hyoid bone", 900),
        "atlas": ("atlas", 1800), "axis": ("axis", 1800), "cervical": ("cervical vertebra", 1300),
        "thoracic": ("thoracic vertebra", 1100), "lumbar": ("lumbar vertebra", 1400), "sacrum": ("sacrum", 3500),
        "manubrium": ("manubrium", 900), "sternum": ("body of sternum", 900), "xiphoid": ("xiphoid process", 400),
        "true-ribs": ("true rib", 650), "floating-ribs": ("floating rib", 450), "false-ribs": ("false rib", 650),
        "clavicle": ("clavicle", 900), "scapula": ("scapula", 2800), "humerus": ("humerus", 2200),
        "radius": ("radius", 1500), "ulna": ("ulna", 1600),
        "scaphoid": ("scaphoid", 500), "lunate": ("lunate", 450), "triquetrum": ("triquetral", 450),
        "pisiform": ("pisiform", 300), "trapezium": ("trapezium", 450), "trapezoid": ("trapezoid", 400),
        "capitate": ("capitate", 550), "hamate": ("hamate", 550), "metacarpals": ("metacarpal bone", 500),
        "finger-phalanges": ("phalanx of finger", 280),
        "hip-bone": ("hip bone", 5000), "femur": ("femur", 3000), "patella": ("patella", 700),
        "tibia": ("tibia", 2400), "fibula": ("fibula", 1200),
        "talus": ("talus", 900), "calcaneus": ("calcaneus", 1200), "navicular": ("navicular bone of foot", 500),
        "cuboid": ("cuboid bone", 500), "cuneiform-medial": ("medial cuneiform bone", 400),
        "cuneiform-intermediate": ("intermediate cuneiform bone", 350), "cuneiform-lateral": ("lateral cuneiform bone", 350),
        "metatarsals": ("metatarsal bone", 450), "toe-phalanges": ("phalanx of toe", 160),
    },
    "muscles": {
        "sternocleidomastoid": ("sternocleidomastoid", 1200), "platysma": ("platysma", 1500),
        "digastric": ("digastric", 700), "mylohyoid": ("mylohyoid", 700), "sternohyoid": ("sternohyoid", 600),
        "scalenes": ("scalenus anterior|scalenus medius|scalenus posterior", 600),
        "splenius-capitis": ("splenius capitis", 900), "levator-scapulae": ("levator scapulae", 800),
        "trapezius": ("descending part of trapezius|transverse part of trapezius|ascending part of trapezius", 1500), "rhomboids": ("rhomboid major|rhomboid minor", 700),
        "erector-spinae": ("longissimus thoracis|iliocostalis lumborum|iliocostalis thoracis|spinalis thoracis", 2200),
        "pectoralis-major": ("clavicular part of pectoralis major|sternocostal part of pectoralis major|abdominal part of pectoralis major", 1400), "pectoralis-minor": ("pectoralis minor", 800),
        "serratus-anterior": ("serratus anterior", 2200), "external-intercostals": ("external intercostal muscle", 350),
        "diaphragm": ("diaphragm", 4500), "external-oblique": ("external oblique", 2500),
        "deltoid": ("zone of deltoid", 1000), "supraspinatus": ("supraspinatus", 900),
        "infraspinatus": ("infraspinatus", 1100), "teres-minor": ("teres minor", 600),
        "subscapularis": ("subscapularis", 1200), "teres-major": ("teres major", 800),
        "biceps-brachii": ("long head of biceps brachii|short head of biceps brachii", 1100),
        "brachialis": ("brachialis", 1100),
        "triceps-brachii": ("long head of triceps brachii|lateral head of triceps brachii|medial head of triceps brachii", 1100),
        "brachioradialis": ("brachioradialis", 900),
        "pronator-teres": ("humeral head of pronator teres|ulnar head of pronator teres", 500),
        "flexor-carpi-radialis": ("flexor carpi radialis", 700), "palmaris-longus": ("palmaris longus", 600),
        "flexor-carpi-ulnaris": ("humeral head of flexor carpi ulnaris|ulnar head of flexor carpi ulnaris", 600),
        "extensor-digitorum": ("extensor digitorum", 1500), "supinator": ("supinator", 700),
        "psoas-major": ("psoas major", 1100), "iliacus": ("iliacus", 1100),
        "gluteus-maximus": ("gluteus maximus", 1800), "gluteus-medius": ("gluteus medius", 1300),
        "gluteus-minimus": ("gluteus minimus", 900), "piriformis": ("piriformis", 600),
        "tensor-fasciae-latae": ("tensor fasciae latae", 700),
        "rectus-femoris": ("rectus femoris", 1300), "vastus-lateralis": ("vastus lateralis", 1500),
        "vastus-medialis": ("vastus medialis", 1300), "vastus-intermedius": ("vastus intermedius", 1200),
        "sartorius": ("sartorius", 1000), "gracilis": ("gracilis", 800),
        "adductors": ("adductor longus|adductor brevis|adductor magnus|adductor minimus", 1200),
        "biceps-femoris": ("long head of biceps femoris|short head of biceps femoris", 1000),
        "semitendinosus": ("semitendinosus", 1000), "semimembranosus": ("semimembranosus", 1000),
        "gastrocnemius": ("head of gastrocnemius", 1100), "soleus": ("soleus", 1400),
        "tibialis-anterior": ("tibialis anterior", 1000), "tibialis-posterior": ("tibialis posterior", 1000),
        "fibularis-longus": ("fibularis longus", 900), "extensor-digitorum-longus": ("extensor digitorum longus", 1200),
        "levator-ani": ("pubococcygeus|iliococcygeus|puborectalis", 700),
    },
    "tissue": {
        "costal-cartilage": ("costal cartilage", 400), "intervertebral-discs": ("intervertebral disk", 350),
        "septal-cartilage": ("septal nasal cartilage", 700), "alar-cartilage": ("major alar cartilage", 600),
        "thyroid-cartilage": ("thyroid cartilage", 2000), "cricoid-cartilage": ("cricoid cartilage", 1300),
        "arytenoid-cartilage": ("arytenoid cartilage", 500), "epiglottis": ("epiglottis", 900),
        "cricothyroid-ligament": ("median cricothyroid ligament", 400), "thyrohyoid-membrane": ("thyrohyoid membrane", 700),
        "vocal-ligament": ("vocal ligament", 300), "stylohyoid-ligament": ("stylohyoid ligament", 300),
        "achilles-tendon": ("calcaneal tendon", 900), "iliotibial-band": ("iliotibial tract", 1200),
        "flexor-retinaculum": ("flexor retinaculum of wrist", 600),
        "interosseous-forearm": ("interosseous membrane of forearm", 700),
        "interosseous-leg": ("interosseous membrane of leg", 800), "long-plantar-ligament": ("long plantar ligament", 500),
    },
}

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
archive = zipfile.ZipFile(SRC / "isa_BP3D_4.0_obj_99.zip")
files = {Path(n).stem: n for n in archive.namelist() if n.endswith(".obj")}
concepts = defaultdict(list)
for line in (SRC / "isa_element_parts.txt").read_text(encoding="utf8").splitlines()[1:]:
    _, name, element = line.split("\t")[:3]
    concepts[name].append(element.strip())


def read_obj(element):
    verts, faces = [], []
    for line in archive.read(files[element]).decode("utf8", "replace").splitlines():
        if line.startswith("v "):
            x, y, z = map(float, line.split()[1:4])
            verts.append((x / 1000, z / 1000, -y / 1000))
        elif line.startswith("f "):
            idx = [int(t.split("/")[0]) - 1 for t in line.split()[1:]]
            faces += [(idx[0], idx[i], idx[i + 1]) for i in range(1, len(idx) - 1)]
    return np.array(verts), np.array(faces)


def reduce(verts, faces, budget):
    """Weld doubled points, then collapse edges down to the triangle budget."""
    keys, inverse = np.unique(np.round(verts * 1e6).astype(np.int64), axis=0, return_inverse=True)
    verts, faces = keys / 1e6, inverse.reshape(-1)[faces]
    faces = faces[(faces[:, 0] != faces[:, 1]) & (faces[:, 1] != faces[:, 2]) & (faces[:, 0] != faces[:, 2])]
    if len(faces) <= budget:
        return verts, faces
    mesh = bpy.data.meshes.new("part")
    mesh.from_pydata(verts.tolist(), [], faces.tolist())
    obj = bpy.data.objects.new("part", mesh)
    scene.collection.objects.link(obj)
    mod = obj.modifiers.new("Decimate", "DECIMATE")
    mod.ratio = budget / len(faces)
    out = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    out.calc_loop_triangles()
    v = np.empty(len(out.vertices) * 3)
    out.vertices.foreach_get("co", v)
    f = np.empty(len(out.loop_triangles) * 3, dtype=np.int32)
    out.loop_triangles.foreach_get("vertices", f)
    bpy.data.objects.remove(obj)
    bpy.data.meshes.remove(mesh)
    return v.reshape(-1, 3), f.reshape(-1, 3)


built = {name: defaultdict(list) for name in PARTS}  # file -> mesh name -> [(verts, faces)]
taken = set()
for file, parts in PARTS.items():
    for part, (names, budget) in parts.items():
        for name in names.split("|"):
            if not concepts[name]:
                sys.exit(f"{name!r} is not in BodyParts3D")
            for element in concepts[name]:
                if element in taken:
                    continue
                taken.add(element)
                verts, faces = read_obj(element)
                lo, hi = verts[:, 0].min(), verts[:, 0].max()
                # A piece belongs to a side when it sits (almost) fully on it.
                slack = .12 * (hi - lo)
                side = "_R" if hi < slack else "_L" if lo > -slack else ""
                built[file][part + side].append(reduce(verts, faces, budget))


# ---------------------------------------------------------------- parts modelled by hand

def merged(file, name):
    verts, faces, base = [], [], 0
    for v, f in built[file][name]:
        verts.append(v)
        faces.append(f + base)
        base += len(v)
    return np.concatenate(verts), np.concatenate(faces)


def tree(*names):
    verts, faces, base = [], [], 0
    for file, name in names:
        v, f = merged(file, name)
        verts.append(v)
        faces.append(f + base)
        base += len(v)
    return BVHTree.FromPolygons(np.concatenate(verts).tolist(), np.concatenate(faces).tolist())


def spline(points, n):
    """n points along a smooth curve through the given ones."""
    p = np.array(points, float)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for t in np.linspace(0, len(points) - 1, n):
        i = min(int(t), len(points) - 2)
        u = t - i
        a, b, c, d = p[i:i + 4]
        out.append(.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    return np.array(out)


def band(path, across, widths, thick, n=22, ring=12):
    """A flattened strap: follows `path`, as wide as `widths` along `across`."""
    path = spline(path, n)
    widths = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(widths)), widths)
    thicks = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(thick)), thick)
    tangent = np.gradient(path, axis=0)
    tangent /= np.linalg.norm(tangent, axis=1)[:, None]
    across = np.array(across, float)
    side = across - tangent * (tangent @ across)[:, None]
    side /= np.linalg.norm(side, axis=1)[:, None]
    normal = np.cross(tangent, side)
    verts, faces = [], []
    for i in range(n):
        for k in range(ring):
            a = 2 * np.pi * k / ring
            verts.append(path[i] + side[i] * np.cos(a) * widths[i] / 2 + normal[i] * np.sin(a) * thicks[i] / 2)
    for i in range(n - 1):
        for k in range(ring):
            a, b = i * ring + k, i * ring + (k + 1) % ring
            faces += [(a, b, b + ring), (a, b + ring, a + ring)]
    for start, flip in ((0, True), ((n - 1) * ring, False)):
        for k in range(1, ring - 1):
            f = (start, start + k, start + k + 1)
            faces.append(f[::-1] if flip else f)
    return np.array(verts), np.array(faces)


def sheet(grid, thick, bulge=None):
    """A closed sheet from a grid of points (rows x columns x 3), thinner at its edges."""
    g = np.array(grid, float)
    r, c, _ = g.shape
    du, dv = np.gradient(g, axis=0), np.gradient(g, axis=1)
    normal = np.cross(dv, du)
    normal /= np.linalg.norm(normal, axis=2)[..., None] + 1e-12
    edge = np.minimum.outer(np.sin(np.linspace(0, np.pi, r)), np.sin(np.linspace(0, np.pi, c)))
    t = (thick * (.12 + .88 * np.clip(edge * 2.2, 0, 1)))[..., None]
    if bulge is not None:
        t = t * np.asarray(bulge)[..., None]
    verts = np.concatenate([(g + normal * t / 2).reshape(-1, 3), (g - normal * t / 2).reshape(-1, 3)])
    faces, half = [], r * c
    at = lambda i, j: i * c + j
    for i in range(r - 1):
        for j in range(c - 1):
            a, b, d, e = at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)
            faces += [(a, e, d), (a, d, b), (a + half, d + half, e + half), (a + half, b + half, d + half)]
    rim = [at(0, j) for j in range(c)] + [at(i, c - 1) for i in range(1, r)]
    rim += [at(r - 1, j) for j in range(c - 2, -1, -1)] + [at(i, 0) for i in range(r - 2, 0, -1)]
    for a, b in zip(rim, rim[1:] + rim[:1]):
        faces += [(a, b, b + half), (a, b + half, a + half)]
    return np.array(verts), np.array(faces)


def outward(verts, faces):
    """Flip the faces if the shape came out inside-out."""
    a, b, c = (verts[faces[:, i]] for i in range(3))
    return faces if np.einsum("ij,ij->i", a, np.cross(b, c)).sum() > 0 else faces[:, ::-1]


def add(file, name, shape, mirror=True):
    """Shapes are modelled on the body's right side (-X); the left is a mirror image."""
    verts, faces = shape
    faces = outward(verts, faces)
    if not mirror:
        return built[file][name].append((verts, faces))
    built[file][name + "_R"].append((verts, faces))
    built[file][name + "_L"].append((verts * [-1, 1, 1], faces[:, ::-1]))


def box(file, name):
    v, _ = merged(file, name)
    return v.min(0), v.max(0)



def hit(bvh, origin, direction, lift=0.0):
    """Where a ray first meets the surface, raised off it by `lift`."""
    d = Vector(direction).normalized()
    p = bvh.ray_cast(Vector(origin), d)[0]
    return None if p is None else np.array(p - d * lift)


# Knee (right side: medial is +X, lateral is -X)
femur, tibia = tree(("bones", "femur_R")), tree(("bones", "tibia_R"))
tib_v = merged("bones", "tibia_R")[0]
plateau = tib_v[tib_v[:, 1] > tib_v[:, 1].max() - .02]
kx, kz = (plateau[:, 0].min() + plateau[:, 0].max()) / 2, (plateau[:, 2].min() + plateau[:, 2].max()) / 2
half_x, half_z = np.ptp(plateau[:, 0]) / 2, np.ptp(plateau[:, 2]) / 2
top = tib_v[:, 1].max()

pat = merged("bones", "patella_R")[0]
apex = pat[pat[:, 1].argmin()]
bump = tib_v[(tib_v[:, 1] < top - .035) & (tib_v[:, 1] > top - .060)]
tuberosity = bump[bump[:, 2].argmax()] + [0, 0, .001]
mid = (apex + tuberosity) / 2 + [0, 0, .002]
add("tissue", "patellar-ligament", band([apex + [0, .008, .002], mid, tuberosity, tuberosity + [0, -.014, -.002]], (1, 0, 0), [.028, .025, .022, .014], [.004, .006, .005, .002]))

medial = hit(femur, (.1, top + .026, kz - .004), (-1, 0, 0), .001)
med_mid = hit(tibia, (.1, top - .014, kz), (-1, 0, 0), .002)
med_low = hit(tibia, (.1, top - .075, kz + .008), (-1, 0, 0), .001)
add("tissue", "mcl", band([medial, (medial + med_mid) / 2 + [.002, 0, 0], med_mid, med_low], (0, 0, 1), [.013, .016, .015, .011], [.003, .004, .0035, .002]))

fib = merged("bones", "fibula_R")[0]
head = fib[fib[:, 1].argmax()]
lateral = hit(femur, (-.3, top + .024, kz - .006), (1, 0, 0), .001)
add("tissue", "lcl", band([lateral, (lateral + head) / 2 + [-.003, 0, 0], head + [-.003, -.006, 0]], (0, 0, 1), [.006, .0055, .007], [.005, .005, .004]))

notch = top + .012
wall_l = hit(femur, (kx, notch, kz - .014), (-1, 0, 0), 0)
wall_m = hit(femur, (kx, notch, kz - .004), (1, 0, 0), 0)
wall_l = wall_l if wall_l is not None and wall_l[0] > kx - .02 else np.array([kx - .010, notch, kz - .014])
wall_m = wall_m if wall_m is not None and wall_m[0] < kx + .02 else np.array([kx + .010, notch, kz - .004])
acl = np.array([kx + .003, top - .003, kz + half_z * .42])
pcl = np.array([kx, top - .012, kz - half_z * .92])
add("tissue", "acl", band([acl, (acl + wall_l) / 2 + [0, .001, 0], wall_l], (1, 0, 0), [.011, .009, .010], [.007, .007, .007]))
add("tissue", "pcl", band([pcl, (pcl + wall_m) / 2 + [.001, .001, -.002], wall_m], (1, 0, 0), [.012, .010, .011], [.007, .008, .007]))

for sign, rx, rz, gap in ((1, .40, .78, .75), (-1, .40, .62, .45)):
    cx = kx + sign * half_x * .52
    ring = []
    for a in np.linspace(gap, 2 * np.pi - gap, 15):
        x, z = cx - sign * np.cos(a) * half_x * rx, kz + np.sin(a) * half_z * rz
        p = hit(tibia, (x, top + .03, z), (0, -1, 0), .0025)
        ring.append([x, p[1] if p is not None and p[1] > top - .016 else top - .006, z])
    built["tissue"]["meniscus_R"].append((lambda v, f: (v, outward(v - v.mean(0), f)))(*band(ring, (0, 1, 0), [.004, .007, .004], [.008, .009, .008], n=36)))
built["tissue"]["meniscus_L"] = [(v * [-1, 1, 1], f[:, ::-1]) for v, f in built["tissue"]["meniscus_R"]]

# Pubic symphysis: the disc between the two hip bones
hip = merged("bones", "hip-bone_R")[0]
inner = hip[(hip[:, 0] > hip[:, 0].max() - .004) & (hip[:, 2] > .06)]
lo, hi = inner.min(0), inner.max(0)
c = (lo + hi) / 2
add("tissue", "pubic-symphysis", band([[0, hi[1], c[2] + .004], [0, c[1], c[2] + .001], [0, lo[1], c[2] - .004]], (0, 0, 1), [.010, .015, .010], [-2 * hi[0] + .004] * 3), mirror=False)

# Rectus abdominis: pubic crest up to the xiphoid and rib cartilages 5 to 7, with its "six-pack" bands
chest = tree(("tissue", "costal-cartilage_R"), ("bones", "xiphoid"), ("bones", "sternum"), ("bones", "true-ribs_R"), ("bones", "false-ribs_R"), ("muscles", "external-oblique_R"))
crest = inner[inner[:, 1].argmax()]
rows, cols = 46, 10
grid, bulge = np.zeros((rows, cols, 3)), np.ones((rows, cols))
rib_top = 1.196
lowest_z, top_z = crest[2] + .012, hit(chest, (-.03, 1.18, .5), (0, 0, -1), .005)[2]
for i, t in enumerate(np.linspace(0, 1, rows)):
    y = crest[1] + (rib_top - crest[1]) * t
    wide = np.interp(t, [0, .12, .45, 1], [.018, .036, .060, .066])
    for j, s in enumerate(np.linspace(0, 1, cols)):
        x = -.004 - wide * s
        z = lowest_z + (top_z - lowest_z) * (t ** .8) + .018 * np.sin(np.pi * t) - .16 * wide * s * s
        surface = hit(chest, (x, y, .5), (0, 0, -1), .005)
        if surface is not None and surface[2] > .12:
            z = max(z, surface[2])
        grid[i, j] = x, y, z
    bulge[i] = 1 - .62 * max(np.exp(-((t - k) / .013) ** 2) for k in (.56, .72, .88))
# Soften the step where the muscle climbs onto the ribs.
for _ in range(6):
    grid[1:-1, :, 2] = (grid[:-2, :, 2] + 2 * grid[1:-1, :, 2] + grid[2:, :, 2]) / 4
add("muscles", "rectus-abdominis", sheet(grid, .010, bulge))

# Latissimus dorsi: lower spine and hip crest, around the ribs, up to the front of the humerus
back = tree(("bones", "true-ribs_R"), ("bones", "false-ribs_R"), ("bones", "floating-ribs_R"), ("bones", "thoracic"), ("bones", "lumbar"),
            ("bones", "scapula_R"), ("muscles", "erector-spinae_R"), ("muscles", "serratus-anterior_R"), ("muscles", "external-oblique_R"), ("bones", "hip-bone_R"))
arm = tree(("bones", "humerus_R"))
rows, cols = 40, 26
grid = np.zeros((rows, cols, 3))
insert_hi, insert_lo = (hit(arm, (-.12, y, .25), (-.35, 0, -1), .003) for y in (1.275, 1.235))
insert_hi = insert_hi if insert_hi is not None else np.array([-.165, 1.275, .09])
insert_lo = insert_lo if insert_lo is not None else np.array([-.165, 1.235, .09])
axis_z = .075
for j, s in enumerate(np.linspace(0, 1, cols)):
    start_y = np.interp(s, [0, .8, 1], [1.185, .935, .958])
    start_a = np.interp(s, [0, .8, 1], [.03, .10, .85])
    edge_y = np.interp(s, [0, 1], [1.215, 1.135])
    edge_a = np.interp(s, [0, 1], [1.10, 1.50])
    target = insert_hi + (insert_lo - insert_hi) * (1 - s)  # the tendon twists on its way to the arm
    last = None
    for i, t in enumerate(np.linspace(0, 1, rows)):
        if t <= .74:
            u = t / .74
            angle, y = start_a + (edge_a - start_a) * u, start_y + (edge_y - start_y) * u ** 1.15
            away = np.array([-np.sin(angle), 0, -np.cos(angle)])
            p = hit(back, np.array([0, y, axis_z]) + away * .4, -away, .004)
            radius = .10 if p is None else np.hypot(p[0], p[2] - axis_z)
            grid[i, j] = np.array([0, y, axis_z]) + away * radius
            last = grid[i, j]
        else:
            u = (t - .74) / .26
            grid[i, j] = last + (target - last) * u + np.array([-.012, 0, -.010]) * np.sin(np.pi * u)
for _ in range(14):
    grid[1:-1, 1:-1] = (4 * grid[1:-1, 1:-1] + grid[:-2, 1:-1] + grid[2:, 1:-1] + grid[1:-1, :-2] + grid[1:-1, 2:]) / 8
add("muscles", "latissimus-dorsi", sheet(grid, .009))

# Jaw muscles
jaw = tree(("bones", "mandible"))
arch = merged("bones", "zygomatic_R")[0]
arch_y = np.quantile(arch[arch[:, 2] < arch[:, 2].min() + .015][:, 1], .15)
rows, cols = 16, 10
grid = np.zeros((rows, cols, 3))
for i, t in enumerate(np.linspace(0, 1, rows)):
    y = arch_y + (1.434 - arch_y) * t
    for j, s in enumerate(np.linspace(0, 1, cols)):
        z = np.interp(t, [0, 1], [.111, .096]) + np.interp(t, [0, .5, 1], [.034, .032, .020]) * s
        p = hit(jaw, (-.2, y, z), (1, 0, 0), .0055)
        low = p[0] if p is not None and p[0] < -.035 else -.052
        grid[i, j] = -.061 + (low + .061) * min(1, t * 1.5), y - .006 * np.sin(np.pi * s) * t, z
for _ in range(8):
    grid[1:-1, 1:-1] = (4 * grid[1:-1, 1:-1] + grid[:-2, 1:-1] + grid[2:, 1:-1] + grid[1:-1, :-2] + grid[1:-1, 2:]) / 8
add("muscles", "masseter", sheet(grid, .011))

skull = tree(*[("bones", n) for n in ("temporal_R", "parietal_R", "frontal", "sphenoid") if n in built["bones"]])
rows, cols = 20, 24
grid = np.zeros((rows, cols, 3))
base = np.array([-.052, arch_y - .006, .122])
for j, a in enumerate(np.linspace(np.radians(62), np.radians(172), cols)):
    far = np.interp(np.degrees(a), [62, 100, 140, 172], [.062, .086, .088, .066])
    for i, r in enumerate(np.linspace(0, 1, rows)):
        y, z = base[1] + .003 + np.sin(a) * far * r + .012 * r, base[2] + np.cos(a) * (.012 + far * r)
        p = hit(skull, (-.2, y, z), (1, 0, 0), .003)
        x = p[0] if p is not None and p[0] < -.03 else -.055
        grid[i, j] = base[0] + (x - base[0]) * min(1, r * 2.6), y, z
for _ in range(10):
    grid[1:-1, 1:-1] = (4 * grid[1:-1, 1:-1] + grid[:-2, 1:-1] + grid[2:, 1:-1] + grid[1:-1, :-2] + grid[1:-1, 2:]) / 8
add("muscles", "temporalis", sheet(grid, .007))

# ---------------------------------------------------------------- write the files
# Afterwards run scripts/shrink-anatomy.mjs, which makes them light enough for phones.


def write_glb(path, meshes):
    """A small GLB: 16-bit positions, 8-bit normals (KHR_mesh_quantization, which three.js reads natively)."""
    everything = np.concatenate([v for v, _ in meshes.values()])
    center = (everything.min(0) + everything.max(0)) / 2
    scale = float(np.abs(everything - center).max())
    blob, views, accessors, nodes, gl = bytearray(), [], [], [], []

    def push(data, target, **accessor):
        while len(blob) % 4:
            blob.append(0)
        view = {"buffer": 0, "byteOffset": len(blob), "byteLength": data.nbytes, "target": target}
        if accessor.pop("stride", None):
            view["byteStride"] = data.strides[0]
        blob.extend(data.tobytes())
        views.append(view)
        accessors.append({"bufferView": len(views) - 1, "count": len(data) if data.ndim > 1 else data.size, **accessor})
        return len(accessors) - 1

    for name, (v, f) in sorted(meshes.items()):
        a, b, c = (v[f[:, i]] for i in range(3))
        face_normal = np.cross(b - a, c - a)
        normal = np.zeros_like(v)
        for i in range(3):
            np.add.at(normal, f[:, i], face_normal)
        normal /= np.linalg.norm(normal, axis=1)[:, None] + 1e-20
        pos = np.zeros((len(v), 4), np.int16)
        pos[:, :3] = np.round((v - center) / scale * 32767)
        nor = np.zeros((len(v), 4), np.int8)
        nor[:, :3] = np.round(normal * 127)
        small = len(v) < 65536
        p = push(pos, 34962, stride=True, componentType=5122, normalized=True, type="VEC3",
                 min=(pos[:, :3].min(0) / 1).astype(int).tolist(), max=pos[:, :3].max(0).astype(int).tolist())
        n = push(nor, 34962, stride=True, componentType=5120, normalized=True, type="VEC3")
        i = push(f.astype(np.uint16 if small else np.uint32).reshape(-1), 34963,
                 componentType=5123 if small else 5125, type="SCALAR")
        gl.append({"primitives": [{"attributes": {"POSITION": p, "NORMAL": n}, "indices": i}]})
        nodes.append({"mesh": len(gl) - 1, "name": name, "translation": center.tolist(), "scale": [scale] * 3})
    doc = {
        "asset": {"version": "2.0", "copyright": "BodyParts3D, (c) The Database Center for Life Science, CC BY 4.0. Adapted by Nursely."},
        "extensionsUsed": ["KHR_mesh_quantization"], "extensionsRequired": ["KHR_mesh_quantization"],
        "scene": 0, "scenes": [{"nodes": list(range(len(nodes)))}], "nodes": nodes, "meshes": gl,
        "accessors": accessors, "bufferViews": views, "buffers": [{"byteLength": (len(blob) + 3) // 4 * 4}],
    }
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    blob.extend(b"\0" * (-len(blob) % 4))
    path.write_bytes(
        struct.pack("<III", 0x46546C67, 2, 28 + len(text) + len(blob))
        + struct.pack("<II", len(text), 0x4E4F534A) + text + struct.pack("<II", len(blob), 0x004E4942) + bytes(blob)
    )


OUT.mkdir(parents=True, exist_ok=True)
for file in PARTS:
    meshes = {name: merged(file, name) for name in built[file]}
    write_glb(OUT / f"{file}.glb", meshes)
    print("BUILT", file, len(meshes), "meshes", sum(len(f) for _, f in meshes.values()), "triangles",
          (OUT / f"{file}.glb").stat().st_size // 1024, "KB")
