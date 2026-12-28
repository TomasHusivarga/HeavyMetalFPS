import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

OUT = Path(__file__).resolve().parents[1] / "outputs" / "jawbreaker"
OUT.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = "House Lights - Jawbreaker 02"
pi, sin, cos = math.pi, math.sin, math.cos
colors = {
    "iron": "504949",
    "edge": "a89c87",
    "chrome": "c5b7a9",
    "dark": "17141a",
    "leather": "342b2e",
    "red": "922424",
    "fire": "ff2505",
    "brass": "c58948",
    "hide": "99533b",
}
materials = {}
for name, tint in colors.items():
    m = bpy.data.materials.new(name)
    m.diffuse_color = [float(v / 255) ** 2.2 for v in bytes.fromhex(tint)] + [1]
    m.metallic = 0.7 if name in ("iron", "edge", "chrome", "brass") else 0.05
    m.roughness = 0.4
    materials[name] = m

parts = {}
nodes = {}


def group(name, origin, parent=None):
    node = bpy.data.objects.new(name, None)
    scene.collection.objects.link(node)
    node.parent = nodes.get(parent)
    node.location = Vector(origin) * 0.001 - (
        node.parent.matrix_world.translation if node.parent else Vector()
    )
    nodes[name] = node
    bpy.context.view_layer.update()
    return name


def mesh(mat, verts, faces, bevel=0, smooth=False):
    data = bpy.data.meshes.new(mat)
    data.from_pydata(verts, [], faces)
    bm = bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    if bevel:
        bmesh.ops.bevel(
            bm, geom=list(bm.edges), offset=bevel, segments=2, affect="EDGES"
        )
    for f in bm.faces:
        f.smooth = smooth
    bm.to_mesh(data)
    bm.free()
    vs, fs, flags = parts.setdefault((part, mat), ([], [], []))
    base = len(vs)
    vs.extend(v.co.copy() for v in data.vertices)
    for f in data.polygons:
        fs.append([base + i for i in f.vertices])
        flags.append(smooth)
    bpy.data.meshes.remove(data)


def rings(mat, rows, bevel=0, smooth=True):
    n = len(rows[0])
    faces = [list(range(n)), list(range((len(rows) - 1) * n, len(rows) * n))]
    for j in range(len(rows) - 1):
        for i in range(n):
            a = j * n + i
            b = j * n + (i + 1) % n
            faces.append([a, b, b + n, a + n])
    mesh(mat, [v for row in rows for v in row], faces, bevel, smooth)


def plate(mat, profile, width, bevel=1, x=0):
    rings(
        mat,
        [[(x + s * width / 2, y, z) for y, z in profile] for s in (-1, 1)],
        bevel,
        False,
    )


def spine(mat, path, n=12, smooth=True):
    rows = []
    u = None
    for i, (*p, r) in enumerate(path):
        axis = (
            Vector(path[min(len(path) - 1, i + 1)][:3])
            - Vector(path[max(0, i - 1)][:3])
        ).normalized()
        u = (
            axis.orthogonal().normalized()
            if u is None
            else (u - axis * u.dot(axis)).normalized()
        )
        v = axis.cross(u)
        rows.append(
            [
                Vector(p) + r * (u * cos(j * 2 * pi / n) + v * sin(j * 2 * pi / n))
                for j in range(n)
            ]
        )
    rings(mat, rows, smooth=smooth)


def rod(mat, a, b, r, end=None, n=20):
    spine(mat, [(*a, r), (*b, r if end is None else end)], n)


def oval(mat, pos, size, tilt=0):
    rows = []
    for j in range(11):
        lat = (j / 10 - 0.5) * 3.11
        row = []
        for i in range(18):
            a = i * pi / 9
            x, y, z = (
                size[0] * cos(lat) * cos(a),
                size[1] * cos(lat) * sin(a),
                size[2] * sin(lat),
            )
            row.append(
                Vector(pos)
                + Vector(
                    (x * cos(tilt) - z * sin(tilt), y, x * sin(tilt) + z * cos(tilt))
                )
            )
        rows.append(row)
    rings(mat, rows)


