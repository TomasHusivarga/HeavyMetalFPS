from collections import defaultdict
from math import cos, sin, tau

import bmesh
import bpy
from mathutils import Vector as V

IRON = "493f3b"
EDGE = "bdafa0"
SILVER = "857b76"
BRASS = "a4753f"
FLESH = "882025"
HORN = "d3ac74"
BLOOD = "430610"
LEATHER = "2e1c19"


def to_blender(p):
    return V((p[0], -p[2], p[1]))


class Harness:
    def __init__(self):
        self.parts = defaultdict(lambda: ([], [], []))

    def tube(self, pivot, points, radii, color=IRON, sides=9, squeeze=1.0, material="plate"):
        verts, faces, shades = self.parts[(pivot, material)]
        offset = len(verts)
        n = len(points)
        if isinstance(radii, (int, float)):
            radii = [radii] * n
        assert n == len(radii)
        pts = [V(p) for p in points]
        u = None
        for i, p in enumerate(pts):
            axis = (pts[min(n - 1, i + 1)] - pts[max(0, i - 1)]).normalized()
            if u is None:
                u = axis.cross(V((0, 0, 1) if abs(axis.z) < 0.9 else (0, 1, 0))).normalized()
            v = axis.cross(u).normalized()
            u = v.cross(axis).normalized()
            ink = color[i] if isinstance(color, list) else color
            for j in range(sides):
                t = tau * j / sides
                verts.append(p + (cos(t) * u + sin(t) * v * squeeze) * radii[i])
                shades.append(ink)
                if i:
                    a = offset + (i - 1) * sides + j
                    b = offset + (i - 1) * sides + (j + 1) % sides
                    faces.append((a, b, b + sides, a + sides))
        faces.append(tuple(offset + i for i in reversed(range(sides))))
        faces.append(tuple(offset + sides * (n - 1) + i for i in range(sides)))

    def collar(self, pivot, a, b, r, color=IRON, sides=14):
        a, b = V(a), V(b)
        self.tube(pivot, [a.lerp(b, u) for u in (0, 0.07, 0.14, 0.89, 0.97, 1)],
                  [r * f for f in (0.86, 1, 1, 1, 0.98, 0.87)], [IRON, EDGE, color, color, SILVER, IRON], sides)

    def thorn(self, pivot, a, b, c, r, color=EDGE, ivory=False):
        a, b, c = V(a), V(b), V(c)
        base = a.lerp(b, 0.25)
        self.collar(pivot, a, base, r * 1.24, IRON, 9)
        self.tube(pivot, [base, b, b.lerp(c, 0.58), c], [r, r * 0.74, r * 0.33, r * 0.025],
                  [BLOOD if ivory else IRON, color, color, EDGE], 8, 0.8, "hide" if ivory else "plate")

    def band(self, pivot, x, y, z, rx, rz, r, color=IRON, slope=0):
        points = [(x + rx * sin(i * tau / 18), y + slope * sin(i * tau / 18), z + rz * cos(i * tau / 18)) for i in range(19)]
        self.tube(pivot, points, r, color, 7)

    def build(self, materials):
        for (pivot, kind), (verts, faces, shades) in self.parts.items():
            parent = bpy.data.objects[pivot]
            inv = parent.matrix_world.inverted()
            name = pivot + " / " + kind
            mesh = bpy.data.meshes.new(name)
            mesh.from_pydata([inv @ to_blender(v) for v in verts], [], faces)
            mesh.update()
            obj = bpy.data.objects.new(name, mesh)
            bpy.context.scene.collection.objects.link(obj)
            obj.parent = parent
            colors = mesh.color_attributes.new(name="Wear", type="FLOAT_COLOR", domain="POINT")
            for c, code in zip(colors.data, shades):
                c.color_srgb = [int(code[i:i + 2], 16) / 255 for i in (0, 2, 4)] + [1]
            data = bmesh.new()
            data.from_mesh(mesh)
            bmesh.ops.triangulate(data, faces=list(data.faces))
            data.to_mesh(mesh)
            data.free()
            for face in mesh.polygons:
                face.use_smooth = True
            mesh.materials.append(materials[kind])


