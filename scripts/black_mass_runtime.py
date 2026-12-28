from collections import defaultdict
from pathlib import Path
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0,str(Path(__file__).resolve().parent))
import runtime_mesh as runtime

root = Path(__file__).resolve().parents[1]
source = root/'assets/bosses/black-mass-unbound/black-mass-crucible.blend'
out = root/'outputs/black-mass-runtime'
hd = '--hd' in sys.argv
work = root/'outputs/disposable/black-mass-bake-v1'
if hd:
    out = root/'outputs/black-mass-hd'
    work = root/'outputs/disposable/black-mass-hd'
scene = bpy.context.scene
assert Path.cwd() == root and Path(bpy.data.filepath).resolve() == source
assert scene.name == '01 | Cold steel' and scene['role'] == 'BOSSFIGHT'
for path in (out,work):
    assert path.resolve().is_relative_to(root)
    path.mkdir(exist_ok=True,parents=True)
(work/'.keep').touch()
scene.frame_set(1)
scale = .5
pose,parents = {},{}


def bone(name,head,tail,parent=None):
    pose[name] = (Vector(head)*scale,Vector(tail)*scale)
    if parent:
        parents[name] = parent


bone('Hips',(0,3.35,4),(0,1.3,4))
bone('Spine',(0,1.3,4),(0,-3.15,5.3),'Hips')
bone('Skull',(0,-3.15,5.3),(0,-5.43,5.72),'Spine')
bone('Jaw',(0,-4,5.12),(0,-4.88,3.68),'Skull')
for sign,side in [(1,'L'),(-1,'R')]:
    elbow = (sign*4.47,-3.86,2.88)
    bone('Reaper'+side,(sign*1.76,-2,4.01),elbow,'Spine')
    bone('Scythe'+side,elbow,(sign*6.38,-7.42,3.51),'Reaper'+side)
    for name,pivot,knee,ankle in [
        ('Front',(2,-.63,5),(3.1,.13,2.65),(3.18,-1.47,.75)),
        ('Rear',(1.25,3.45,4.34),(1.83,2.88,2.57),(1.62,4.85,.75))]:
        a,b,c = [(x*sign,y,z) for x,y,z in (pivot,knee,ankle)]
        bone(name+'Upper'+side,a,b,'Spine' if name=='Front' else 'Hips')
        bone(name+'Lower'+side,b,c,name+'Upper'+side)
        bone(name+'Foot'+side,c,(c[0],c[1]-.76,.25),name+'Lower'+side)

names = list(pose)
fixed = {name:[(i,1.)] for i,name in enumerate(names)}


def mix(a,b,t):
    if t<=0:
        return fixed[a]
    if t>=1:
        return fixed[b]
    t = t*t*(3-2*t)
    return [(names.index(a),1-t),(names.index(b),t)]


def skin(name,group,center,vertices):
    x,y,z = center
    side = 'L' if x>0 else 'R'
    if name.startswith(('Foreleg','Hind leg')):
        kind = 'Front' if name.startswith('Foreleg') else 'Rear'
        thigh,shin,foot = [kind+key+side for key in ('Upper','Lower','Foot')]
        if group=='Talons':
            return [fixed[foot]]*len(vertices)
        parent = parents[thigh]
        def leg(h):
            if h<1.6:
                return mix(foot,shin,(h-.8)/.76)
            if h<3.42:
                return mix(shin,thigh,(h-2.27)/.93)
            return mix(thigh,parent,(h-3.42)/1.23)
        return [leg(v) for v in vertices[:,2]]
    if name.startswith('Reaper'):
        return [mix('Reaper'+side,'Scythe'+side,(-d-3.85)/1.32) for d in vertices[:,1]]
    if name.startswith('Trunk'):
        return [mix('Spine','Hips',(d-.1)/3.3) for d in vertices[:,1]]
    if name=='Fused cranial shield' or name.startswith('Gum web'):
        return [mix('Skull','Jaw',(5.15-h)/.96) for h in vertices[:,2]]
    if name.endswith(' Fang'):
        return [fixed['Jaw' if i>=80 and (i-80)%120 in range(40,80) else 'Skull']
                for i in range(len(vertices))]
    part = 'Spine'
    if name.startswith(('Lower gum','Tongue','Maw L Forged','Jaw runoff')):
        part = 'Jaw'
    elif group in ('Skull','Maw'):
        part = 'Skull'
    elif group.startswith(('Battle','Blood')):
        if abs(x)>4.8 and y<-5:
            part = 'Scythe'+side
        elif y<-3.7:
            part = 'Skull'
        elif y>3.5:
            part = 'Hips'
    return [fixed[part]]*len(vertices)


