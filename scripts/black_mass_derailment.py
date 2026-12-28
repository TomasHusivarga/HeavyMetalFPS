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
assert Path.cwd() == root and Path(bpy.data.filepath) == folder / 'black-mass-maul-hunt.blend'
assert scene.name == '01 | Cold steel' and scene['role'] == 'BOSSFIGHT'
target = folder / 'black-mass-derailment.blend'
draft = '--draft' in sys.argv
if not draft and target.exists():
    raise FileExistsError(target)
job = root / 'outputs/disposable/derailment'
job.mkdir(parents=True,exist_ok=True)
(job / '.keep').touch()
scene.frame_start,scene.frame_end = 10,96
scene.render.filepath = '//../../../outputs/disposable/derailment/fall-'
scene.cycles.samples = 4
scene.render.resolution_percentage = 100
scene.timeline_markers.clear()
scene.frame_set(30)
objects = scene.objects
rig = bpy.data.collections['Maul | motion']
for o in list(rig.objects):
    if o.name.startswith('Skid spark'):
        bpy.data.objects.remove(o,do_unlink=True)
fx = bpy.data.collections.new('Derailment')
scene.collection.children.link(fx)
rng = random.Random(773)
for label,f in [('Fire',30),('Buckling',31),('Shoulder',36),('Halo',44),('Ribs exposed',56),('Settle',66)]:
    scene.timeline_markers.new(label,frame=f)


def empty(name,parent=None):
    o = bpy.data.objects.new(name,None)
    fx.objects.link(o)
    o.empty_display_size = .18
    o.rotation_mode = 'QUATERNION'
    o.parent = parent
    return o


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


def travel(f):
    if f<30:
        return (objects['Load'].matrix_world @ Vector((0,1,4))).y-1
    t = f-30
    return 7.1-min(t,6)*1.03-10.9*(1-(1-min(1,max(0,t-6)/26))**2)


body = objects['Load']
drivers = [o for o in rig.objects if o.type=='EMPTY']
base = {o.name:o.matrix_basis.copy() for o in drivers}
pivot = (0,1,4)
frozen = base['Load'].inverted()
legs = [o for o in drivers if o.name.endswith((' plant',' flex'))]
shoulder = empty('Crushed socket',body)
crown = empty('Folding halo',body)
chain = empty('Loose chains',body)
for o in list(objects):
    if o.name.startswith('Shoulder L ') or o.name.startswith(('Puncture','Torn deltoid','Bent staple')):
        o.parent = shoulder
    elif o.name.startswith('Cathedral halo'):
        o.parent = crown
    elif o.name.startswith('Chains '):
        o.parent = chain

camera = scene.camera
camera.animation_data_clear()
camera.data.lens = 40
core = objects['Core'].data
core.animation_data_clear()
checks = [o for o in objects if o.type=='MESH' and o.name.startswith((
    'Reliquary','Cathedral','Shoulder L Marrow','Trunk','Foreleg L | Hook','Hind leg L | Hook',
    'Reaper L Honed','Reaper L Forged','Reaper R Honed','Mane','Shroud','Chains','Fused cranial'))]
coords = {}
for o in checks:
    v = np.empty(len(o.data.vertices)*3,dtype=np.float32)
    o.data.vertices.foreach_get('co',v)
    coords[o.name] = v.reshape(-1,3)


def low(o):
    m = np.asarray(o.matrix_world)
    vertices = coords[o.name]
    if o.modifiers:
        data = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
        data.vertices.foreach_get('co',vertices.reshape(-1))
    heights = vertices[:,0]*m[2,0]+vertices[:,1]*m[2,1]+vertices[:,2]*m[2,2]+m[2,3]
    return o.matrix_world @ Vector(vertices[heights.argmin()])


