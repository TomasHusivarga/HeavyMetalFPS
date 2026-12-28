from pathlib import Path
import math
import random
import sys

import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root/'scripts'))
from blender_surfaces import surface_finish

scene = bpy.context.scene
assert Path.cwd() == root and scene.name == 'Pit Razor | Bloodied'
assert Path(bpy.data.filepath).resolve() == root/'outputs/pit-razor-bloodied/pit-razor-bloodied.blend'
out = root/'outputs/pit-razor-materials'
job = root/'outputs/disposable/razor-materials'
for folder in (job,out):
    assert folder.resolve().is_relative_to(root)
    folder.mkdir(exist_ok=True,parents=True)
(job/'.keep').touch()
save = '--save' in sys.argv
target = out/'pit-razor-materials.blend'
if save and target.exists():
    raise FileExistsError(target)
scene.name = 'Pit Razor | Material study'
mats = bpy.data.materials
rng = random.Random(72)
cam = scene.camera.matrix_world.copy()
V = Vector
sin = math.sin
cos = math.cos
muscle = ('Oxidized flesh','Exposed bundles','Fascia')
for obj in list(scene.objects):
    if obj.name.startswith(('Trailing ribbon','Crease','Torn hide','Raw edge','Gather')):
        obj.hide_render = obj.hide_viewport = True
    if obj.type != 'MESH' or not obj.active_material or obj.active_material.name not in muscle:
        continue
    mesh = obj.data
    n = mesh.polygons[-1].loop_total
    assert n>=8 and len(mesh.vertices)%n==0
    attr = mesh.attributes.new('Bundle tangent','FLOAT_VECTOR','POINT')
    for v in mesh.vertices:
        i = v.index
        a = i-n if i>=n else i
        b = i+n if i+n<len(mesh.vertices) else i
        attr.data[i].vector = (mesh.vertices[b].co-mesh.vertices[a].co).normalized()
    if n>=22:
        smooth = obj.modifiers.new('Fibre density','SUBSURF')
        smooth.levels = smooth.render_levels = 2
        tex = bpy.data.textures.new('Fascicle relief','CLOUDS')
        tex.noise_scale = .039
        relief = obj.modifiers.new('Torn surface','DISPLACE')
        relief.texture = tex
        relief.strength = .016
for kind,names in [('muscle',muscle),('metal',('Blade','Scrubbed edge','Blackened steel')),
                   ('cloth',('Oxblood cotton','Cloth ridge')),('hide',('Cracked leather',))]:
    for name in names:
        surface_finish(mats[name],kind,tangent='Bundle tangent' if kind=='muscle' else None)

layer = bpy.data.collections.new('10 | Tailoring')
scene.collection.children.link(layer)
origin = cam.translation + cam.to_3x3() @ V((0,0,-15))


def world(x,y,d):
    return origin + cam.to_3x3() @ V((x-561,701-y,-d))/200


def panel(name,mat,rows,cols,point,thickness,simulate=False):
    data = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name,data)
    layer.objects.link(obj)
    vertices,faces = [],[]
    for i in range(rows+1):
        for j in range(cols+1):
            p = point(i/rows,j/cols)
            vertices.append(world(*p))
            if i and j:
                k = len(vertices)-1
                faces.append((k-cols-2,k-1,k,k-cols-1))
    data.from_pydata(vertices,[],faces)
    assert not data.validate()
    data.update()
    data.materials.append(mats[mat])
    data.polygons.foreach_set('use_smooth',[True]*len(faces))
    attr = data.attributes.new('Fibre coordinates','FLOAT_VECTOR','POINT')
    for vertex in data.vertices:
        attr.data[vertex.index].vector = vertex.co
    if simulate:
        pin = obj.vertex_groups.new(name='Knot')
        pin.add(list(range((cols+1)*2)),1,'REPLACE')
        cloth = obj.modifiers.new('Pinned cotton','CLOTH')
        cloth.settings.vertex_group_mass = pin.name
        cloth.settings.quality = 7
        cloth.settings.mass = .19
        cloth.settings.bending_stiffness = .28
        cloth.settings.air_damping = 4
        cloth.collision_settings.distance_min = .008
        cloth.point_cache.frame_end = 48
    sub = obj.modifiers.new('Fold smoothing','SUBSURF')
    sub.levels = sub.render_levels = 1
    shell = obj.modifiers.new('Hem thickness','SOLIDIFY')
    shell.thickness = thickness
    return obj