part = group("Frame", (0, 0, 0))
plate("iron", [(-17, 41), (62, 41), (61, 154), (36, 169), (-19, 117)], 76, 5)
plate(
    "iron", [(30, 158), (60, 179), (198, 179), (231, 153), (193, 157), (55, 157)], 65, 3
)
plate("iron", [(31, 53), (193, 53), (218, 65), (189, 31), (49, 31)], 68, 3)
plate("iron", [(178, 43), (215, 61), (225, 145), (192, 176), (178, 157)], 76, 3)
plate(
    "iron", [(198, 64), (385, 64), (410, 81), (410, 142), (233, 151), (196, 168)], 65, 5
)
rod("iron", (0, 211, 126), (0, 417, 126), 33, n=32)
rod("edge", (0, 412, 126), (0, 418, 126), 30, n=32)
rod("dark", (0, 418, 126), (0, 419, 126), 23, n=32)
plate("dark", [(218, 143), (410, 151), (410, 161), (266, 159), (211, 166)], 22, 2)
plate("iron", [(385, 159), (405, 159), (405, 174), (393, 174)], 10)
rod("fire", (0, 391, 168), (0, 388, 168), 2.6)
for s in (-1, 1):
    plate("dark", [(223, 79), (389, 79), (401, 96), (222, 96)], 3, 1, 32 * s)
    plate("edge", [(216, 103), (408, 103), (408, 108), (216, 108)], 3, 0.7, 32 * s)
    plate("edge", [(52, 161), (190, 161), (181, 168), (56, 168)], 3, 0.4, 32 * s)
    for index in range(7):
        y = 237 + index * 19
        plate("dark", [(y, 114), (y+9, 114), (y+19, 138), (y+10, 138)], 2, .5, s*32)
        rod("edge", (s*32.8, y+1, 115), (s*32.8, y+10, 137), .8, n=6)
    for y, z in [(46, 151), (49, 47), (190, 49), (189, 157)]:
        rod("edge", (s * 36, y, z), (s * 41, y, z), 6)
        rod("dark", (s * 41, y, z), (s * 42, y, z), 3, n=6)
    plate("iron", [(44, 168), (64, 168), (64, 181), (44, 186)], 12, 1, 16 * s)
    oval("fire", (s * 16, 43, 179), (2, 2, 2))
spine(
    "edge",
    [
        (12, 45, 36, 6),
        (12, 57, -13, 6),
        (12, 82, -23, 6),
        (12, 118, -19, 6),
        (12, 136, 9, 6),
        (12, 130, 38, 7),
    ],
)
spine("chrome", [(0, 92, 37, 8), (0, 90, 17, 6), (0, 80, 2, 2)])
for j in range(8):
    y = -40 + 8 * j
    z = -103 + 19 * j
    plate(
        "red", [(y - 36, z), (y + 32, z - 5), (y + 44, z + 16), (y - 27, z + 23)], 62, 4
    )
    rod("dark", (-31, y - 27, z + 21), (-31, y + 38, z + 14), 1.2)
plate("dark", [(-81, -110), (-2, -110), (2, -97), (-80, -96)], 68, 3)
for s in (-1, 1):
    rod("edge", (29 * s, -41, -85), (35 * s, -41, -85), 10)
    oval("dark", (29 * s, 10, 110), (20, 38, 39))
    plate(
        "iron",
        [(-10, 65), (32, 72), (52, 123), (29, 148), (-17, 139), (-29, 111)],
        10,
        3,
        s * 40,
    )
    for k in range(3):
        spine(
            "edge",
            [
                (s * 45, 37, 140 - 10 * k, 2),
                (s * 48, 10, 131 - 10 * k, 3),
                (s * 42, -32, 121 - 9 * k, 0.5),
            ],
            7,
            False,
        )
    for y, z in [(12, 91), (27, 137)]:
        rod("edge", (s * 43, y, z), (s * 49, y, z), 5, n=8)
        rod("dark", (s * 49, y, z), (s * 50, y, z), 2, n=6)