def snare(h):
    for a in (-1, 1):
        p = "Trap"
        h.tube(p, [(a * 0.13, 2.27, 0.15), (a * 0.152, 2.314, 0.32), (a * 0.14, 2.355, 0.5),
                   (a * 0.092, 2.358, 0.65), (a * 0.047, 2.324, 0.734)],
               [0.11, 0.15, 0.132, 0.083, 0.045], [BLOOD, IRON, SILVER, IRON, EDGE], 9, 0.83)
        h.tube(p, [(a * 0.247, 2.27, 0.32), (a * 0.258, 2.326, 0.46), (a * 0.192, 2.324, 0.61),
                   (a * 0.045, 2.345, 0.716)], [0.032, 0.026, 0.025, 0.014], [IRON, BRASS, BRASS, EDGE])
        h.tube(p, [(a * 0.205, 2.282, 0.633), (a * 0.163, 2.3, 0.694), (a * 0.081, 2.306, 0.749)],
               [0.013, 0.021, 0.007], "ff4510", 8, 0.75, "ember")
        h.thorn(p, (a * 0.172, 2.39, 0.373), (a * 0.24, 2.48, 0.298), (a * 0.3, 2.523, 0.1), 0.07)
        h.collar(p, (a * 0.171, 2.214, 0.339), (a * 0.285, 2.214, 0.339), 0.099)
        h.collar(p, (a * 0.276, 2.214, 0.339), (a * 0.305, 2.214, 0.339), 0.064, BRASS, 6)
        h.thorn("Mandible", (a * 0.136, 2.032, 0.59), (a * 0.167, 1.988, 0.665), (a * 0.149, 2.042, 0.777), 0.042)
        h.thorn(p, (a * 0.19, 2.289, 0.63), (a * 0.204, 2.187, 0.65), (a * 0.175, 2.03, 0.679), 0.039, HORN, True)
        h.tube(p, [(a * 0.077, 2.23, 0.42), (a * 0.098, 2.19, 0.54), (a * 0.055, 2.158, 0.6)],
               [0.117, 0.073, 0.046], BLOOD, 10, 0.61, "sinew")
        h.tube("Rib cage", [(a * 0.267, 1.91, 0.17), (a * 0.23, 2.13, 0.23), (a * 0.164, 2.185, 0.285)],
               [0.11, 0.079, 0.07], [BLOOD, FLESH, BLOOD], 10, 0.71, "sinew")
        for j in range(4):
            y = 2.075 - 0.117 * j
            h.tube("Rib cage", [(0, y, -0.225), (a * 0.125, y - 0.047, -0.234),
                     (a * (0.319 - j * 0.022), y + 0.061, -0.144)],
                   [0.065, 0.051, 0.037], [IRON, SILVER, LEATHER], 7)
        h.tube("Pelvis", [(a * 0.18, 1.38, 0.167), (a * 0.3, 1.264, 0.15), (a * 0.372, 1.12, 0.111)],
               [0.069, 0.084, 0.02], [BLOOD, IRON, SILVER], 7)
        side = "Left" if a == 1 else "Right"
        shin = side + " shank"
        knee = V((a * 0.38, 0.89, 0.06 if a > 0 else 0.27))
        heel = V((a * 0.58, 0.42, -0.34 if a > 0 else -0.06))
        axis = (heel - knee).normalized()
        out = V((a, 0, 0))
        out = (out - axis * axis.dot(out)).normalized()
        front = out.cross(axis) * -a
        for t, radius in [(0.064, 0.125), (0.194, 0.134)]:
            mid = knee.lerp(heel, t)
            h.collar(shin, mid - axis * 0.029, mid + axis * 0.029, radius, IRON, 18)
            h.collar(shin, mid + out * (radius - 0.01), mid + out * (radius + 0.02), 0.041, BRASS, 8)
        points = [knee.lerp(heel, t) + front * r for t, r in (
            (-0.069, 0.085), (-0.026, 0.11), (0.099, 0.128), (0.237, 0.127), (0.39, 0.119)
        )]
        h.tube(shin, points, [0.049, 0.09, 0.102, 0.076, 0.01], [EDGE, SILVER, IRON, IRON, EDGE], 8, 0.39)
        h.collar(shin, points[2] + front * 0.014, points[2] + front * 0.049, 0.029, BRASS, 6)
        z = -0.11 if a > 0 else 0.189
        for t in (-1, 1):
            x = 0.652 * a + t * 0.035
            h.tube(side + " hoof", [(x, 0.111, z), (x + t * 0.012, 0.085, z + 0.099), (x + t * 0.035, 0.006, z + 0.172)],
                   [0.047, 0.042, 0.004], [IRON, SILVER, EDGE], 8)
    for i in range(3):
        h.thorn("Trap", (0, 2.396, 0.476 - 0.115 * i), (0, 2.49, 0.42 - 0.115 * i),
                (0, 2.54 + 0.034 * i, 0.32 - 0.145 * i), 0.042 + i * 0.007, SILVER)
    h.tube("Cast shoulder", [(-0.49, 1.797, 0), (-0.483, 1.92, 0), (-0.437, 2.013, 0), (-0.392, 2.112, 0)],
           [0.202, 0.235, 0.208, 0.11], [IRON, IRON, SILVER, IRON], 12, 0.87)
    for z in (-0.21, 0.213):
        h.tube("Cast shoulder", [(-0.566, 1.79, z * 0.85), (-0.49, 1.916, z), (-0.401, 2.021, z * 0.856)],
               [0.035, 0.058, 0.048], [BRASS, IRON, BRASS], 6)
    for i in range(3):
        h.band("Cast shoulder", -0.455 - i * 0.031, 1.972 - i * 0.066, 0, 0.223, 0.198, 0.042, IRON, -0.013)
    for i in range(5):
        h.thorn("Cast shoulder", (-0.44, 2.019, (i - 2) * 0.081),
                (-0.547, 2.09, (i - 2) * 0.093),
                (-0.605 - (2 - abs(i - 2)) * 0.084, 2.122 + (2 - abs(i - 2)) * 0.068, (i - 2) * 0.128), 0.049, SILVER)
    for i in range(3):
        h.band("Cast elbow", -0.779 - 0.019 * i, 1.446 - i * 0.064, 0.209 + 0.065 * i, 0.137, 0.15, 0.024, BRASS if i == 1 else IRON)

