import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
folder = root / 'assets/bosses/black-mass-unbound'
scene = bpy.context.scene
assert Path.cwd() == root and Path(bpy.data.filepath) == folder / 'black-mass-lighting.blend'
assert scene.name == '01 | Cold steel' and scene['role'] == 'BOSSFIGHT'
draft = '--draft' in sys.argv
output = root / ('outputs/disposable/boss-skull' if draft else 'outputs/black-mass/comparison')
output.mkdir(parents=True, exist_ok=True)
target = folder / 'black-mass-crucible.blend'
if draft:
    (output / '.keep').touch()
elif target.exists():
    raise FileExistsError(target)

objects = scene.objects
materials = bpy.data.materials


def oval(name, center, size, material, tilt=0, group='Skull'):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, location=center)
    obj = bpy.context.object
    for collection in list(obj.users_collection):
        collection.objects.unlink(obj)
    bpy.data.collections[group].objects.link(obj)
    obj.name = name
    obj.scale = size
    obj.rotation_euler.y = tilt
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    obj.data.materials.append(materials[material])
    for face in obj.data.polygons:
        face.use_smooth = True
    return obj


def apply(obj, kind, **settings):
    bpy.context.view_layer.objects.active = obj
    modifier = obj.modifiers.new(kind, kind)
    for name, value in settings.items():
        setattr(modifier, name, value)
    bpy.ops.object.modifier_apply(modifier=modifier.name)


def mottling(material, scale, low, high, strength):
    tree = material.node_tree
    bs = tree.nodes['Principled BSDF']
    noise = tree.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = scale
    noise.inputs['Detail'].default_value = 5
    noise.inputs['Roughness'].default_value = .68
    ramp = tree.nodes.new('ShaderNodeValToRGB')
    for point, position, color in zip(ramp.color_ramp.elements, (.37, .6), (low, high)):
        point.position, point.color = position, (*color, 1)
    mix = tree.nodes.new('ShaderNodeMixRGB')
    mix.blend_type = 'MULTIPLY'
    mix.inputs[0].default_value = strength
    base = bs.inputs['Base Color']
    tree.links.new(base.links[0].from_socket, mix.inputs[1])
    tree.links.new(noise.outputs[0], ramp.inputs[0])
    tree.links.new(ramp.outputs[0], mix.inputs[2])
    tree.links.new(mix.outputs[0], base)
    for i, node in enumerate((noise, ramp, mix)):
        node.location = bs.location + Vector((-730 + i*230, -650))
    return ramp


for obj in list(objects):
    if (obj.name.startswith(('Maw ', 'Skull ')) and obj.name.endswith('Burnished rims')
            or obj.name.startswith(('Rib cage ', 'Sternum ', 'Maw ')) and obj.name.endswith(('Heart', 'Pupil'))
            or obj.name in ('Maw L Flayed sinew', 'Skull L Obsidian', 'Skull R Obsidian')):
        bpy.data.objects.remove(obj, do_unlink=True)

mask = objects['Maw L Ossified mask']
bones = [mask]
for sign, side in ((1, 'L'), (-1, 'R')):
    bones.append(objects[f'Skull {side} Ossified mask'])
    for x, y, z, width, depth, height, angle in [
        (.49,-5.34,6.09,.55,.215,.138,-.41),
        (.18,-5.69,5.63,.18,.13,.087,-.41),
        (.61,-5.12,5.63,.43,.28,.165,-.36),
        (.63,-5.23,5.44,.252,.26,.24,-.25),
        (.28,-5.52,5.58,.22,.21,.29,.45),
        (.21,-5.34,6.02,.16,.29,.42,.3),
    ]:
        bones.append(oval('Cranial ridge', (sign*x,y,z), (width,depth,height), 'Mass | Bone', sign*angle))

bpy.ops.object.select_all(action='DESELECT')
for obj in bones:
    obj.select_set(True)
