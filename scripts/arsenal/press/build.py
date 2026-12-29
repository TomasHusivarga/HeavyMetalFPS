import json
import random
import struct
from math import cos, sin, tau
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix
from mathutils import Vector as V

root = Path(__file__).resolve().parents[3]
assert root == Path.cwd() and not bpy.data.filepath
out = root / 'outputs/arsenal/press'
qa = root / 'outputs/qa/arsenal/press'
for folder in (out, qa):
    assert folder.resolve().is_relative_to(root)
    folder.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
rng = random.Random(2102)
scene = bpy.context.scene
materials = []


def mill_scale():
    size = 512
    noise = np.random.default_rng(283)
    y, x = np.indices((size, size))
    field = np.zeros_like(x, dtype=float)
    for count, weight in [(8, .26), (32, .24), (128, .31), (512, .19)]:
        grid = noise.standard_normal((count, count))
        ix, iy = x*count//size, y*count//size
        dx, dy = x*count/size-ix, y*count/size-iy
        for offset_x, wx in [(0, 1-dx), (1, dx)]:
            for offset_y, wy in [(0, 1-dy), (1, dy)]:
                field += grid[(ix+offset_x)%count, (iy+offset_y)%count]*wx*wy*weight
    rgb = np.clip(.85+.25*field, .38, 1)[..., None]*np.ones(3)
    rgb[field < -.61] *= [.88, .54, .39]
    for _ in range(580):
        x0, y0 = noise.integers(size, size=2)
        d = noise.random()*tau
        length = np.arange(noise.integers(3, 43))
        px = (x0+length*cos(d)).astype(int)%size
        py = (y0+length*sin(d)).astype(int)%size
        rgb[py, px] *= .37
        rgb[(py+1)%size, px] = 1
    image = bpy.data.images.new('Rolled scale', size, size, alpha=False)
    pixels = np.ones((size, size, 4), dtype=np.float32)
    pixels[:, :, :3] = rgb
    image.pixels.foreach_set(pixels.ravel())
    image.pack()
    return image


scale_map = mill_scale()


def surface(name, metal, rough, glow=None):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    tree = material.node_tree
    shader = tree.nodes.get('Principled BSDF')
    shader.inputs['Metallic'].default_value = metal
    shader.inputs['Roughness'].default_value = rough
    paint = tree.nodes.new('ShaderNodeVertexColor')
    paint.layer_name = 'Wear'
    paint.location = (-500, 300)
    source = paint
    if metal > .5:
        tex = tree.nodes.new('ShaderNodeTexImage')
        tex.image = scale_map
        tex.location = (-750, 0)
        source = tree.nodes.new('ShaderNodeMixRGB')
        source.blend_type = 'MULTIPLY'
        source.inputs[0].default_value = 1
        source.location = (-240, 240)
        tree.links.new(paint.outputs['Color'], source.inputs[1])
        tree.links.new(tex.outputs['Color'], source.inputs[2])
    tree.links.new(source.outputs['Color'], shader.inputs['Base Color'])
    if glow:
        shader.inputs['Emission Color'].default_value = (*glow, 1)
        shader.inputs['Emission Strength'].default_value = 1
    materials.append(material)


surface('Scale and forged iron', .65, .39)
surface('Tar and tissue', .05, .34)
surface('Iron above red heat', .22, .39, (.95, .041, .002))
surface('Pour', .13, .32, (1, .34, .018))
iron = (0, .125, .105, .10)
cold = (0, .067, .071, .085)
edge = (0, .53, .42, .32)
blade = (0, .35, .33, .315)
brass = (0, .44, .19, .053)
oxide = (0, .30, .028, .009)
paint = (0, .88, .37, .015)
tar = (1, .018, .009, .014)
blood = (1, .126, .009, .011)
coal = (0, .022, .017, .014)
hot = (2, .88, .066, .007)
fire = (3, 1, .55, .07)
Z = V((0, 0, 1))
Y = V((0, 1, 0))
X = V((1, 0, 0))
identity = Matrix.Identity(3)