contacts = {}
centers = {}
for f in range(10,97):
    scene.frame_set(f)
    y = travel(f)
    x = track(f,(29,0),(31,-.42),(34,-.55),(37,.27),(46,5.04),(56,7.36),(68,7.02),ease=False)
    z = track(f,(30,5.03),(31,5.09),(32,5.06),(33,4.92),(34,4.66),(35,4.33),(36,3.98),ease=False)
    if f>=30:
        roll = track(f,(30,0),(31,8),(32,11),(34,39),(36,72),(37,80),(39,93),(42,134),(45,175),
                     (48,199),(51,207),(55,187),(59,161),(63,154),(68,164),(75,161),(96,161),ease=False)
        yaw = track(f,(30,3),(31,11),(32,12),(36,24),(42,32),(51,39),(65,45),(96,45))
        pitch = track(f,(30,0),(34,5),(36,10),(39,2),(45,-4),(49,4),(56,-2),(65,1),(96,1))
        force = track(f,(30,0),(31,1),(33,.92),(37,.74),(48,.35),(68,.23))
        drag = track(f,(30,0),(34,1),(37,-.7),(43,1),(48,-.56),(54,.43),(64,0))
        collapse = track(f,(30,0),(32,.68),(35,1),(40,1),(48,.67),(58,.53),(74,.63))
        breath = math.sin((f-62)*.27)*smooth((f-57)/12)
        key(shoulder,pose((2,-1,5),(13*force,8*force,12*force),(-.32*force,.72*force,-.22*force)),f)
        key(crown,pose((0,0,5.45),(track(f,(30,0),(35,0),(41,-24),(45,-55),(49,-43),(54,-54),(62,-51)),0,0)),f)
        key(chain,pose((0,-.8,5.4),(drag*17,track(f,(30,0),(36,-21),(43,-35),(48,10),(52,-14),(58,3),(65,-10)),drag*9)),f)
        key(objects['Aftershock'],pose((0,-1,5.6),(drag*14,drag*-12,drag*15)),f)
        key(objects['Haunches'],pose((0,1,4),(drag*7,track(f,(30,0),(36,-20),(41,-7),(47,11),(55,-6),(65,0)),drag*-11)),f)
        key(objects['Track'],mix(base['Track'],pose((0,-3.15,5.3),
            (track(f,(30,2),(31,-23),(33,-20),(37,16),(40,9),(45,-13),(51,9),(57,-7),(65,3),(96,6))+breath*3,
             -10*drag,-24*force+6*drag),(-.22*force,.32*force,0)),smooth((f-30)/1.1)),f)
        key(objects['Bite'],pose((0,-4,5.12),(track(f,(30,-19),(32,1),(37,-27),(42,-8),(46,-26),(55,0),(64,-17),(96,-8))+breath*6,0,0)),f)
        for side,sign in [('L',1),('R',-1)]:
            if side=='L':
                angles = (track(f,(30,-10),(32,-9),(35,9),(42,3),(56,-12))+drag*4,8*collapse,-65*collapse+track(f,(47,0),(59,34),(68,27)))
                hook = (6,22*collapse,-48*collapse+track(f,(46,0),(62,36)))
            else:
                angles = (track(f,(30,0),(35,-22),(41,-12),(46,18),(51,23),(57,0),(64,-6))+breath*2,
                          -6*drag,track(f,(30,0),(36,15),(43,8),(50,29),(58,-18),(68,-26)))
                hook = (28*drag+track(f,(49,0),(63,-35),(69,-27)),18*drag,15*drag)
            for name,p,rot in [('Shoulder ',(1.76*sign,-2,4.01),angles),('Scythe ',(4.47*sign,-3.86,2.88),hook)]:
                control = objects[name+side]
                key(control,mix(base[control.name],pose(p,rot),smooth((f-30)/(2 if sign==1 else 4))),f)
        rotation = Euler((math.radians(pitch),math.radians(roll),math.radians(yaw))).to_matrix().to_4x4()
        torso = Matrix.Translation((x,y+1,z)) @ rotation @ Matrix.Translation(-Vector(pivot))
        key(body,torso,f)
        for leg in legs:
            hind = leg.name.startswith('Hind')
            s = 1 if ' L ' in leg.name else -1
            u = f-(3 if hind else 0)-(2 if s<0 else 0)
            kick = track(u,(30,0),(35,-1),(39,.4),(45,1),(50,-.73),(56,.55),(61,-.3),(67,.1),(76,0))
            bend = track(u,(30,0),(35,.66),(38,1),(45,.08),(52,1),(58,.48),(65,.85),(75,.69))
            if not hind and s==1:
                bend += track(f,(31,0),(35,1.13),(36,1.04),(37,.45),(40,0))
            pivot_leg = (s*1.52,3.8,4.26) if hind else (s*2.7,-.65,4.26)
            flex = leg.name.endswith('flex')
            angle = kick*(15 if flex else 35)
            target_pose = pose(pivot_leg,(angle,s*(13 if flex else 21)*bend,0),
                               (0,0,bend*(.35 if flex else .81)))
            key(leg,torso @ mix(frozen @ base[leg.name],target_pose,smooth((f-30)/6)),f)
        bpy.context.view_layer.update()
        points = {o.name:low(o) for o in checks}
        contact = min((p for n,p in points.items() if n.startswith(('Reliquary','Cathedral','Shoulder','Trunk','Mane','Fused'))),key=lambda p:p.z)
        if f>=36:
            bump = track(f,(36,0),(38,.22),(40,0),(45,0),(47,.15),(49,0),(96,0))
            dz = .008-contact.z+bump
            for o in [body,*legs]:
                o.location.z += dz
                o.keyframe_insert('location',frame=f)
            z += dz
            for p in points.values():
                p.z += dz
        bpy.context.view_layer.update()
        for o in checks:
            if o.name.startswith(('Chains','Shroud')) and points[o.name].z<0:
                if not o.data.shape_keys:
                    o.shape_key_add(name='Rest')
                shape = o.shape_key_add(name=f'Ground {f}')
                local = o.matrix_world.inverted().to_3x3() @ Vector((0,0,1))
                for v in shape.data:
                    depth = .012-(o.matrix_world @ v.co).z
                    if depth>0:
                        v.co += local*depth
                for i,value in [(-1,0),(0,1),(1,0)]:
                    shape.value = value
                    shape.keyframe_insert('value',frame=f+i)
        contacts[f] = points
        key(objects['Tracking lights'],Matrix.Translation((x,y,0)),f)
        core.energy = track(f,(30,90),(31,18),(36,55),(45,32),(57,230),(72,155),(96,145))+breath*36
        core.keyframe_insert('energy',frame=f)
    centers[f] = Vector((x,y+1,z))
    jolt = track(f,(35,0),(36,-.38),(37,.24),(39,-.08),(41,0),(45,-.23),(46,.12),(49,0))
    pan = smooth((f-32)/24)
    camera.location = (10+max(0,y)*.42+pan*10,-27+.48*y,5.7+pan*6.8)
    aim = Vector((x+1.6*pan,y-1.6,4.43+jolt+track(f,(31,0),(37,1.24),(43,1),(54,.32))))
    camera.rotation_euler = (aim-camera.location).to_track_quat('-Z','Y').to_euler()
    camera.rotation_euler.rotate_axis('Z',jolt*.052)
    camera.data.lens = track(f,(10,49),(28,48),(36,37),(43,30),(51,28),(96,32))
    camera.data.keyframe_insert('lens',frame=f)
    camera.keyframe_insert('location',frame=f)
    camera.keyframe_insert('rotation_euler',frame=f)

