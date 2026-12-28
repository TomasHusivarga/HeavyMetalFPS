import math
from collections import defaultdict
from math import cos, sin, tau

import bmesh
import bpy
from mathutils import Euler, Vector
from mathutils.bvhtree import BVHTree

# Atlas quadrant, material, linear tint.
COATS = {
    "iron": (0, "Cast", (0.50, 0.51, 0.55)),
    "blue": (0, "Cast", (0.23, 0.27, 0.35)),
    "steel": (0, "Cast", (0.89, 0.88, 0.86)),
    "rim": (0, "Polish", (1, 0.98, 0.94)),
    "coal": (0, "Cast", (0.09, 0.10, 0.13)),
    "brass": (0, "Polish", (1, 0.54, 0.19)),
    "rust": (0, "Cast", (0.57, 0.24, 0.12)),
    "yellow": (0, "Cast", (1, 0.57, 0.045)),
    "red": (0, "Cast", (0.99, 0.12, 0.084)),
    "fire": (1, "Cast", (1, 1, 1)),
    "shirt": (2, "Hide", (1, 1, 1)),
    "hide": (3, "Hide", (0.8, 0.72, 0.69)),
    "belt": (3, "Hide", (0.96, 0.55, 0.34)),
    "black": (3, "Hide", (0.22, 0.22, 0.23)),
    "white": (0, "Paint", (1, 0.93, 0.74)),
    "hot": (0, "Arc", (1, 0.1, 0.02)),
}


def finishes(atlas):
    texture = bpy.data.images.load(str(atlas))
    texture.pack()
    result = {}
    for name, metal, rough in (
        ("Cast", 0.63, 0.43),
        ("Polish", 0.78, 0.27),
        ("Hide", 0.05, 0.76),
        ("Paint", 0.08, 0.58),
        ("Arc", 0.0, 0.3),
    ):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        tree = m.node_tree
        bs = tree.nodes.get("Principled BSDF")
        bs.inputs["Metallic"].default_value = metal
        bs.inputs["Roughness"].default_value = rough
        if name == "Arc":
            bs.inputs["Emission Color"].default_value = (1, 0.017, 0.002, 1)
            bs.inputs["Emission Strength"].default_value = 8
        tex = tree.nodes.new("ShaderNodeTexImage")
        tex.image = texture
        tex.location = (-780, 260)
        tint = tree.nodes.new("ShaderNodeVertexColor")
        tint.layer_name = "Oxide"
        tint.location = (-770, -35)
        mix = tree.nodes.new("ShaderNodeMixRGB")
        mix.blend_type = "MULTIPLY"
        mix.inputs[0].default_value = 1
        mix.location = (-385, 180)
        tree.links.new(tex.outputs["Color"], mix.inputs[1])
        tree.links.new(tint.outputs["Color"], mix.inputs[2])
        tree.links.new(mix.outputs[0], bs.inputs["Base Color"])
        bump = tree.nodes.new("ShaderNodeBump")
        bump.location = (-375, -150)
        bump.inputs["Strength"].default_value = 0.23
        bump.inputs["Distance"].default_value = 0.002
        tree.links.new(tex.outputs["Color"], bump.inputs["Height"])
        tree.links.new(bump.outputs["Normal"], bs.inputs["Normal"])
        result[name] = m
    return result


def corners(row_count, n, closed=True):
    faces = []
    if closed:
        faces = [list(range(n)), list(range((row_count - 1) * n, row_count * n))]
    for j in range(row_count - 1):
        for i in range(n if closed else n - 1):
            a = j * n + i
            b = j * n + (i + 1) % n
            faces.append((a, b, b + n, a + n))
    return faces


def signed(v, power):
    return math.copysign(abs(v) ** power, v)