oval("iron", (0, -16, 122), (48, 32, 39))
oval("dark", (0, -29, 84), (40, 20, 37))
for s in (-1, 1):
    spine(
        "edge",
        [
            (s * 3, -49, 126, 6),
            (s * 20, -44, 139, 10),
            (s * 39, -29, 145, 7),
            (s * 51, -9, 162, 0.5),
        ],
        7,
        False,
    )
    spine(
        "iron",
        [
            (s * 6, -52, 128, 4),
            (s * 21, -50, 141, 7),
            (s * 39, -34, 147, 4),
            (s * 49, -13, 160, 0.5),
        ],
        6,
        False,
    )
    spine(
        "edge",
        [(s * 1, -50, 132, 2), (s * 9, -45, 146, 3), (s * 18, -32, 158, 0.4)],
        6,
        False,
    )
    spine(
        "iron", [(s * 20, -13, 144, 13), (s * 29, -7, 157, 8), (s * 31, -1, 176, 0.3)]
    )
    oval("dark", (s * 20, -44, 121), (20, 9, 12), s * 0.53)
    oval("fire", (s * 20, -52, 121), (7, 3, 3.8), s * 0.53)
    spine("edge", [(s * 40, -29, 127, 7), (s * 34, -43, 108, 8), (s * 14, -50, 101, 5)])
    spine(
        "iron",
        [
            (s * 39, -19, 108, 10),
            (s * 35, -33, 73, 7),
            (s * 23, -44, 61, 8),
            (0, -54, 51, 10),
        ],
    )
    oval("dark", (s * 5, -65, 106), (3, 3, 6), s * 0.36)
    for j in range(5):
        x = s * (3 + j * 6)
        y = -51 + j * j * 0.45
        rod("chrome", (x, y, 101 + j), (x * 0.95, y - 2, 87 - (j == 3) * 11), 4, 0.8, 7)
        rod(
            "edge",
            (x, y, 60 + j * 2),
            (x, y - 2, 74 + j * 3 + (j == 4) * 7),
            3.6,
            0.25,
            9,
        )
spine("iron", [(0, -42, 139, 6), (0, -51, 116, 10), (0, -55, 103, 10)])
part = group("Hammer", (0, 9, 139), "Frame")
plate(
    "edge", [(-11, 137), (11, 140), (8, 170), (-16, 186), (-27, 181), (-9, 162)], 13, 2
)
part = group("Yoke", (0, 184, 36), "Frame")
rod("iron", (0, 183, 36), (0, 183, 107), 12)
rod("edge", (0, 184, 105), (0, 168, 105), 16)
part = group("Drum", (0, 119, 105), "Yoke")
rows = []
for y, a in [
    (64, 0),
    (66, 0),
    (75, 0),
    (79, .2),
    (85, 1),
    (125, 1),
    (143, 0.6),
    (151, 0),
    (169, 0),
    (173, 0),
]:
    row = []
    for i in range(96):
        t = i * pi / 48
        r = 58 - 13 * a * max(0, cos(t * 6)) ** 1.4
        row.append((r * cos(t), y, 105 + r * sin(t)))
    rows.append(row)
rings("chrome", rows)
for y, width, finish in [(65, 2, "edge"), (70, 3, "dark"), (152, 2, "dark"),
                         (156, 1, "brass"), (165, 3, "dark"), (170, 2, "edge")]:
    rod(finish, (0, y, 105), (0, y+width, 105), 58.55, n=96)
for j in range(6):
    angle = pi * (j + .5) / 3
    x, z = cos(angle), sin(angle)
    rod("dark", (57*x, 161, 105+57*z), (58.5*x, 161, 105+58.5*z), 3, n=8)
rod("iron", (0, 65, 105), (0, 61, 105), 54, n=40)
rod("edge", (0, 61, 105), (0, 56, 105), 12, n=8)
for i in range(6):
    t = i * pi / 3
    x, z = 34 * sin(t), 105 + 34 * cos(t)
    rod("dark", (x, 61, z), (x, 58, z), 15)
    part = group(f"Round{i}", (x, 58, z), "Drum")
    rod("brass", (x, 58, z), (x, 55, z), 13)
    rod("edge", (x, 55, z), (x, 54, z), 5)
    part = "Drum"

part = "Frame"
rod("iron", (0, 183, 36), (-42, 183, 36), 12)
rod("edge", (-42, 183, 36), (-46, 183, 36), 9)
part = group("Grasp", (0, 0, 0), "Frame")
oval("leather", (43, -34, -13), (41, 70, 61), 0.3)
spine(
    "leather",
    [
        (37, -37, -16, 48),
        (60, -82, -36, 53),
        (87, -162, -65, 56),
        (158, -345, -110, 74),
    ],
)
rod("dark", (58, -87, -37), (72, -132, -56), 60)
for y in (-90, -126):
    rod(
        "edge",
        (58 - (y + 90) * 0.32, y, -38 + (y + 90) * 0.42),
        (59 - (y + 90) * 0.32, y - 3, -39 + (y + 90) * 0.42),
        61,
    )