def wrap(t,u):
    a = -1.32+t*2.88
    w = 3*sin(16*u+8*t)+2*sin(34*u-13*t)+1.2*sin(58*u+9*t)
    return (861+(116+w)*sin(a),257+55*u+16*t+6*sin(6*t+u*3)+w*.45,
            -164-(142+w)*cos(a)-8)


panel('Wrapped linen','Oxblood cotton',72,34,wrap,.009)
for i,(x,y,z,tip,hem,width) in enumerate([
        (380,636,-153,286,761,45),(407,644,-151,313,830,39),(489,655,-170,476,856,34),
        (522,651,-175,517,899,37),(535,647,-191,598,912,40),(560,641,-164,590,808,35),
        (594,654,-112,635,836,38),(614,656,-61,710,760,40)]):
    edge = [rng.uniform(-20,17) for _ in range(19)]
    def hide(t,u):
        w = (u-.5)*2
        pleat = sin(6*u+3*t+i)+.47*sin(14*u-4*t+i)
        taper = 1-.79*t**2
        fray = edge[round(u*18)]
        return (x+(tip-x)*t+w*width*taper+13*sin(5*t+i)+fray*t*.27+3*sin(24*t+i)*w,
                y-13+(hem-y+13)*t+17*w*t+fray*t**4-20*w*w*t*t,
                z-29*sin(t*3)+pleat*(8+9*t)+22*t*t+4*sin(29*u+t*4)+3*sin(30*t+u*5))
    panel('Split leather','Cracked leather',32,18,hide,.015)


def ribbon(t,u):
    return (787-208*t+12*sin(7*u)*t**5,292-40*t+21*sin(6*t)+
            (u-.5)*(28-7*t)+5*sin(14*t+4*u),-308+27*t+6*sin(u*9+t*8))


tail = panel('Blindfold tail','Oxblood cotton',36,9,ribbon,.006,True)
for name in ('Deltoid','Pectoral','Cranium','Carotid','Brow band'):
    obj = scene.objects[name]
    obj.modifiers.new('Fabric contact','COLLISION')
    obj.collision.thickness_outer = .009

scene.frame_start,scene.frame_end = 1,48
scene.render.filepath = str(out/'study.png' if save else job/'draft.png')
scene.render.resolution_percentage = 100 if save else 65
scene.cycles.samples = 24 if save else 7
scene.frame_set(1)
if save:
    bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
clip = '--clip' in sys.argv
if clip:
    scene.render.use_border = scene.render.use_crop_to_border = True
    scene.render.border_min_x,scene.render.border_max_x = .407,.902
    scene.render.border_min_y,scene.render.border_max_y = .635,.886
    scene.render.resolution_percentage = 100
    scene.cycles.samples = 5
    scene.cycles.seed = 12
for frame in range(1,49 if clip else 17):
    scene.frame_set(frame)
    evaluated = tail.evaluated_get(bpy.context.evaluated_depsgraph_get())
    if frame in (1,8,16):
        print('Tail',frame,tuple(evaluated.data.vertices[0].co),tuple(evaluated.data.vertices[369].co))
    if clip:
        scene.render.filepath = str(job/f'cloth-{frame:02d}.png')
        bpy.ops.render.render(write_still=True)
    elif frame==8:
        bpy.ops.render.render(write_still=True)
