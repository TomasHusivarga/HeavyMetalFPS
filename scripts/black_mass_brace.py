import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

root = Path(__file__).resolve().parents[1]
folder = root / 'assets/bosses/black-mass-unbound'
scene = bpy.context.scene
assert Path.cwd() == root and Path(bpy.data.filepath) == folder / 'black-mass-counterroll.blend'
assert scene.name == '01 | Cold steel' and scene['role'] == 'BOSSFIGHT'
target = folder / 'black-mass-brace.blend'
draft = '--draft' in sys.argv
if not draft and target.exists():
    raise FileExistsError(target)
job = root / 'outputs/disposable/brace'
job.mkdir(parents=True,exist_ok=True)
(job / '.keep').touch()
scene.frame_start,scene.frame_end = 76,183
scene.render.filepath = '//../../../outputs/disposable/brace/push-'
scene.render.resolution_percentage = 100
scene.cycles.samples = 4
scene.timeline_markers.clear()
scene.frame_set(76)
objects = scene.objects
for o in bpy.data.collections['Derailment'].objects:
    if o.type in ('MESH','LIGHT'):
        o.hide_render = True
        o.hide_viewport = True
for o in bpy.data.collections['Blood | 3 second loop'].objects:
    o.hide_render = True
    o.hide_viewport = True
core = objects['Core'].data
core.animation_data_clear()
core.energy = 120
for name,f in [('Reach',84),('Catch',94),('Load near arm',102),('Catch far arm',119),
               ('Compress',126),('Push',136),('Set feet',146),('Release',158),('Settle',176)]:
    scene.timeline_markers.new(name,frame=f)


def smooth(x):
    x = max(0,min(1,x))
    return x*x*(3-2*x)


def track(f,*keys,ease=True):
    for (a,v),(b,w) in zip(keys,keys[1:]):
        if f<=b:
            t = max(0,(f-a)/(b-a))
            return v+(w-v)*(smooth(t) if ease else t)
    return keys[-1][1]


def pose(p,angles,offset=(0,0,0)):
    rot = Euler(tuple(math.radians(v) for v in angles)).to_matrix().to_4x4()
    return Matrix.Translation(Vector(p)+Vector(offset)) @ rot @ Matrix.Translation(-Vector(p))


def key(o,m,f):
    o.location = m.to_translation()
    q = m.to_quaternion()
    if o.rotation_quaternion.dot(q)<0:
        q.negate()
    o.rotation_quaternion = q
    for attr in ('location','rotation_quaternion'):
        o.keyframe_insert(attr,frame=f)


def mix(a,b,t):
    return Matrix.LocRotScale(a.to_translation().lerp(b.to_translation(),t),
        a.to_quaternion().slerp(b.to_quaternion(),t),Vector((1,1,1)))


def frame_axis(direction,up):
    forward = direction.normalized()
    cross = forward.cross(up).normalized()
    return Matrix((forward,cross,cross.cross(forward))).transposed()


def minimum(o):
    data = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data if o.modifiers else o.data
    xyz = np.empty(len(data.vertices)*3,dtype=np.float32)
    data.vertices.foreach_get('co',xyz)
    m = np.asarray(o.matrix_world)
    return float((xyz.reshape(-1,3)@m[2,:3]).min()+m[2,3])


stage = Matrix.Translation((15.18,-4.76,0)) @ Matrix.Rotation(math.radians(38),4,'Z')
controls = [o for o in objects if o.type=='EMPTY']
body = objects['Load']
start = {o.name:o.matrix_basis.copy() for o in controls}
legs = [o for o in controls if o.name.endswith((' plant',' flex'))]
feet = {o:[v for v in o.children if v.type=='MESH'] for o in legs if o.name.endswith(' plant')}
hard = [o for o in objects if o.type=='MESH' and o.name.startswith(
    ('Reliquary','Cathedral','Shoulder L ','Shoulder R ','Trunk','Mane','Fused cranial','Skull','Jaw'))]
soft = [o for o in objects if o.name.startswith(('Chains ','Shroud '))]
for o in controls:
    o.animation_data_clear()
for o in soft:
    if o.data.shape_keys:
        o.shape_key_clear()
camera = scene.camera
camera.animation_data_clear()
camera.data.animation_data_clear()
anchors = {'R':Vector((-5.17,-8.91,.012)),'L':Vector((5.27,-8.84,.012))}
plants = {'R':94,'L':119}
tips = {side:min(objects['Reaper '+side+' Honed steel'].data.vertices,key=lambda v:v.co.z).co.copy() for side in plants}


