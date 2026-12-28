import sys
from pathlib import Path

import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
folder = root / 'assets/bosses/black-mass-unbound'
scene = bpy.context.scene
assert Path.cwd() == root and Path(bpy.data.filepath) == folder / 'black-mass-talons.blend'
assert scene.name == 'Black Mass Unbound' and scene['role'] == 'BOSSFIGHT'
draft = '--draft' in sys.argv
output = root / ('outputs/disposable/boss-light' if draft else 'outputs/black-mass/lighting')
output.mkdir(exist_ok=True, parents=True)
target = folder / 'black-mass-lighting.blend'
if not draft and target.exists():
    raise FileExistsError(target)

floor = scene.objects['Shadow floor']
floor.hide_set(False)
basalt = floor.data.materials[0]
bs = basalt.node_tree.nodes.get('Principled BSDF')
bs.inputs['Base Color'].default_value = basalt.diffuse_color
bs.inputs['Roughness'].default_value = .74
bs.inputs['Specular IOR Level'].default_value = .13
scene.world.node_tree.nodes['Background'].inputs['Color'].default_value = (.033,.039,.056,1)
scene.cycles.max_bounces = 3
scene.cycles.samples = 24
scene.camera = scene.objects['Portrait']
scene.frame_set(1)
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        space = area.spaces.active
        space.region_3d.view_perspective = 'CAMERA'
        space.region_3d.view_camera_zoom = 0
        space.shading.use_scene_lights_render = True
        space.shading.use_scene_world_render = True

for name,energy,radius in [('Ember',15,.18),('Core',32,.27)]:
    lamp = scene.objects[name].data
    lamp.energy = energy
    lamp.shadow_soft_size = radius

for obj in list(scene.objects):
    if obj.type == 'LIGHT' and obj.data.type == 'AREA':
        bpy.data.objects.remove(obj,do_unlink=True)


def rig(name, lamps):
    group = bpy.data.collections.new(name)
    scene.collection.children.link(group)
    for label,pos,aim,power,color,w,h in lamps:
        light = bpy.data.lights.new(label,'AREA')
        light.energy = power
        light.color = color
        light.shape = 'RECTANGLE'
        light.size = w
        light.size_y = h
        obj = bpy.data.objects.new(label,light)
        group.objects.link(obj)
        if 'blade' in label.lower():
            light.specular_factor = .36
        obj.location = pos
        obj.rotation_euler = (Vector(aim)-Vector(pos)).to_track_quat('-Z','Y').to_euler()
    return group


steel = rig('01 | Cold steel',[
    ('Key',(-5,-9,12),(0,-3,5),1550,(.72,.84,1),4.5,2.4),
    ('Blue edge',(5,4,10),(0,-1,5),2850,(.32,.61,1),2,5),
    ('Furnace',(-8,2,5.6),(0,-1,5),1380,(1,.115,.025),2,4.5),
    ('Blade bounce',(8,-12,5),(1,-3,3),470,(.71,.78,1),3,6),
    ('Left blade',(-10,-12,5),(-5,-6,3),475,(.6,.72,1),3,6),
    ('Mask',(1,-10,8),(0,-5,5.6),235,(1,.74,.51),2.1,1.3),
])
furnace = rig('02 | Furnace',[
    ('Key',(4,-8,12),(0,-3,5),1490,(1,.72,.47),3.7,2.2),
    ('Backdraft',(-3,6,6),(0,-2,4),3800,(1,.084,.013),6,2.4),
    ('Hot edge',(8,1,4.2),(1,-2,4),1170,(1,.23,.04),1.4,4),
    ('Blade bounce',(-8,-12,5),(0,-4,4),660,(.5,.63,1),3,6),
    ('Right blade',(10,-12,5),(5,-6,3),490,(.85,.85,1),3,6),
    ('Crown',(-2,1,12),(0,0,6),850,(.63,.74,1),4,1.2),
])


bounce = bpy.data.lights.new('Low fill','AREA')
bounce.energy = 295
bounce.color = (.79,.82,1)
bounce.shape = 'RECTANGLE'
bounce.size = 8
bounce.size_y = 2.8
bounce.specular_factor = .08
bounce_obj = bpy.data.objects.new('Low fill',bounce)
bpy.data.collections['Studio'].objects.link(bounce_obj)
bounce_obj.location = (0,-11,2.4)
bounce_obj.rotation_euler = (Vector((0,-1,2.2))-bounce_obj.location).to_track_quat('-Z','Y').to_euler()
warm_scene = scene.copy()
# Keep the inactive scene when saving from background mode.
warm_scene.use_fake_user = True
scene.name = '01 | Cold steel'
warm_scene.name = '02 | Furnace'
scene.collection.children.unlink(furnace)
warm_scene.collection.children.unlink(steel)
warm_scene.render.filepath = '//../../../outputs/black-mass/lighting/furnace-portrait.png'
scene.render.filepath = '//../../../outputs/black-mass/lighting/steel-portrait.png'
if not draft:
    bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
    bpy.ops.wm.open_mainfile(filepath=str(target))
    scene = bpy.data.scenes['01 | Cold steel']
    warm_scene = bpy.data.scenes['02 | Furnace']
if '--scene-only' not in sys.argv:
    for setting,stage in [('steel',scene),('furnace',warm_scene)]:
        for view in ('Portrait','Front'):
            stage.camera = stage.objects[view]
            stage.cycles.samples = 5 if draft else 14
            stage.render.resolution_percentage = 60 if draft else 88
            stage.render.filepath = str(output / f'{setting}-{view.lower()}.png')
            bpy.ops.render.render(scene=stage.name,write_still=True)
