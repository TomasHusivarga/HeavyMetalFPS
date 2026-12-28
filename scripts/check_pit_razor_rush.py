from pathlib import Path
import bpy
import numpy as np

root = Path(__file__).resolve().parents[1]
s = bpy.context.scene
assert Path(bpy.data.filepath).resolve()==root/'outputs/pit-razor-rush/pit-razor-charge.blend'
assert s.name=='Pit Razor | Last charge'
assert s.frame_start==1 and s.frame_end==156 and s.render.fps==24
assert not bpy.data.libraries and s.sequence_editor.strips[0].sound.packed_file
rig = s.objects['Pit Razor motion']
assert len(rig.pose.bones)==17
watch = ('Cloven hoof','Steel toe','Punched cleaver','Honed edge','Mandible','Cranium','Near leg','Far leg','Near arm','Far arm','Trunk')
objects = [o for o in s.objects if o.name.split('.')[0] in watch]
assert {o.name.split('.')[0] for o in objects} == set(watch)
records = []
for f in range(1,157):
    s.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    row = []
    for o in objects:
        obj = o.evaluated_get(dg)
        verts = np.empty(len(obj.data.vertices)*3,dtype=np.float32)
        obj.data.vertices.foreach_get('co',verts)
        z = verts.reshape(-1,3)@np.asarray(obj.matrix_world[2][:3])+obj.matrix_world[2][3]
        row.append(z.min())
    records.append(row)
data = np.array(records)
assert np.isfinite(data).all()
assert data.min()>-.03, 'Floor penetration'
assert data[-1,objects.index(s.objects['Trunk'])]<.06
torso = data[:,objects.index(s.objects['Trunk'])]
assert torso[52:99].min()>torso[0]*.6 and torso[128:].max()<torso[0]*.18
for suffix,contact in [('',119),('.001',123)]:
    indices = [objects.index(s.objects[name+suffix]) for name in ('Punched cleaver','Honed edge')]
    clearance = data[:,indices].min(axis=1)
    assert clearance[contact-1] < .05 and clearance[-1] < .05
    assert clearance[98] > .6
for obj,col in zip(objects,data.T):
    print(obj.name,'min',round(col.min(),3),'frame',col.argmin()+1,'end',round(col[-1],3))
for i,side in enumerate(('L','R')):
    for f in range(53+i*7,96,14):
        trail=[]
        for frame in range(f,f+5):
            s.frame_set(frame)
            trail.append(tuple(rig.pose.bones['Foot'+side].head))
        drift = np.linalg.norm(np.ptp(trail,axis=0))
        print(side,f,'plant drift',round(drift,4))
        assert drift < .01
print('Checked',len(records),'frames')