class Part:
    def __init__(self, name, pivot, parent=None, rotation=identity):
        self.pivot = V(pivot)
        self.vertices, self.faces, self.colors, self.slots, self.smooth = [], [], [], [], []
        self.mesh = bpy.data.meshes.new(name)
        self.obj = bpy.data.objects.new(name, self.mesh)
        scene.collection.objects.link(self.obj)
        if parent:
            self.obj.parent = parent.obj
            self.obj.location = self.pivot - parent.pivot
        else:
            self.obj.location = self.pivot
        self.obj.rotation_euler = rotation.to_euler()
        parts.append(self)

    def loft(self, rings, color, smooth=False, closed=False):
        n = len(rings[0])
        base = len(self.vertices)
        value = rng.uniform(.73, 1.17)
        for j, ring in enumerate(rings):
            for point in ring:
                self.vertices.append(V(point) - self.pivot)
                wear = rng.random()
                tint = value * (.48 + .74 * wear)
                rgb = [k * tint for k in color[1:]]
                if color[0] == 0 and wear < .105:
                    rgb = [.154, .043, .014]
                self.colors.append((*rgb, 1))
            if j or closed:
                prev = base + (j-1) % len(rings)*n
                here = base+j*n
                for i in range(n):
                    k = (i+1) % n
                    self.faces.append((prev+i, prev+k, here+k, here+i))
                    self.slots.append(color[0])
                    self.smooth.append(smooth)
        if not closed:
            self.faces.extend([tuple(reversed(range(base, base+n))),
                               tuple(range(len(self.vertices)-n, len(self.vertices)))])
            self.slots.extend([color[0]]*2)
            self.smooth.extend([False]*2)

    def finish(self):
        mesh = self.mesh
        mesh.from_pydata(self.vertices, [], self.faces)
        for i in sorted(set(self.slots)):
            mesh.materials.append(materials[i])
        indices = sorted(set(self.slots))
        for f, slot, smooth in zip(mesh.polygons, self.slots, self.smooth):
            f.material_index = indices.index(slot)
            f.use_smooth = smooth
        mesh.update()
        uv = mesh.uv_layers.new(name='Rolled')
        for face in mesh.polygons:
            axis = max(range(3), key=lambda k: abs(face.normal[k]))
            for index in face.loop_indices:
                p = mesh.vertices[mesh.loops[index].vertex_index].co
                uv.data[index].uv = (p[(axis+1)%3]*.71, p[(axis+2)%3]*.71)
        layer = mesh.color_attributes.new(name='Wear', type='BYTE_COLOR', domain='POINT')
        for v, c in zip(layer.data, self.colors):
            v.color = c
        assert not mesh.validate(verbose=True)
        mesh.update()


def circle(n):
    return [tau*i/n for i in range(n)]


def tube(points, widths, material, n=8, smooth=True):
    points = list(map(V, points))
    rings = []
    u = (points[1]-points[0]).orthogonal().normalized()
    for i, p in enumerate(points):
        tangent = (points[min(i+1, len(points)-1)]-points[max(i-1, 0)]).normalized()
        v = tangent.cross(u).normalized()
        u = v.cross(tangent)
        rings.append([p+widths[i]*(u*cos(a)+v*sin(a)) for a in circle(n)])
    part.loft(rings, material, smooth)


def rod(a, b, r, material, n=12, bevel=.016):
    a, b = V(a), V(b)
    axis = (b-a).normalized()
    d = min(bevel, r*.24, (b-a).length*.28)
    if d:
        tube([a, a+d*axis, b-d*axis, b], [r-d, r, r, r-d], material, n, False)
    else:
        tube([a, b], [r, r], material, n, False)


def ring(p, axis, radius, width, material, n=32, sides=6):
    axis = V(axis).normalized()
    u = axis.orthogonal().normalized()
    v = axis.cross(u)
    rings = []
    for a in circle(n):
        ray = cos(a)*u+sin(a)*v
        rings.append([V(p)+(radius+width*cos(b))*ray-width*sin(b)*axis for b in circle(sides)])
    part.loft(rings, material, True, True)


def plate(profile, y, depth, material):
    points = [V((x, y, z)) for x, z in profile]
    if sum(a.x*b.z-b.x*a.z for a, b in zip(points, points[1:]+points[:1])) < 0:
        points.reverse()
    center = sum(points, V())/len(points)
    part.loft([[center+(p-center)*scale+Y*offset for p in points]
               for scale, offset in [(.92, depth/2), (1, depth*.34),
                                     (1, -depth*.34), (.92, -depth/2)]], material)


