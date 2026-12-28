from pathlib import Path

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

scene = bpy.context.scene
root = Path(__file__).resolve().parents[1]
folder = root / 'assets/bosses/black-mass-unbound'
hunt = Path(bpy.data.filepath) == folder / 'black-mass-maul-hunt.blend'
assert hunt or Path(bpy.data.filepath) == folder / 'black-mass-maul.blend'
assert scene.frame_end == 60 and scene.render.fps == 24
objects = scene.objects
feet = [o for o in bpy.data.collections['Talons'].objects if 'Grounded digit' in o.name]
assert len(feet) == 12
blades = [objects['Reaper '+side+' Honed steel'] for side in ('L','R')]
poses = {}
airborne = []
strikes = []
margin = 1
hips = {}
for f in range(1,61):
    scene.frame_set(f)
    graph = bpy.context.evaluated_depsgraph_get()
    chest = objects['Load'].matrix_world @ Vector((0,1,4))
    if hunt:
        hips[f] = objects['Haunches'].matrix_world @ Vector((0,4,4))
    soles = []
    for foot in feet:
        bottom = min((foot.matrix_world @ v.co for v in foot.data.vertices), key=lambda p:p.z)
        if hunt:
            assert bottom.z>=-.002, (f,foot.name,bottom.z)
        soles.append(bottom)
        if f>1 and bottom.z<.01 and poses[f-1][1][foot.name].z<.01:
            assert (bottom-poses[f-1][1][foot.name]).length<.003,(f,foot.name)
    if min(p.z for p in soles)>.12:
        airborne.append(f)
    poses[f] = chest, dict(zip((foot.name for foot in feet),soles))
    for blade in blades:
        obj = blade.evaluated_get(graph)
        vertices = [obj.matrix_world @ v.co for v in obj.data.vertices]
        tip = min(vertices,key=lambda p:p.z)
        assert tip.z>=-.002, (f,tip)
        if tip.z<.03:
            strikes.append((f,blade.name))
        for vertex in vertices:
            p = world_to_camera_view(scene, scene.camera, vertex)
            margin = min(margin,p.x,1-p.x,p.y,1-p.y)
print('Blade margin',margin,'Flight',airborne,'Contact',strikes)
assert margin>0
assert poses[1][0].y-poses[60][0].y>35
if hunt:
    assert all(f in airborne for f in range(26,35))
    assert strikes[0][0]==34 and strikes[-1][0]==41
    travel = poses[25][0].y-poses[35][0].y
    rise = max(poses[f][0].z for f in range(25,36))-poses[25][0].z
    assert 0 < rise < travel*.14
    assert hips[22].z < hips[27].z-1.5
    assert poses[38][0].z < poses[35][0].z-.5
    for limb,frame in [('Foreleg',35),('Hind leg',40)]:
        def clearance(f):
            return min(p.z for name,p in poses[f][1].items() if name.startswith(limb))
        assert clearance(frame-1)>.05 and clearance(frame)<.01
    print('Flight distance, rise',travel,rise)
else:
    assert all(f in airborne for f in range(26,39))
    assert poses[32][0].z-poses[23][0].z>3.9
    assert strikes[0][0]==38 and strikes[-1][0]==45
    assert min(p.z for p in poses[39][1].values())<.01
print('PASS: forward travel, flight, blade contact and planted toes')
