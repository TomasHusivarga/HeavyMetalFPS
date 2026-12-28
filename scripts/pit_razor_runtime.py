from pathlib import Path
from collections import defaultdict
from math import radians
import bpy
import bmesh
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


def activate(obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def create(name,verts,faces):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    obj = bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    return obj


def bind(obj,weights):
    bins = defaultdict(list)
    for i,row in enumerate(weights):
        if not row:
            raise ValueError(f'Unbound {obj.name} vertex {i}')
        for bone,value in row:
            bins[bone,round(value,3)].append(i)
    for key in names:
        obj.vertex_groups.new(name=key)
    for (bone,value),indices in bins.items():
        obj.vertex_groups[bone].add(indices,value,'REPLACE')


budgets = dict(outline=8500,body=4200,blade=1900,wear=3500,blood=3700,
               face=3400,teeth=2900,fabric=4600,trim=3200,muscle=15500)
pieces = []
for name,rows in groups.items():
    vertices,triangles,slots,weights = [],[],[],[]
    for verts,faces,slot,row in rows:
        triangles.extend((faces+len(vertices)).tolist())
        vertices.extend(verts.tolist())
        slots.extend([slot]*len(faces))
        weights.extend(row)
    obj = create(name,vertices,triangles)
    for mat in materials:
        obj.data.materials.append(mat)
    obj.data.polygons.foreach_set('material_index',np.array(slots,dtype='i'))
    bind(obj,weights)
    activate(obj)
    dec = obj.modifiers.new('Reduction','DECIMATE')
    dec.ratio = min(1,budgets[name]/len(triangles))
    dec.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=dec.name)
    print('REDUCE',name,len(triangles),len(obj.data.polygons),flush=True)
    pieces.append(obj)

for obj in pieces:
    obj.select_set(True)
bpy.ops.object.join()
body = bpy.context.object
body.name = body.data.name = 'Pit Razor'
mesh = body.data
mesh.validate()
bm = bmesh.new()
bm.from_mesh(mesh)
bmesh.ops.dissolve_degenerate(bm,edges=list(bm.edges),dist=.00005)
bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.calc_area()<1e-8],context='FACES')
bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS')
bm.to_mesh(mesh)
bm.free()
mesh.update()
assert not mesh.validate()
bpy.ops.object.shade_smooth_by_angle(angle=radians(55))
bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL',limit=4)
bpy.ops.object.vertex_group_normalize_all(lock_active=False)
print('UNWRAP',len(body.data.polygons),flush=True)
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=radians(70),island_margin=.00061,margin_method='FRACTION',rotate_method='AXIS_ALIGNED_Y')
bpy.ops.object.mode_set(mode='OBJECT')
print('ATLAS',body.data.uv_layers.active.name,flush=True)

for obj in scene.objects:
    if obj != body:
        obj.hide_render = True
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 2
scene.render.bake.margin = 3
scene.render.bake.margin_type = 'EXTEND'
scene.render.bake.use_selected_to_active = False
scene.render.bake.target = 'IMAGE_TEXTURES'
scene.render.bake.use_clear = True
maps = {}
for key in ('Normal','Color','Surface'):
    size = 3072 if key == 'Color' else 2048
    path = work/(key+'.png')
    img = bpy.data.images.new(key,size,size,alpha=False)
    img.file_format = 'PNG'
    img.filepath_raw = str(path)
    if key != 'Color':
        img.colorspace_settings.name = 'Non-Color'
    for mat in materials:
        tree = mat.node_tree
        nodes = tree.nodes
        wire = tree.links.new
        shader = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
        output = next(n for n in nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output)
        if key != 'Normal':
            emit = nodes.new('ShaderNodeEmission')
            wire(emit.outputs[0],output.inputs['Surface'])
            if key == 'Color':
                socket = shader.inputs['Base Color']
                ao = nodes.new('ShaderNodeAmbientOcclusion')
                ao.inputs['Distance'].default_value = .46
                ao.samples = 12
                product = nodes.new('ShaderNodeMixRGB')
                product.blend_type = 'MULTIPLY'
                product.inputs[0].default_value = .74
                if socket.is_linked:
                    wire(socket.links[0].from_socket,product.inputs[1])
                else:
                    product.inputs[1].default_value = socket.default_value
                wire(ao.outputs[0],product.inputs[2])
                wire(product.outputs[0],emit.inputs[0])
            else:
                channels = nodes.new('ShaderNodeCombineColor')
                wire(channels.outputs[0],emit.inputs[0])
                ao = nodes.new('ShaderNodeAmbientOcclusion')
                ao.inputs['Distance'].default_value = .52
                ao.samples = 12
                wire(ao.outputs['AO'],channels.inputs[0])
                for i,channel in enumerate(('Roughness','Metallic'),1):
                    socket = shader.inputs[channel]
                    if socket.is_linked:
                        wire(socket.links[0].from_socket,channels.inputs[i])
                    else:
                        channels.inputs[i].default_value = socket.default_value
        image_node = nodes.new('ShaderNodeTexImage')
        image_node.image = img
        nodes.active = image_node
    print('BAKE',key,flush=True)
    bpy.ops.object.bake(type='NORMAL' if key=='Normal' else 'EMIT')
    img.save()
    maps[key] = img
    print('SAVED',key,flush=True)

def principled(label):
    mat = bpy.data.materials.new(label)
    mat.use_nodes = True
    tree = mat.node_tree
    return mat,tree.nodes,tree.links.new,tree.nodes['Principled BSDF']


