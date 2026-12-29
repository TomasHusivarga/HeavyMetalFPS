from math import cos, sin, tau
from pathlib import Path
import json
import struct

import bmesh
import bpy
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'outputs/arsenal/double'
QA = ROOT / 'outputs/qa/arsenal/double'
assert ROOT == Path.cwd() and not bpy.data.filepath
bpy.ops.wm.read_factory_settings(use_empty=True)
for path in (OUT, QA):
    path.mkdir(parents=True, exist_ok=True)

rng = np.random.default_rng(42)
size = 1024
v, u = np.indices((size, size)) / size


def noise(nx, ny, x=u, y=v):
    a = rng.standard_normal((ny, nx))
    i, j = np.floor(x * nx).astype(int), np.floor(y * ny).astype(int)
    f, g = x * nx - i, y * ny - j
    return sum(a[(j + b) % ny, (i + c) % nx] * wx * wy
               for b, wy in enumerate((1-g, g)) for c, wx in enumerate((1-f, f)))


def texture(name, rgb):
    height, width = rgb.shape[:2]
    image = bpy.data.images.new(name, width, height, alpha=False)
    rgba = np.ones((height, width, 4), dtype=np.float32)
    rgba[:, :, :3] = np.clip(rgb / 255, 0, 1)
    image.pixels.foreach_set(rgba.ravel())
    image.update()
    image.pack()
    return image


grain = noise(800, 800)
wear = noise(9, 8) * 9 + noise(47, 53) * 8 + grain * 13
scuffs = np.maximum(0, noise(15, 780, u, v + u * .23) - 1.48) * 88
scuffs += np.maximum(0, noise(940, 28, u - v * .06, v) - 1.65) * 98
metal_map = (216 + wear + noise(5, 700)*6)[:, :, None]
warp = u + .018 * noise(7, 3) + .005 * noise(23, 7)
stain = 30 * noise(19, 4, warp) + 22 * noise(112, 6, warp) + 15 * noise(470, 10, warp)
wood_map = texture('Blood maple', np.array([131, 30, 17]) +
                   (stain + grain*9)[:, :, None] * [1, .34, .15] +
                   scuffs[:, :, None] * [1, .8, .48])
materials = []


