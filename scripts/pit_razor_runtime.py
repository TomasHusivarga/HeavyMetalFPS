from pathlib import Path
from collections import defaultdict
import bpy
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
import runtime_mesh as runtime
import numpy as np
from mathutils import Vector, Matrix

root = Path(__file__).resolve().parents[1]
source = root/'outputs/pit-razor-forged/pit-razor-model.blend'
out = root/'outputs/pit-razor-runtime'
work = root/'outputs/disposable/razor-bake-v1'
scene = bpy.context.scene
assert Path.cwd() == root and Path(bpy.data.filepath).resolve() == source
assert scene.name == 'Pit Razor | Forged'
for path in (out,work):
    assert path.resolve().is_relative_to(root)
    path.mkdir(exist_ok=True,parents=True)
(work/'.keep').touch()
scene.frame_set(1)
rig = scene.objects['Pit Razor motion']
forward = Vector((.755,-.656,0)).normalized()
left = Vector((-forward.y,forward.x,0))
up = Vector((0,0,1))
origin = rig.pose.bones['Hips'].head+forward*.32-left*.22
origin.z = 0
scale = .35
transform = Matrix((left,-forward,up)).to_4x4()
transform = Matrix.Scale(scale,4) @ transform @ Matrix.Translation(-origin)
names = [bone.name for bone in rig.pose.bones]
pose = {b.name:(transform@b.head,transform@b.tail) for b in rig.pose.bones}
groups = defaultdict(list)
dg = bpy.context.evaluated_depsgraph_get()
materials = []
hair = []
total = 0
for ob in list(scene.objects):
    section = ob.users_collection[0].name[:2]
    if ob.hide_render or not section.isdigit() or section in ('08','11','12'):
        continue
    if ob.type not in ('MESH','CURVE'):
        continue
    obj = ob.evaluated_get(dg)
    mesh = obj.to_mesh()
    total += len(mesh.loop_triangles)
    if section == '07':
        hair.append(ob)
        obj.to_mesh_clear()
        continue
    mat = ob.active_material
    if mat not in materials:
        materials.append(mat)
    index = materials.index(mat)
    part = 'body'
    if section == '03':
        part = 'blade' if mat.name == 'Blade' else 'wear'
    elif section == '09':
        part = 'blood'
    elif section == '10':
        part = 'fabric'
    elif 'fang' in ob.name.lower() or mat.name == 'Tobacco ivory':
        part = 'teeth'
    elif section in ('06','13') and mat.name in ('Gums','Blackened steel','Scrubbed edge'):
        part = 'face'
    elif mat.name in ('Scrubbed edge','Fascia','Worn seams'):
        part = 'trim'
    elif mat.name == 'Charred skin':
        part = 'outline'
    elif mat.name in ('Oxidized flesh','Exposed bundles'):
        part = 'muscle'
    verts = np.empty((len(mesh.vertices),3),dtype='f')
    mesh.vertices.foreach_get('co',verts.ravel())
    world = np.array(obj.matrix_world)
    verts = verts @ world[:3,:3].T + world[:3,3] - np.array(origin)
    faces = np.empty((len(mesh.loop_triangles),3),dtype='i')
    mesh.loop_triangles.foreach_get('vertices',faces.ravel())
    mapping = {g.index:names.index(g.name) for g in ob.vertex_groups if g.name in names}
    weights = [[(mapping[g.group],g.weight) for g in v.groups if g.group in mapping and g.weight>.001]
               for v in mesh.vertices]
    groups[part].append((verts,faces,index,weights))
    obj.to_mesh_clear()
print('SOURCE',total,'triangles',len(materials),'materials',flush=True)

budgets = dict(outline=8500,body=4200,blade=1900,wear=3500,blood=3700,
               face=3400,teeth=2900,fabric=4600,trim=3200,muscle=15500)
body = runtime.reduce_mesh(groups,budgets,materials,names,'Pit Razor')
maps = runtime.bake(body,materials,work)
runtime.finish_material(body,maps,'Razor | tissue, hide and iron')
body.data.transform(transform @ Matrix.Translation(origin))
body.data.update()
verts,faces,colors = [],[],[]
for ob in hair:
    thick = ob.name.startswith('Undercoat')
    step = 1 if thick else 4
    for i,curve in enumerate(list(ob.data.splines)[::step]):
        samples = 21 if thick else 14
        idx = np.linspace(0,len(curve.points)-1,samples).round().astype(int)
        path = [transform @ ob.matrix_world @ curve.points[j].co.xyz for j in idx]
        start = len(verts)
        sides = 5 if thick else 2
        tint = (.006 if thick else .023 if ob.active_material.name=='Warm strands' else .009)
        tint *= .7+.65*((i*17)%47)/46
        side = Vector((np.cos(i),np.sin(i),.3))
        for j,p in enumerate(path):
            direction = (path[min(j+1,samples-1)]-path[max(0,j-1)]).normalized()
            side = (side-direction*side.dot(direction)).normalized()
            radius = ob.data.bevel_depth*curve.points[idx[j]].radius*scale*(1.29 if thick else 2.45)
            for k in range(sides):
                v = Matrix.Rotation(k*2*np.pi/sides,3,direction)@side
                verts.append(p+radius*v)
                light = (.4+.6*np.sin((j+.2)*np.pi/samples))*tint
                colors.append((light,light*.77,light*.68,1))
                if j and (thick or k==0):
                    a = start+j*sides+k
                    b = start+j*sides+(k+1)%sides
                    faces.append((a-sides,b-sides,b,a))
mane = runtime.create('Mane',verts,faces)
runtime.bind(mane,[[(names.index('Mane'),1)]]*len(verts),names)
runtime.activate(mane)
bpy.ops.object.shade_smooth()
color = mane.data.color_attributes.new(name='Strands',type='FLOAT_COLOR',domain='POINT')
color.data.foreach_set('color',np.array(colors,dtype='f').ravel())
hairmat,nodes,wire,bs = runtime.principled('Razor | mane')
vertex = nodes.new('ShaderNodeVertexColor')
vertex.layer_name = 'Strands'
wire(vertex.outputs['Color'],bs.inputs['Base Color'])
bs.inputs['Roughness'].default_value = .69
mane.data.materials.append(hairmat)

parents = dict(Spine='Hips',Skull='Spine',Jaw='Skull',Mane='Skull',Tie='Skull',Hide='Hips')
for suffix in ('L','R'):
    for child,parent in [('Thigh','Hips'),('Shin','Thigh'+suffix),('Foot','Shin'+suffix),
                         ('Arm','Spine'),('Blade','Arm'+suffix)]:
        parents[child+suffix] = parent
runtime.export_skin(out/'Pit-Razor.glb','Pit Razor skeleton',(body,mane),pose,parents)
