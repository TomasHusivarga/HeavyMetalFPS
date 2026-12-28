from math import cos, sin, pi
from pathlib import Path
import sys

import bpy
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree

root = Path(__file__).resolve().parents[1]
scene = bpy.context.scene
source = root / 'outputs/pit-razor-rush/pit-razor-charge.blend'
out = root / 'outputs/pit-razor-forged'
target = out / 'pit-razor-model.blend'
assert Path.cwd() == root and out.resolve().is_relative_to(root)
assert Path(bpy.data.filepath).resolve() == source and scene.name == 'Pit Razor | Last charge'
out.mkdir(exist_ok=True)
scene.frame_set(1)
rig = scene.objects['Pit Razor motion']
parts = bpy.data.collections.new('13 | Forged')
scene.collection.children.link(parts)
forward = V((.755, -.656, 0)).normalized()
left = V((-forward.y, forward.x, 0))
up = V((0, 0, 1))
steel = 'Scrubbed edge'
iron = 'Blackened steel'
red = 'Oxidized flesh'


def point(x, y, z):
    return left*x + forward*y + up*z


def build(name, vertices, faces, material, bone, smooth=True):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    assert not mesh.validate(), name
    mesh.update()
    mesh.materials.append(bpy.data.materials[material])
    obj = bpy.data.objects.new(name, mesh)
    parts.objects.link(obj)
    for face in mesh.polygons:
        face.use_smooth = smooth
    obj.vertex_groups.new(name=bone).add(list(range(len(vertices))), 1, 'REPLACE')
    obj.modifiers.new('Motion', 'ARMATURE').object = rig
    return obj


