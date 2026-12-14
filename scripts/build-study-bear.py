"""Build the Nursely mascot with Blender 4.5 LTS.

    blender --background --factory-startup --python scripts/build-study-bear.py

Coordinates below use the viewer's +Y up, +Z forward convention. Pivot nodes
remain aligned with the world axes for direct animation in Three.js.
"""
from math import cos, sin, pi, radians
from pathlib import Path

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
output = Path(__file__).resolve().parents[1] / "public" / "study-bear.glb"
origins = {None: Vector((0, 0, 0))}


def vec(x, y, z):
    return Vector((x, -z, y))


def group(name, parent=None, center=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    scene.collection.objects.link(obj)
    origins[obj] = vec(*center)
    obj.location = origins[obj] - origins[parent]
    obj.parent = parent
    return obj


def paint(name, color, roughness=.62, metal=0):
    def linear(c):
        return ((int(c, 16) / 255 + .055) / 1.055) ** 2.4

    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = [linear(color[i:i + 2]) for i in (0, 2, 4)] + [1]
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metal
    mat.use_backface_culling = True
    return mat


cocoa = paint("Cocoa", "402A26")
brown = paint("Fudge", "281C1C")
cream = paint("Caramel", "E5974F")
nose = paint("Nose", "281918", .3)
black = paint("Button", "211517", .28)
white = paint("Icing", "FFFDF5")
rose = paint("Rose", "B96052")
blue = paint("Scrubs", "90CDF9")
trim = paint("Trim", "62ADE6")
cross = paint("Cross", "45A6E1")
tube = paint("Rubber", "46536C")
silver = paint("Steel", "DBE0EB", .4, .23)
lemon = paint("Lemon", "FFD579")
grape = paint("Grape", "BE99EE")
purple = paint("Violet", "936CDF")
paper = paint("Pages", "FFF1D8")


def finish(parent, obj, mat):
    obj.parent = parent
    obj.location -= origins[parent]
    obj.data.materials.append(mat)
    return obj


def mesh(parent, name, mat, points, faces):
    data = bpy.data.meshes.new(name)
    data.from_pydata([vec(*p) for p in points], [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    return finish(parent, obj, mat)


def ball(parent, mat, center, radii, n=12, tilt=0, yaw=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=n, ring_count=max(4, n // 2), location=vec(*center))
    obj = bpy.context.object
    obj.scale = (radii[0], radii[2], radii[1])
    obj.rotation_euler = (0, radians(-tilt), radians(yaw))
    return finish(parent, obj, mat)


def box(parent, mat, center, size, radius, yaw=0, tilt=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=vec(*center))
    obj = bpy.context.object
    obj.scale = (size[0], size[2], size[1])
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.rotation_euler = (0, radians(-tilt), radians(yaw))
    bevel = obj.modifiers.new("Rounded edge", "BEVEL")
    bevel.width = radius
    bevel.segments = 1
    bevel.harden_normals = True
    return finish(parent, obj, mat)


def cord(parent, mat, points, radius):
    curve = bpy.data.curves.new("Detail", "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = radius
    curve.bevel_resolution = 0
    curve.resolution_u = 2
    curve.use_fill_caps = True
    path = curve.splines.new("BEZIER")
    path.bezier_points.add(len(points) - 1)
    for point, co in zip(path.bezier_points, points):
        point.co = vec(*co)
        point.handle_left_type = point.handle_right_type = "AUTO"
    obj = bpy.data.objects.new("Detail", curve)
    scene.collection.objects.link(obj)
    curve.materials.append(mat)
    obj.parent = parent
    obj.location = -origins[parent]


def contour(parent, mat, name, rings, n=12):
    """Lathed, slightly flattened forms. Each ring specifies height, radii and depth offset."""
    points = [(rx * sin((i + .5) * 2 * pi / n), y, rz * cos((i + .5) * 2 * pi / n) + z)
              for y, rx, rz, z in rings for i in range(n)]
    faces = [tuple(reversed(range(n))), tuple(range(len(points) - n, len(points)))]
    for j in range(len(rings) - 1):
        for i in range(n):
            a, b = j * n + i, j * n + (i + 1) % n
            faces.append((a, b, b + n, a + n))
    return mesh(parent, name, mat, points, faces)


books = group("Books")
bear = group("Bear", center=(0, .64, 0))
head = group("Head", bear, (0, 2.23, .03))
wave = group("WaveArm", bear, (-.55, 1.91, 0))
rest = group("RestArm", bear, (.55, 1.91, 0))
reading = group("OpenBook", bear, (0, 1.02, .97))

# Two little textbooks with rounded spines, slightly askew.
for i, cover in enumerate((lemon, grape)):
    y = .16 + i * .315
    yaw = 23 + i * 12
    box(books, paper, (0, y, 0), (1.79, .235, 1.50), .064, yaw)
    for offset in (-.127, .127):
        box(books, cover, (0, y + offset, 0), (1.88, .069, 1.57), .033, yaw)
    box(books, cover, (-.848 * cos(radians(yaw)), y, .848 * sin(radians(yaw))),
        (.188, .318, 1.57), .089, yaw)

# Wide polygonal face. Align the front of the muzzle with the middle facet.
contour(head, cocoa, "Face", [
    (2.105, .39, .401, 0), (2.232, .795, .731, 0), (2.544, 1.025, .845, 0),
    (2.91, 1.01, .86, 0), (3.26, .856, .74, 0), (3.51, .55, .49, 0),
    (3.62, .27, .25, 0),
])
for side in (-1, 1):
    x = side * .79
    ball(head, cocoa, (x, 3.415, -.08), (.37, .362, .234), 10)
    ball(head, brown, (x, 3.415, .052), (.226, .217, .147), 10)
    x = side * .337
    eye = group("EyeL" if side < 0 else "EyeR", head, (x, 2.873, .794))
    ball(eye, black, (x, 2.873, .794), (.091, .103, .067), 10)
    ball(eye, white, (x - .021, 2.91, .853), (.019, .019, .011), 8)
    ball(head, rose, (side * .558, 2.695, .677), (.094, .042, .02), 8, yaw=side * 33)

ball(head, cream, (0, 2.567, .807), (.415, .266, .117), 12)
ball(head, nose, (0, 2.687, .911), (.139, .079, .05), 10)
cord(head, black, [(-.183, 2.542, .921), (0, 2.455, .918),
                   (.183, 2.542, .921)], .017)

contour(head, white, "Cap", [
    (3.49, .399, .348, .16), (3.81, .553, .42, .16),
    (3.947, .422, .363, .16), (3.99, .235, .245, .16),
], 8)
box(head, cross, (0, 3.759, .553), (.108, .298, .052), .009)
box(head, cross, (0, 3.759, .555), (.298, .108, .052), .009)

# Short, squared-off legs and a loose scrub top.
box(bear, trim, (0, 1.054, .015), (1.41, .302, 1.005), .113)
contour(bear, blue, "Uniform", [
    (1.05, .891, .756, 0), (1.126, .948, .771, 0),
    (1.914, .775, .615, 0), (2.175, .612, .46, 0),
], 10)
ball(bear, cocoa, (0, 2.123, .235), (.354, .26, .313), 10)
for sign in (-1, 1):
    cord(bear, trim, [(0, 1.90, .582), (sign * .222, 2.044, .49), (sign * .36, 2.132, .387)], .045)
    x = sign * .449
    box(bear, cocoa, (x, .864, .121), (.677, .487, .947), .115)
    box(bear, trim, (x, 1.408, .657), (.287, .057, .054), .015, sign * 24)

# Bevelled block limbs, with separate cuff and paw pieces.
box(wave, blue, (-.829, 2.036, .154), (.537, .70, .611), .098, tilt=45)
box(wave, trim, (-.985, 2.205, .248), (.548, .141, .62), .047, tilt=45)
box(wave, cocoa, (-1.13, 2.378, .316), (.416, .427, .501), .095, tilt=42)
box(rest, blue, (.857, 1.798, .09), (.50, .826, .708), .098, tilt=16)
box(rest, trim, (.95, 1.495, .127), (.521, .142, .72), .045, tilt=16)
box(rest, cocoa, (1.01, 1.28, .139), (.423, .453, .545), .081, tilt=15)

# Stethoscope with metal earpieces and a layered diaphragm.
cord(bear, tube, [(-.40, 1.904, .64), (-.403, 2.041, .51), (-.35, 2.18, .376),
                  (0, 2.23, .35), (.35, 2.18, .376), (.418, 2.055, .493), (.391, 1.717, .648)], .043)
cord(bear, tube, [(-.556, 1.754, .571), (-.533, 1.863, .587), (-.40, 1.93, .636),
                  (-.294, 1.875, .68), (-.262, 1.732, .693)], .042)
for sign in (-1, 1):
    x = -.405 + sign * .15
    z = .634 + sign * .066
    cord(bear, silver, [(x, 1.757, z), (x, 1.631, z + .046), (x - sign * .047, 1.59, z + .07)], .034)
    ball(bear, white, (x - sign * .061, 1.58, z + .072), (.078, .065, .062))
for mat, z, r in [(tube, .609, .181), (silver, .651, .165), (white, .705, .112)]:
    ball(bear, mat, (.391, 1.672, z), (r, r, .064), 10)

# Optional reading pose. The front covers hinge on the centre fold.
for sign in (-1, 1):
    # Elbows bend toward the reader, with both hands resting on the covers.
    box(reading, blue, (sign * .843, 1.859, .329), (.465, .678, .807), .10, tilt=sign * 27)
    box(reading, blue, (sign * .925, 1.593, .773), (.393, .439, .83), .093, yaw=-sign * 11)
    box(reading, trim, (sign * .913, 1.594, .95), (.421, .46, .141), .052, yaw=-sign * 11)
    yaw = sign * 18
    box(reading, paper, (sign * .388, 1.664, 1.071), (.824, .661, .162), .055, yaw, sign * 4)
    box(reading, grape, (sign * .422, 1.605, 1.158), (.887, .694, .067), .031, yaw, sign * 4)
box(reading, purple, (0, 1.579, 1.299), (.105, .697, .078), .032)
box(reading, cocoa, (-.855, 1.60, 1.197), (.34, .38, .411), .07)
box(reading, cocoa, (.855, 1.60, 1.197), (.34, .38, .411), .07)

# Collapse accessory geometry per animated part. Materials remain editable.
bpy.ops.object.select_all(action="DESELECT")
shapes = [o for o in scene.objects if o.type in ("MESH", "CURVE")]
for obj in shapes:
    obj.select_set(True)
bpy.context.view_layer.objects.active = shapes[0]
bpy.ops.object.convert(target="MESH")
for parent in origins:
    if parent is None:
        continue
    bpy.ops.object.select_all(action="DESELECT")
    pieces = [o for o in parent.children if o.type == "MESH"]
    for obj in pieces:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = pieces[0]
    bpy.ops.object.join()
    bpy.context.object.name = parent.name + "Mesh"

# Bake soft contact tones into vertex colours. Skip the optional book so the
# everyday waving pose doesn't have a ghost shadow across the uniform.
bpy.context.view_layer.update()
meshes = [o for o in scene.objects if o.type == "MESH"]
points, faces = [], []
for obj in meshes:
    if obj.parent == reading:
        continue
    offset = len(points)
    points.extend(obj.matrix_world @ v.co for v in obj.data.vertices)
    faces.extend([offset + i for i in poly.vertices] for poly in obj.data.polygons)
tree = BVHTree.FromPolygons(points, faces)
rays = []
for i in range(48):
    z = (i + .5) / 24 - 1
    r = (1 - z ** 2) ** .5
    rays.append(Vector((r * cos(i * 2.4), r * sin(i * 2.4), z)))

for obj in meshes:
    color = obj.data.color_attributes.new("Shade", "BYTE_COLOR", "POINT")
    normal_matrix = obj.matrix_world.to_3x3().inverted().transposed()
    for vertex in obj.data.vertices:
        n = (normal_matrix @ vertex.normal).normalized()
        p = obj.matrix_world @ vertex.co + n * .01
        dark = 0
        for ray in rays:
            w = n.dot(ray)
            if w > 0:
                distance = tree.ray_cast(p, ray, .5)[3]
                if distance is not None:
                    dark += w * (1 - distance * 2)
        occlusion = min(.62, dark / 14)
        color.data[vertex.index].color = (1 - .92 * occlusion, 1 - occlusion, 1 - occlusion, 1)

bpy.ops.export_scene.gltf(
    export_vertex_color="ACTIVE",
    filepath=str(output), export_format="GLB", export_texcoords=False, export_yup=True,
    export_animations=False, export_cameras=False, export_lights=False,
)
