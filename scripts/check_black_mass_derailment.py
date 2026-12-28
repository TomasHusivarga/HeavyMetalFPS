from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

scene = bpy.context.scene
root = Path(__file__).resolve().parents[1]
assert Path(bpy.data.filepath) == root / 'assets/bosses/black-mass-unbound/black-mass-derailment.blend'
assert (scene.frame_start,scene.frame_end,scene.render.fps) == (10,96,24)
assert not scene.camera.children
objects = scene.objects
body = objects['Load']
solids = [o for o in objects if o.type=='MESH' and o.parent and not o.hide_render
          and o.users_collection[0].name not in ('Derailment','Blood | 3 second loop')]
centers = {}
up = {}
contact = {}
for frame in range(29,97):
    scene.frame_set(frame)
    graph = bpy.context.evaluated_depsgraph_get()
    centers[frame] = body.matrix_world @ Vector((0,1,4))
    up[frame] = body.matrix_world.to_3x3() @ Vector((0,0,1))
    contact[frame] = {}
    for obj in solids:
        ev = obj.evaluated_get(graph)
        vertices = np.empty(len(ev.data.vertices)*3,dtype=np.float32)
        ev.data.vertices.foreach_get('co',vertices)
        if not len(vertices):
            continue
        m = np.asarray(ev.matrix_world)
        lowest = float((vertices.reshape(-1,3) @ m[2,:3]).min()+m[2,3])
        assert lowest >= -.02, (frame,obj.name,lowest)
        if lowest < .085:
            contact[frame][obj.name] = lowest

assert not contact[30]
assert any(name.startswith('Reliquary L') for name in contact[36])
assert any(name.startswith('Cathedral halo') for name in contact[40])
assert all(centers[f-1].y-centers[f].y > .9 for f in range(30,37))
assert centers[36].y-centers[62].y > 10
assert up[30].z > .96 and up[36].x > .8 and up[45].z < -.95
assert up[51].x < -.2 and up[60].x > .2
assert all(contact[f] and up[f].z < -.85 for f in range(68,97))
assert (centers[68]-centers[96]).length < .05
print('PASS: airborne hit, shoulder catch, halo scrape, roll, rebound, grounded rest')