def jaw_heavy(h):
    core = "03 Jawbreaker | Thorax"
    for j in range(6):
        y = 1.48 + j * 0.317
        z = -0.548 - sin(j * 0.48) * 0.38
        r = 0.137 + 0.046 * sin(j * 0.53)
        h.collar(core, (0, y, z + 0.21), (0, y + 0.08, z - 0.105), r, IRON)
        h.thorn(core, (0, y, z + 0.016), (0, y + 0.138, z - 0.23),
                (0, y + 0.283 + 0.079 * j, z - 0.316 - 0.027 * j), r * 0.76, HORN, True)
        for a in (-1, 1):
            wid = (0.66 + 0.27 * sin(j * 0.74)) * a
            h.tube(core, [(0, y, z), (wid * 0.57, y + 0.016, z + 0.102), (wid, y + 0.143, -0.433),
                    (wid * 0.98, y + 0.13, -0.081)], [0.087, 0.092, 0.117, 0.064],
                    [IRON, SILVER, IRON, LEATHER], 7)
            h.collar(core, (wid * 0.57, y + 0.032, z + 0.06), (wid * 0.58, y + 0.043, z - 0.04),
                     0.044, BRASS, 6)
    for a in (-1, 1):
        p = "Deltoid " + str(a)
        for i in range(3):
            y = 2.935 - 0.157 * i
            h.band(p, a * (1.182 + i * 0.08), y, 0, 0.45 + 0.043 * i, 0.437 + 0.04 * i, 0.11, IRON, -a * 0.147)
        for i in range(5):
            z = (i - 2) * 0.177
            h.thorn(p, (a * 1.43, 2.864, z), (a * 1.663, 3.082, z * 1.26),
                    (a * (1.92 + 0.13 * cos(i * 2)), 3.36 - 0.13 * abs(i - 2), z * 1.42), 0.119, SILVER)
        h.tube(p, [(a * 0.92, 3.06, 0), (a * 1.25, 3.036, 0), (a * 1.544, 2.894, 0),
                   (a * 1.887, 2.61, 0)], [0.23, 0.414, 0.387, 0.256], [IRON, SILVER, IRON, BRASS], 10, 0.67)
        for i in range(3):
            h.tube(core, [(a * 0.54, 2.976 - i * 0.18, 0.36),
                          (a * 0.63, 2.745 - i * 0.235, 0.668),
                          (a * 0.553, 2.58 - i * 0.214, 0.777)],
                   [0.092, 0.074, 0.025], [BLOOD, FLESH, BLOOD], 9, 0.75, "sinew")
        shin = "Hock " + str(a)
        h.collar(shin, (a * 0.68, 0.686, 0.095), (a * 0.619, 0.498, -0.135), 0.253)
        for i in range(3):
            h.thorn(shin, (a * 0.742, 0.625, i * 0.13 - 0.125),
                    (a * 0.953, 0.733, i * 0.13 - 0.125), (a * 1.026, 0.901, i * 0.15 - 0.17), 0.055)


