import math
import random
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector as V

root = Path(__file__).resolve().parents[1]
folder = root / 'assets/bosses/black-mass-unbound'
scene = bpy.context.scene
assert Path.cwd() == root and Path(bpy.data.filepath) == folder / 'black-mass-blood.blend'
assert scene.name == 'Black Mass Unbound' and scene['role'] == 'BOSSFIGHT'
draft = '--draft' in sys.argv
output = root / ('outputs/disposable/boss-scars' if draft else 'outputs/black-mass/scars')
target = (output if draft else folder) / 'black-mass-scarred.blend'
if not draft and target.exists():
    raise FileExistsError(target)
output.mkdir(exist_ok=True, parents=True)
rng = random.Random(116)
damage = bpy.data.collections.new('Battle damage')
scene.collection.children.link(damage)
iron = bpy.data.materials['Mass | Iron']
metal = bpy.data.materials['Mass | Trim']
raw = bpy.data.materials['Mass | Fresh blood']
tissue = bpy.data.materials['Mass | Tissue']
char = bpy.data.materials['Obsidian']
bright = bpy.data.materials.new('Fresh fracture')
bright.use_nodes = True
bs = bright.node_tree.nodes.get('Principled BSDF')
bs.inputs['Base Color'].default_value = (.35,.287,.232,1)
bs.inputs['Metallic'].default_value = .72
bs.inputs['Roughness'].default_value = .34


def build(name, points, faces, mat):
    data = bpy.data.meshes.new(name)
    data.from_pydata(points,[],faces)
    assert not data.validate()
    bm = bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(data)
    bm.free()
    data.update()
    data.materials.append(mat)
    obj = bpy.data.objects.new(name,data)
    damage.objects.link(obj)
    return obj


def rod(name, points, radii, mat, sides=9):
    points = list(map(V,points))
    verts,faces = [],[]
    u = V((1,0,0))
    for k,p in enumerate(points):
        d = (points[min(k+1,len(points)-1)]-points[max(0,k-1)]).normalized()
        if abs(u.dot(d))>.97:
            u = d.orthogonal()
        u = (u-d*d.dot(u)).normalized()
        v = d.cross(u)
        for j in range(sides):
            a = math.tau*j/sides
            verts.append(p+radii[k]*(u*math.cos(a)+v*math.sin(a)))
            if k:
                i = k*sides+j
                nxt = k*sides+(j+1)%sides
                faces.append((i-sides,nxt-sides,nxt,i))
    faces.extend((tuple(reversed(range(sides))),tuple(range(len(verts)-sides,len(verts)))))
    return build(name,verts,faces,mat)


def cut(obj, cutter):
    if bright.name not in obj.data.materials:
        obj.data.materials.append(bright)
    mod = obj.modifiers.new('Fracture','BOOLEAN')
    mod.operation = 'DIFFERENCE'
    mod.solver = 'EXACT'
    mod.material_mode = 'TRANSFER'
    mod.object = cutter
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    assert len(obj.data.polygons) and not obj.data.validate()
    data = cutter.data
    bpy.data.objects.remove(cutter,do_unlink=True)
    bpy.data.meshes.remove(data)