def material(name,color,roughness,metal=0,glow=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = (*color,1)
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metal
    if glow:
        shader.inputs['Emission Color'].default_value = (*color,1)
        shader.inputs['Emission Strength'].default_value = glow
    return mat


def lamp(parent,p,color,radius,keys):
    data = bpy.data.lights.new('Bounce','POINT')
    data.color = color
    data.shadow_soft_size = radius
    o = bpy.data.objects.new('Bounce',data)
    fx.objects.link(o)
    o.parent = parent
    o.location = p
    for f,power in keys:
        data.energy = power
        data.keyframe_insert('energy',frame=f)
    return o


fire = material('Blast', (1,.31,.024),.34,0,17)
flare = material('Powder', (1,.07,.004),.34,0,5)
blood = material('Arterial',(.25,.002,.003),.19,.06)
dark = material('Clotted',(.065,.0004,.0008),.25)
chips = material('Stage rubble',(.062,.045,.04),.91)
bone = material('Spall',(.59,.38,.2),.48)
lamp(None,(3,-1.7,6.6),(1,.28,.05),1.35,[(29,0),(30,5300),(31,1050),(32,0)])

meshes = {}
for mat in (blood,dark,bone,fire,flare,chips):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2 if mat in (blood,dark) else 1,radius=1)
    seed = bpy.context.object
    seed.data.materials.append(mat)
    meshes[mat.name] = seed.data
    bpy.data.objects.remove(seed,do_unlink=True)


