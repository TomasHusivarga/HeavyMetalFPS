import json
import random
import struct
from itertools import pairwise
from math import cos, pi, sin, tau
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector as V

root = Path(__file__).resolve().parents[3]
assert root == Path.cwd().resolve() and (root / "profiles/game.yaml").is_file()
assert not bpy.data.filepath
out = root / "outputs/arsenal/reliquary"
qa = root / "outputs/qa/arsenal/reliquary"
out.mkdir(parents=True, exist_ok=True)
qa.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
bpy.context.preferences.filepaths.save_version = 0
random.seed(401)
mats = []


def material(name, metal, rough, glow=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    tree = m.node_tree
    bs = tree.nodes.get("Principled BSDF")
    bs.inputs['Metallic'].default_value = metal
    bs.inputs['Roughness'].default_value = rough
    paint = tree.nodes.new("ShaderNodeVertexColor")
    paint.layer_name = 'Patina'
    tree.links.new(paint.outputs['Color'], bs.inputs['Base Color'])
    if glow:
        bs.inputs['Emission Color'].default_value = (1, .075, .004, 1)
        bs.inputs['Emission Strength'].default_value = glow
    mats.append(m)
    return len(mats)-1


iron = material('Cold rolled iron', .65, .43)
edge = material('Honed nickel', .77, .31)
meat = material('Stripped muscle', .06, .32)
silk = material('Wine winding cloth', 0, .76)
fire = material('Furnace', .12, .32, 1)
ash = (iron, (.098, .086, .091))
dark = (iron, (.025, .017, .023))
trim = (edge, (.52, .43, .36))
oxide = (iron, (.25, .099, .048))
silver = (edge, (.69, .66, .64))
blood = (meat, (.28, .009, .014))
clot = (meat, (.085, .003, .008))
cloth = (silk, (.29, .009, .025))
light = (fire, (1, .26, .025))
vertices, faces, colors, slots = [], [], [], []


def section(name, pivot, parent=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([V(v)-V(pivot) for v in vertices], [], faces)
    assert not mesh.validate()
    used = sorted(set(slots))
    for i in used:
        mesh.materials.append(mats[i])
    for f, m in zip(mesh.polygons, slots):
        f.material_index = used.index(m)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    paint = mesh.color_attributes.new(name='Patina', type='BYTE_COLOR', domain='POINT')
    for item, c in zip(paint.data, colors):
        item.color = (*c, 1)
    ob = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(ob)
    ob.location = pivot
    if parent:
        ob.parent = parent
        ob.matrix_parent_inverse = parent.matrix_world.inverted()
    bpy.context.view_layer.update()
    for data in (vertices, faces, colors, slots):
        data.clear()
    return ob


def loft(rows, finish, closed=False):
    base = len(vertices)
    count = len(rows[0])
    for i, row in enumerate(rows):
        for j, p in enumerate(row):
            material_id, rgb = finish(i, j) if callable(finish) else finish
            k = random.uniform(.52, 1.18)
            if material_id in (iron, edge) and random.random() < .105:
                rgb = (.21, .061, .024)
            colors.append(tuple(min(1, k*v) for v in rgb))
            vertices.append(p)
            if i or closed:
                a = base + count*i
                b = base + count*((i-1) % len(rows))
                h = (j+1) % count
                faces.append((b+j, b+h, a+h, a+j))
                slots.append(material_id)
    if not closed:
        faces.extend([tuple(range(base, base+count)), tuple(range(len(vertices)-count, len(vertices)))])
        slots.extend([material_id]*2)


def tube(points, radius, finish, n=7, loop=False):
    p = list(map(V, points))
    rows = []
    u = None
    for i, v in enumerate(p):
        t = (p[(i+1) % len(p) if loop else min(i+1, len(p)-1)] - p[i-1 if loop or i else 0]).normalized()
        u = t.orthogonal().normalized() if u is None else (u-t*t.dot(u)).normalized()
        w = t.cross(u)
        r = radius[i] if isinstance(radius, list) else radius
        rows.append([v+r*(cos(tau*j/n)*u+sin(tau*j/n)*w) for j in range(n)])
    loft(rows, finish, loop)


def oval(c, scale, finish, n=8, k=5):
    x, y, z = c
    a, b, d = scale
    rows = []
    for i in range(k):
        t = (i/(k-1)-.5)*3
        rows.append([(x+a*cos(t)*cos(tau*j/n), y+b*cos(t)*sin(tau*j/n), z+d*sin(t)) for j in range(n)])
    loft(rows, finish)


def stud(p, size=.022):
    oval(p, (size, size*.79, size), trim, 6, 4)


def panel(path, depth, finish, bevel=.015):
    center = sum(map(V, path), V())/len(path)
    rows = []
    for scale, y in ((.93, 0), (1, bevel), (1, depth-bevel), (.93, depth)):
        rows.append([center + (V(p)-center)*scale + V((0, y, 0)) for p in path])
    loft(rows, finish)


shape = [(0, .02), (.205, .18), (.531, 1.54), (.322, 1.956), (0, 2.04)]
outline = shape + [(-x, z) for x, z in reversed(shape[1:-1])]
panel([(x, .018, z) for x, z in outline], .31, ash, .055)
for y, scale, width, finish in [(.29, 1, .036, trim), (.327, .88, .024, oxide), (.335, .81, .014, trim), (.026, 1, .034, oxide)]:
    tube([(x*scale, y, 1+(z-1)*scale) for x, z in outline], width, finish, loop=True)
for s in (-1, 1):
    for (x, z), (xx, zz) in pairwise(shape):
        for i in range(1, 1+round((abs(z-zz)+abs(x-xx))*6)):
            t = i/(1+round((abs(z-zz)+abs(x-xx))*6))
            stud((s*(x+(xx-x)*t), .324, z+(zz-z)*t))
    for i in range(7):
        z = .46+i*.181
        x = .124+i*.035
        tube([(0, .362, z-.15), (s*x*.74, .366, z), (s*x, .33, z+.015)], [.04, .028, .009], ash)
        tube([(0, .389, z-.15), (s*x*.74, .387, z), (s*x, .34, z+.015)], [.012, .011, .004], trim)
    tube([(0, .37, 1.39), (s*.22, .373, 1.62), (0, .37, 1.88)], .027, trim)
for i in range(12):
    z = .29+.133*i
    oval((0, .365, z), (.071, .055, .087), ash)
    stud((0, .418, z))
oval((0, .39, 1.62), (.092, .053, .127), oxide)
oval((0, .431, 1.62), (.026, .019, .081), light)
for i in range(-2, 3):
    x = i*.147
    z = 2.25-.09*abs(i)
    tube([(x, .17, 1.755), (x, .17, z-.18), (x*1.3, .17, z)], [.066, .059, .002], trim, 5)
    oval((x, .17, z-.18), (.087, .083, .039), oxide)
body = section('04 | Warden of the Groove', (0, 0, 1.12))

oval((0, -.024, 1.132), (.34, .209, .934), clot, 19, 17)
for s in (-1, 1):
    for i in range(22):
        z0 = random.uniform(.1, .68)
        path = []
        radii = []
        for j in range(13):
            t = j/12
            z = z0+(1.95-z0)*t
            x = s*(.045+.25*(i/22)*sin(pi*t)**.7+.033*sin(t*9+i))
            y = -.107-.123*sin(pi*t)+.042*sin(11*t+i)
            path.append((x, y, z))
            radii.append(.007+(.014+.013*sin(i))*sin(pi*t))
        tube(path, radii, blood if i%3 else clot, 6)
    for i in range(12):
        z = .337+i*.115
        x = .135+.203*sin(i*.21)
        path = [(s*x, .03, z+.19), (s*x*.76, -.191, z+.117), (s*x*.44, -.317, z+.041), (s*.021, -.345, z)]
        tube(path, [.049, .045, .032, .012], blood)
        tube([(a, b-.031, c+.01) for a,b,c in path], [.01, .008, .006, .002], blood if i%3 else light, 5)
for i in range(5):
    path = []
    thickness = []
    for j in range(30):
        t = j/29
        x = .019*sin(13*t)+.012*sin(47*t+i)+.021*(i-2)*sin(pi*t)
        path.append((x, -.202-.142*sin(t*pi)+.013*sin(t*21+i), .162+1.763*t))
        thickness.append(.004+(.009+.007*sin(17*t+i))*sin(t*pi))
    tube(path, thickness, light if i%2 else blood, 6)
for s in (-1, 1):
    for i in range(6):
        z = .35+i*.146
        tube([(s*.167, -.216, z+.191), (s*.101, -.322, z+.104), (s*.042, -.359, z+.033), (-s*.02, -.337, z)],
             [.027, .021, .016, .006], blood, 6)
    tube([(s*.248, -.122, 1.89), (s*.134, -.236, 1.731), (s*.05, -.328, 1.56), (0, -.346, 1.432)],
         [.026, .019, .011, .003], light, 6)
oval((0, -.303, 1.363), (.211, .095, .129), dark, 16, 8)
oval((0, -.37, 1.363), (.164, .054, .05), light, 16, 7)
oval((0, -.416, 1.363), (.013, .018, .049), dark)
for s in (-1, 1):
    for u in (-1, 1):
        tube([(0, -.412, 1.363+u*.068), (s*.093, -.401, 1.363+u*.055), (s*.242, -.305, 1.405+u*.025)], [.02, .024, .004], trim)
section('Iris | stripped filaments', (0, -.19, 1.36), body)


def shutter(s, side):
    def front(x, z, offset=0):
        return (s*x, -.472+.39*x-offset, z)

    frame = [(.063, .037), (.288, .238), (.657, 1.571), (.346, 2.043), (.218, 1.692)]
    panel([front(x, z) for x, z in frame], .135, ash, .029)
    for k, r, finish, d in [(1, .028, trim, 0), (.86, .014, oxide, .006), (.8, .009, silver, .007)]:
        tube([front(.31+(x-.31)*k, 1.215+(z-1.215)*k, d) for x, z in frame], r, finish, loop=True)
    for a, b in zip(frame, frame[1:]+frame[:1]):
        count = round((V(a)-V(b)).length/.119)
        for i in range(count):
            x, z = V(a).lerp(V(b), (i+.5)/count)
            stud(front(x, z, .022), .018)
    for i in range(3):
        x = .252+i*.095
        tube([front(x, 1.396, .01), front(x+.018, 1.539, .01), front(.343, 1.86, .012)], [.014, .012, .006], trim)
    for z, x in [(.539, .229), (1.51, .416)]:
        path = [front(x-.135, z+.023, .017), front(x, z-.051, .017), front(x+.147, z+.044, .017)]
        tube(path, .025, oxide)
        stud(path[1], .036)
    cross = [(0, .35), (.05, .252), (.023, .253), (.023, .114), (.101, .141),
             (.144, .084), (.098, .031), (.023, .058), (.024, -.114),
             (.042, -.143), (0, -.45)]
    cross += [(-x, z) for x, z in reversed(cross[1:-1])]
    for k, finish, y in [(1, trim, .048), (.69, dark, .057)]:
        panel([front(.333+x*k+z*.134, 1.116+z*k, y) for x, z in cross], .042, finish, .007)
    stud(front(.345, 1.198, .068), .032)
    for z, x in [(.47, .269), (1.421, .497)]:
        tube([(s*x, .17, z), front(x+.024, z, -.055)], .063, oxide, 9)
        tube([(s*x, -.118, z-.094), (s*x, -.118, z+.094)], .076, ash, 9)
        for h in (-.08, .08):
            tube([(s*x, -.118, z+h-.015), (s*x, -.118, z+h+.015)], .084, trim, 9)
    section('Door | '+side, (s*.475, -.118, 1.424), body)


def chain(s, side):
    rise = .15 if s > 0 else -.205
    origin = V((s*.48, .097, 1.55))
    oval(origin, (.129, .151, .146), oxide, 10)
    stud((s*.525, -.052, 1.56), .062)
    path = []
    for i in range(101):
        t = i/100
        path.append(origin + V((s*(1.015*t+.173*sin(pi*t)), -.46*t, .355*sin(pi*t)+rise*t-.302*t*t)))
    lengths = [0]
    for a, b in pairwise(path):
        lengths.append(lengths[-1]+(b-a).length)
    count = round(lengths[-1]/.129)
    pitch = lengths[-1]/count
    for i in range(count+1):
        j = next(index for index in range(1, 101) if lengths[index] >= pitch*i-1e-6)
        c = path[j-1].lerp(path[j], (pitch*i-lengths[j-1])/(lengths[j]-lengths[j-1]))
        direction = (path[j]-path[j-1]).normalized()
        across = direction.cross(V((0, 1, 0))).normalized()
        a = i*pi/2+.24
        across = across*cos(a)+direction.cross(across)*sin(a)
        tube([c+direction*(pitch*.646*cos(tau*h/16))+across*(.048*sin(tau*h/16)) for h in range(16)],
             .016, trim if i%2 else oxide, 7, True)
    arm = section('Suppression chain | '+side, origin, body)
    tip = path[-1]

    def hook(x, y, z):
        return tip+V((s*x, y, z))

    oval(hook(0, 0, -.073), (.104, .075, .101), ash, 10)
    for i in (-1, 1):
        stud(hook(0, i*.069, -.073), .046)
    for h in range(3):
        tube([hook(.017, 0, -.089), hook(.102, 0, -.118-h*.037), hook(.18-.024*h, 0, .01-.108*h)],
             [.061, .041, .002], trim, 5)
    rows = []
    for i in range(21):
        t = i/20
        x = .124*sin(pi*t)-.579*t*t
        z = -.127-.746*t+.085*t**4
        width = .002+(.082+.072*sin(pi*t))*(1-t**2)
        gauge = .046*(1-.98*t)
        angle = 1.43*t-.318
        rows.append([hook(x+w*width*cos(angle), y*gauge, z-w*width*sin(angle)) for w,y in
                     [(-1, 0), (-.61, -.69), (.38, -1), (.96, -.4), (1, .4), (.38, 1), (-.61, .69)]])
    loft(rows, lambda i,j: silver if j in (0,6) else oxide if j==3 else ash)
    for j in (2, 5):
        tube([row[j] for row in rows], [.014*(1-i/21) for i in range(21)], trim, 5)
        for i in range(2, 13, 3):
            stud(rows[i][j], .015)
    section('Reaping edge | '+side, tip, arm)


def shrouds(s, side):
    for k in range(3):
        rows = []
        for i in range(29):
            t = i/28
            x = s*(.196+(.996-.167*k)*t+.093*sin(t*7+k))
            y = .121+.671*t+.144*sin(t*8+k)
            z = 1.666-.405*k+(.523-.542*k)*t+.107*sin(t*10+s+k)
            row = []
            for j in range(7):
                f = j/6-.5
                d = .19*(1-.878*t**4)*f
                fold = .022*sin(f*9+t*8)*(.98-.8*t)
                rip = random.uniform(-.041, .025)*t if j in (0, 6) else 0
                row.append(V((x, y+fold+d*sin(t*6), z+d*cos(t*6)+rip)))
            rows.append(row+[v+V((0, .005*cos(t*6), -.005*sin(t*6))) for v in reversed(row)])
        loft(rows, lambda i,j: (silk, (.082, .004, .011)) if j in (0, 6, 7, 13) else cloth)
    section('Torn train | '+side, (s*.31, .135, 1.34), body)


for sign, label in ((-1, 'L'), (1, 'R')):
    shutter(sign, label)
    chain(sign, label)
    shrouds(sign, label)


def inspect():
    bpy.context.view_layer.update()
    objects = list(scene.objects)
    assert all(o.type == 'MESH' and o.data.color_attributes and o.data.materials for o in objects)
    assert all(not o.data.validate() for o in objects)
    points = [o.matrix_world @ v.co for o in objects for v in o.data.vertices]
    extent = [max(p[i] for p in points)-min(p[i] for p in points) for i in range(3)]
    triangles = sum(len(o.data.loop_triangles) for o in objects)
    print('QA', len(objects), triangles, extent, flush=True)
    assert 2.19 < extent[2] < 2.38
    return triangles, extent


before = inspect()
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'reliquary.blend'))
glb = out/'reliquary.glb'
bpy.ops.export_scene.gltf(filepath=str(glb), export_format='GLB', export_yup=True,
                          export_normals=True, export_animations=False,
                          export_cameras=False, export_lights=False, export_vertex_color='ACTIVE')