def razorwire(h):
    for a in (-1, 1):
        p = "Blind skull"
        h.tube(p, [(a * 0.114, 0.32, 0.04), (a * 0.2, 0.222, 0.221),
                   (a * 0.197, 0.186, 0.432), (a * 0.053, 0.198, 0.621)],
               [0.074, 0.075, 0.049, 0.012], [IRON, SILVER, BRASS, EDGE], 7)
        h.tube(p, [(a * 0.205, 0.144, 0.428), (a * 0.127, 0.118, 0.557), (a * 0.078, 0.162, 0.608)],
               [0.02, 0.042, 0.009], "ff280b", 7, 0.65, "ember")
        h.thorn(p, (a * 0.161, 0.229, 0.051), (a * 0.224, 0.367, -0.07),
                (a * 0.335, 0.512, -0.449), 0.068)
        for i in range(3):
            z = -0.38 - i * 0.23
            h.thorn("Hooked spine", (a * 0.057, 0.26, z), (a * 0.199, 0.29, z - 0.11),
                    (a * 0.26, 0.264, z - 0.225), 0.041, SILVER)


def kiln(h):
    for a in (-1, 1):
        p = "Fore • " + ("L" if a == 1 else "R") + " • Shoulder"
        for j in range(3):
            h.band(p, a * 0.858, 1.15 - j * 0.086, 0.386, 0.404, 0.415, 0.05, IRON, -a * 0.056)
        h.collar(p, (a * 1.09, 1.162, 0.4), (a * 1.307, 1.162, 0.4), 0.237)
        h.collar(p, (a * 1.285, 1.162, 0.4), (a * 1.356, 1.162, 0.4), 0.167, BRASS, 6)
        for i in range(5):
            z = 0.36 + (i - 2) * 0.117
            h.thorn(p, (a * 0.896, 1.31, z), (a * 1.04, 1.49, z - 0.081),
                    (a * 1.19, 1.58 + 0.12 * sin(i), z - 0.235), 0.068, EDGE)
        for i in range(4):
            h.tube("Kiln • Thorax", [(a * 0.232, 1.298, -0.397 - i * 0.22),
                    (a * 0.487, 1.092, -0.389 - i * 0.239), (a * 0.352, 0.677, -0.514 - i * 0.207)],
                   [0.089, 0.078, 0.05], [IRON, BRASS, IRON], 8)
        h.thorn("Breech • Lower jaw", (a * 0.416, 0.37, 1.152), (a * 0.566, 0.54, 1.312),
                (a * 0.619, 0.793, 1.39), 0.081, HORN, True)


def press(h):
    for side in ("Port", "Starboard"):
        a = -1 if side == "Port" else 1
        for location in ("aft", "fore"):
            p = side + " " + location + " | Girdle"
            forward = location == "fore"
            x, z = (2.34, 0.55) if forward else (2.17, -1.78)
            for i in range(3):
                t = 0.42 * (i - 1)
                h.thorn(p, (a * (x + t), 4.12, z), (a * (x + t + 0.216), 4.734, z - 0.09),
                         (a * (x + 1.24 * t + 0.244), 5.138 + 1.2 * (1 - abs(t)), z - 0.481), 0.22)
        p = "B02 | Carrion lathe"
        for i in range(5):
            z = -0.771 - i * 0.39
            h.tube(p, [(a * 0.276, 4.51, z), (a * 1.07, 4.175, z),
                       (a * 1.83, 3.38, z - 0.26), (a * 1.06, 1.96, z - 0.27)],
                   [0.116, 0.134, 0.179, 0.08], [IRON, BRASS, SILVER, IRON], 8)


def reliquary(h):
    core = "04 | Warden of the Groove"
    for a in (-1, 1):
        h.thorn(core, (a * 0.229, 1.854, -0.248), (a * 0.421, 2.273, -0.191),
                (a * 0.528, 2.613, 0.077), 0.123, BRASS)
        for i in range(4):
            y = 0.63 + i * 0.362
            h.tube(core, [(a * 0.23, y + 0.11, -0.26), (a * 0.39, y + 0.08, -0.33),
                          (a * 0.445, y + 0.17, -0.506)],
                   [0.04, 0.068, 0.004], [IRON, SILVER, EDGE], 7)
    for i in range(16):
        t, u = tau * i / 16, tau * (i + 1) / 16
        h.tube(core, [(sin(t) * 0.44, 1.676 + 0.44 * cos(t), -0.367),
                      (sin(u) * 0.44, 1.676 + 0.44 * cos(u), -0.367)],
               0.029, BRASS, 6)
    h.collar(core, (0, 1.676, -0.171), (0, 1.676, -0.418), 0.196)
    h.tube(core, [(0, 1.676, -0.417), (0, 1.676, -0.458)], [0.12, 0.108], "ff3414", 12, 1, "ember")
