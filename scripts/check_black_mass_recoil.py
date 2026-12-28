from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree


scene = bpy.context.scene
folder = Path(__file__).resolve().parents[1] / 'assets/bosses/black-mass-unbound'
brace = Path(bpy.data.filepath) == folder / 'black-mass-brace.blend'
assert brace or Path(bpy.data.filepath) == folder / 'black-mass-counterroll.blend'
assert (scene.frame_start,scene.frame_end,scene.render.fps) == ((76,183,24) if brace else (10,153,24))
objects = scene.objects
body = objects['Load']
parts = [o for o in objects if o.type=='MESH' and not o.hide_render and o.name.startswith(
    ('Trunk','Mane','Fused','Foreleg','Hind leg','Reaper','Shoulder','Reliquary','Cathedral',
     'Jaw','Skull','Fang','Mandible','Rib','Mask','Teeth','Snout','Gingiva','Gum',
     'Maw','Nasal','Lower','Eye','Tongue','Split'))]
topology = {}
up = {}
planted = {}
anchors = {}
chest = {}
for frame in range(scene.frame_start,scene.frame_end+1):
    scene.frame_set(frame)
    assert 18 < scene.camera.data.lens < 50,frame
    graph = bpy.context.evaluated_depsgraph_get()
    view = np.asarray(scene.camera.matrix_world.inverted())
    up[frame] = body.matrix_world.to_3x3() @ Vector((0,0,1))
    chest[frame] = (body.matrix_world @ Vector((0,-2,4))).z
    trees = {}
    boxes = {}
    points = {}
    for o in parts:
        ev = o.evaluated_get(graph)
        mesh = ev.data
        if not len(mesh.vertices):
            continue
        coords = np.empty(3*len(mesh.vertices),dtype=np.float32)
        mesh.vertices.foreach_get('co',coords)
        m = np.asarray(ev.matrix_world)
        world = coords.reshape(-1,3) @ m[:3,:3].T + m[:3,3]
        if o.name not in topology:
            mesh.calc_loop_triangles()
            indices = np.empty(len(mesh.loop_triangles)*3,dtype=np.int32)
            mesh.loop_triangles.foreach_get('vertices',indices)
            triangles = indices.reshape(-1,3)
            if o.name.startswith('Reaper'):
                # The upper arm joins the trunk inside the socket.
                keep = np.array([v.co.y < -3.48 for v in o.data.vertices])
                triangles = triangles[keep[triangles].all(axis=1)]
            topology[o.name] = triangles.tolist()
        if not topology[o.name]:
            continue
        points[o.name] = world
        subset = world[np.unique(topology[o.name])] if o.name.startswith('Reaper') else world
        if o.name.startswith('Reaper'):
            camera_points = subset @ view[:3,:3].T + view[:3,3]
            half_width = -camera_points[:,2]*scene.camera.data.sensor_width/(2*scene.camera.data.lens)
            assert (abs(camera_points[:,0])<half_width).all(),(frame,o.name,'horizontal crop')
            assert (abs(camera_points[:,1])<half_width*9/16).all(),(frame,o.name,'vertical crop')
        boxes[o.name] = subset.min(axis=0),subset.max(axis=0)
    def tree(name):
        if name not in trees:
            trees[name] = BVHTree.FromPolygons(points[name].tolist(),topology[name],all_triangles=True)
        return trees[name]
    for name,(lo,hi) in boxes.items():
        if not name.startswith('Reaper'):
            continue
        for other,(low,high) in boxes.items():
            if other.startswith(name[:8]) or (lo>high).any() or (hi<low).any():
                continue
            assert not tree(name).overlap(tree(other)),(frame,name,other)
        assert lo[2]>=-.02,(frame,name,lo[2])
    if brace:
        for side,first,last in [('R',94,156),('L',119,151)]:
            if first<=frame<=last:
                steel = objects['Reaper '+side+' Honed steel']
                index = min(steel.data.vertices,key=lambda v:v.co.z).index
                tip = points[steel.name][index]
                assert abs(tip[2]-.012)<.001,(frame,side,tip)
                assert np.linalg.norm(tip-anchors.setdefault(side,tip))<.001,(frame,side,tip)
    for foot in objects:
        if foot.name.endswith(' plant') and frame>=(142 if brace else 106):
            assert (foot.matrix_world.translation-planted.setdefault(foot.name,foot.matrix_world.translation.copy())).length<.001
if brace:
    assert up[76].z<-.8 and up[146].z>.95
    assert chest[119]-chest[126]>.5 and chest[146]-chest[126]>1.4
    assert abs(chest[135]-chest[138])<.1
    print('Checked both blade anchors, compression and push')
else:
    assert up[30].z>.95 and up[46].z<-.9 and up[106].z>.95
    assert up[52].x<-.32 and up[65].x>.32 and up[76].x<-.32, (up[52],up[65],up[76])
assert len(planted)==4
print('Checked roll, forearms and four planted feet')