def hub(p, axis, r):
    p, axis = V(p), V(axis)
    for start, end, size, color, n in [(-1, .32, 1, cold, 16), (.31, .49, .92, iron, 16),
                                       (.48, .54, .71, coal, 16), (.5, .67, .5, brass, 12),
                                       (.62, .8, .35, blade, 6)]:
        rod(p+axis*start*r, p+axis*end*r, r*size, color, n)
    u = axis.orthogonal().normalized()
    for a in circle(8):
        q = p + .49*r*axis + .8*r*(u*cos(a)+axis.cross(u)*sin(a))
        rod(q, q+.1*r*axis, .078*r, edge, 6, 0)


def piston(a, b, r):
    a, b = V(a), V(b)
    for start, end, radius, color in [(0, .6, 1, cold), (.08, .42, 1.04, oxide),
                                      (.44, .55, 1.09, brass), (.55, 1, .72, blade),
                                      (.91, 1, 1, iron)]:
        rod(a.lerp(b, start), a.lerp(b, end), radius*r, color)


def bundle(a, b, radius, bulge, count=13):
    a, b, bulge = V(a), V(b), V(bulge)
    u = (b-a).orthogonal().normalized()
    v = (b-a).normalized().cross(u)
    tube([a, (a+b)/2+bulge, b], [.66*radius, radius, .7*radius], tar, 12)
    for i, angle in enumerate(circle(count)):
        points, widths = [], []
        twist = rng.uniform(.3, 1.35)
        size = rng.uniform(.12, .29)
        for t in (0, .16, .38, .56, .81, 1):
            d = angle + twist*t
            swell = sin(t*tau/2)
            offset = (.44+.55*swell)*radius*rng.uniform(.91, 1.08)
            points.append(a.lerp(b, t)+swell*bulge+offset*(cos(d)*u+sin(d)*v))
            widths.append(size*radius*(.54+.58*swell))
        tube(points, widths, blood if i%4 == 1 else tar, 6)


parts = []
body = part = Part('B02 | Carrion lathe', (0, 0, 0))
bundle((0, .88, 1.32), (0, .95, 4.94), 1.49, (0, .24, 0), 28)
for i in range(6):
    z = 1.59 + i*.54
    y = 2.12 + .46*sin(i*.64)
    rod((0, 1.18, z), (0, y, z), .39, iron, 8)
    hub((0, y, z), Y, .32)
    for s in (-1, 1):
        tube([(0, y, z), (s*.89, y-.22, z+.12), (s*1.41, 1.65, z+.44),
              (s*1.68, .69, z+.41)], [.19, .22, .16, .065], iron, 7, False)
        tube([(s*.24, y, z), (s*.85, y-.12, z+.12), (s*1.43, 1.7, z+.5)],
             [.033, .045, .023], brass, 6)
        rod((s*.48, y-.04, z), (s*.76, y+.42, z+.35), .09, cold, 6)

wheel = V((0, 3.01, 3.29))
rod(wheel-Y*.99, wheel+Y*.23, .153, cold, 12)
ring(wheel, Y, .81, .087, oxide, 36, 8)
ring(wheel, Y, .725, .026, brass, 36)
for a in circle(6):
    radial = X*cos(a)+Z*sin(a)
    rod(wheel, wheel+.81*radial, .068, oxide, 8)
    p = wheel+.771*radial
    rod(p, p+Y*.119, .061, blade, 6)
hub(wheel+Y*.073, Y, .243)
p = wheel+X*.81
rod(p, p+Y*.35, .065, brass)
rod(p+Y*.086, p+Y*.33, .093, coal)