def finish(name, rgb, metallic, rough, image=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    bs = tree.nodes.get('Principled BSDF')
    bs.inputs['Metallic'].default_value = metallic
    bs.inputs['Roughness'].default_value = rough
    paint = tree.nodes.new('ShaderNodeTexImage')
    if image is None:
        stride = 1 if name == 'Midnight blue' else 2
        tinted = metal_map * np.power(rgb, 1/2.2) + scuffs[:, :, None] * .73
        image = texture(name, tinted[::stride, ::stride])
    paint.image = image
    paint.location = (-360, 200)
    tree.links.new(paint.outputs[0], bs.inputs['Base Color'])
    materials.append(mat)
    return len(materials)-1


steel = finish('Midnight blue', (.104, .122, .172), .82, .31)
iron = finish('Cast iron', (.225, .204, .193), .74, .41)
rim = finish('Polished nickel', (.78, .735, .65), .86, .26)
gold = finish('Antique brass', (.85, .385, .092), .81, .32)
black = finish('Soot', (.012, .008, .011), .19, .69)
hide = finish('Oil leather', (.069, .026, .019), .09, .54)
wood = finish('Worn red lacquer', (1, 1, 1), .05, .34, wood_map)
red = finish('Vermilion', (.86, .029, .008), .21, .3)

verts, faces, slots = [], [], []


def loft(rows, mat, caps=True, loop=False):
    rings = []
    for row in rows:
        rings.append(list(range(len(verts), len(verts)+len(row))))
        verts.extend(row)
    for k in range(len(rows) if loop else len(rows)-1):
        a, b = rings[k], rings[(k+1) % len(rows)]
        for i in range(len(a)):
            faces.append((a[i-1], a[i], b[i], b[i-1]))
            slots.append(mat if isinstance(mat, int) else mat[k])
    if caps and not loop:
        faces.extend([rings[0][::-1], rings[-1]])
        slots.extend([mat, mat] if isinstance(mat, int) else [mat[0], mat[-1]])


def angles(n):
    return [tau*i/n for i in range(n)]


def lathe(x, z, profile, mat, n=40, loop=False):
    loft([[(x+r*cos(a), y, z+r*sin(a)) for a in angles(n)] for y, r in profile],
         mat, loop=loop)


def pin(x, y, z, r, length, mat, n=16):
    loft([[(x+d, y+rad*cos(a), z+rad*sin(a)) for a in angles(n)]
          for d, rad in [(-length/2, r*.84), (-length*.4, r), (length*.4, r), (length/2, r*.84)]], mat)


def plate(x, width, path, mat):
    loft([[(xx, y, z) for y, z in path] for xx in (x-width/2, x+width/2)], mat)


def box(x, y, z, w, length, h, mat):
    plate(x, w, [(y+i*length/2, z+j*h/2) for i, j in [(-1,-1),(1,-1),(1,1),(-1,1)]], mat)


def wire(points, radius, mat, n=6):
    p = list(map(Vector, points))
    rows = []
    axis = Vector((1, 0, 0))
    for k, point in enumerate(p):
        direction = (p[min(k+1,len(p)-1)] - p[max(k-1,0)]).normalized()
        if abs(axis.dot(direction)) > .99:
            axis = direction.orthogonal()
        tangent = direction.cross(axis).normalized()
        axis = tangent.cross(direction).normalized()
        r = radius if isinstance(radius, (int,float)) else radius[k]
        rows.append([point + r*(axis*cos(a)+tangent*sin(a)) for a in angles(n)])
    loft(rows, mat)


def arc(points, count=12):
    a,b,c = map(Vector, points)
    return [a*(1-t)**2 + b*(2*t*(1-t)) + c*t*t for t in (i/count for i in range(count+1))]


def timber(profile, mat, power=.68, n=24):
    def curve(x):
        return abs(x)**power * (1 if x >= 0 else -1)
    loft([[(w*curve(cos(a)), y, z+h*curve(sin(a))) for a in angles(n)]
          for y,z,w,h in profile], mat)


def part(name, origin, parent=None, bevel=0):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    for mat in materials:
        mesh.materials.append(mat)
    for poly, index in zip(mesh.polygons, slots):
        poly.material_index = index
    verts.clear()
    faces.clear()
    slots.clear()
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    if bevel:
        edges = [e for e in bm.edges if e.is_manifold and e.calc_face_angle() > .83
                 and e.calc_length() > 13 and min(f.calc_area() for f in e.link_faces) > 85]
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=2, clamp_overlap=True)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    for e in bm.edges:
        e.smooth = e.is_manifold and e.calc_face_angle() < .58
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(mesh)
    bm.free()
    uv = mesh.uv_layers.new(name='Grain')
    for f in mesh.polygons:
        axis = max(range(3), key=lambda k: abs(f.normal[k]))
        for li in f.loop_indices:
            x,y,z = mesh.vertices[mesh.loops[li].vertex_index].co
            a,b = [(z,y),(x,z),(x,y)][axis]
            uv.data[li].uv = (a/300, b/450)
    for pt in mesh.vertices:
        pt.co = (pt.co - Vector(origin))*.001
    ob = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(ob)
    ob.parent = parent
    bpy.context.view_layer.update()
    ob.location = Vector(origin)*.001 - (parent.matrix_world.translation if parent else Vector())
    mesh.update()
    return ob


receiver = [(-137,47), (-122,55), (20,55), (68,45), (107,20), (118,-16),
            (93,-63), (23,-80), (-149,-80), (-201,-74), (-213,-62),
            (-206,-51), (-137,-51)]