def tube(name, path, radii, material, bone, n=10):
    verts, faces = [], []
    axis = left
    for i, center in enumerate(path):
        tangent = (path[min(len(path)-1, i+1)]-path[max(i-1, 0)]).normalized()
        if abs(axis.dot(tangent)) > .99:
            axis = tangent.orthogonal()
        axis = (axis-tangent*axis.dot(tangent)).normalized()
        other = tangent.cross(axis)
        for j in range(n):
            angle = 2*pi*j/n
            verts.append(center + (axis*cos(angle)+other*sin(angle))*radii[i])
            if i:
                a = i*n+j
                b = i*n+(j+1)%n
                faces.append((a-n, b-n, b, a))
    faces.extend([tuple(reversed(range(n))), tuple(range(len(verts)-n, len(verts)))])
    obj = build(name, verts, faces, material, bone)
    attr = obj.data.attributes.new('Bundle tangent', 'FLOAT_VECTOR', 'POINT')
    for i, item in enumerate(attr.data):
        item.vector = (path[min(len(path)-1,i//n+1)]-path[max(0,i//n-1)]).normalized()
    return obj


def rivet(p, normal, size, bone):
    tube('Peened stud', [p-normal*size, p+normal*size*.45, p+normal*size],
         [size, size, size*.38], steel, bone, 7)


def mouth():
    throat = scene.objects['Open throat']
    throat.hide_render = throat.hide_viewport = True
    skull = scene.objects['Cranium']
    inverse = skull.matrix_world.inverted()
    for vertex in skull.data.vertices:
        p = skull.matrix_world @ vertex.co
        radius = ((p.dot(left)-.645)/.43)**2 + ((p.z-4.62)/.31)**2
        recess = max(0, min(1, (1-radius)*1.6))
        cheek = max(0, min(1, (.37-p.dot(left))/.10, (4.99-p.z)/.15, (p.z-4.39)/.16))
        vertex.co = inverse @ (p - forward*max(0, p.dot(forward)-1.12)*max(recess, cheek))

    rings = [(.105, .078, 1.24), (.16, .111, 1.43), (.205, .13, 1.49),
             (.226, .151, 1.55), (.249, .18, 1.56), (.269, .209, 1.49),
             (.356, .234, 1.30), (.382, .248, 1.12)]
    vertices, faces = [], []
    n = 32
    for i, (width, height, depth) in enumerate(rings):
        for j in range(n):
            angle = 2*pi*j/n
            vertices.append(point(.645+width*cos(angle), depth+.095*sin(angle),
                                  4.62+height*sin(angle)))
            if i:
                a = i*n+j
                b = i*n+(j+1)%n
                faces.append((a-n, a, b, b-n))
    faces.append(tuple(range(n)))
    build('Mouth lining', vertices, faces, 'Cavity', 'Skull')
    tongue = tube('Tongue', [point(.645, y, z) for y, z in
                  [(1.31, 4.54), (1.45, 4.508), (1.59, 4.498), (1.68, 4.49), (1.73, 4.484)]],
                  [.07, .126, .145, .114, .044], 'Gums', 'Jaw', 20)
    for vertex in tongue.data.vertices:
        vertex.co.z = 4.5 + (vertex.co.z-4.5)*.37 - .013*max(0, 1-abs(vertex.co.dot(left)-.645)/.04)


def lower_bite():
    for obj in list(scene.objects):
        if obj.users_collection[0].name[:2] != '06':
            continue
        name = obj.name.partition('.')[0]
        if name in ('Lower fang', 'Lower gum') or (name == 'Gum socket' and obj.vertex_groups.get('Jaw')):
            obj.hide_render = obj.hide_viewport = True

    # Both sides follow one gum line inside the iron guard.
    half = [
        (0, 1.858, 4.448, .147),
        (.094, 1.845, 4.445, .13),
        (.183, 1.822, 4.442, .139),
        (.265, 1.785, 4.448, .186),
        (.321, 1.713, 4.46, .13),
        (.355, 1.63, 4.477, .12),
        (.365, 1.546, 4.49, .113),
    ]
    arc = [(-x, y, z, h) for x, y, z, h in reversed(half[1:])] + half
    centers = [point(.645+x+max(0, -x-.265)*.57, y, z) for x, y, z, _ in arc]
    tube('Gingiva', centers, [.071]*len(arc), 'Gums', 'Jaw', 14)
    for p, (x, _, _, height) in zip(centers, arc):
        lean = -left*x*.058 - forward*.014
        tube('Incisor', [p, p+up*.061, p+up*height*.72+lean*.42, p+up*height+lean],
             [.03, .036, .025, .002], 'Tobacco ivory', 'Jaw', 12)


def bite():
    mouth()
    lower_bite()
    objects = list(scene.objects)
    for obj in objects:
        if obj.users_collection[0].name[:2] != '06':
            continue
        name = obj.name.split('.')[0]
        if name in ('Far fang', 'Far jaw') or (name == 'Gum socket' and int(obj.name.partition('.')[2] or 0) >= 18):
            obj.hide_render = obj.hide_viewport = True
        if name not in ('Jaw plate', 'Chin guard', 'Lip', 'Gore', 'Rivet', 'Upper fang', 'Lower fang', 'Gum socket'):
            continue
        if obj.hide_render:
            continue
        verts = [obj.matrix_world @ v.co for v in obj.data.vertices]
        center = sum(verts, V())/len(verts)
        if center.dot(left) > .54 or center.z > 4.93:
            continue
        clone = obj.copy()
        clone.data = obj.data.copy()
        parts.objects.link(clone)
        inv = clone.matrix_world.inverted()
        rim = .06 if name in ('Jaw plate','Chin guard','Lip','Rivet') else 0
        for v, p in zip(clone.data.vertices, verts):
            x = p.dot(left)
            v.co = inv @ (p+left*(1.29-2*x + rim)-up*(.14*(.65-x)))
        clone.data.flip_normals()
        clone.data.update()
    for obj in list(scene.objects):
        if obj.users_collection[0].name[:2] != '06' and obj not in parts.objects.values():
            continue
        if obj.type != 'MESH' or not obj.vertex_groups.get('Jaw') or obj.name.startswith(('Incisor', 'Gingiva', 'Tongue')):
            continue
        inv = obj.matrix_world.inverted()
        for v in obj.data.vertices:
            p = obj.matrix_world @ v.co
            t = max(0, min(1, (p.dot(forward)-1.38)/.58))
            v.co = inv @ (p + (up*.052-forward*.052)*t)
    row = [point(x,y,4.81+dz) for x,y,dz in [
        (.62,1.91,0),(.82,1.87,-.015),(1,1.77,.01),(1.04,1.59,.035),(.98,1.38,.05)]]
    tube('Gingiva',row,[.061,.078,.073,.078,.045],'Gums','Skull')
    tube('Masseter',[point(.88,1.18,4.87),point(.96,1.29,4.63),point(.96,1.49,4.44),
                     point(.83,1.74,4.31),point(.64,1.85,4.28)],
         [.1,.135,.12,.1,.085],red,'Jaw',16)
    tube('Chin wrap',[point(x,y,4.34) for x,y in [
        (.29,1.85),(.44,1.88),(.65,1.91),(.85,1.88),(1,1.85)]],
         [.052,.076,.081,.076,.052],iron,'Jaw',8)
    for x in (.47,.64,.81):
        rivet(point(x,1.975-abs(x-.64)*.21,4.29),forward,.025,'Jaw')


def wrap():
    shorts = scene.objects['Shorts']
    pivot = point(-.22,-.43,2.72)
    for v in shorts.data.vertices:
        p = shorts.matrix_world @ v.co
        w = min(1,max(0,(3.06-p.z)*2.1))
        v.co = shorts.matrix_world.inverted() @ (p+(pivot-p)*(.21*w)+up*.11*w)
    for i in range(-5,6):
        angle = i*.307
        length = [1.41,.94,1.15,.72,.95,.6][abs(i)] + sin(i*14)*.15
        def strip(u, t):
            a = angle + u*.195*(1-.08*t-.32*t**5) + .13*sin(i*8+t*3)*t
            radius = .699+.165*sin(t*pi*.8)+.065*cos(u*5+i)*sin(t*pi)+.08*t+.026*cos(i*4)
            z = 3.08-.135*sin(a)-.11*cos(a)-length*t + t**5*(.195*u*cos(i*3)+.063*sin(12*u+i)+.056*sin(26*u))
            return point(-.26+sin(a)*radius*1.14,-.43-cos(a)*radius,z)
        rows, cols = 16, 9
        verts = [strip(2*j/(cols-1)-1,k/(rows-1)) for k in range(rows) for j in range(cols)]
        faces = [(a,a+1,a+cols+1,a+cols) for a in range(len(verts)-cols) if (a+1)%cols]
        panel = build('Ragged tasset',verts,faces,'Cracked leather','Hips')
        panel.modifiers.new('Hide thickness','SOLIDIFY').thickness = .026
        normal = left*sin(angle)-forward*cos(angle)
        for u in (-.48,.48):
            rivet(strip(u,.14),normal,.035,'Hips')
        if abs(i) < 5:
            for t in (.26,.35):
                rivet(strip(-.17,t)+normal*.018,normal,.027,'Hips')
            tube('Iron stay',[strip(-.17,t)+normal*.018 for t in (.03,.19,.32,.49)],
                 [.06,.062,.047,.004],iron,'Hips',6)
        for u in (-.83,.77):
            tube('Frayed seam',[strip(u,t/12) for t in range(13)],
                 [.008]*12+[.002],'Worn seams','Hips',5)

def surface(obj):
    mesh = scene.objects[obj]
    return BVHTree.FromPolygons([mesh.matrix_world @ v.co for v in mesh.data.vertices],
                                [p.vertices[:] for p in mesh.data.polygons])


def anatomy():
    trunk = surface('Trunk')
    def back(x,z):
        x += (z-3.25)*.37-.23
        for shift in range(10):
            p = trunk.ray_cast(point(x,-3,z-.04*shift),forward)[0]
            if p is not None:
                break
        assert p is not None, (x,z)
        return p
    for i in range(6):
        path = []
        for j in range(10):
            t = j/9
            y = -.55 + .99*t
            z = 4.12+i*.092+.26*sin(t*pi)-t*.15
            p = trunk.ray_cast(point(2,y,z),-left)[0]
            if p is not None:
                path.append(p-left*.048)
        if len(path) >= 4:
            radii = [.01+.08*sin(pi*j/(len(path)-1)) for j in range(len(path))]
            tube('Shoulder fan',path,radii,red if i%2 else 'Exposed bundles','Spine')
            tube('Wet striation',[p+left*r*.92 for p,r in zip(path,radii)],
                 [r*.105 for r in radii],'Fascia','Spine',6)
    for i in range(4):
        path = []
        for j in range(11):
            a = -.63+j*.205
            z = 3.63+.136*i-.17*sin(a*2)
            v = point(cos(a),sin(a),0)
            p = trunk.ray_cast(point(0,-.22,z)+v*2,-v)[0]
            if p is not None:
                path.append(p)
        tube('Costal ridge',path,[.009+.06*sin(pi*j/10) for j in range(11)],red,'Spine')
    for side in (-1,1):
        for i in range(6):
            path = [back(side*x,z) for x,z in [
                (.08,3.44+i*.12),(.23,3.76+i*.11),(.37+i*.045,4.07+i*.095),
                (.5+i*.025,4.39+i*.05),(.44+i*.028,4.64+i*.043)]]
            tube('Scapular fan',path,[.014,.054,.084,.085,.014],
                 red if i%3 else 'Exposed bundles','Spine')
            tube('Fascicle',[p-forward*.068 for p in path[1:]], [.003,.01,.009,.002],
                 'Fascia','Spine',6)
        tube('Erector',[back(side*.114,3.4+j*.17) for j in range(10)],
             [.027,.06,.073,.085,.095,.105,.1,.09,.07,.02],red,'Spine')
    for i in range(8):
        z = 3.46+i*.166
        p = back(0,z)
        tube('Neural spine',[p+forward*.07,p-forward*.07,p-forward*.15+up*.035,p-forward*.21+up*.114],
             [.102,.095,.06,.009],'Oxidized flesh','Spine',7)
    for name,bone,side in [('Far arm','ArmR',1),('Far shin','ShinR',1),('Far leg','ThighR',1),
                           ('Near arm','ArmL',-1),('Near leg','ShinL',-1)]:
        mesh = scene.objects[name]
        axis = point(side,-.45,0).normalized()
        for i in range(5):
            verts = mesh.data.vertices
            n = mesh.data.polygons[-1].loop_total
            rings = [verts[k:k+n] for k in range(0,len(verts),n)]
            direction = axis*cos(i*.45)-forward*sin(i*.45)
            path = []
            anchors = []
            for ring in rings:
                anchor = max(ring, key=lambda v: direction.dot(mesh.matrix_world @ v.co))
                p = mesh.matrix_world @ anchor.co
                if name == 'Near leg' and p.z > 2.57:
                    continue
                if 'arm' in name and p.z < (3.16 if side==1 else 4.12):
                    continue
                path.append(p-direction.normalized()*.014)
                anchors.append(anchor)
            if len(path)<3:
                continue
            radii = [.009+.054*sin(pi*j/(len(path)-1)) for j in range(len(path))]
            strip = tube('Lateral tendon',path,radii,red if i%2 else 'Exposed bundles',bone)
            strip.vertex_groups.clear()
            for j, anchor in enumerate(anchors):
                for weight in anchor.groups:
                    key = mesh.vertex_groups[weight.group].name
                    group = strip.vertex_groups.get(key) or strip.vertex_groups.new(name=key)
                    group.add(list(range(j*10,j*10+10)),weight.weight,'REPLACE')
            strip.modifiers.new('Fibre smoothing','SUBSURF').render_levels = 2


bite()
wrap()
anatomy()
scene.name = 'Pit Razor | Forged'
for part in parts.objects:
    assert part.active_material and all(v.groups for v in part.data.vertices), part.name
    assert any(m.type == 'ARMATURE' and m.object == rig for m in part.modifiers), part.name
bpy.context.view_layer.update()
if '--save' in sys.argv:
    if target.exists():
        raise FileExistsError(target)
    bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
if '--draft' in sys.argv:
    import runpy
    runpy.run_path(str(root/'scripts/review_pit_razor.py'))