bpy.context.view_layer.objects.active = mask
bpy.ops.object.join()
mask.name = 'Fused cranial shield'
mask.data.remesh_voxel_size = .017
bpy.ops.object.voxel_remesh()
apply(mask, 'SMOOTH', factor=.76, iterations=6)
iris = materials['Heart'].copy()
iris.name = 'Smoldering iris'
eye_shader = iris.node_tree.nodes['Principled BSDF']
eye_shader.inputs['Emission Color'].default_value = (1,.004,.001,1)
eye_shader.inputs['Emission Strength'].default_value = 2.8
eye_shader.inputs['Base Color'].default_value = (.085,.001,0,1)
for sign, side in ((1,'L'), (-1,'R')):
    for x,y,z,w,d,h,angle in [(.57,-5.48,5.84,.377,.318,.138,-.33),
                              (.129,-5.766,5.535,.069,.19,.139,-.78)]:
        cutter = oval('Recess', (sign*x,y,z), (w,d,h), 'Obsidian', sign*angle)
        apply(mask, 'BOOLEAN', operation='DIFFERENCE', object=cutter, solver='EXACT')
        bpy.data.objects.remove(cutter, do_unlink=True)
    oval('Eye socket', (sign*.54,-5.24,5.84), (.31,.133,.125), 'Obsidian', -.33*sign)
    oval('Nasal cavity', (sign*.129,-5.63,5.535), (.067,.061,.119), 'Obsidian', -.78*sign)
    objects[f'Skull {side} Heart'].active_material = iris
    for mat in ('Heart','Pupil'):
        for v in objects[f'Skull {side} {mat}'].data.vertices:
            v.co.y += .018
            v.co.z = 5.84 + (v.co.z-5.84)*1.06 + (abs(v.co.x)-.48)*.33
            if mat == 'Pupil':
                v.co.x = sign*.48 + (v.co.x-sign*.48)*.62
    teeth = objects[f'Skull {side} Fang']
    for v in teeth.data.vertices:
        x,y,z = v.co
        if v.index < 80:
            v.co.x += sign*.078*math.sin((z-3.92)*2.1)
            v.co.y -= .09*max(0,4.6-z)
        elif z > 4.7:
            weight = max(0,5.36-z)
            v.co.z -= weight*(.12+.17*math.sin(abs(x)*28))
            v.co.y += weight**2*.37
            v.co.x += sign*weight*.054*math.sin(abs(x)*21)
        else:
            v.co.z += max(0,z-3.8)*.38
            v.co.y -= .08
    for i in range(5):
        x = .075+i*.122
        oval('Gingiva', (sign*x,-5.56+i*.035,5.375), (.106,.132,.113), 'Mass | Tissue')
        oval('Lower gum', (sign*x,-4.87+i*.11,3.8+i*.09), (.096,.107,.099), 'Mass | Tissue')
mask.data.remesh_voxel_size = .014
bpy.context.view_layer.objects.active = mask
mask.select_set(True)
bpy.ops.object.voxel_remesh()
apply(mask, 'SMOOTH', factor=.63, iterations=3)
texture = bpy.data.textures.new('Bone erosion', type='CLOUDS')
texture.noise_scale = .083
apply(mask, 'DISPLACE', texture=texture, strength=.028)
for face in mask.data.polygons:
    face.use_smooth = True
assert not mask.data.validate()
mottling(materials['Mass | Fang'], 10, (.27,.045,.02), (.96,.8,.68), .94)
mottling(materials['Mass | Bone'], 7, (.28,.13,.06), (1,.94,.87), .76)
oval('Tongue', (0,-4.61,4.04), (.33,.137,.21), 'Mass | Muscle', group='Maw')
objects['Sternum L Forged iron'].location.y += .48
objects['Ember'].location = (0,-4.84,4.47)
objects['Ember'].data.energy = 4
objects['Core'].location = (0,-2.79,3.1)
objects['Core'].data.energy = 25
objects['Core'].data.color = (1,.058,.004)
heart = materials['Mass | Tissue'].copy()
heart.name = 'Banked coals'
heat = mottling(heart, 8, (.005,.0001,0), (1,.032,.001), 1)
heat.color_ramp.elements[0].position = .48
bs = heart.node_tree.nodes['Principled BSDF']
heart.node_tree.links.new(heat.outputs[0], bs.inputs['Emission Color'])
bs.inputs['Emission Strength'].default_value = 4
oval('Crucible', (0,-2.29,3.34), (1.15,.42,.83), heart.name, group='Sternum')
for obj in list(bpy.data.collections['Rib cage'].objects):
    for v in obj.data.vertices:
        weight = max(0,1-abs(v.co.x)/.8)
        v.co.z += weight*.045*math.sin(v.co.z*9)
        v.co.y -= weight*.11
for stage in bpy.data.scenes:
    stage.render.filepath = '//../../../outputs/black-mass/comparison/crucible-' + stage.name[0:2] + '.png'
    stage.camera = objects['Portrait']
if not draft:
    bpy.ops.wm.save_as_mainfile(filepath=str(target), compress=True)
    bpy.ops.wm.open_mainfile(filepath=str(target))
    scene = bpy.context.scene
    assert all('Fused cranial shield' in stage.objects for stage in bpy.data.scenes)
for view in (['Portrait'] if draft else ['Portrait','Front','Profile','Rear']):
    scene.camera = scene.objects[view]
    scene.cycles.samples = 5 if draft or view in ('Profile','Rear') else 16
    scene.render.resolution_percentage = 60 if draft or view in ('Profile','Rear') else 88
    scene.render.filepath = str(output / f'crucible-{view.lower()}.png')
    bpy.ops.render.render(write_still=True)
