from pathlib import Path
import sys

import bpy
from mathutils import Vector as V

root = Path(__file__).resolve().parents[1]
s = bpy.context.scene
out = root / 'outputs/pit-razor-forged'
assert s.name == 'Pit Razor | Forged' and out.resolve().is_relative_to(root)
assert Path(bpy.data.filepath).resolve() in (
    out / 'pit-razor-model.blend', root / 'outputs/pit-razor-rush/pit-razor-charge.blend')
draft = '--draft' in sys.argv
s.frame_set(1)
s.render.use_sequencer = False
s.render.use_motion_blur = False
for obj in s.objects:
    stage = any(c.name[:2] in ('11','12') for c in obj.users_collection)
    if obj.type == 'LIGHT' or obj.name == 'Backing' or stage:
        obj.hide_render = True
s.world.use_nodes = False
s.world.color = (.105,.112,.129)
s.render.image_settings.file_format = 'PNG'
s.render.film_transparent = False
s.render.resolution_x = s.render.resolution_y = 480 if draft else 1080
s.render.resolution_percentage = 100
s.cycles.samples = 3 if draft else 10
s.cycles.use_denoising = True
s.cycles.max_bounces = 3
s.cycles.device = 'CPU'
forward = V((.755,-.656,0)).normalized()
left = V((-forward.y,forward.x,0))
up = V((0,0,1))
cam = bpy.data.objects.new('Review',bpy.data.cameras.new('Review'))
s.collection.objects.link(cam)
s.camera = cam
cam.data.type = 'ORTHO'
cam.data.ortho_scale = 7.24
lights = []
for x,y,z,power,size,col in [
    (-4,5,6,1150,4,(1,.91,.85)), (4,4,2,560,4,(.81,.89,1)),
    (2,-4,4,1050,3,(1,.89,.76)), (-3,-3,2,500,3,(.8,.88,1)),
    (0,5,-1,125,3,(1,.85,.77))
]:
    data = bpy.data.lights.new('Review','AREA')
    data.energy,data.size,data.color = power,size,col
    lamp = bpy.data.objects.new('Review lamp',data)
    s.collection.objects.link(lamp)
    lights.append((lamp,x,y,z))
views = [('front',forward),('back',-forward),('left',left),('right',-left),
         ('front-left',forward+left),('rear-left',left-forward),
         ('rear-right',-left-forward),('front-right',forward-left)]
center = s.objects['Pit Razor motion'].pose.bones['Hips'].head+forward*.32-left*.22
center.z = 3.12
if '--masks' in sys.argv:
    out = root/'outputs/disposable/razor-bake-v1'
    assert out.resolve().is_relative_to(root) and (out/'.keep').is_file()
    s.objects['Concrete'].hide_render = True
    s.render.film_transparent = True
    s.render.image_settings.color_mode = 'RGBA'
    s.cycles.samples = 2
    s.cycles.use_denoising = False
    s.render.use_persistent_data = True
    mask = bpy.data.materials.new('Silhouette')
    mask.use_nodes = True
    tree = mask.node_tree
    tree.links.new(tree.nodes.new('ShaderNodeEmission').outputs[0],
                   tree.nodes['Material Output'].inputs['Surface'])
    bpy.context.view_layer.material_override = mask
for name,axis in views:
    direction = axis.normalized()
    cam.location = center+direction*16+up*.85
    cam.rotation_euler = (center-cam.location).to_track_quat('-Z','Y').to_euler()
    for lamp,x,y,z in lights:
        lamp.location = center+direction*y+up.cross(direction)*x+up*z
        lamp.rotation_euler = (center-lamp.location).to_track_quat('-Z','Y').to_euler()
    s.render.filepath = str(out/(('draft-' if draft else '')+name+'.png'))
    bpy.ops.render.render(write_still=True)
