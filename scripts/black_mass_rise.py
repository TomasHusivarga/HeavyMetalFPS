import math
import random
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

root = Path(__file__).resolve().parents[1]
folder = root / 'assets/bosses/black-mass-unbound'
scene = bpy.context.scene
assert Path.cwd() == root and Path(bpy.data.filepath) == folder / 'black-mass-derailment.blend'
assert scene.name == '01 | Cold steel' and scene['role'] == 'BOSSFIGHT'
target = folder / 'black-mass-rise.blend'
draft = '--draft' in sys.argv
if not draft and target.exists():
    raise FileExistsError(target)
job = root / 'outputs/disposable/rise'
job.mkdir(parents=True,exist_ok=True)
(job / '.keep').touch()
scene.frame_start,scene.frame_end = 10,192
scene.render.filepath = '//../../../outputs/disposable/rise/up-'
scene.cycles.samples = 4
scene.render.resolution_percentage = 100

scene.frame_set(96)
objects = scene.objects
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


def vec(o,attr,values,f):
    setattr(o,attr,values)
    o.keyframe_insert(attr,frame=f)


def mix(a,b,t):
    return Matrix.LocRotScale(a.to_translation().lerp(b.to_translation(),t),
        a.to_quaternion().slerp(b.to_quaternion(),t),Vector((1,1,1)))


stage = Matrix.Translation((7.02,-9.98,0)) @ Matrix.Rotation(math.pi/4,4,'Z')
body = objects['Load']
start = {o.name:o.matrix_basis.copy() for o in objects if o.type=='EMPTY'}
legs = [o for o in objects if o.type=='EMPTY' and o.name.endswith((' plant',' flex'))]
camera = scene.camera
camera_start = camera.matrix_world.copy()
p = Vector((0,1,4))
anchors = {'L':Vector((2.55,-7.48,-.17)), 'R':Vector((-5.38,-7.27,-.17))}
plants = {'L':109,'R':127}
tips = {side:min(objects['Reaper '+side+' Honed steel'].data.vertices,key=lambda v:v.co.z).co.copy() for side in plants}
for name,f in [('First hook',109),('Strain',117),('Second hook',127),('Haul',136),('Brace',145),('Rip free',155),('Bellow',166),('Hunt',190)]:
    scene.timeline_markers.new(name,frame=f)


def frame_axis(direction,up):
    forward = direction.normalized()
    cross = forward.cross(up).normalized()
    return Matrix((forward,cross,cross.cross(forward))).transposed()


def anchor_arm(side,sign,local,f):
    socket = Vector((1.76*sign,-2,4.01))
    bend = Vector((4.47*sign,-3.86,2.88))
    tip = tips[side]
    origin = local @ socket
    plant = plants[side]
    t = f-plant
    lift = track(f,(149,0),(152,-.12),(157,1.35),(165,2.54),(175,1.62),(184,.21),(192,.68))
    goal = anchors[side]+Vector((sign*lift*.56,-lift*.24,lift))
    if t<0:
        goal.z += track(t,(-15,3.8),(-5,4.65),(-2,3.4),(0,0))
        goal.x -= sign*track(t,(-15,4),(-4,.65),(0,0))
    line = goal-origin
    axis = line.normalized()
    first,second = (bend-socket).length,(tip-bend).length
    distance = min(line.length,first+second-.001)
    along = (first**2-second**2+distance**2)/(2*distance)
    pole = Vector((sign*1.1,.12,.87))
    normal = (pole-axis*axis.dot(pole)).normalized()
    joint = origin+axis*along+normal*math.sqrt(max(0,first**2-along**2))
    basis = local.to_3x3()
    upper = (basis@(bend-socket)).rotation_difference(joint-origin).to_matrix()@basis
    arm = Matrix.Translation(origin)@upper.to_4x4()@Matrix.Translation(-socket)
    blade = frame_axis(goal-joint,Vector((sign*.14,0,1))) @ frame_axis(tip-bend,Vector((0,0,1))).transposed()
    outer = Matrix.Translation(goal) @ blade.to_4x4() @ Matrix.Translation(-tip)
    weight = smooth((t+13)/12)
    for name,m in [('Shoulder '+side,local.inverted()@arm),('Scythe '+side,arm.inverted()@outer)]:
        key(objects[name],mix(start[name],m,weight),f)
    if plant<=f<=149 and line.length>first+second+.05:
        print('reach',side,f,round(line.length-first-second,3))