def chip(x,z,depth,span):
    poly = [(-7.65,z+span*1.35),(x,z+span),(x+depth*.39,z+span*.49),
            (x+depth,z+span*.29),(x+depth*.66,z-span*.18),(x+depth*.72,z-span*.55),
            (x,z-span),(-7.65,z-span*1.28)]
    n = len(poly)
    for material in ('Honed steel','Burnished rims'):
        tool = build('Edge break',[(a,y,b) for y in (-8.4,-6.8) for a,b in poly],
                     [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
                     +[tuple(range(n)),tuple(range(n,2*n))],bright)
        cut(scene.objects['Reaper R '+material],tool)


chip(-7.19,2.77,.426,.205)
chip(-7.16,2.36,.254,.096)
chip(-6.89,1.52,.328,.14)
bpy.context.view_layer.update()


def project(objects,origin,direction):
    hits = []
    for obj in objects:
        hit,p,_,_ = obj.ray_cast(origin,direction)
        if hit:
            hits.append(p)
    if not hits:
        raise ValueError(origin)
    return min(hits,key=lambda p:(p-V(origin)).length)


def slash(objects,start,end,width,name,staples=False):
    a,b = V(start),V(end)
    d = (b-a).normalized()
    across = V((-d.z,0,d.x))
    front = V((0,-1,0))

    def skin(p):
        return project(objects,(p.x,-10,p.z),-front)

    samples = 27
    path = []
    for i in range(samples):
        t = i/(samples-1)
        p = a.lerp(b,t)+across*width*(rng.uniform(-.28,.28)+(.87*math.sin(13*t) if not staples else 0))
        w = width*math.sin(math.pi*t)**.54*rng.uniform(.72,1.18)+.002
        path.append((skin(p),w))
    rod(name,[p+front*.016 for p,w in path],[w for p,w in path],char)
    for sign in (-1,1):
        edge = [skin(p+across*w*.87*sign)+front*(.01+w*.42) for p,w in path]
        rod(name+' lip',edge,[w*.49 for p,w in path],raw if staples else metal)
    if staples:
        for i in (5,10,16,22):
            p,w = path[i]
            offset = across*(w+.084)+d*rng.uniform(-.078,.078)
            l,r = skin(p-offset),skin(p+offset)
            y = min(l.y,r.y,p.y)-w-.069
            rod('Bent staple',[l-front*.082,(l.x,y+.042,l.z),(l.x+.02,y,l.z-.018),
                               (r.x,y,r.z),(r.x,y+.058,r.z),r-front*.066],
                [.029,.038,.042,.042,.038,.031],bright,7)
            for root_point in (l,r):
                rod('Puncture',[root_point-front*.04,root_point+front*.022],[.075,.055],raw)


shoulder = [o for o in bpy.data.collections['Shoulder'].objects
            if o.name in ('Shoulder L Marrow','Shoulder L Flayed sinew')]
slash(shoulder,(2.01,0,6.18),(3.22,0,4.76),.111,'Torn deltoid',True)
face = [scene.objects[n] for n in ('Skull R Ossified mask','Maw L Ossified mask')]
slash(face,(-.31,0,6.46),(-.58,0,6.01),.033,'Split brow')
slash(face,(-.686,0,5.72),(-.84,0,5.45),.032,'Split cheek')


def impact(p,axis,r,spike=None):
    axis = V(axis).normalized()
    p = V(p)
    u = axis.orthogonal().normalized()
    v = axis.cross(u)
    rings = []
    n = 15
    for radius,depth in [(1.4,-.14),(1.05,.34),(.68,.24),(.48,.04)]:
        loop = []
        for j in range(n):
            angle = math.tau*j/n
            vector = u*math.cos(angle)+v*math.sin(angle)
            loop.append(p+r*(radius*vector*rng.uniform(.81,1.17)+axis*depth*rng.uniform(.5,1.65)))
        rings.append(loop)
    for a,b,mat in zip(rings,rings[1:],(metal,bright,char)):
        build('Mushroomed metal',a+b,[(j,(j+1)%n,n+(j+1)%n,n+j) for j in range(n)],mat)
    rod('Impact recess',[p-axis*r*.42,p+axis*r*.063],[r*.76,r*.58],char)
    if spike:
        tip = p+V(spike)*.84
        along = V(spike).normalized()
        rod('Buried nail',[p-along*.16,p,p+V(spike)*.39,tip],[.047,.063,.059,.054],iron,8)
        rod('Coagulated blood',[p,p+V(spike)*.14,p+V(spike)*.28],[.089,.069,.059],raw)
        rod('Hammered head',[tip-along*.04,tip,tip+along*.049],[.096,.132,.11],metal,8)


plate = scene.objects['Reliquary L Forged iron']
for y,z,r in [(-1.32,5.34,.116),(-1.21,5.02,.079),(-1.47,5.21,.049),
              (-.39,5.23,.091),(-.56,4.92,.057),(-.51,5.45,.048)]:
    p = project([plate],(6,y,z),(-1,0,0))
    cut(plate,rod('Breach',[p+V((.3,0,0)),p-V((.7,0,0))],[r*.71,r*.5],bright))
    impact(p,(1,0,.085),r)
    for i in range(3):
        angle = rng.uniform(0,math.tau)
        direction = V((-.085*math.sin(angle),math.cos(angle),math.sin(angle)))
        start = p+V((.009,0,0))
        rod('Stress fracture',[start+direction*r,start+direction*r*1.52+V((0,.027,0)),
                               start+direction*r*rng.uniform(1.7,2.4)],[.016,.01,.001],char,5)
back = scene.objects['Trunk L Forged iron']
for x,z,axis in [(.41,4.58,(.42,.78,.49)),(.81,4.89,(.24,.71,.64)),(-.47,3.98,None)]:
    impact(project([back],(x,10,z),(0,-1,0)),(0,1,.43),.14,axis)
arm = scene.objects['Reaper L Forged iron']
for x,z,axis in [(5.69,4.88,(.42,-.8,.56)),(5.96,4.47,None),(5.8,4.62,None)]:
    impact(project([arm],(x,-10,z),(0,1,0)),(0,-1,.3),.12 if axis else .072,axis)

scene.frame_set(1)
scene.render.filepath = '//../../../outputs/black-mass/scars/front.png'
bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
if draft:
    scene.cycles.samples = 5
    scene.render.resolution_percentage = 65
    for name in ('Front','Profile','Portrait','Rear'):
        scene.camera = scene.objects[name]
        scene.render.filepath = str(output / (name.lower()+'.png'))
        bpy.ops.render.render(write_still=True)