def fragment(mat,parent=None):
    o = bpy.data.objects.new(mat.name,meshes[mat.name])
    fx.objects.link(o)
    o.parent = parent
    return o


def spray(frame,origin,count,kind):
    for i in range(count):
        a = rng.uniform(0,math.tau)
        spark = kind=='spark'
        wound = kind=='wound'
        if wound:
            mat = rng.choice([blood,blood,blood,dark,dark,bone])
            v = Vector((rng.uniform(-8,28),rng.uniform(-8,19),rng.uniform(-7,21)))
            radius = rng.uniform(.022,.099)
        else:
            mat = rng.choice([fire,flare]) if spark else chips
            speed = rng.uniform(7,28) if spark else rng.uniform(3,14)
            v = Vector((math.cos(a)*speed,math.sin(a)*speed-6,rng.uniform(1,12)))
            radius = rng.uniform(.016,.039) if spark else rng.uniform(.045,.15)
        o = fragment(mat)
        start = origin+Vector((rng.uniform(-.25,.25),rng.uniform(-.25,.25),.025))
        life = rng.randint(4,10) if spark else rng.randint(12,21)
        vec(o,'scale',(0,0,0),frame-1)
        for k in range(life+1):
            t = (k+.2)/24
            p = start+v*t-Vector((0,0,29*t*t))
            vel = v-Vector((0,0,58*t))
            r = radius*(1-(k/life)**2)
            if p.z<0 or k==life:
                vec(o,'scale',(0,0,0),frame+k)
                break
            vec(o,'location',p,frame+k)
            vec(o,'rotation_euler',vel.to_track_quat('Z','Y').to_euler(),frame+k)
            length = min(.43,vel.length*.014) if spark or (wound and mat!=bone) else r*1.52
            vec(o,'scale',(r,r*.83,length*(1-k/life)),frame+k)


scene.frame_set(30)
wound = Vector((2.46,-2.14,5.63))
impact = shoulder.matrix_world @ wound
spray(30,impact,142,'wound')
spray(31,impact+Vector((0,-1.23,0)),67,'wound')
for i in range(30):
    o = fragment(rng.choice((blood,dark)),shoulder)
    o.location = wound+Vector((rng.uniform(-.48,.46),rng.uniform(-.12,.12),rng.uniform(-.42,.37)))
    vec(o,'scale',(0,0,0),29)
    vec(o,'scale',(rng.uniform(.06,.18),.107,rng.uniform(.075,.24)),30)

for f in (36,38,41,44,46,49,53,56):
    candidates = [p for name,p in contacts[f].items() if name.startswith(('Reliquary','Cathedral','Mane','Trunk'))]
    p = min(candidates,key=lambda v:v.z).copy()
    p.z = .045
    p.y -= .94
    power = 870 if f in (36,44) else 170
    lamp(None,p+Vector((0,-.65,.32)),(1,.19,.021),.67,[(f-1,0),(f,power),(f+2,0)])
    spray(f,p,62 if f in (36,44) else 19,'spark')
    if f in (36,44):
        spray(f,p,52,'rubble')
    for i in range(11):
        o = fragment(rng.choice([dark,dark,blood]))
        o.location = (p.x+rng.uniform(-1.32,1.32),p.y+rng.uniform(-1,1),.009)
        o.rotation_euler.z = .45
        r = rng.uniform(.055,.38)
        vec(o,'scale',(0,0,0),f-1)
        vec(o,'scale',(r*.4,r*2,.011),f+1)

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
    for f in ([28,30,31,34,36,40,44,48,54,64,80] if draft else range(10,97)):
        scene.frame_set(f)
        if '--profile' in sys.argv:
            scene.camera = scene.objects['Profile']
            scene.camera.location.y = centers[f].y
            scene.camera.data.ortho_scale = 24
        scene.render.filepath = str(job / (('test' if draft else 'fall')+f'-{f:04d}.png'))
        bpy.ops.render.render(write_still=True)