data = glb.read_bytes()
doc = json.loads(data[20:20+struct.unpack_from('<I', data, 12)[0]])
assert not doc.get('extensionsUsed')
assert 'cameras' not in doc and 'images' not in doc
assert all('COLOR_0' in p['attributes'] and 'NORMAL' in p['attributes']
           for m in doc['meshes'] for p in m['primitives'])
print('GLB', len(data), len(doc['materials']), doc.get('extensionsUsed'))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(glb))
scene = bpy.context.scene
after = inspect()
assert before[0] == after[0] and (V(before[1])-V(after[1])).length < .0001

scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 8
scene.cycles.max_bounces = 3
scene.cycles.use_denoising = True
scene.cycles.denoiser = 'OPENIMAGEDENOISE'
scene.cycles.denoising_use_gpu = False
scene.render.resolution_x = 640
scene.render.resolution_y = 512
scene.render.resolution_percentage = 100
scene.world = bpy.data.worlds.new('Slate')
scene.world.color = (.095, .108, .139)
target = V((0, 0, 1.12))


def studio(name, kind, position):
    data = bpy.data.cameras.new(name) if kind == 'CAMERA' else bpy.data.lights.new(name, kind)
    ob = bpy.data.objects.new(name, data)
    scene.collection.objects.link(ob)
    ob.location = position
    ob.rotation_euler = (target-ob.location).to_track_quat('-Z', 'Y').to_euler()
    return ob


for pos, power, color in [((-3, -4, 5), 610, (1, .833, .705)), ((3, -2, 2), 340, (.59, .75, 1)), ((0, 3, 4), 660, (1, .785, .646))]:
    lamp = studio('Softbox', 'AREA', pos)
    lamp.data.energy = power
    lamp.data.color = color
    lamp.data.size = 3
camera = studio('Inspection', 'CAMERA', (0, -6, 1.12))
scene.camera = camera
camera.data.type = 'ORTHO'
camera.data.ortho_scale = 3.86
for angle in range(0, 360, 45):
    a = angle*pi/180
    camera.location = (6*sin(a), -6*cos(a), 1.12)
    camera.rotation_euler = (target-camera.location).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = str(qa/f'{angle:03}.png')
    bpy.ops.render.render(write_still=True)