for s in (-1, 1):
    for rear in (False, True):
        side = ('Port' if s < 0 else 'Starboard') + (' aft' if rear else ' fore')
        hip = V((s*1.23, 1.43 if rear else .02, 2.92))
        knee = V((s*(2.89 if rear else 3.48), 2.22 if rear else -1.05, 3.27 if rear else 3.74))
        ankle = V((s*(2.47 if rear else 3.04), 2.77 if rear else -1.86, .59))
        part = thigh = Part(side+' | Girdle', hip, body)
        bundle(hip, knee, .67, (0, .04, -.24), 17)
        piston(hip+Z*.37, knee+Z*.31, .26)
        piston(hip-Z*.27-Y*.35, knee-Z*.25-Y*.3, .15)
        for i in range(3):
            p = hip.lerp(knee, .31+.22*i)
            tube([p, p+Z*.46, p+Z*.98+X*s*.3, p+Z*(1.25+i*.16)+X*s*.54],
                 [.42, .37, .156, .009], iron, 6, False)
            rod(p+Z*.59+X*s*.08, p+Z*.67+X*s*.13, .307, edge, 8)
        part = shin = Part(side+' | Walking ram', knee, thigh)
        bundle(knee, ankle, .415, (.36*s, .14, 0))
        piston(knee, ankle, .4)
        for dx in (-.32, .32):
            off = X*dx-Y*.25
            piston(knee+off, ankle+off*.74, .155)
        hub(knee-Y*.38, -Y, .695)
        hub(knee+X*s*.39, X*s, .46)
        for i in range(3):
            c = knee.lerp(ankle, .27+i*.173)
            w = .59-i*.066
            profile = [(c.x+x*s*w, c.z+z*w) for x, z in
                       [(-.93, .4), (.71, .72), (1.3, .46), (.67, -.23), (.08, -1.05), (-.72, -.56)]]
            plate(profile, c.y-.385, .32, iron if i != 1 else oxide)
            tube([(c.x-.84*s*w, c.y-.53, c.z+.32*w), (c.x, c.y-.57, c.z-.87*w),
                  (c.x+1.15*s*w, c.y-.53, c.z+.37*w)], [.045, .062, .045], edge, 5, False)
            rod(c-Y*.51, c-Y*.62, .08, brass, 6)
        part = Part(side+' | Cleats', ankle, shin)
        hub(ankle-Y*.24, -Y, .4)
        rod(ankle-Z*.59, ankle-Z*.18, .574, coal, 10, .05)
        rod(ankle-Z*.41, ankle-Z*.09, .598, iron, 10, .05)
        for i in range(-1, 2):
            u = V((i*.48, .83 if rear else -.95, 0))
            p = ankle+u*.36
            tube([p, p+u*.31, p+u*.61-Z*.21, p+u*.81-Z*.574],
                 [.24, .225, .128, .012], blade, 6, False)
            rod(p, p+u*.23, .257, cold, 8, .04)

origin = V((0, -.74, 2.19))
tilt = Matrix.Rotation(.31, 3, 'X')
frame = part = Part('Press frame | Trunnion', origin, body, tilt)


def deck(z, h, r, color, n=48):
    rod(origin+Z*z, origin+Z*(z+h), r, color, n, .03)


for z, h, r, color in [(-1, .41, 1.07, cold), (-.68, .28, 1.55, iron),
                        (-.47, .28, 1.85, cold), (-.29, .12, 1.89, brass),
                        (-.17, .11, 1.76, coal), (2.68, .42, 1.58, iron),
                        (2.59, .14, 1.61, cold), (3.08, .11, 1.46, blade),
                        (3.16, .43, .79, cold), (3.54, .12, .87, brass)]:
    deck(z, h, r, color)
deck(3.65, .05, .69, iron, 24)
deck(3.69, .12, .37, cold, 8)
for a in circle(12):
    p = origin+V((.552*cos(a), .552*sin(a), 3.68))
    rod(p, p+Z*.091, .065, edge, 6)
for s in (-1, 1):
    for y in (-.43, .63):
        p = origin+X*s*1.704+Y*y
        rod(p-Z*.51, p+Z*3.23, .171, blade)
        for h in (-.46, .06, 2.46, 2.94):
            rod(p+Z*h, p+Z*(h+.35), .303, iron, 8)
            rod(p+Z*h, p+Z*(h+.073), .315, brass)
        rod(p+Z*3.28, p+Z*3.43, .226, edge, 6)
        rod(p+Z*2.88, p+Z*2.88-X*s*.73, .267, cold, 8)
        rod(p-Z*.31, p-Z*.31-X*s*.45, .26, cold, 8)
    bundle(origin+V((s*1.62, .32, -.14)), origin+V((s*1.46, .26, 2.94)),
           .345, (s*.59, .14, .21))
    for j in range(4):
        tube([origin+V((s*1.25, .48+j*.12, .12)),
              origin+V((s*2.31, .75, .31+j*.18)),
              origin+V((s*2.63, .67, 1.78+j*.18)),
              origin+V((s*1.96, .41, 3.2+j*.12)),
              origin+V((s*.48, .43, 3.42))],
             [.11, .131, .094, .108, .121], blood if j == 2 else tar)
    for i in range(3):
        p = origin+V((s*(.65+.37*i), -.59, 2.91))
        tube([p, p+V((s*.35, 0, .39)), p+V((s*.67, .1, .75)),
              p+V((s*.79, .29, 1.24-i*.13))], [.32, .235, .124, .006], iron, 7, False)
        tube([p-Y*.29, p+V((s*.35, -.22, .39)), p+V((s*.67, -.02, .75)),
              p+V((s*.79, .29, 1.24-i*.13))], [.046, .037, .025, .004], edge, 5, False)