plate(0, 172, receiver, iron)
box(0, -46, 55, 137, 147, 6, steel)
for s in (-1, 1):
    pin(89*s,-194,-63,19,13,steel)
    pin(96*s,-194,-63,14,6,rim)
    pin(100*s,-194,-63,10,5,gold,6)
    pin(103*s,-194,-63,5,2,black,6)
    plate(s*87, 5, [(-128,36),(-101,46),(14,46),(65,36),(96,13),(104,-14),
                    (81,-49),(20,-69),(-120,-69)], steel)
    outline = [(-127,-66),(-127,33),(-101,44),(15,44),(64,34),(93,12),(101,-14),
               (79,-47),(20,-66),(-129,-66)]
    wire([(90*s,y,z) for y,z in outline],2.35,rim)
    for y,z in [(-114,26),(-114,-52),(79,-14),(34,-45)]:
        pin(91*s,y,z,6,6,gold,8)
        pin(95*s,y,z,3,3,black,6)
    for d in (-1,1):
        for i in range(3):
            start = (-20+d*i*25, 30-i*9)
            tip = (-20+d*(i+1)*25, -51+i*11)
            for path in ([start, (-20+d*(i+1)*25, 22-i*7), tip],
                         [tip,(-20+d*(i+.54)*25, -8+i*12),(-20+d*i*25,-51+i*11)]):
                wire([(90*s,y,z) for y,z in arc(path)], 1.65,rim)
        wire([(90*s,y,z) for y,z in arc([(-20,31),(-20+d*65,37),(-20+d*86,-7)])],2,gold)
    plate(s*92, 6, [(-20,37),(-7,4),(-20,-57),(-33,4)],rim)
    plate(s*96, 3, [(-20,26),(-13,4),(-20,-34),(-27,4)],red)
    for i in range(2):
        curl = [(90*s,-80+24*i+(9-.37*j)*cos(j*.37),-49+(9-.37*j)*sin(j*.37)) for j in range(22)]
        wire(curl,1.25,gold)
    for i in range(6):
        y = -113+i*22
        wire([(s*10,y,59),(s*27,y+13,59),(s*42,y+14,59)], [1.3,3,1.1],rim)
    wire([(s*65,-118,56),(s*65,20,56),(s*49,65,46),(s*36,99,24)],3,rim)
    pin(s*78, -70, 32, 19, 28, iron)
    pin(s*94, -70, 32, 12, 9, gold, 8)
    pin(s*99, -70, 32, 6, 4, black, 6)
box(0,-46,60,8,145,5,gold)
plate(0, 30, [(8,53),(22,67),(74,59),(122,30),(115,15),(73,40)],iron)
wire([(0,23,65),(0,72,57),(0,115,31)],4,gold)
for s in (-1,1):
    for i in range(3):
        y = 31+i*15
        z = 55-(y-20)*.212
        wire([(s*15,y,z+1),(s*31,y+10,z-1),(s*(57-i*6),y+5,z)], [1,3,1], gold)
    for y in (-112,-16,8):
        wire([(s*55,y,55),(s*55,y,60)],4,gold,8)
    for radius, height, mat in [(19,59,rim),(16,60,black)]:
        loft([[(s*64+radius*cos(a), -63+39*sin(a), z) for a in angles(24)]
              for z in (52,height)],mat)
frame = part('W02 • Receiver', (0,0,0), bevel=1.2)

timber([(59,-19,77,52),(95,-23,76,53),(128,-32,68,59),(164,-50,60,58),
        (219,-81,54,51),(245,-85,56,52),(272,-78,58,66),(305,-71,62,81),
        (384,-68,67,95),(462,-65,69,106),(479,-65,70,105)], wood)
for y, length, w,h,mat in [(467,9,71,107,iron),(476,6,72,108,gold),(481,24,73,109,black)]:
    timber([(y,-65,w,h),(y+length-4,-65,w,h),(y+length,-65,w-2,h-2)],mat)
for i in range(6):
    y = 131 + i*20
    z = -32 - min(i*11,51)
    w = [70,66,62,59,57,58][i]
    h = [61,61,60,57,55,55][i]
    timber([(y,z,w,h),(y+3,z-1,w+2,h+2),(y+17,z-8,w+1,h+1),(y+19,z-9,w,h)], hide)
    for s in (-1,1):
        pin(s*(w+2),y+9,z-4,7,9,rim,4)
        pin(s*(w+1),y+9,z+15,3,5,gold,8)
for s in (-1,1):
    for i in range(3):
        y = 337+i*31
        wire([(s*(63+i*2),y-13,-91),(s*(65+i*2),y+8,-64),
              (s*(64+i*2),y-9,-68),(s*(61+i*2),y+14,-26)], [1,5,5,1], gold)
part('Maple • Studded wrist', (0,0,0), frame)