class Forge:
    def __init__(self):
        self.parts = defaultdict(lambda: ([], [], [], []))
        self.joints = {}
        self.part = self.bone = None

    def joint(self, name, head, tail, parent=None):
        self.joints[name] = (head, tail, parent)

    def bind(self, part, bone):
        self.part, self.bone = part, bone

    def mesh(self, color, points, faces, bevel=0, smooth=False, uv=None, closed=True):
        points = list(map(Vector, points))
        bm = bmesh.new()
        original = [bm.verts.new(p) for p in points]
        for face in faces:
            bm.faces.new([original[i] for i in face])
        if closed:
            bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        if bevel:
            bmesh.ops.bevel(
                bm,
                geom=list(bm.edges),
                offset=bevel,
                segments=2,
                affect="EDGES",
                clamp_overlap=True,
            )
        bm.normal_update()
        bm.verts.index_update()
        verts, polys, attrs, weights = self.parts[self.part]
        base = len(verts)
        verts.extend(v.co.copy() for v in bm.verts)
        weights.extend([self.bone] * len(bm.verts))
        # Local projection keeps each part inside a single atlas quadrant.
        mins = [min(p[j] for p in points) for j in range(3)]
        scale = max(0.085, max(max(p[j] for p in points) - mins[j] for j in range(3)))
        start = ((base * 0.234) % 0.18, (base * 0.137) % 0.18)
        for f in bm.faces:
            idx = [v.index for v in f.verts]
            polys.append([base + i for i in idx])
            axis = max(range(3), key=lambda j: abs(f.normal[j]))
            a, b = ((1, 2), (0, 2), (0, 1))[axis]
            coords = (
                [uv[i] for i in idx]
                if uv
                else [
                    (
                        start[0] + 0.79 * (v.co[a] - mins[a]) / scale,
                        start[1] + 0.79 * (v.co[b] - mins[b]) / scale,
                    )
                    for v in f.verts
                ]
            )
            sheen = 1
            if bevel and abs(f.normal[axis]) < 0.98:
                sheen = 1.75
            attrs.append(
                (color, coords, smooth and (not closed or len(f.verts) == 4), sheen)
            )
        bm.free()

    def box(self, color, center, size, bevel=0.005, rot=(0, 0, 0)):
        x, y, z = [v / 2 for v in size]
        m = Euler(rot).to_matrix()
        self.mesh(
            color,
            [
                Vector(center) + m @ Vector((i * x, j * y, k * z))
                for k in (-1, 1)
                for i, j in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
            ],
            corners(2, 4),
            bevel,
        )

    def loft(self, color, rows, power=1, n=20):
        points = []
        for x, y, z, w, d in rows:
            for i in range(n):
                t = tau * i / n
                points.append(
                    (x + w * signed(sin(t), power), y - d * signed(cos(t), power), z)
                )
        self.mesh(color, points, corners(len(rows), n), smooth=True)

    def ball(self, color, pos, size, n=16):
        x, y, z = pos
        a, b, c = size
        rows = []
        for i in range(9):
            t = (i / 8 - 0.5) * 3.11
            rows.append((x, y, z + c * sin(t), a * cos(t), b * cos(t)))
        self.loft(color, rows, n=n)

    def hose(self, color, path, radius, n=10):
        points = []
        tangent = None
        for i, p in enumerate(path):
            center = Vector(p)
            axis = (
                Vector(path[min(len(path) - 1, i + 1)]) - Vector(path[max(0, i - 1)])
            ).normalized()
            tangent = (
                axis.orthogonal()
                if tangent is None
                else tangent - axis * axis.dot(tangent)
            ).normalized()
            side = axis.cross(tangent)
            r = radius[i] if isinstance(radius, list) else radius
            for j in range(n):
                t = tau * j / n
                points.append(center + r * (tangent * cos(t) + side * sin(t)))
        self.mesh(color, points, corners(len(path), n), smooth=n > 8)

    def rod(self, color, a, b, r, end=None, n=12):
        self.hose(color, [a, b], r if end is None else [r, end], n=n)

    def bolt(self, p, axis=(0, -1, 0), r=0.018):
        a, b = Vector(p), Vector(axis).normalized() * r
        self.rod("coal", a - 0.45 * b, a + 0.12 * b, r * 1.25, n=10)
        self.rod("rim", a, a + 0.56 * b, r, n=6)

    def chain(self, a, b, sag, count, r=0.036):
        start, end = Vector(a), Vector(b)
        for i in range(count):
            u = i / (count - 1)
            offset = start.lerp(end, u) - Vector((0, 0, sag * 4 * u * (1 - u)))
            t = (end - start - Vector((0, 0, sag * 4 * (1 - 2 * u)))).normalized()
            v = t.cross(Vector((0, 1, 0))).normalized()
            w = v.cross(t)
            twist = 0.17 + 1.35 * (i % 2) + 0.13 * sin(i * 7)
            cross = v * cos(twist) + w * sin(twist)
            arc = [
                offset + r * (1.55 * t * cos(tau * j / 12) + cross * sin(tau * j / 12))
                for j in range(13)
            ]
            self.hose("steel" if i % 2 else "iron", arc, 0.335 * r, 7)

    def shell(self, color, rows, angle=1.2, turn=0, n=16, flame=False):
        points = []
        uv = []
        for k, (x, y, z, w, d) in enumerate(rows):
            for i in range(n + 1):
                u = i / n
                t = turn + (2 * u - 1) * angle
                points.append((x + w * sin(t), y - d * cos(t), z))
                uv.append((u, k / (len(rows) - 1)))
        self.mesh(
            color,
            points,
            corners(len(rows), n + 1, False),
            smooth=True,
            uv=uv if flame else None,
            closed=False,
        )
        for edge in [
            points[: n + 1],
            points[-n - 1 :],
            points[:: n + 1],
            points[n :: n + 1],
        ]:
            self.hose("steel", edge, 0.009, 7)

    def create(self, materials):
        arm = bpy.data.armatures.new("Roadie")
        rig = bpy.data.objects.new("Roadie", arm)
        bpy.context.scene.collection.objects.link(rig)
        bpy.context.view_layer.objects.active = rig
        bpy.ops.object.mode_set(mode="EDIT")
        for name, (head, tail, parent) in self.joints.items():
            b = arm.edit_bones.new(name)
            b.head = head
            b.tail = tail
            if parent:
                b.parent = arm.edit_bones[parent]
        bpy.ops.object.mode_set(mode="OBJECT")
        arm.display_type = "STICK"
        all_v, all_f = [], []
        for vs, fs, _, _ in self.parts.values():
            all_f.extend([[i + len(all_v) for i in f] for f in fs])
            all_v.extend(vs)
        tree = BVHTree.FromPolygons(all_v, all_f)
        for part, (vs, fs, attr, weights) in self.parts.items():
            data = bpy.data.meshes.new(part)
            data.from_pydata(vs, [], fs)
            if data.validate(verbose=True):
                raise ValueError(part)
            obj = bpy.data.objects.new(part, data)
            bpy.context.scene.collection.objects.link(obj)
            obj.parent = rig
            obj.modifiers.new("Rig", "ARMATURE").object = rig
            for key in sorted(set(weights)):
                obj.vertex_groups.new(name=key).add(
                    [i for i, k in enumerate(weights) if k == key], 1, "REPLACE"
                )
            slots = sorted({COATS[c][1] for c, *_ in attr})
            for name in slots:
                data.materials.append(materials[name])
            for poly, (_, _, smooth, _) in zip(data.polygons, attr):
                poly.use_smooth = smooth
            data.update()
            ao = []
            for vert in data.vertices:
                origin = vert.co + vert.normal * 0.004
                tangent = vert.normal.orthogonal().normalized()
                side = vert.normal.cross(tangent)
                light = 1
                for j in range(5):
                    a = tau * j / 5
                    ray = (
                        vert.normal + 0.94 * (cos(a) * tangent + sin(a) * side)
                    ).normalized()
                    hit = tree.ray_cast(origin, ray, 0.105)[3]
                    if hit is not None:
                        light -= 0.148 * (1 - hit / 0.115)
                ao.append(max(0.29, light))
            uv = data.uv_layers.new()
            co = data.color_attributes.new("Oxide", "BYTE_COLOR", "CORNER")
            for poly, (color, coords, _, sheen) in zip(data.polygons, attr):
                quadrant, mat, tint = COATS[color]
                poly.material_index = slots.index(mat)
                for idx, (u, v) in zip(poly.loop_indices, coords):
                    uv.data[idx].uv = (
                        (quadrant % 2) * 0.5 + 0.009 + 0.482 * u,
                        (1 - quadrant // 2) * 0.5 + 0.009 + 0.482 * v,
                    )
                    brightness = ao[data.loops[idx].vertex_index] * sheen
                    co.data[idx].color = (*[min(1, ch * brightness) for ch in tint], 1)
        return rig
