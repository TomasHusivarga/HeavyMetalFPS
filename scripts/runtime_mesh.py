from collections import defaultdict
from math import radians
import bpy
import bmesh
import numpy as np
from mathutils import Vector

def activate(obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def create(name,verts,faces):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    obj = bpy.data.objects.new(name,mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def bind(obj,weights,names):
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


def reduce_mesh(groups,budgets,materials,names,label,detail=None):
    pieces = []
    for name,rows in groups.items():
        vertices,triangles,slots,weights = [],[],[],[]
        for verts,faces,slot,row,*_ in rows:
            triangles.extend((faces+len(vertices)).tolist())
            vertices.extend(verts.tolist())
            slots.extend([slot]*len(faces) if isinstance(slot,int) else slot)
            weights.extend(row)
        obj = create(name,vertices,triangles)
        if detail:
            density = obj.data.attributes.new('Density','FLOAT','POINT')
            density.data.foreach_set('value',np.full(len(vertices),detail.get(name,1.),dtype='f'))
        channels = set().union(*(row[4] for row in rows if len(row)>4))
        for key in sorted(channels):
            attr = obj.data.attributes.new(key,'FLOAT_VECTOR','POINT')
            values = np.zeros((len(vertices),3),dtype='f')
            offset = 0
            for row in rows:
                count = len(row[0])
                if len(row)>4 and key in row[4]:
                    values[offset:offset+count] = row[4][key]
                offset += count
            attr.data.foreach_set('vector',values.ravel())
        for mat in materials:
            obj.data.materials.append(mat)
        obj.data.polygons.foreach_set('material_index',np.array(slots,dtype='i'))
        bind(obj,weights,names)
        activate(obj)
        if len(triangles) <= budgets[name]:
            pieces.append(obj)
            continue
        dec = obj.modifiers.new('Reduction','DECIMATE')
        dec.ratio = min(1,budgets[name]/len(triangles))
        dec.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=dec.name)
        print('REDUCE',name,len(triangles),len(obj.data.polygons),flush=True)
        pieces.append(obj)

    for obj in pieces:
        obj.select_set(True)
    print('JOIN',len(pieces),flush=True)
    bpy.ops.object.join()
    print('CLEAN',flush=True)
    body = bpy.context.object
    body.name = body.data.name = label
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
    if detail:
        coords = np.empty((len(mesh.vertices),3),dtype='f')
        mesh.vertices.foreach_get('co',coords.ravel())
        density = np.empty(len(coords),dtype='f')
        mesh.attributes['Density'].data.foreach_get('value',density)
        mesh.vertices.foreach_set('co',(coords*density[:,None]).ravel())
        mesh.update()
    print('UNWRAP',len(body.data.polygons),flush=True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=radians(70),island_margin=.00027 if detail else .00061,margin_method='FRACTION',rotate_method='AXIS_ALIGNED_Y')
    bpy.ops.object.mode_set(mode='OBJECT')
    if detail:
        mesh.vertices.foreach_set('co',coords.ravel())
        mesh.update()
    print('ATLAS',body.data.uv_layers.active.name,flush=True)
    return body


def bake(body,materials,work,emission=False,hd=False):
    scene = bpy.context.scene
    for obj in scene.objects:
        if obj != body:
            obj.hide_render = True
    scene.render.engine = 'CYCLES'
    scene.render.use_compositing = False
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 2
    scene.render.bake.margin = 3
    scene.render.bake.margin_type = 'EXTEND'
    scene.render.bake.use_selected_to_active = False
    scene.render.bake.target = 'IMAGE_TEXTURES'
    scene.render.bake.use_clear = True
    maps = {}
    for key in ['Normal','Color','Surface']+(['Emission'] if emission else []):
        size = 3072 if key == 'Color' else 2048
        if hd and key!='Emission':
            size = 6144 if key=='Color' else 4096
        path = work/(key+'.png')
        img = bpy.data.images.new(key,size,size,alpha=False)
        img.file_format = 'PNG'
        img.filepath_raw = str(path)
        if key not in ('Color','Emission'):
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
                if key == 'Emission':
                    socket = shader.inputs['Emission Color']
                    if socket.is_linked:
                        wire(socket.links[0].from_socket,emit.inputs[0])
                    else:
                        emit.inputs[0].default_value = socket.default_value
                    emit.inputs[1].default_value = shader.inputs['Emission Strength'].default_value/7
                elif key == 'Color':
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
    return maps


def principled(label):
    mat = bpy.data.materials.new(label)
    mat.use_nodes = True
    tree = mat.node_tree
    return mat,tree.nodes,tree.links.new,tree.nodes['Principled BSDF']


def finish_material(body,maps,label):
    mat,nodes,wire,bs = principled(label)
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
    if 'Emission' in textures:
        wire(textures['Emission'],bs.inputs['Emission Color'])
        bs.inputs['Emission Strength'].default_value = 7
    body.data.materials.clear()
    body.data.materials.append(mat)
    for image in maps.values():
        image.pack()


def export_skin(path,label,objects,pose,parents):
    scene = bpy.context.scene
    arm = bpy.data.armatures.new(label)
    skeleton = bpy.data.objects.new(label,arm)
    scene.collection.objects.link(skeleton)
    activate(skeleton)
    bpy.ops.object.mode_set(mode='EDIT')
    for name,(head,tail) in pose.items():
        bone = arm.edit_bones.new(name)
        bone.head,bone.tail = head,tail
    for child,parent in parents.items():
        arm.edit_bones[child].parent = arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    assert len(arm.bones)==len(pose) and sum(not b.parent for b in arm.bones)==1
    for obj in objects:
        obj.parent = skeleton
        obj.modifiers.new('Skin','ARMATURE').object = skeleton
        obj.select_set(True)
        assert all(1<=len(v.groups)<=4 for v in obj.data.vertices)
        print('EXPORT',obj.name,len(obj.data.vertices),len(obj.data.loop_triangles),flush=True)
    bpy.context.view_layer.update()
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,use_active_scene=True,
                              export_animations=False,export_tangents=True,export_yup=True,
                              export_materials='EXPORT',export_skins=True,export_apply=False,export_armature_object_remove=True)
    finish_export(path)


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
