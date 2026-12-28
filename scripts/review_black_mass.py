from pathlib import Path
from math import sin, cos, pi
import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
s = bpy.context.scene
assert Path.cwd() == root and s.name == '01 | Cold steel'
assert Path(bpy.data.filepath).resolve() == root/'assets/bosses/black-mass-unbound/black-mass-crucible.blend'
out = root/'outputs/black-mass-runtime/source'
work = root/'outputs/disposable/black-mass-bake-v1'
for folder in (out,work):
    assert folder.resolve().is_relative_to(root)
    folder.mkdir(exist_ok=True,parents=True)
(work/'.keep').touch()
s.frame_set(1)
s.cycles.device = 'CPU'
s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage = 1200,900,100
s.render.use_persistent_data = True
s.render.use_sequencer = False
s.render.use_compositing = False
s.render.image_settings.file_format = 'PNG'
s.render.image_settings.color_mode = 'RGBA'
s.render.use_border = False
s.cycles.max_bounces = 3
cam = bpy.data.objects.new('Review',bpy.data.cameras.new('Review'))
s.collection.objects.link(cam)
s.camera = cam
cam.data.type = 'ORTHO'
cam.data.ortho_scale = 18.7
lamps = [(o,o.location.copy()) for o in s.objects if o.type=='LIGHT' and o.data.type=='AREA']
mask = bpy.data.materials.new('Silhouette')
mask.use_nodes = True
tree = mask.node_tree
tree.links.new(tree.nodes.new('ShaderNodeEmission').outputs[0],
               tree.nodes['Material Output'].inputs['Surface'])
views = ['front','front-left','left','rear-left','back','rear-right','right','front-right']
for masks in (False,True):
    s.objects['Shadow floor'].hide_render = masks
    s.render.film_transparent = masks
    s.cycles.samples = 2 if masks else 8
    s.cycles.use_denoising = not masks
    if masks:
        bpy.context.view_layer.material_override = mask
    for i,name in enumerate(views):
        a = i*pi/4
        axis = Vector((sin(a),-cos(a),0))
        side = Vector((cos(a),sin(a),0))
        center = Vector((0,-.75,4.7))-side*(1.41*sin(a)*2*cos(a)**2*1.414214)
        cam.location = center+axis*24+Vector((0,0,3.2))
        cam.rotation_euler = (center-cam.location).to_track_quat('-Z','Y').to_euler()
        for lamp,pos in lamps:
            lamp.location = side*pos.x-axis*pos.y+Vector((0,0,pos.z))
            lamp.rotation_euler = (Vector((0,0,4))-lamp.location).to_track_quat('-Z','Y').to_euler()
        s.render.filepath = str((work if masks else out)/(name+'.png'))
        bpy.ops.render.render(write_still=True)