def position_leg(o,f,local):
    name = o.name
    hind = name.startswith('Hind')
    sign = 1 if ' L ' in name else -1
    flex = name.endswith('flex')
    u = f-(7 if hind else 0)-(4 if sign<0 else 0)
    tuck = track(u,(96,0),(107,.4),(118,1),(129,.87),(141,0))
    hip = (sign*1.52,3.8,4.26) if hind else (sign*2.7,-.65,4.26)
    fold = pose(hip,(tuck*(29 if hind else -24),sign*26*tuck,0),(0,0,1.15*tuck))
    initial = start['Load'].inverted() @ start[name]
    current = local @ mix(initial,fold,smooth((u-96)/16))
    grounded = Matrix.Translation((-2.35,-1.62,0))
    if flex:
        grounded.translation.z += track(f,(126,-.72),(144,-.52),(158,.05),(169,.28),(182,-.46),(192,-.22))
    current = mix(current,grounded,smooth((u-116)/21))
    key(o,stage@current,f)


def minimum(o):
    data = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data if o.modifiers else o.data
    xyz = np.empty(len(data.vertices)*3,dtype=np.float32)
    data.vertices.foreach_get('co',xyz)
    m = np.asarray(o.matrix_world)
    return float((xyz.reshape(-1,3)@m[2,:3]).min()+m[2,3])


soft = [o for o in objects if o.name.startswith(('Chains ','Shroud '))]
hard = [o for o in objects if o.type=='MESH' and o.name.startswith(('Cathedral','Reliquary','Trunk','Mane','Shoulder L Forged','Fused cranial'))]
feet = {o:[v for v in objects if v.parent==o and v.type=='MESH'] for o in legs if o.name.endswith(' plant')}
for f in range(97,193):
    scene.frame_set(f)
    def arc(*points):
        return track(f,*points)
    roll = arc((96,161),(103,169),(109,145),(115,113),(119,119),(127,73),(132,76),(140,17),(145,-4),(151,2),(161,0),(170,-3),(182,3),(192,0))
    pitch = arc((96,1),(104,-4),(112,5),(117,8),(128,3),(139,8),(146,10),(154,2),(164,-8),(171,-5),(181,8),(192,4))
    x = arc((96,0),(104,.21),(114,-.71),(119,-.58),(127,-1.62),(139,-2.36),(148,-2.35))
    y = arc((96,0),(109,-.14),(116,-.71),(120,-.52),(130,-1.05),(143,-1.62),(154,-1.48),(164,-1.15),(181,-2),(192,-1.78))
    z = arc((96,4.09),(110,3.7),(120,3.4),(130,3.2),(138,3.36),(145,2.97),(153,3.54),(164,4.26),(171,4.08),(182,3.18),(192,3.58))
    shake = math.sin(f*2.18)*arc((96,0),(111,1),(117,2.3),(122,0),(131,1.6),(140,0),(158,0),(164,1.8),(174,0))
    yaw = arc((96,0),(110,-5),(124,1),(139,-4),(153,-2),(165,-9),(181,-4),(192,-7))
    local = pose(p,(pitch,roll+shake*.36,yaw),(x,y,z-4))
    key(body,stage@local,f)
    lag = arc((96,0),(105,10),(116,-14),(121,7),(131,-10),(142,12),(147,-6),(158,5),(168,-6),(181,7),(192,1))
    switch = smooth((f-96)/9)
    for name,pivot,angles in [
        ('Folding halo',(0,0,5.45),(arc((96,-51),(114,-55),(127,-39),(142,-16),(159,4),(172,-4),(192,0)),0,0)),
        ('Loose chains',(0,-.8,5.4),(lag*.7,-lag*1.3,lag*.53)),
        ('Aftershock',(0,-1,5.6),(lag,lag*.9,lag*.7)),
        ('Haunches',(0,1,4),(lag*.37,-lag*.76,-lag*.72)),
        ('Track',(0,-3.15,5.3),(arc((96,6),(104,-15),(111,9),(119,14),(129,-9),(144,15),(154,8),(162,-19),(169,-23),(175,-9),(182,11),(192,2))+shake,-lag*.63,-yaw+lag*.7)),
        ('Bite',(0,-4,5.12),(arc((96,-8),(105,-27),(111,-14),(119,-25),(128,-4),(144,-30),(155,-28),(162,3),(171,5),(179,-24),(185,-11),(192,-18)),0,0))]:
        key(objects[name],mix(start[name],pose(pivot,angles),switch),f)
    bpy.context.view_layer.update()
    ground = min(minimum(o) for o in hard)
    if ground<.008 or f<126:
        local.translation.z += .008-ground
        key(body,stage@local,f)
    for leg in legs:
        position_leg(leg,f,local)
    for side,sign in [('L',1),('R',-1)]:
        anchor_arm(side,sign,local,f)
    bpy.context.view_layer.update()
    for side,plant in plants.items():
        if plant<=f<=149:
            steel = objects['Reaper '+side+' Honed steel']
            index = min(steel.data.vertices,key=lambda v:v.co.z).index
            blade = steel.evaluated_get(bpy.context.evaluated_depsgraph_get())
            actual = blade.matrix_world @ blade.data.vertices[index].co
            assert (actual-stage@anchors[side]).length<.001, (side,f,actual)
    for leg,parts in feet.items():
        depth = -min(minimum(o) for o in parts)
        if depth>0:
            leg.location.z += depth
            leg.keyframe_insert('location',frame=f)
            flex = objects[leg.name.replace('plant','flex')]
            flex.location.z += .68*depth
            flex.keyframe_insert('location',frame=f)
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
    key(objects['Tracking lights'],Matrix.Translation(stage@Vector((x,y,0))),f)
    core = objects['Core'].data
    core.energy = arc((96,146),(109,72),(120,176),(145,88),(156,225),(166,420),(180,92),(192,155))
    core.keyframe_insert('energy',frame=f)
    transition = smooth((f-96)/27)
    cam = stage@Vector((-5+smooth((f-122)/62)*2.5,-25,arc((96,12.5),(130,7.8),(162,4.4),(192,5.2))))
    camera.location = camera_start.to_translation().lerp(cam,transition)
    focus = stage@Vector((x,y-1.6,arc((96,4.6),(139,4.2),(162,5.15),(183,4.12))))
    camera.rotation_euler = camera_start.to_quaternion().slerp((focus-camera.location).to_track_quat('-Z','Y'),transition).to_euler()
    camera.data.lens = arc((96,32),(118,25),(139,33),(163,35),(192,37))
    camera.data.keyframe_insert('lens',frame=f)
    for prop in ('location','rotation_euler'):
        camera.keyframe_insert(prop,frame=f)

