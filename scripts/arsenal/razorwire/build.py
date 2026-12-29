import json
import struct
from math import cos, pi, sin, tau
from pathlib import Path
from random import Random

import bmesh
import bpy
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree

root = Path(__file__).resolve().parents[3]
assert root == Path.cwd() and not bpy.data.filepath
out = root / 'outputs/arsenal/razorwire'
qa = root / 'outputs/qa/arsenal/razorwire'
for folder in (out, qa):
    assert folder.resolve().is_relative_to(root)
    folder.mkdir(exist_ok=True, parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
rng = Random(606)
palette = {}
shells = []


def finish(name, metal, rough, glow=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes = m.node_tree.nodes
    shader = nodes.get('Principled BSDF')
    shader.inputs['Metallic'].default_value = metal
    shader.inputs['Roughness'].default_value = rough
    paint = nodes.new('ShaderNodeVertexColor')
    paint.layer_name = 'Patina'
    paint.location = (-500, 300)
    m.node_tree.links.new(paint.outputs[0], shader.inputs['Base Color'])
    if glow:
        shader.inputs['Emission Color'].default_value = (1, .006, .001, 1)
        shader.inputs['Emission Strength'].default_value = glow
    return m


iron = finish('Forged iron and ground edges', .78, .35)
organic = finish('Marrow and sinew', .04, .39)
ember = finish('Red hot fissure', 0, .28, 4)
steel = (.125, .146, .17)
edge = (.58, .62, .68)
soot = (.022, .017, .024)
rust = (.27, .075, .029)
brass = (.52, .24, .085)
blood = (.24, .009, .017)
meat = (.105, .004, .011)
bone = (.52, .365, .23)
ivory = (.82, .66, .43)


def joint(name, point, parent=None):
    obj = bpy.data.objects.new(name, None)
    scene.collection.objects.link(obj)
    obj.empty_display_size = .06
    obj.parent = parent
    obj.location = V(point) - (parent.matrix_world.translation if parent else V())
    bpy.context.view_layer.update()
    return obj


def loft(rows, mat, colors, smooth=True):
    verts, faces, shades = palette.setdefault((pivot, mat, smooth), ([], [], []))
    start = len(verts)
    n = len(rows[0])
    for i, row in enumerate(rows):
        for j, p in enumerate(row):
            verts.append(V(p) - pivot.matrix_world.translation)
            base = colors(i, j) if callable(colors) else colors
            wear = rng.uniform(.58, 1.24) if mat == iron else rng.uniform(.73, 1.17)
            if mat == iron and rng.random() < .08:
                base = V(base).lerp(V(rust), .64)
            shades.append((*[min(1, c * wear) for c in base], 1))
            if i:
                a = start + i*n + j
                b = start + i*n + (j+1) % n
                faces.append((a-n, b-n, b, a))
    faces.append(tuple(reversed(range(start, start+n))))
    faces.append(tuple(range(len(verts)-n, len(verts))))
    points = [V(p) for row in rows for p in row]
    indices = [[i-start for i in f] for f in faces[-((len(rows)-1)*n+2):]]
    shells.append((points[0], BVHTree.FromPolygons(points, indices)))


def strand(path, color, mat=organic, n=9, flat=1, smooth=True):
    points = [V(p[:3]) for p in path]
    rows = []
    u = V((1, 0, 0))
    for i, p in enumerate(points):
        tangent = (points[min(i+1, len(points)-1)] - points[max(i-1, 0)]).normalized()
        if abs(tangent.dot(u)) > .96:
            u = tangent.orthogonal().normalized()
        v = tangent.cross(u).normalized()
        u = v.cross(tangent).normalized()
        rows.append([p + path[i][3]*(cos(tau*j/n)*u + flat*sin(tau*j/n)*v) for j in range(n)])
    loft(rows, mat, color, smooth)


def stud(x, y, z, r):
    strand([(x, y+r*.84, z, r), (x, y-r*.2, z, r), (x, y-r*.38, z, r*.8)],
           steel, iron, 10, smooth=False)
    strand([(x, y-r*.26, z, r*.64), (x, y-r*.68, z, r*.64),
            (x, y-r*.8, z, r*.47)], brass, iron, 6, smooth=False)


body = joint('Razorwire | Enemy 06', (0, 0, 0))
pivot = body
strand([(0, -.42, -.055, .115), (0, -.26, .014, .226), (0, 0, .08, .235),
        (0, .24, .155, .157), (0, .38, .21, .075)], meat, n=18)
head = joint('Blind skull', (0, -.18, .04), body)
pivot = head
strand([(0, -.39, -.22, .09), (0, -.45, -.12, .157), (0, -.407, .01, .197),
        (0, -.301, .14, .162), (0, -.214, .235, .086), (0, -.18, .269, .035)], soot, n=16, flat=.81)
strand([(0, -.612, -.126, .005), (0, -.614, -.067, .031), (0, -.578, .055, .047),
        (0, -.504, .146, .032), (0, -.393, .239, .014), (0, -.3, .264, .002)],
       (1, .012, .002), ember, 10, 1.64)
for s in (-1, 1):
    rows = []
    for z, gap, w, front, rear in [
        (-.145, .018, .105, -.627, -.448), (-.102, .023, .16, -.655, -.318),
        (-.035, .036, .168, -.646, -.227), (.045, .052, .207, -.604, -.124),
        (.134, .035, .226, -.532, -.036), (.204, .024, .189, -.454, -.005),
        (.26, .011, .129, -.345, -.04), (.302, .007, .062, -.224, -.12)]:
        rows.append([(s*(gap+(w-gap)*u), front+(rear-front)*v, z)
                     for u, v in [(0, .11), (.14, 0), (.45, .032), (.81, .21), (1, .48),
                                  (.89, .78), (.49, 1), (-.12, .85), (-.15, .3)]])
    loft(rows, organic, lambda i,j: [rust, ivory, bone, bone, bone, rust, meat, meat, rust][j])
    strand([(s*.067, -.576, -.06, .041), (s*.152, -.49, .037, .059),
            (s*.223, -.342, .143, .051), (s*.265, -.168, .254, .034),
            (s*.283, .058, .424, .002)], bone, n=8, smooth=False)
    strand([(s*.13, -.512, -.084, .052), (s*.196, -.418, -.06, .05),
            (s*.252, -.285, -.013, .055), (s*.31, -.16, -.124, .003)], bone)
    for k in range(6):
        x = s*(.023+.039*min(k, 3))
        y = -.596 + .012*k + max(k-3, 0)*.061
        length = [.098, .137, .286, .184, .131, .094][k]
        r = .037 if k == 2 else .022
        strand([(x, y, -.075, r), (x, y-.018, -.132, r*.97),
                (x*1.12, y-.031, -.12-length*.45, r*.7),
                (x*1.08, y-.01, -.12-length*.8, r*.37),
                (x*.91, y+.034, -.12-length, .001)], ivory)
    strand([(s*.16, -.33, -.035, .043), (s*.14, -.335, -.19, .035),
            (s*.083, -.4, -.325, .039), (0, -.456, -.39, .041)], bone)
    for k in range(4):
        x = s*(.014+.03*k)
        z = -.383+.028*k
        y = -.448+.019*k
        strand([(x,y,z,.021), (x,y-.025,z+.054,.013), (x,y-.018,z+.111,.001)], ivory)
strand([(0, -.421, -.31, .035), (0, -.461, -.388, .061),
        (0, -.423, -.5, .033), (0, -.34, -.63, .002)], steel, iron, 6, smooth=False)


def vane(t, inset=0, depth=0):
    a = -.78 + 2.85*t
    return V((s*(.86+(.765-inset)*sin(a)), .08+.6*sin(t*pi*.88)-.57*t**4+depth,
              -.26+(.915-inset)*cos(a)))


for s in (-1, 1):
    pivot = joint('Sickle L' if s > 0 else 'Sickle R', (s*.18, 0, .084), body)
    rows = []
    for i in range(81):
        t = i/80
        width = (.165+.136*sin(pi*t))*(1-.988*t**5)
        bite = [0, .045, .081, .091, .022][i%5] if 5 < i < 75 else 0
        if i in (18, 39, 59, 60):
            bite = -.083
        thick = .066*(1-.965*t**3)
        rows.append([vane(t, distance, d*thick) for distance, d in [
            (0, -.45), (.036*width/.25, -.87), (.26*width, -1), (.56*width, -.69),
            (.78*width+bite*.45, -.48), (width+bite, -.032), (width+bite, .032),
            (.78*width+bite*.45, .48), (.56*width, .69), (.26*width, 1),
            (.036*width/.25, .87), (0, .45)]])
    loft(rows, iron, lambda i,j: [edge, steel, soot, steel, edge, edge, edge,
                                   edge, steel, soot, steel, edge][j], False)
    for k in range(7):
        t = .058 + .108*k
        r = .036*(1-t*t)
        p = vane(t, .062, -.055*(1-t**3))
        stud(*p, r)
        if k < 5:
            path = []
            for h, off, radius in [(0,.048,.051), (.024,-.022,.042), (.115,-.138,.018), (.22,-.227,.001)]:
                path.append((*vane(t+h*.21, off*(1-.14*k), h*.58),radius*(1-.105*k)))
            strand(path, lambda i,j: edge if i>1 or j%3==0 else steel, iron, 6, smooth=False)

    for k in range(12):
        a = tau*k/12
        h = sin(a)
        d = cos(a)
        path = [(.111,-.165+.074*d,-.058+.122*h,.049),
                (.233,-.098+.106*d,.023+.119*h,.059),
                (.365,.042+.107*d,.158+.106*h,.053),
                (.519,.208+.077*d,.308+.077*h,.037),
                (.694,.389+.043*d,.416+.043*h,.023),
                (.824,.523,.506,.012)]
        strand([(s*x,y,z,r) for x,y,z,r in path],
               lambda i,j,k=k: (.46,.043,.039) if j==2 else (blood if k%3 else meat), n=7)
    for k in range(4):
        path = [(.135,-.084,.11,.025), (.265,-.04,.253+.038*k,.021),
                (.39,.035,.329+.059*k,.019), (.565,.203,.353+.045*k,.019),
                (.768,.43,.454+.014*k,.021), (.868,.506,.544,.023)]
        strand([(s*x,y,z,r) for x,y,z,r in path], steel if k==1 else soot, iron)
    for k in range(3):
        path = [(.134,-.16,-.024,.021), (.27,-.054,-.141-.022*k,.018),
                (.452,.127,-.21-.036*k,.015), (.683,.225,-.207-.045*k,.014),
                (.904,.331,-.104-.047*k,.016), (1.097,.476,.096-.039*k,.017),
                (1.303,.584,.263-.023*k,.025)]
        strand([(s*x,y,z,r) for x,y,z,r in path], [steel,soot,meat][k], iron if k!=2 else organic)
    strand([(s*.16,.056,.034,.089), (s*.344,.166,.149,.081),
            (s*.528,.303,.277,.057), (s*.777,.492,.516,.064)], steel, iron, 8, smooth=False)
    stud(s*.328,-.064,.193,.094)
    strand([(s*.285,.024,.126,.097), (s*.328,-.046,.193,.098),
            (s*.38,.09,.241,.077)], steel, iron, 8, smooth=False)

pivot = joint('Hooked spine', (0,.18,.156), body)


def spine(t):
    return V((0, .16+1.67*t, .14+.415*sin(t*3.85)-.235*t))


strand([(*spine(k/32), .112-.083*k/32) for k in range(33)], meat, n=12)
for k in range(15):
    t = k/15
    r = .146-.094*t
    p = spine(t)
    tangent = (spine(t+.01)-spine(t-.01)).normalized()
    normal = V((1,0,0)).cross(tangent)
    strand([(*(p+tangent*d),r*f) for d,f in [(-.054,.76),(-.019,1.08),(.024,1),(.062,.66)]],
           lambda i,j: bone if i in (1,2) else rust, n=8, smooth=False)
    strand([(*p,r*.56), (*(p+normal*r+tangent*r*.32),r*.47),
            (*(p+normal*r*1.76+tangent*r*1.54),r*.0015)], steel, iron, 6, smooth=False)
    for s in (-1,1):
        strand([(*p,r*.48), (*(p+V((s*r,0,0))+tangent*.037),r*.34),
                (*(p+V((s*r*1.42,0,0))+tangent*.12-normal*r*.78),.001)], bone, n=6)

strand([(0,1.753,-.255,.039),(0,1.83,-.358,.061),(0,1.866,-.477,.084),
        (0,1.843,-.593,.074),(0,1.767,-.672,.052),(0,1.647,-.692,.033),
        (0,1.473,-.619,.001)], lambda i,j: edge if j in (2,6) else steel, iron, 8, smooth=False)


attached = [shells.pop(0)]
for _, surface in attached:
    for k in reversed(range(len(shells))):
        if surface.overlap(shells[k][1]):
            attached.append(shells.pop(k))
print('Contacts', len(attached), 'unconnected', [tuple(round(c,3) for c in p) for p,_ in shells])
assert not shells

for (part, mat, smooth), (verts, faces, shades) in palette.items():
    mesh = bpy.data.meshes.new(part.name+' | '+mat.name)
    mesh.from_pydata(verts, [], faces)
    assert not mesh.validate()
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    assert all(e.is_manifold for e in bm.edges)
    bm.to_mesh(mesh)
    bm.free()
    colors = mesh.color_attributes.new(name='Patina', type='BYTE_COLOR', domain='POINT')
    for item, rgba in zip(colors.data, shades):
        item.color = rgba
    mesh.materials.append(mat)
    for poly in mesh.polygons:
        poly.use_smooth = smooth
    obj = bpy.data.objects.new(mesh.name, mesh)
    scene.collection.objects.link(obj)
    obj.parent = part

bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(out/'razorwire.blend'))
glb = out/'razorwire.glb'
bpy.ops.export_scene.gltf(filepath=str(glb), export_format='GLB', export_yup=True,
                          export_normals=True, export_animations=False)
data = glb.read_bytes()
doc = json.loads(data[20:20+struct.unpack_from('<I',data,12)[0]])
assert not doc.get('cameras') and not doc.get('images')
assert all({'COLOR_0','NORMAL','POSITION'} <= p['attributes'].keys()
           for m in doc['meshes'] for p in m['primitives'])
assert len(doc['materials']) == 3
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(glb))
scene = bpy.context.scene
objects = [o for o in scene.objects if o.type == 'MESH']
assert all(o.data.color_attributes and o.data.materials and not o.data.validate() for o in objects)
points = [o.matrix_world @ v.co for o in objects for v in o.data.vertices]
size = [max(ax)-min(ax) for ax in zip(*points)]
assert abs(size[0]-3.25)<.01
print('REIMPORT', size, len(objects), sum(len(o.data.polygons) for o in objects), len(data), flush=True)

scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 8
scene.cycles.max_bounces = 2
scene.cycles.use_denoising = True
scene.cycles.denoiser = 'OPENIMAGEDENOISE'
scene.cycles.denoising_use_gpu = False
scene.view_settings.exposure = -.65
scene.world = bpy.data.worlds.new('Studio')
scene.world.color = (.067,.079,.102)
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
for pos, power, color, radius in [
    ((-3,-4,4), 660, (1,.81,.65), 3),
    ((3,-2,1.3), 365, (.6,.78,1), 2),
    ((0,3,2), 890, (.71,.81,1), 2.4),
    ((-1,-1,-3), 118, (.94,.36,.25), 2)]:
    bpy.ops.object.light_add(type='AREA', location=pos)
    lamp = bpy.context.object
    lamp.rotation_euler = (-V(pos)).to_track_quat('-Z','Y').to_euler()
    lamp.data.energy = power
    lamp.data.size = radius
    lamp.data.color = color
bpy.ops.object.camera_add()
cam = scene.camera = bpy.context.object
cam.data.type = 'ORTHO'
for name, view, center, width, resolution in [
    ('front',(0,-1,0),(0,0,0),3.7,(960,490)),
    ('dive',(.55,-1,.49),(0,.31,-.095),3.8,(960,640)),
    ('left',(-1,0,0),(0,.58,0),3.7,(640,360)),
    ('right',(1,0,0),(0,.58,0),3.7,(640,360)),
    ('rear',(0,1,0),(0,0,0),3.7,(640,360)),
    ('skull',(.32,-1,-.12),(0,-.415,-.071),1.08,(520,520))]:
    cam.location = V(center)+V(view)*6
    cam.rotation_euler = (-V(view)).to_track_quat('-Z','Y').to_euler()
    cam.data.ortho_scale = width
    scene.render.resolution_x, scene.render.resolution_y = resolution
    scene.render.filepath = str(qa/(name+'.png'))
    bpy.ops.render.render(write_still=True)