for i in range(10):
    p = origin+V((0, 1.04, .16+i*.238))
    rod(p-X*1.4, p+X*1.4, .164, blood if i%2 else tar, 10)
for a in circle(30):
    ray = X*cos(a)+Y*sin(a)
    p = origin+1.815*ray-Z*.365
    rod(p, p+ray*.121, .068, blade, 6)
    if sin(a) < -.2:
        tube([p-ray*.12, p+ray*.07-Z*.22, p+ray*.135-Z*(.58+.28*abs(sin(a*5)))],
             [.156, .126, .008], iron, 6, False)

part = Part('Last second | Master disc', origin, frame)
deck(-.09, .163, 1.617, hot, 80)
for i in range(17):
    radius = .406+i*.074
    ring(origin+Z*.069, Z, radius, .023, fire if i%4 == 2 else oxide, 80, 5)
ring(origin+Z*.028, Z, 1.611, .033, fire, 80)
deck(.066, .056, .38, coal, 32)
deck(.117, .027, .27, brass, 24)
deck(.14, .115, .101, blade, 8)
for a in circle(8):
    p = origin+V((.309*cos(a), .309*sin(a), .119))
    rod(p, p+Z*.027, .03, blade, 6, 0)

part = Part('Drop | Serrated upper die', origin+Z*1.735, frame)
for z, h, r, color in [(1.735, .14, 1.49, blade), (1.847, .345, 1.568, cold),
                        (2.16, .088, 1.59, blade), (2.22, .122, 1.235, iron),
                        (2.31, .09, .835, brass), (2.36, .44, .581, blade)]:
    deck(z, h, r, color)
for i, a in enumerate(circle(42)):
    ray = X*cos(a)+Y*sin(a)
    p = origin+ray*1.51+Z*1.98
    if i % 2:
        strip = []
        for dz, offset in [(-.101, -.046), (.155, .046)]:
            strip.append([origin+V((cos(t+offset)*r, sin(t+offset)*r, 1.98+dz))
                          for t, r in [(a-.075, 1.553), (a-.075, 1.581),
                                       (a+.075, 1.581), (a+.075, 1.553)]])
        part.loft(strip, paint)
    if sin(a) < -.24:
        length = .47+.25*abs(sin(a*6))+.41*(i in (24, 39))
        tube([p-Z*.104, p+ray*.168-Z*.237, p+ray*.257-Z*.42,
              p+ray*.207-Z*length], [.121, .119, .073, .005],
             edge if i%3 else blade, 5, False)
        rod(p+ray*.086-Z*.16, p+ray*.183-Z*.16, .046, iron, 6, 0)

part = frame
for s in (-1, 1):
    def mask(points, y, depth, material, s=s):
        plate([(s*x, origin.z+z) for x, z in points], origin.y+y, depth, material)

    mask([(0, 2.49), (.57, 2.32), (1.43, 2.73), (1.32, 3.1), (.31, 3.12)],
         -1.13, .73, coal)
    mask([(.15, 2.61), (.39, 2.55), (1, 2.839), (.53, 2.81)], -1.522, .093, hot)
    mask([(.23, 2.64), (.41, 2.59), (.74, 2.76)], -1.57, .059, fire)
    mask([(.035, 2.62), (.19, 3.27), (.85, 3.18), (1.61, 3.47), (1.27, 2.97),
          (.44, 2.77)], -1.47, .365, iron)
    mask([(.46, 2.469), (1.43, 2.88), (1.14, 2.419), (.62, 2.25)], -1.43, .251, blade)
    tube([origin+V((s*.18, -1.642, 2.71)), origin+V((s*.92, -1.615, 2.977)),
          origin+V((s*1.56, -1.535, 3.43))], [.071, .095, .01], edge, 6, False)
    for i in range(3):
        p = origin+V((s*(.295+i*.277), -1.627, 2.992+.079*i))
        rod(p, p-Y*.093, .064, brass, 6)
    p = origin+V((s*1.196, -1.15, 2.773))
    tube([p, p+V((s*.284, -.23, -.432)), p+V((s*.41, -.44, -1.05)),
          p+V((s*.24, -.687, -1.614)), p+V((s*.011, -.81, -1.954))],
         [.285, .249, .165, .093, .009], blade, 7, False)
    hub(p-Y*.25, -Y, .243)