rng = random.Random(127)
fx = bpy.data.collections['Derailment']
for side,frame in plants.items():
    contact = stage @ anchors[side]
    contact.z = .02
    lamp = bpy.data.lights.new('Bite flash','POINT')
    lamp.color = (1,.23,.04)
    flash = bpy.data.objects.new('Bite flash',lamp)
    fx.objects.link(flash)
    flash.location = contact+Vector((0,0,.4))
    for k,power in [(frame-1,0),(frame,480),(frame+2,0),(152,0),(153,125),(155,0)]:
        vec(lamp,'energy',power,k)
    for i in range(65):
        chip = i<15
        name = 'Stage rubble' if chip else rng.choice(['Powder','Blast'])
        o = bpy.data.objects.new(name,objects[name].data)
        fx.objects.link(o)
        o.location = contact
        birth = frame if i<49 else 153
        vec(o,'scale',(0,0,0),birth-1)
        if i<6:
            o.location += Vector((rng.uniform(-.13,.13),rng.uniform(-.2,.2),0))
            o.rotation_euler.z = rng.uniform(.3,1.3)
            vec(o,'scale',(.08,.27,.055),birth)
            continue
        v = Vector((rng.uniform(-14,14),rng.uniform(-13,10),rng.uniform(3,12)))
        if chip:
            v *= .6
        for k in range(11):
            t = (k+.32)/24
            point = contact+v*t-Vector((0,0,29*t*t))
            if point.z<0 or k==10:
                vec(o,'scale',(0,0,0),birth+k)
                break
            vec(o,'location',point,birth+k)
            vec(o,'rotation_euler',(v-Vector((0,0,58*t))).to_track_quat('Z','Y').to_euler(),birth+k)
            vec(o,'scale',Vector((.09,.05,.1) if chip else (.022,.022,.22))*(1-k/10),birth+k)

scene.frame_set(10)
if draft:
    scene.render.resolution_percentage = 42
    scene.cycles.samples = 2
else:
    bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
    bpy.ops.wm.open_mainfile(filepath=str(target))
    scene = bpy.context.scene
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'OPTIX'
    prefs.get_devices()
    for device in prefs.devices:
        device.use = device.type=='OPTIX'
    if any(device.use for device in prefs.devices):
        scene.cycles.device = 'GPU'
if '--check' not in sys.argv:
    for f in ([100,106,109,115,121,127,132,140,146,153,163,175,190] if draft else range(97,193)):
        scene.frame_set(f)
        scene.render.filepath = str(job / (('test' if draft else 'up')+f'-{f:04d}.png'))
        bpy.ops.render.render(write_still=True)