wire([(0,-109,-75),(0,-102,-110),(0,-83,-140),(0,-56,-150),
      (0,20,-154),(0,52,-144),(0,84,-115),(0,115,-76)],9,iron,10)
for x,y in [(-10,-50),(10,0)]:
    wire([(x,b,c) for b,c in arc([(y,-75),(y-12,-115),(y+19,-126)])],
         [9-i*.55 for i in range(13)],gold,8)
part('Loop • Twin triggers', (0,0,0), frame)

for s,side in [(-1,'L'),(1,'R')]:
    plate(s*65,24,[(-87,34),(-84,73),(-114,86),(-111,103),(-93,106),
                   (-75,94),(-61,90),(-38,99),(-12,125),(10,130),(23,122),
                   (22,111),(5,112),(-16,97),(-27,74),(-48,59),(-56,32)],iron)
    wire([(65*s,y,z) for y,z in [(-113,95),(-100,99),(-71,85),(-41,94),(-11,122),
                                  (9,127),(18,121)]],6,rim,10)
    wire([(77*s,y,z) for y,z in arc([(-70,44),(-74,68),(-22,94)])],3,gold)
    plate(65*s,31,[(-13,121),(-8,129),(11,132),(23,125),(23,112),(8,111)],steel)
    lathe(65*s,118,[(19,10),(24,11),(26,9),(27,7),(28,5)], [iron,rim,gold,red], 8)
    lathe(65*s,94,[(-120,10),(-117,13),(-111,13),(-104,10)],[rim,steel,gold],16)
    wire([(65*s,y,z) for y,z in [(-50,56),(-29,73),(-17,93),(6,113)]], [3,4,3,2],gold)
    for i in range(4):
        box(65*s,-8+i*6,129+i,32,3,5,rim)
    part('Hammer.'+side,(65*s,-70,32),frame,1.6)


for s in (-1,1):
    x = s*53
    lathe(x,0,[(-895,47),(-889,50),(-779,48),(-377,48),(-327,51),(-148,51),
               (-142,49),(-142,36),(-147,34),(-881,34),(-895,37)],
          [rim,steel,steel,steel,steel,rim,iron,rim,black,iron,rim],48,True)
    for y,r,w,mat in [(-891,52,39,iron),(-885,53,6,gold),(-857,53,7,rim),
                      (-804,50,10,iron),(-421,50,9,rim),(-339,52,17,rim),
                      (-317,52,5,gold),(-181,53,16,iron),(-161,53,9,gold)]:
        lathe(x,0,[(y,r-2),(y+2,r),(y+w-2,r),(y+w,r-2),(y+w,r-6),(y,r-6)],mat,40,True)
    for i in range(12):
        a = i*tau/12
        lathe(x+42*cos(a),42*sin(a),[(-896,2.4),(-894,3)],gold,6)
    for sign in (-1,1):
        for i in range(4):
            y = -301 + 28*i
            path = arc([(0,y,0),(.61*sign,y+14,0),(.76*sign,y+39,0)])
            wire([(x+51*cos(a)*s,b,51*sin(a)) for a,b,_ in path], [2.4-j*.15 for j in range(13)],rim)
            path = arc([(0,y,0),(.41*sign,y+20,0),(.46*sign,y+46,0)])
            wire([(x+51*sin(a),b,51*cos(a)) for a,b,_ in path], [2.3-j*.14 for j in range(13)],gold)
    wire([(x,-429,48),(x,-610,48),(x,-790,48)], [1,2.4,1],iron)
box(0,-518,20,29,741,43,steel)
box(0,-517,44,21,742,8,iron)
box(0,-517,48,5,739,3,gold)
plate(0,14,[(-875,46),(-874,63),(-861,64),(-839,46)],steel)
box(0,-866,63,10,15,7,red)
timber([(-752,-42,51,13),(-737,-49,71,26),(-695,-55,79,33),
        (-297,-53,82,39),(-248,-48,76,37),(-221,-39,65,21)],wood)
for i in range(9):
    y = -657 + 39*i
    timber([(y,-55,81+i*.34,35+i*.55),(y+4,-55,83+i*.34,37+i*.55),
            (y+9,-55,83+i*.34,37+i*.55),(y+13,-55,81+i*.34,35+i*.55)],hide)