def brace(side,sign,local,f):
    socket = Vector((sign*1.76,-2,4.01))
    bend = Vector((sign*4.47,-3.86,2.88))
    tip = tips[side]
    base = local @ socket
    plant = plants[side]
    lift = track(f-(5 if sign<0 else 0),(151,0),(155,.14),(163,1.56),(173,.48),(183,.75))
    goal = anchors[side]+Vector((sign*lift*.7,-lift*.12,lift))
    if f<plant:
        goal += Vector((sign*-.8,.6,3.8))*track(f-plant,(-13,1),(-6,.83),(-2,.41),(0,0))
        if side=='R':
            goal.x += track(f,(76,3.6),(85,2.38),(94,0))
            goal.z += track(f,(76,0),(86,.75),(91,-.44),(94,0))
    line = goal-base
    axis = line.normalized()
    a,b = (bend-socket).length,(tip-bend).length
    dist = min(line.length,a+b-.001)
    if f>=plant:
        assert line.length<a+b,(f,side,line.length,a+b)
    along = (a*a-b*b+dist*dist)/(2*dist)
    pole = Vector((sign*1.25,0,track(f,(94,.17),(109,.46),(121,.51),(126,.18),(143,.75),(165,.99))))
    if side=='R':
        angle = math.radians(track(f,(76,3),(87,-12),(94,-47),(103,-100),(111,-158),(123,-189),(145,-206),(163,-215)))
        pole = Vector((math.cos(angle),0,math.sin(angle)))
    normal = (pole-axis*axis.dot(pole)).normalized()
    joint = base + axis*along + normal*math.sqrt(max(0,a*a-along*along))
    basis = local.to_3x3()
    upper = (basis@(bend-socket)).rotation_difference(joint-base).to_matrix()@basis
    arm = Matrix.Translation(base)@upper.to_4x4()@Matrix.Translation(-socket)
    blade = frame_axis(goal-joint,Vector((sign*.21,0,1))) @ frame_axis(tip-bend,Vector((0,0,1))).transposed()
    outer = Matrix.Translation(joint) @ blade.to_4x4() @ Matrix.Translation(-bend)
    weight = smooth((f-plant+15)/13)
    for name,m in [('Shoulder '+side,local.inverted()@arm),('Scythe '+side,arm.inverted()@outer)]:
        rest = start[name]
        if side=='L':
            rest = mix(rest,pose(socket if name.startswith('Shoulder') else bend,(-14,-4,1)),smooth((f-82)/28))
        key(objects[name],mix(rest,m,weight),f)


