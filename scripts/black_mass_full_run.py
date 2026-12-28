from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector


root = Path(__file__).resolve().parents[1]
folder = root / 'assets/bosses/black-mass-unbound'
target = folder / 'black-mass-full-run.blend'
assert Path.cwd() == root and Path(bpy.data.filepath) == folder / 'black-mass-counterroll.blend'
assert not target.exists()
job = root / 'outputs/disposable/full-run'
job.mkdir(exist_ok=True,parents=True)
(job / '.keep').touch()


def capture():
    scene = bpy.context.scene
    assert scene['role']=='BOSSFIGHT' and scene.render.fps==24
    controls = [o for o in scene.objects if o.type=='EMPTY']
    soft = [o for o in scene.objects if o.type=='MESH' and o.data.shape_keys]
    poses = {}
    for f in range(1,76):
        scene.frame_set(f)
        shapes = {}
        for o in soft:
            for block in o.data.shape_keys.key_blocks[1:]:
                if block.value>.99:
                    vertices = np.empty(len(block.data)*3,dtype=np.float32)
                    block.data.foreach_get('co',vertices)
                    shapes[o.name] = vertices
        poses[f] = ({o.name:o.matrix_basis.copy() for o in controls},shapes,
                    scene.camera.matrix_world.copy(),scene.camera.data.lens,scene.objects['Core'].data.energy)
    return poses


poses = capture()
bpy.ops.wm.open_mainfile(filepath=str(folder/'black-mass-brace.blend'))
scene = bpy.context.scene
assert scene.frame_start==76 and scene.frame_end==183 and scene['role']=='BOSSFIGHT'
scene.frame_set(76)
camera = scene.camera
end = camera.matrix_world.copy()
lens = camera.data.lens
core = scene.objects['Core'].data
core.keyframe_insert('energy',frame=76)
scene.frame_start = 1
scene.render.filepath = '//../../../outputs/disposable/full-run/run-'
for label,f in [('Charge',1),('Launch',25),('Shot',30),('Shoulder',36),('Overturn',45)]:
    scene.timeline_markers.new(label,frame=f)
for collection in ['Derailment','Blood | 3 second loop']:
    for o in bpy.data.collections[collection].objects:
        if o.type not in ('MESH','LIGHT'):
            continue
        for f,hidden in [(75,False),(76,True)]:
            for prop in ('hide_render','hide_viewport'):
                setattr(o,prop,hidden)
                o.keyframe_insert(prop,frame=f)
        if collection=='Derailment' and o.type=='MESH':
            o.keyframe_insert('scale',frame=66)
            o.scale = (0,0,0)
            o.keyframe_insert('scale',frame=75)

for f in reversed(poses):
    matrices,shapes,cam,mm,energy = poses[f]
    for name,m in matrices.items():
        o = scene.objects[name]
        q = m.to_quaternion()
        if q.dot(o.rotation_quaternion)<0:
            q.negate()
        o.rotation_quaternion = q
        o.location = m.to_translation()
        o.keyframe_insert('location',frame=f)
        o.keyframe_insert('rotation_quaternion',frame=f)
    for name,vertices in shapes.items():
        o = scene.objects[name]
        if not o.data.shape_keys:
            o.shape_key_add(name='Rest')
        block = o.shape_key_add(name=f'Roll {f}',from_mix=False)
        block.data.foreach_set('co',vertices)
        for k,value in [(-1,0),(0,1),(1,0)]:
            block.value = value
            block.keyframe_insert('value',frame=f+k)
    camera.location = cam.to_translation()
    camera.rotation_euler = cam.to_euler()
    if f<10:
        camera.location.y += (10-f)*.73
    if f>52:
        t = (f-52)/24
        t = t*t*(3-2*t)
        camera.location = cam.translation.lerp(end.translation,t)
        focus = cam @ Vector((0,0,-23))
        focus = focus.lerp(end @ Vector((0,0,-25.5)),t)
        camera.rotation_euler = (focus-camera.location).to_track_quat('-Z','Y').to_euler()
        mm += (lens-mm)*t
        energy += (120-energy)*t
    camera.data.lens = mm
    camera.data.keyframe_insert('lens',frame=f)
    for prop in ('location','rotation_euler'):
        camera.keyframe_insert(prop,frame=f)
    core.energy = energy
    core.keyframe_insert('energy',frame=f)

scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