tube([origin+V((0, -1.23, 3.7)), origin+V((0, -1.52, 3.14)),
      origin+V((0, -1.65, 2.71)), origin+V((0, -1.89, 2.239))],
     [.017, .32, .219, .013], blade, 5, False)

for part in parts:
    part.finish()
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(out/'press.blend'))
glb = out/'press.glb'
bpy.ops.export_scene.gltf(filepath=str(glb), export_format='GLB', export_yup=True,
                          export_vertex_color='NAME', export_vertex_color_name='Wear',
                          export_all_vertex_colors=False, export_normals=True, export_cameras=False, export_lights=False)
with glb.open('rb') as f:
    f.seek(12)
    length = struct.unpack('<I', f.read(4))[0]
    f.read(4)
    data = json.loads(f.read(length))
assert 'cameras' not in data and 'uri' not in data['buffers'][0]
assert len(data['materials']) == 4 and len(data['images']) == 1
assert 'bufferView' in data['images'][0]
for mesh in data['meshes']:
    for primitive in mesh['primitives']:
        assert 'COLOR_1' not in primitive['attributes']
        assert {'COLOR_0', 'NORMAL', 'TEXCOORD_0'} <= primitive['attributes'].keys()

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(glb))
scene = bpy.context.scene
objects = list(scene.objects)
assert len(objects) == len(parts)
points = [obj.matrix_world @ v.co for obj in objects for v in obj.data.vertices]
low = V(tuple(min(p[i] for p in points) for i in range(3)))
high = V(tuple(max(p[i] for p in points) for i in range(3)))
print('PRESS QA', low, high, high-low, sum(len(o.data.loop_triangles) for o in objects),
      'triangles', glb.stat().st_size, 'bytes', flush=True)
assert abs(low.z) < .001 and 5.7 < high.z < 6.7
for obj in objects:
    assert not obj.data.validate(verbose=True)
    if 'Cleats' in obj.name:
        colors = obj.data.color_attributes[0].data
        assert min(c.color[0] for c in colors) < .07
        assert abs(min((obj.matrix_world @ v.co).z for v in obj.data.vertices)) < .001

scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 6
scene.cycles.max_bounces = 3
scene.cycles.use_denoising = False
scene.render.threads_mode = 'FIXED'
scene.render.threads = 1
scene.world = bpy.data.worlds.new('Inspection')
scene.world.color = (.19, .18, .18)
target = V((0, 0, 2.9))
for location, power, color in [((-5, -6, 8), 1450, (1, .83, .69)), ((5, -5, 5), 930, (.72, .81, 1)),
                               ((2, 5, 7), 1600, (1, .65, .44)), ((-4, 4, 4), 840, (.68, .75, 1))]:
    bpy.ops.object.light_add(type='AREA', location=location)
    light = bpy.context.object
    light.data.energy = power
    light.data.color = color
    light.data.size = 4
    light.rotation_euler = (target-light.location).to_track_quat('-Z', 'Y').to_euler()
bpy.ops.object.camera_add()
camera = scene.camera = bpy.context.object
camera.data.lens = 41
scene.render.resolution_percentage = 100
for name, location in [('front', (0, -14, 2.74)), ('quarter', (7, -13, 5.6)),
                       ('rear', (-7, 13, 5.2)), ('profile', (14, 0, 3.4))]:
    scene.render.resolution_x = 840
    scene.render.resolution_y = 640
    camera.location = location
    camera.rotation_euler = (target-camera.location).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = str(qa/(name+'.png'))
    bpy.ops.render.render(write_still=True)