groups = defaultdict(list)
dg = bpy.context.evaluated_depsgraph_get()
materials = []
total = 0
for ob in list(scene.objects):
    section = ob.users_collection[0].name
    if ob.hide_render or ob.type not in ('MESH','CURVE') or section=='Studio':
        continue
    obj = ob.evaluated_get(dg)
    mesh = obj.to_mesh()
    total += len(mesh.loop_triangles)
    if ob.name.startswith('Falling bead'):
        obj.to_mesh_clear()
        continue
    indices = []
    for mat in mesh.materials:
        if mat not in materials:
            materials.append(mat)
        indices.append(materials.index(mat))
    slots = np.empty(len(mesh.loop_triangles),dtype='i')
    mesh.loop_triangles.foreach_get('material_index',slots)
    slots = np.array(indices)[slots]
    verts = np.empty((len(mesh.vertices),3),dtype='f')
    mesh.vertices.foreach_get('co',verts.ravel())
    world = np.array(obj.matrix_world)
    verts = verts @ world[:3,:3].T + world[:3,3]
    faces = np.empty((len(mesh.loop_triangles),3),dtype='i')
    mesh.loop_triangles.foreach_get('vertices',faces.ravel())
    if section.startswith('Fascia'):
        # Keep complete strands. Edge collapse can bridge a bend with a flat triangle.
        strands = verts.reshape(-1,19,6,3)
        verts = strands[::2,::3,::2].reshape(-1,3)
        slots = np.repeat(slots.reshape(-1,18*6*2)[::2,0],6*3*2)
        ring = np.arange(len(verts)).reshape(-1,7,3)
        nxt = np.roll(ring,-1,axis=2)
        quads = np.stack((ring[:,:-1],nxt[:,:-1],nxt[:,1:],ring[:,1:]),axis=-1)
        faces = quads.reshape(-1,4)[:,[[0,1,2],[0,2,3]]].reshape(-1,3)
    weights = skin(ob.name,section,verts.mean(axis=0),verts)
    attrs = {}
    for key in ('Strand','Bundle','Rest'):
        if mesh.attributes.get(key):
            attrs[key] = np.empty((len(verts),3),dtype='f')
            mesh.attributes[key].data.foreach_get('vector',attrs[key].ravel())
    if section in ('Chains','Shroud'):
        side = 0 if ' L ' in ob.name else 1
        ids = np.arange(len(verts))
        if section=='Chains':
            assert len(verts)==74*136
            ids = 1+side*74+ids//136
        else:
            assert len(verts)==5*30*7
            ids = 149+side*1050+ids
        attrs['Attachment'] = np.column_stack((ids,np.zeros((len(ids),2))))
    part = section.split(' |')[0]
    if ob.name=='Fused cranial shield':
        part = 'Mask'
    elif ob.name.endswith(' Fang') or ob.active_material.name in ('Pupil','Smoldering iris','Banked coals'):
        part = 'Focus'
    elif section=='Reaper' and ob.name.endswith('Honed steel'):
        part = 'Edge'
    groups[part].append((verts,faces,slots,weights,attrs))
    obj.to_mesh_clear()
print('SOURCE',total,'triangles',len(materials),'materials',flush=True)
budgets = {'Trunk':6600,'Mask':17400,'Maw':1800,'Skull':3700,'Sternum':500,
           'Rib cage':2200,'Mane':7000,'Shoulder':6000,'Foreleg':4800,'Hind leg':4600,
           'Reaper':9900,'Reliquary':5900,'Fascia':26000,'Talons':6300,'Cathedral halo':7800,
           'Chains':15500,'Shroud':3500,'Blood':4100,'Battle damage':3000,'Focus':6200,'Edge':1050}
scene = bpy.data.scenes.new('Black Mass export')
bpy.context.window.scene = scene
scene.render.threads_mode = 'FIXED'
scene.render.threads = 10
body = runtime.reduce_mesh(groups,budgets,materials,names,'Black Mass',
                           {'Mask':5,'Focus':2.7,'Maw':2,'Skull':2,'Fascia':.75} if hd else None)
groups.clear()
maps = runtime.bake(body,materials,work,emission=True,hd=hd)
runtime.finish_material(body,maps,'Crucible')
for v in body.data.vertices:
    v.co *= scale


def separate(label,lo,hi):
    obj = body.copy()
    obj.data = body.data.copy()
    obj.name = obj.data.name = label
    scene.collection.objects.link(obj)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    ids = bm.verts.layers.float_vector['Attachment']
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if not lo<=round(v[ids].x)<=hi],context='VERTS')
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    bm.to_mesh(obj.data)
    bm.free()
    mesh = obj.data
    if lo:
        lookup = mesh.uv_layers.new(name='Attachment ID',do_init=False)
        index = mesh.attributes['Attachment'].data
        for loop in mesh.loops:
            lookup.data[loop.index].uv = (round(index[loop.vertex_index].vector.x)/4096,.5)
        mesh.uv_layers.active_index = 0
    mesh.update()
    return obj


objects = [separate('Carapace',0,0),separate('Chains',1,148),separate('Shroud',149,2248)]
runtime.export_skin(out/'Black-Mass.glb','Black Mass skeleton',objects,pose,parents)
