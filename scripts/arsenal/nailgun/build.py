import math
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector
from mathutils.geometry import interpolate_bezier

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "outputs/arsenal/nailgun"
QA = ROOT / "outputs/qa/arsenal/nailgun"
assert Path.cwd().resolve() == ROOT and not bpy.data.filepath
assert Path(bpy.app.binary_path).resolve().is_relative_to(ROOT)
for path in (OUT, QA):
    assert path.resolve().is_relative_to(ROOT)
    path.mkdir(exist_ok=True, parents=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
bpy.context.preferences.filepaths.file_preview_type = 'NONE'
scene = bpy.context.scene
scene.name = "W03 - Coffin Jack"
pi, sin, cos = math.pi, math.sin, math.cos
rng = np.random.default_rng(303)
materials = {}
size = 512


def grain(n):
    field = rng.normal(size=(n, n))
    x = np.arange(size) * n / size
    i = x.astype(int)
    t = x - i
    row = field[:, i] * (1 - t) + field[:, (i + 1) % n] * t
    return row[i] * (1 - t[:, None]) + row[(i + 1) % n] * t[:, None]


patina = grain(6) * .10 + grain(22) * .09 + grain(85) * .09 + grain(512) * .08
chips = grain(18) + grain(96) * .5 + grain(512) * .35
scuff = np.zeros_like(chips)
for _ in range(165):
    x, y = rng.integers(0, size, 2)
    a = rng.uniform(-.35, .35)
    d = np.arange(rng.integers(3, 70))
    scuff[(y + d * a).astype(int) % size, (x + d) % size] = rng.uniform(.12, .72)


def finish(name, hex_color, metal, rough, wear=1):
    m = bpy.data.materials.new(name)
    m.use_backface_culling = True
    bs = m.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Metallic"].default_value = metal
    bs.inputs["Roughness"].default_value = rough
    color = np.array(list(bytes.fromhex(hex_color))) / 255
    m.diffuse_color = (*color ** 2.2, 1)
    if wear:
        pixels = np.ones((size, size, 4), dtype=np.float32)
        stain = (1 + patina * wear).clip(.32, 1.48)
        bare = ((chips - 1.85).clip(0, 1) + scuff).clip(0, 1) * min(1, wear)
        pixels[:, :, :3] = (color * stain[:, :, None] * (1 - bare[:, :, None])
                            + bare[:, :, None] * [.63, .57, .51]).clip(0, 1)
        image = bpy.data.images.new(name, size, size, alpha=False)
        image.pixels.foreach_set(pixels.ravel())
        image.pack()
        node = m.node_tree.nodes.new('ShaderNodeTexImage')
        node.image = image
        node.location = (-460, 300)
        m.node_tree.links.new(node.outputs["Color"], bs.inputs["Base Color"])
    else:
        bs.inputs["Base Color"].default_value = m.diffuse_color
    materials[name] = m
    return name


red = finish("Oxide enamel", "a8291b", .36, .44, 1.22)
iron = finish("Hot rolled plate", "494249", .64, .48)
edge = finish("Scoured steel", "afa9a1", .78, .32, .62)
gold = finish("Oiled brass", "d58a39", .68, .34, .78)
black = finish("Vulcanized", "1a151b", .08, .58, .24)
ivory = finish("Bone paint", "f9d99b", .12, .52, .68)
hot = finish("Pilot orange", "ff4308", .1, .32, 0)
bs = materials[hot].node_tree.nodes.get("Principled BSDF")
bs.inputs["Emission Color"].default_value = (1, .05, .006, 1)
bs.inputs["Emission Strength"].default_value = 1
parts = {}


def section(name, pivot=(0, 0, 0), parent=None):
    global bucket
    bucket = bmesh.new()
    parts[name] = (bucket, Vector(pivot), parent)
    return name


def component(verts, faces, mat, bevel=0, trim=None):
    mesh = bmesh.new()
    points = [mesh.verts.new(v) for v in verts]
    for f in faces:
        face = mesh.faces.new([points[i] for i in f])
        face.material_index = list(materials).index(mat)
    bmesh.ops.recalc_face_normals(mesh, faces=list(mesh.faces))
    mesh.normal_update()
    if bevel:
        bmesh.ops.bevel(mesh, geom=list(mesh.edges), offset=bevel, segments=1,
                        clamp_overlap=True, affect='EDGES', material=list(materials).index(trim or mat))
    index = {v: bucket.verts.new(v.co) for v in mesh.verts}
    for face in mesh.faces:
        bucket.faces.new([index[v] for v in face.verts]).material_index = face.material_index
    mesh.free()


def loft(rings, mat, bevel=0, trim=None, closed=False):
    n = len(rings[0])
    faces = []
    end = n * (len(rings) - 1)
    if not closed:
        faces.extend([list(range(n)), list(range(end, end + n))])
    for start in range(0, end + (n if closed else 0), n):
        next_start = (start + n) % (end + n)
        for i in range(n):
            j = (i + 1) % n
            faces.append((start + i, start + j, next_start + j, next_start + i))
    component([v for ring in rings for v in ring], faces, mat, bevel, trim)


def plate(axis, center, width, contour, mat, bevel=0, trim=None):
    def point(a, b, d):
        return ((d, a, b), (a, d, b), (a, b, d))[axis]
    loft([[point(a, b, center + s * width / 2) for a, b in contour] for s in (-1, 1)], mat, bevel, trim)


def box(center, dims, mat, bevel=0, trim=None, rotation=(0, 0, 0)):
    rot = Euler(rotation).to_matrix()
    loft([[Vector(center) + rot @ Vector([a * b / 2 for a, b in zip(dims, (i, j, k))])
           for i, j in [(-1, -1), (1, -1), (1, 1), (-1, 1)]] for k in (-1, 1)], mat, bevel, trim)


def pipe(a, b, radius, mat, n=12, bevel=0, tip=None, trim=None):
    a, b = Vector(a), Vector(b)
    rot = (b - a).to_track_quat('Z', 'Y').to_matrix()
    loop = [rot @ Vector((cos(2*pi*i/n), sin(2*pi*i/n), 0)) for i in range(n)]
    loft([[a + v * radius for v in loop], [b + v * (radius if tip is None else tip) for v in loop]],
         mat, bevel, trim)


def sleeve(x, z, y0, y1, outer, inner, mat, n=20, chamfer=3):
    profile = [(y0, outer-chamfer), (y0+chamfer, outer), (y1-chamfer, outer),
               (y1, outer-chamfer), (y1, inner), (y0, inner)]
    loft([[(x+r*cos((i+.5)*2*pi/n), y, z+r*sin((i+.5)*2*pi/n)) for i in range(n)]
          for y, r in profile], mat, closed=True)


def hose(points, radius, mat, count=20, ribs=False):
    path = interpolate_bezier(*map(Vector, points), count)
    rings = []
    axis = Vector((0, 0, 1))
    for i, p in enumerate(path):
        tangent = (path[min(i+1, count-1)] - path[max(i-1, 0)]).normalized()
        cross = tangent.cross(axis).normalized()
        axis = cross.cross(tangent).normalized()
        r = radius * (.86 if ribs and i % 2 else 1)
        rings.append([p + r*(axis*cos(j*pi/5) + cross*sin(j*pi/5)) for j in range(10)])
    loft(rings, mat)


def stud(side, x, y, z, r=10):
    pipe((side*(x-3), y, z), (side*(x+4), y, z), r*1.35, black, 10)
    pipe((side*x, y, z), (side*(x+9), y, z), r, edge, 6, 1.6)
    pipe((side*(x+8), y, z), (side*(x+10), y, z), r*.44, iron, 6)


body = section("W03_CoffinJack")
plate(0, 0, 184, [(-510, -70), (-510, 62), (-388, 95), (336, 95), (432, 40),
                  (432, -108), (360, -162), (215, -162), (155, -110), (-348, -110)], iron, 14, edge)
box((0, -85, 92), (145, 691, 41), black, 8)
for s in (-1, 1):
    plate(0, 98*s, 30, [(-366, -61), (-375, 53), (-303, 88), (44, 88), (115, 37),
                         (52, -81), (-309, -81)], red, 7, edge)
    plate(0, 112*s, 42, [(73, -89), (147, 63), (239, 112), (378, 100),
                          (456, 37), (438, -93), (355, -146), (236, -146)], red, 9, iron)
    plate(0, 133*s, 9, [(124, -65), (178, 39), (353, 70), (395, 36),
                         (367, -74), (241, -110)], iron, 3, edge)
    for i in range(5):
        y = 190+36*i
        box((139*s, y, -20+i*3), (6, 21, 86), black, 2, None, (-.41, 0, 0))
        box((143*s, y+10, -20+i*3), (6, 5, 85), edge, 1, None, (-.41, 0, 0))
    for y, z in [(116, -71), (213, 78), (338, -109), (416, -62), (379, 71)]:
        stud(s, 133, y, z)
    for y in (-320, -10):
        stud(s, 113, y, 56)
    box((98*s, -90, 103), (33, 392, 28), gold, 6, edge)
    for i in range(3):
        box((99*s, -236+128*i, 104), (39, 29, 34), iron, 4)
    for z in (-38, 4):
        pipe((112*s, -335, z), (112*s, 96, z), 13, gold, 10)
        for y in (-303, -146, 12):
            pipe((112*s, y, z), (112*s, y+27, z), 18, iron, 10, 3, trim=edge)

sleeve(0, 0, -807, -432, 77, 47, iron)
sleeve(0, 0, -819, -748, 90, 52, edge, 12, 6)
sleeve(0, 0, -823, -800, 61, 43, black)
pipe((0, -698, 0), (0, -687, 0), 52, black)
for i in range(6):
    a = pi*i/3
    box((74*sin(a), -797, 74*cos(a)), (42, 87, 30), iron, 6, edge, (0, a, 0))
for i in range(4):
    sleeve(0, 0, -752+i*22, -737+i*22, 86, 74, gold, 16)
sleeve(0, 0, -680, -337, 114, 85, red, 10, 10)
for y in (-688, -407):
    sleeve(0, 0, y, y+50, 124, 80, iron, 10, 6)
    sleeve(0, 0, y+8, y+17, 127, 120, edge, 10, 2)
for i in range(10):
    a = pi/10 + i*pi/5
    def shell(y, r, a=a):
        return r*sin(a), y, r*cos(a)
    for j in range(5):
        box(shell(-608+42*j, 108), (53, 26, 6), black, 2, iron, (0, a, 0))
        box(shell(-621+42*j, 111), (52, 4, 6), edge, 1, None, (0, a, 0))
    for y in (-661, -379):
        pipe(shell(y, 114), shell(y, 130), 11, edge, 6, 2)
for s in (-1, 1):
    plate(0, s*118, 18, [(-754, -60), (-635, 31), (-437, 24), (-332, -38),
                          (-344, -84), (-629, -84)], iron, 5, edge)
    plate(0, s*128, 5, [(-708, -52), (-610, 11), (-510, 6), (-595, -13),
                         (-548, -25), (-652, -25), (-624, -37)], ivory)
    for y in (-632, -546, -460, -374):
        stud(s, 127, y, -57, 8)
box((0, -633, 111), (49, 86, 36), iron, 7, edge)
box((0, -620, 137), (15, 37, 19), hot, 3)

plate(0, 0, 118, [(203, -122), (358, -126), (451, -422), (312, -467)], black, 18, iron)
for i in range(8):
    box((0, 292+i*11, -187-i*32), (131, 151, 29), iron if i in (0, 7) else black,
        6, None, (-.31, 0, 0))
box((0, 386, -446), (152, 187, 54), red, 11, edge, (-.31, 0, 0))
for i in range(6):
    box((0, 375+i*10, -208-i*31), (99, 22, 16), black, 4, iron, (-.31,0,0))
for s in (-1, 1):
    stud(s, 76, 385, -447, 13)
    for y1, z1, y2, z2 in [(21,-98,21,-245), (21,-245,88,-303), (88,-303,307,-290)]:
        pipe((s*28,y1,z1), (s*28,y2,z2), 17, edge, 8)
    for y,z in [(21,-245), (88,-303)]:
        pipe((s*12,y,z), (s*49,y,z), 22, gold, 8, 3)
box((0, 23, -175), (73, 35, 136), iron, 6)
plate(0, 0, 42, [(132,-99), (195,-99), (153,-181), (157,-220), (187,-252),
                  (144,-239), (113,-193)], gold, 6, edge)

box((0, -435, -135), (158, 158, 83), iron, 15, edge)
pipe((0,-435,-138), (0,-472,-378), 61, black, 12, 7)
for i in range(7):
    p = Vector((0, -446-4*i, -202-26*i))
    pipe(p, p+Vector((0,-2,-13)), 67, iron, 12, 3)
pipe((0,-470,-360), (0,-476,-396), 79, gold, 10, 5, trim=edge)

for y, length, radius, mat in [(-433, 171, 75, iron), (-372, 26, 81, gold),
                                (-297, 39, 81, edge), (109, 224, 89, red),
                                (110, 31, 94, iron), (280, 46, 99, iron)]:
    sleeve(0, 122, y, y+length, radius, 52, mat, 14, 5)
for y in (-255, 91):
    sleeve(0, 122, y, y+20, 66, 49, black)
pipe((0,-435,122), (0,-410,122), 54, iron, 14, 3)
pipe((0,-440,122), (0,-432,122), 36, gold, 8, 2)
pipe((0,-443,122), (0,-436,122), 21, black, 6)
for s in (-1, 1):
    pipe((s*64, -279, 147), (s*64, 138, 147), 13, edge)
    for y in (-296, 105):
        pipe((s*64, y, 147), (s*64, y+32, 147), 20, gold, 8, 3)
    for i in range(4):
        pipe((s*78, 171+i*30, 147), (s*98, 171+i*30, 147), 10, edge, 6, 2)
    hose([(s*98, 342, 32), (s*319, 381, 101), (s*212, -116, 187), (s*61, -335, 152)], 21, black, 57, True)
    hose([(s*96, 352, 4), (s*278, 377, 19), (s*196, -158, 142), (s*66, -370, 125)], 10, gold)
    for y,z in [(342,32), (351,4)]:
        pipe((s*94,y,z), (s*164,y,z+17), 31 if z == 32 else 19, gold, 8, 4, trim=edge)
    pipe((s*41,-360,134), (s*106,-289,161), 31, gold, 8, 5, trim=edge)

piston = section("Piston", (0, 0, 122), body)
pipe((0,-344,122), (0,189,122), 49, edge, 20)
sleeve(0,122,-154,-22,58,47,gold,16,5)
for y in (-150,-123,-62,-35):
    sleeve(0,122,y,y+10,61,55,iron,16,2)
box((0,-88,180), (42,67,13), iron, 4)
box((0,-88,187), (15,48,4), hot, 1)


bucket = parts[body][0]
pipe((0, 324, 58), (0, 458, 58), 109, iron, 16, 8, trim=edge)
sleeve(0, 58, 437, 477, 101, 80, gold, 24, 6)
sleeve(0, 58, 467, 480, 86, 74, black, 32, 2)
pipe((0, 454, 58), (0, 472, 58), 79, ivory, 32, 1)
for i in range(25):
    a = (i-12)*pi/16
    long = i % 4 == 0
    box((62*sin(a), 473, 58+62*cos(a)), (5 if long else 3, 3, 18 if long else 10),
        red if i < 6 else black, 0, None, (0, a, 0))
plate(1, 476, 3, [(10, 52), (-52, 97), (3, 69), (23, 49), (15, 41)], red)
pipe((0, 472, 58), (0, 484, 58), 13, iron, 10, 2)
pipe((0, 483, 58), (0, 487, 58), 7, gold, 6)
plate(1, 472, 4, [(2, 32), (-15, 18), (-6, 18), (-11, 6), (11, 23), (2, 23)], black)
for s in (-1, 1):
    def mirror(contour, s=s):
        return [(s*x,z) for x,z in contour]
    plate(1, 419, 74, mirror([(42, -41), (90, 47), (110, 97), (153, 171),
                               (153, 82), (124, -38), (66, -114), (16, -124)]), iron, 8, edge)
    plate(1, 456, 9, mirror([(94, 39), (145, 138), (128, 48), (108, 6)]), gold, 2)
    pipe((s*103, 448, -21), (s*103, 467, -21), 17, edge, 6, 3)
    pipe((s*103, 465, -21), (s*103, 469, -21), 8, black, 6)
    box((s*55, 299, 203), (35, 38, 48), iron, 6, edge)
    box((s*51, 319, 214), (12, 4, 17), hot, 1)
plate(1, 442, 36, [(-94,-45), (94,-45), (68,-118), (0,-156), (-68,-118)], red, 6, edge)
for i in range(-3,4):
    x = i*20
    z = -60 - 4*abs(i)
    plate(1, 460, 4, [(x-9,z), (x+9,z), (x+3,z-53+abs(i)*9)], ivory, .7)

for y in (-316, 64):
    box((-132, y, -16), (90, 51, 177), iron, 9, edge)
    stud(-1, 177, y, 42, 12)
box((-136, -126, 28), (93, 387, 57), red, 8, edge)
for y in (-250,-196,-142,-88,-34):
    box((-183, y, 26), (4, 23, 40), black, 1, None, (-.41,0,0))
for i in range(4):
    pipe((-167+12*i, 89, -12), (-164+12*i, 100, -12), 21, iron, 10, 2)

mag = section("Magazine", (-139,-126,0), body)
box((-119, -127, -172), (22, 349, 352), black, 6)
for y in (-251,-201,-151,-101,-51,-1):
    box((-107,y,-222), (12,23,213), iron, 4, edge, (.18,0,0))
box((-105,-127,-299), (12,328,28), red, 4, iron)
for y in (-301, 47):
    box((-149, y, -179), (85, 35, 384), iron, 8, edge)
    box((-180, y, -208), (28, 44, 315), red, 5, edge)
    for z in (-323, -226, -118):
        stud(-1,194,y,z,8)
box((-151, -127, -357), (109, 416, 62), red, 10, edge)
box((-151, -127, -387), (116, 418, 25), iron, 6, edge)
for y in (-245,-181,-117,-53):
    box((-206,y,-355), (5,34,32), gold, 1, None, (.56,0,0))
for i in range(8):
    z = -24-i*40
    pipe((-151,-221,z), (-151,27,z), 13, edge, 8)
    pipe((-151,-297,z), (-151,-213,z), 1.5, edge, 8, tip=17)
    pipe((-151,-23,z), (-151,22,z), 15, gold, 8, 2)
    pipe((-151,17,z), (-151,34,z), 19, edge, 8, 2)
for y in (-156, 1):
    box((-179,y,-169), (18, 19, 350), iron, 3, edge)
    for z in (-25,-310):
        pipe((-175,y,z), (-196,y,z), 8, gold, 6, 2)
box((-150,-128,-324), (82, 329, 25), gold, 4)

section("Latch", (-175,64,7), body)
plate(0,-195,26, [(40,22), (77,28), (140,-78), (100,-135), (37,-128),
                   (35,-91), (81,-82)], gold, 6, edge)
pipe((-159,64,7), (-220,64,7), 24, iron, 10, 4, trim=edge)
pipe((-214,64,7), (-227,64,7), 11, edge, 6, 2)
box((-209,71,-110), (33,106,38), red, 6, edge)
for y in (41,64,87):
    box((-226,y,-110), (6,10,26), iron, 1)


objects = {}
for name, (mesh, pivot, parent) in parts.items():
    mesh.normal_update()
    bmesh.ops.triangulate(mesh, faces=list(mesh.faces))
    mesh.normal_update()
    uv = mesh.loops.layers.uv.new("Steel")
    for f in mesh.faces:
        drop = max(range(3), key=lambda i: abs(f.normal[i]))
        for loop in f.loops:
            loop[uv].uv = [c/343 for i,c in enumerate(loop.vert.co) if i != drop]
    mesh.transform(Matrix.Scale(.001, 4) @ Matrix.Translation(-pivot))
    data = bpy.data.meshes.new(name)
    for material in materials.values():
        data.materials.append(material)
    mesh.to_mesh(data)
    mesh.free()
    assert not data.validate()
    obj = bpy.data.objects.new(name, data)
    objects[name] = obj
    scene.collection.objects.link(obj)
    if parent:
        obj.parent = objects[parent]
        obj.location = (pivot-parts[parent][1])*.001

bpy.context.view_layer.update()
for obj in objects.values():
    obj.select_set(True)
bpy.context.view_layer.objects.active = objects[body]
file = OUT / "nailgun.glb"
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "nailgun.blend"))
bpy.ops.export_scene.gltf(filepath=str(file), export_format="GLB", export_yup=True,
                          export_normals=True, export_cameras=False, export_lights=False)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(file))
