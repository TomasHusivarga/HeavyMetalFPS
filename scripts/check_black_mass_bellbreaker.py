from pathlib import Path

import bpy
from mathutils import Vector

scene = bpy.context.scene
root = Path(__file__).resolve().parents[1]
assert Path(bpy.data.filepath) == root / 'assets/bosses/black-mass-unbound/black-mass-bellbreaker.blend'
assert scene.frame_start == 1 and scene.frame_end == 144 and scene.render.fps == 24
objects = scene.objects
feet = [o for o in bpy.data.collections['Talons'].objects if 'Grounded digit' in o.name]
assert len(feet) == 12
soles = [o.matrix_world.copy() for o in feet]
markers = scene.timeline_markers
tracks = {}
for side, sign, label in [('R',-1,'First impact'), ('L',1,'Second impact')]:
    blade = objects[f'Reaper {side} Honed steel']
    index = min(blade.data.vertices,key=lambda v:v.co.z).index
    tracks[side] = (blade,index,markers[label].frame,Vector((sign*2.35,-9.41,.016)))

first = {}
peak = dict.fromkeys(tracks,0)
poses = []
for frame in range(1,146):
    scene.frame_set(frame)
    graph = bpy.context.evaluated_depsgraph_get()
    assert all(o.matrix_world == matrix for o,matrix in zip(feet,soles)), frame
    for side,(obj,index,strike,anchor) in tracks.items():
        evaluated = obj.evaluated_get(graph)
        point = evaluated.matrix_world @ evaluated.data.vertices[index].co
        assert point.z >= -.001, (frame,side,point)
        if strike <= frame <= strike+27:
            assert (point-anchor).length < .003, (frame,side,point)
        if frame == 1:
            first[side] = point
        if frame == 145:
            assert (point-first[side]).length < .001
        peak[side] = max(peak[side],point.z)
    poses.append([objects[name].matrix_world @ Vector(vertex) for name,vertex in [
        ('Load',(0,-2,4)), ('Track',(0,-5.7,5.7)), ('Bite',(0,-4.8,3.8)), ('Aftershock',(4,1,7))]])
assert min(peak.values()) > 6
for i in range(4):
    assert (poses[0][i]-poses[-1][i]).length < .001
    assert max((p[i]-poses[0][i]).length for p in poses) > .5
for left,right in ((0,1),(1,2),(0,3)):
    lengths = [(p[left]-p[right]).length for p in poses]
    assert max(lengths)-min(lengths) > .02, (left,right)
print('PASS: both lodged tips, floor clearance, planted feet, four moving landmarks and loop closure',peak)