mat,nodes,wire,bs = principled('Razor | tissue, hide and iron')
textures = {}
for key,img in maps.items():
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = img
    textures[key] = tex.outputs[0]
wire(textures['Color'],bs.inputs['Base Color'])
normal = nodes.new('ShaderNodeNormalMap')
normal.inputs['Strength'].default_value = .24
wire(textures['Normal'],normal.inputs['Color'])
wire(normal.outputs[0],bs.inputs['Normal'])
split = nodes.new('ShaderNodeSeparateColor')
wire(textures['Surface'],split.inputs[0])
wire(split.outputs[1],bs.inputs['Roughness'])
wire(split.outputs[2],bs.inputs['Metallic'])
settings = bpy.data.node_groups.new('glTF Material Output','ShaderNodeTree')
settings.interface.new_socket(name='Occlusion',in_out='INPUT',socket_type='NodeSocketFloat')
gltf = nodes.new('ShaderNodeGroup')
gltf.node_tree = settings
wire(split.outputs[0],gltf.inputs['Occlusion'])
body.data.materials.clear()
body.data.materials.append(mat)
for image in maps.values():
    image.pack()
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
mane = create('Mane',verts,faces)
bind(mane,[[(names.index('Mane'),1)]]*len(verts))
activate(mane)
bpy.ops.object.shade_smooth()
color = mane.data.color_attributes.new(name='Strands',type='FLOAT_COLOR',domain='POINT')
color.data.foreach_set('color',np.array(colors,dtype='f').ravel())
hairmat,nodes,wire,bs = principled('Razor | mane')
vertex = nodes.new('ShaderNodeVertexColor')
vertex.layer_name = 'Strands'
wire(vertex.outputs['Color'],bs.inputs['Base Color'])
bs.inputs['Roughness'].default_value = .69
mane.data.materials.append(hairmat)

arm = bpy.data.armatures.new('Pit Razor skeleton')
skeleton = bpy.data.objects.new('Pit Razor skeleton',arm)
scene.collection.objects.link(skeleton)
activate(skeleton)
bpy.ops.object.mode_set(mode='EDIT')
parents = dict(Spine='Hips',Skull='Spine',Jaw='Skull',Mane='Skull',Tie='Skull',Hide='Hips')
for suffix in ('L','R'):
    for child,parent in [('Thigh','Hips'),('Shin','Thigh'+suffix),('Foot','Shin'+suffix),
                         ('Arm','Spine'),('Blade','Arm'+suffix)]:
        parents[child+suffix] = parent
for name,(head,tail) in pose.items():
    bone = arm.edit_bones.new(name)
    bone.head,bone.tail = head,tail
for child,parent in parents.items():
    arm.edit_bones[child].parent = arm.edit_bones[parent]
bpy.ops.object.mode_set(mode='OBJECT')
assert len(arm.bones)==17 and sum(not b.parent for b in arm.bones)==1
for obj in (body,mane):
    obj.parent = skeleton
    obj.modifiers.new('Skin','ARMATURE').object = skeleton
    obj.select_set(True)
    assert all(1<=len(v.groups)<=4 for v in obj.data.vertices)
    print('EXPORT',obj.name,len(obj.data.vertices),len(obj.data.loop_triangles),flush=True)
bpy.context.view_layer.update()
bpy.ops.export_scene.gltf(filepath=str(out/'Pit-Razor.glb'),export_format='GLB',use_selection=True,
                          export_animations=False,export_tangents=True,export_yup=True,
                          export_materials='EXPORT',export_skins=True,export_apply=False,export_armature_object_remove=True)

def finish_export(path):
    import json
    import struct

    data = path.read_bytes()
    size = struct.unpack_from('<I',data,12)[0]
    doc = json.loads(data[20:20+size])
    binary = bytearray(data[28+size:])
    nodes = doc['nodes']
    roots = doc['scenes'][0]['nodes']
    # Blender may retain an identity armature wrapper when the source has several roots.
    if len(roots) == 1:
        wrapper = nodes[roots[0]]
        assert set(wrapper) == {'name','children'} and roots[0] == len(nodes)-1
        roots[:] = wrapper['children']
        nodes.pop()

    def attribute(index, width):
        accessor = doc['accessors'][index]
        view = doc['bufferViews'][accessor['bufferView']]
        assert accessor['componentType']==5126 and 'byteStride' not in view
        offset = view.get('byteOffset',0)+accessor.get('byteOffset',0)
        return np.frombuffer(binary,dtype='<f4',count=accessor['count']*width,
                             offset=offset).reshape(-1,width)

    for mesh in doc['meshes']:
        for primitive in mesh['primitives']:
            attrs = primitive['attributes']
            if 'TANGENT' not in attrs:
                continue
            normals = attribute(attrs['NORMAL'],3)
            tangents = attribute(attrs['TANGENT'],4)
            # Tiny collapsed flecks can have a zero UV derivative. Supply an orthogonal tangent.
            invalid = np.where(np.linalg.norm(tangents[:,:3],axis=1)<.001)[0]
            for i in invalid:
                tangents[i,:3] = Vector(normals[i]).orthogonal().normalized()
            print('Fallback tangents',len(invalid))
    header = json.dumps(doc,separators=(',',':')).encode('utf-8')
    header += b' '*(-len(header)%4)
    length = 28+len(header)+len(binary)
    path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,length,len(header),b'JSON')+header+
                     struct.pack('<I4s',len(binary),b'BIN\x00')+binary)


finish_export(out/'Pit-Razor.glb')