scene = bpy.context.scene
bpy.context.view_layer.update()
assert set(scene.objects.keys()) == set(parts)
vertices = []
triangles = 0
for obj in scene.objects:
    if obj.name != body:
        assert obj.parent.name == body
    data = obj.data
    assert data.uv_layers and not data.validate()
    assert all(v.normal.length > .99 for v in data.vertices)
    if obj.name == body:
        for face in data.polygons:
            if data.materials[face.material_index].name != ivory or face.center.y > -.48:
                continue
            if all(abs(data.vertices[i].co.x) > .130 for i in face.vertices):
                assert face.normal.x * face.center.x > 0
    vertices.extend(obj.matrix_world @ v.co for v in data.vertices)
    triangles += len(data.polygons)
assert len(bpy.data.materials) == len(materials)
assert sum(tuple(i.size) == (size, size) for i in bpy.data.images) == 6
low = Vector(tuple(map(min, zip(*vertices))))
high = Vector(tuple(map(max, zip(*vertices))))
print("REIMPORT", triangles, list(low), list(high), list(high-low), file.stat().st_size, flush=True)
assert 1.28 < high.y-low.y < 1.4
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 4
scene.cycles.max_bounces = 3
scene.cycles.use_denoising = True
scene.render.threads_mode = 'FIXED'
scene.render.threads = 1
scene.world = bpy.data.worlds.new("Charcoal")
scene.world.color = (.19,.19,.21)
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
center = (low+high)*.5
for loc, power, color in [((-1,-.8,1.9), 93, (1,.86,.72)), ((1,1,1), 68, (.7,.82,1)),
                           ((-.4,1.6,.4), 35, (1,.87,.79)), ((1,-1.2,.3), 54, (1,.65,.38))]:
    bpy.ops.object.light_add(type="AREA", location=loc)
    lamp = bpy.context.object
    lamp.data.energy = power
    lamp.data.color = color
    lamp.data.size = 1.35
    lamp.rotation_euler = (center-lamp.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add()
camera = bpy.context.object
scene.camera = camera


def still(name, eye, target, span, w=740, h=480):
    scene.render.resolution_x, scene.render.resolution_y = w,h
    camera.location = eye
    camera.rotation_euler = (target-Vector(eye)).to_track_quat('-Z','Y').to_euler()
    camera.data.type = 'ORTHO' if span else 'PERSP'
    camera.data.ortho_scale = span or 1
    camera.data.lens = 36
    scene.render.filepath = str(QA / (name + ".png"))
    bpy.ops.render.render(write_still=True)


still("quarter", (-1.9,1.3,.86), center, 1.66, 980,680)
still("operator", (-.29,1.12,.51), Vector((0,.05,-.036)), None, 800,580)
still("left", (-2,center.y,center.z), center, 1.52)
still("right", (2,center.y,center.z), center, 1.52)
still("muzzle", (-1.4,-1.93,.79), center, 1.62)
still("back", (0,2,center.z), center, .86, 440,440)
still("front", (0,-2,center.z), center, .86, 440,440)
still("top", (.001,center.y,2), center, 1.52)