for f in range(76,184):
    scene.frame_set(f)
    def at(*keys):
        return track(f,*keys)
    roll = at((76,207),(82,199),(94,254),(100,265),(104,263),(116,325),(121,338),(126,334),
              (138,354),(146,361),(153,358),(161,363),(172,358),(183,360))
    pitch = at((76,5),(83,1),(94,6),(101,9),(114,7),(121,12),(126,15),(136,6),(143,3),(148,5),(155,0),(163,-2),(174,8),(183,5))
    yaw = at((76,-3),(84,-6),(94,-4),(108,-1),(119,4),(130,3),(146,0),(155,-1),(167,3),(183,1))
    x = at((76,-7.44),(82,-7.85),(94,-4.56),(101,-3.9),(105,-3.96),(116,-1.34),(121,-.71),
           (126,-.93),(138,-.27),(146,.06),(154,-.1),(162,.21),(174,-.11),(183,0))
    y = at((76,1.98),(84,1.81),(95,1.32),(104,1.15),(119,.79),(126,.48),(143,.94),(157,1.24),(174,.52),(183,.71))
    advance = at((102,0),(116,.59),(128,.75),(145,1.04))
    y -= advance
    z = at((76,4),(105,3.13),(115,3.41),(120,3.19),(126,2.67),(134,3.02),(137,2.97),
           (147,3.87),(151,3.78),(158,4.08),(166,3.94),(174,3.12),(183,3.43))
    local = pose((0,1,4),(pitch,roll,yaw),(x,y-1,z-4))
    key(body,stage@local,f)
    lag = at((76,0),(86,-6),(94,9),(100,-5),(107,6),(117,-9),(124,7),(132,-3),(146,-5),(153,2),(161,-6),(175,5),(183,-1))
    turn = at((80,0),(89,1),(104,1),(115,0))
    for name,pivot,angles in [
        ('Folding halo',(0,0,5.45),(at((76,-47),(98,-43),(122,-18),(150,-4),(162,2),(183,-2)),0,0)),
        ('Loose chains',(0,-.8,5.4),(lag,lag*-1.4,lag)),
        ('Aftershock',(0,-1,5.6),(lag,lag*.9,lag*.7)),
        ('Haunches',(0,1,4),(lag*.42,at((76,8),(86,13),(96,3),(107,11),(118,5),(126,8),(141,1),(154,-2),(183,0)),lag*.7)),
        ('Track',(0,-3.15,5.3),(at((76,3),(88,7),(95,-4),(105,4),(118,1),(126,8),(133,5),(148,-7),(162,-5),(174,9),(183,3)),-lag*.76,-yaw+lag*.7)),
        ('Bite',(0,-4,5.12),(at((76,-22),(91,-7),(101,-17),(115,-12),(127,-25),(136,-17),(147,-24),(162,-9),(176,-18),(183,-16)),0,0))]:
        rotation = pose(pivot,angles)
        if name=='Track':
            rotation = pose(pivot,(-7*turn,0,13*turn),(.57*turn,.1*turn,0)) @ rotation
        key(objects[name],mix(start[name],rotation,smooth((f-76)/10)),f)
    bpy.context.view_layer.update()
    ground = min(minimum(o) for o in hard)
    if ground<.01 or f<104:
        local.translation.z += .01-ground
        key(body,stage@local,f)
    if 84<f<116:
        socket = local @ Vector((-1.76,-2,4.01))
        delta = socket-anchors['R']
        reach = math.sqrt(8.47**2-delta.x**2-delta.z**2)
        local.translation.y += (reach-delta.y)*at((84,0),(93,1),(106,1),(116,0))
        key(body,stage@local,f)
    for leg in legs:
        hind = leg.name.startswith('Hind')
        sign = 1 if ' L ' in leg.name else -1
        flex = leg.name.endswith('flex')
        hip = (sign*1.52,3.8,4.26) if hind else (sign*2.7,-.65,4.26)
        tuck = at((76,0),(89,1),(108,.8),(122,.47),(143,0))
        fold = pose(hip,(tuck*(21 if hind else -17),sign*16*tuck,0),(0,0,tuck*(.52 if flex else 1.06)))
        initial = start['Load'].inverted() @ start[leg.name]
        current = local @ mix(initial,fold,smooth((f-76)/18))
        plant = (131 if hind else 118)+(11 if sign>0 else 0)
        fixed = Matrix.Identity(4)
        fixed.translation.y = -1.04
        if not hind and sign<0:
            fixed.translation.y += .78*smooth((f-107)/3)
        if flex:
            fixed.translation.z = at((98,-.78),(126,-1.28),(137,-.92),(147,-.23),(158,.08),(174,-.72),(183,-.51))
        key(leg,stage@mix(current,fixed,smooth((f-plant+25)/25)),f)
    for side,sign in [('R',-1),('L',1)]:
        brace(side,sign,local,f)
    bpy.context.view_layer.update()
    for leg,parts in feet.items():
        depth = -min(minimum(o) for o in parts)
        if depth>0:
            for ctrl,weight in [(leg,1),(objects[leg.name.replace('plant','flex')],.65)]:
                ctrl.location.z += depth*weight
                ctrl.keyframe_insert('location',frame=f)
    for o in soft:
        if minimum(o)<0:
            if not o.data.shape_keys:
                o.shape_key_add(name='Rest')
            shape = o.shape_key_add(name=f'Brace {f}',from_mix=False)
            up = o.matrix_world.inverted().to_3x3()@Vector((0,0,1))
            for v in shape.data:
                v.co += up*max(0,.01-(o.matrix_world@v.co).z)
            for i,value in [(-1,0),(0,1),(1,0)]:
                shape.value=value
                shape.keyframe_insert('value',frame=f+i)
    key(objects['Tracking lights'],Matrix.Translation(stage@Vector((x,y-1,0))),f)
    camera.location = stage@Vector((-11,-26,8.2))
    focus = stage@Vector((x*.84,-1.35-advance,at((76,4.65),(97,4.74),(106,4.9),(123,3.62))))
    camera.rotation_euler = (focus-camera.location).to_track_quat('-Z','Y').to_euler()
    camera.data.lens = at((76,29),(98,27),(108,26),(129,33))
    camera.data.keyframe_insert('lens',frame=f)
    for prop in ('location','rotation_euler'):
        camera.keyframe_insert(prop,frame=f)

scene.frame_set(76)
if not draft:
    bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
if '--side' in sys.argv:
    camera.animation_data_clear()
    camera.data.animation_data_clear()
    camera.location = (-6,-26,9)
    camera.rotation_euler = (Vector((15,-7,4.2))-camera.location).to_track_quat('-Z','Y').to_euler()
    camera.data.lens = 29
    scene.render.resolution_x = 512
    scene.render.resolution_y = 288
    scene.cycles.samples = 2
    scene.render.filepath = '//../../../outputs/disposable/brace/profile-'
if '--preview' in sys.argv:
    scene.render.resolution_percentage = 42
    scene.cycles.samples = 2
    for f in [76,84,90,94,100,106,112,119,126,136,146,158,174,183]:
        scene.frame_set(f)
        scene.render.filepath = str(job / f'test-{f:04d}.png')
        bpy.ops.render.render(write_still=True)