for i in range(7):
    a = pi * i / 6
    oval(
        "chrome",
        (68 + 59 * cos(a), -107 + 13 * cos(a) - 15 * sin(a), -46 + 59 * sin(a)),
        (6, 7, 6),
    )
for j in range(3):
    y, z = 48 - 10 * j, -23 - 24 * j
    spine(
        "leather", [(56, 0, z, 18), (43, y, z, 17), (12, y + 6, z, 15), (-25, y, z, 13)]
    )
    spine("hide", [(-15, y, z, 13), (-34, y - 4, z, 13), (-41, y - 25, z, 10)])
spine("leather", [(59, -15, 6, 20), (55, 38, 14, 16), (40, 82, 17, 14)])
rod("hide", (40, 82, 17), (15, 88, 16), 13, 10)
spine(
    "leather",
    [(41, -65, 5, 21), (4, -76, 11, 22), (-33, -56, 19, 19), (-42, -16, 25, 17)],
)
spine("hide", [(-42, -19, 25, 16), (-47, 12, 25, 15), (-46, 31, 26, 10)])
part = group("Loader", (0, 0, 0))
rod("iron", (0, 0, 0), (0, -38, 0), 45, n=32)
rod("edge", (0, -5, 0), (0, -11, 0), 46, n=32)
for i in range(6):
    t = i * pi / 3
    x, z = 34 * sin(t), 34 * cos(t)
    rod("brass", (x, 0, z), (x, 34, z), 12)
oval("leather", (-39, -69, -12), (51, 53, 52))
spine("leather", [(-51, -78, -17, 46), (-101, -115, -56, 49), (-238, -231, -192, 64)])
rod("dark", (-86, -109, -47), (-119, -138, -75), 56)
for j in range(4):
    x = 16 - 15 * j
    spine(
        "leather",
        [(x - 24, -85, -19, 15), (x + 18, -54, -25, 14), (x + 22, -27, -29, 12)],
    )
    rod("hide", (x + 22, -27, -29), (x + 15, -12, -27), 12, 9)
spine("leather", [(-61, -62, 21, 21), (-44, -36, 38, 18), (-17, -31, 47, 14)])
rod("hide", (-18, -31, 47), (10, -22, 46), 14, 11)

for (name, mat), (verts, faces, flags) in parts.items():
    parent = nodes[name]
    data = bpy.data.meshes.new(name + "_" + mat)
    data.from_pydata(
        [v * 0.001 - parent.matrix_world.translation for v in verts], [], faces
    )
    assert not data.validate(), name
    data.materials.append(materials[mat])
    data.update()
    uv = data.uv_layers.new()
    for f, smooth in zip(data.polygons, flags):
        f.use_smooth = smooth
        axis = max(range(3), key=lambda j: abs(f.normal[j]))
        for loop in f.loop_indices:
            p = verts[data.loops[loop].vertex_index]
            uv.data[loop].uv = (p[(axis + 1) % 3] / 125, p[(axis + 2) % 3] / 125)
    obj = bpy.data.objects.new(data.name, data)
    scene.collection.objects.link(obj)
    obj.parent = parent

bpy.context.preferences.filepaths.save_version = 0
bpy.context.preferences.filepaths.file_preview_type = "NONE"
bpy.ops.export_scene.gltf(
    filepath=str(OUT / "jawbreaker.glb"), export_format="GLB", export_animations=False
)
for name in ("Loader", "Grasp"):
    for obj in nodes[name].children_recursive:
        obj.hide_set(True)
        obj.hide_render = True
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        view = area.spaces.active
        view.overlay.show_overlays = False
        view.shading.color_type = "MATERIAL"
        view.shading.show_cavity = True
        view.region_3d.view_distance = 0.63
        view.region_3d.view_location = (0, 0.17, 0.03)
        view.region_3d.view_rotation = Vector((1, 0.32, -0.18)).to_track_quat("-Z", "Y")
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "Jawbreaker-02.blend"))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(OUT / "jawbreaker.glb"))
assert all(name in bpy.data.objects for name in nodes)
print(
    "Reimported",
    sum(len(o.data.polygons) for o in bpy.context.scene.objects if o.type == "MESH"),
    "triangles",
)