for y,z,w,h in [(-722,-49,77,32),(-289,-52,84,41)]:
    timber([(y,z,w,h),(y+6,z,w+2,h+2),(y+21,z,w,h)], iron)
    for s in (-1,1):
        pin(s*w,y+11,z-5,6,8,gold,8)
plate(0,115,[(-264,-39),(-202,-24),(-180,-51),(-188,-69),(-235,-76)],steel)
hinge = part('Breech', (0,-194,-63),frame)

for s,side in [(-1,'L'),(1,'R')]:
    x = s*53
    lathe(x,0,[(-265,29),(-262,32),(-162,32),(-162,33),(-148,33),
               (-147,35),(-141,35),(-140,32)], [red,red,gold,gold,rim,gold,gold])
    lathe(x,0,[(-141,13),(-139,12)],black,24)
    lathe(x,0,[(-140,10),(-138,9)],rim,24)
    for i in range(10):
        a = tau*i/10
        lathe(x+25*cos(a),25*sin(a),[(-141,2),(-139,2)],iron,6)
    part('Shell.'+side,(x,-140,0),hinge)

bpy.context.scene.render.engine = 'CYCLES'
bpy.context.scene.cycles.device = 'CPU'
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'double.blend'))
glb = OUT/'double.glb'
bpy.ops.export_scene.gltf(filepath=str(glb), export_format='GLB', export_yup=True,
                          export_cameras=False, export_lights=False, export_animations=False)
data = glb.read_bytes()
doc = json.loads(data[20:20+struct.unpack_from('<I',data,12)[0]])
assert len(doc['images']) == len(doc['materials']) == len(materials)
assert 'cameras' not in doc and 'extensionsRequired' not in doc
assert all('bufferView' in i for i in doc['images'])
assert all('NORMAL' in p['attributes'] for m in doc['meshes'] for p in m['primitives'])

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(glb))
scene = bpy.context.scene
objects = list(scene.objects)
points = [obj.matrix_world @ v.co for obj in objects for v in obj.data.vertices]
bounds = [(min(axis),max(axis)) for axis in zip(*points)]
print('Verified', bounds, sum(len(obj.data.polygons) for obj in objects), 'triangles', glb.stat().st_size)
assert len(objects) == 8 and bounds[1][0] < -.89
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 4
scene.cycles.use_denoising = True
scene.render.resolution_x = 1024
scene.render.resolution_y = 576
scene.render.resolution_percentage = 100
scene.world = bpy.data.worlds.new('Studio')
scene.world.color = (.19,.19,.23)
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'


def look(ob, target):
    ob.rotation_euler = (Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()


for pos, power, color, width in [((.6,.3,1.3),45,(1,.87,.72),1.2),
                                  ((-1,-.5,.7),32,(.66,.77,1),.85),
                                  ((.1,-1.6,.2),9,(1,.84,.62),.65),
                                  ((1,-.2,-.4),12,(.9,.65,.58),.7)]:
    bpy.ops.object.light_add(type='AREA', location=pos)
    light = bpy.context.object
    light.data.energy = power
    light.data.color = color
    light.data.size = width
    look(light,(0,-.2,0))
bpy.ops.object.camera_add()
cam = scene.camera = bpy.context.object
cam.data.clip_start = .005


def still(name, pos, target, lens):
    cam.location = pos
    cam.data.lens = lens
    look(cam,target)
    scene.render.filepath = str(QA/(name+'.png'))
    bpy.ops.render.render(write_still=True)


still('profile',(1.98,-1.01,.71),(0,-.21,-.04),53)
still('player',(.193,.47,.252),(0,-.255,.033),40)
still('crown',(.34,-1.35,.24),(0,-.725,0),52)
joint = scene.objects['Breech']
joint.rotation_mode = 'XYZ'
joint.rotation_euler.x = .78
for side in ('L','R'):
    shell = scene.objects['Shell.'+side]
    assert shell.parent == joint
    shell.location.y += .051
bpy.context.view_layer.update()
assert scene.objects['Shell.L'].matrix_world.translation.z > .05
assert all((shell.matrix_world @ v.co).y < -.137 for v in shell.data.vertices)
still('open',(.44,.35,.68),(0,-.18,.03),53)
