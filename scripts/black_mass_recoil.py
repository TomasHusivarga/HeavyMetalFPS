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
target = folder / 'black-mass-counterroll.blend'
draft = '--draft' in sys.argv
if not draft and target.exists():
    raise FileExistsError(target)
job = root / 'outputs/disposable/recoil'
job.mkdir(parents=True,exist_ok=True)
(job / '.keep').touch()
scene.frame_start,scene.frame_end = 10,153
scene.render.filepath = '//../../../outputs/disposable/recoil/fall-'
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
for label,f in [('Fire',30),('Buckling',31),('Shoulder',36),('Halo',44),('Ribs exposed',56),('Kick',64),('Hip drive',82),('Catch',96),('Load',106),('Snarl',128)]:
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
    'Reliquary','Cathedral','Shoulder L Marrow','Shoulder R Marrow','Trunk','Foreleg','Hind leg',
    'Reaper L','Reaper R','Mane','Shroud','Chains','Fused cranial'))]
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
lenses = {}
for f in range(10,154):
    scene.frame_set(f)
    y = travel(f)
    x = track(f,(29,0),(31,-.42),(34,-.55),(37,.27),(46,5.04),(56,7.36),(68,7.02),ease=False)
    z = track(f,(30,5.03),(31,5.09),(32,5.06),(33,4.92),(34,4.66),(35,4.33),(36,3.98),ease=False)
    if f>=30:
        force = track(f,(30,0),(31,1),(33,.92),(37,.74),(48,.35),(68,.23))
        def at(*keys):
            return track(f,*keys)
        roll = track(f,(30,0),(31,11),(34,46),(36,73),(39,103),(44,167),(48,201),
                     (52,211),(56,195),(62,154),(66,151),(71,178),(76,207),
                     (80,199),(84,214),(91,279),(96,325),(101,355),(105,367),
                     (112,356),(120,362),(132,358),(142,364),(153,359),ease=False)
        yaw = at((30,2),(39,24),(54,33),(66,26),(77,35),(86,29),(101,41),(123,35),(153,27))
        pitch = at((30,-2),(36,9),(43,-4),(49,7),(56,-5),(63,9),(69,-6),(76,5),
                   (82,-9),(92,5),(100,12),(107,6),(117,9),(128,-7),(135,-5),(145,9),(153,5))
        x = at((30,0),(33,-.45),(42,3.8),(52,8.05),(65,5.25),(76,8.1),(80,7.75),
               (86,9.3),(98,14.2),(105,15.46),(119,15.12),(132,14.92),(147,15.69))
        y += at((30,0),(52,1.1),(65,-.3),(76,1.2),(81,1),(102,5.24),(114,5.17),(135,5.4),(146,4.24))
        z = at((30,5.03),(32,5.05),(36,3.76),(90,3.1),(101,2.88),(106,2.53),
               (115,3.01),(119,2.86),(129,4.12),(136,3.89),(145,3.03),(153,3.46))
        drag = at((30,0),(34,1),(37,-.7),(43,1),(48,-.56),(54,.43),(62,-.51),(68,.73),
                  (74,-.62),(80,.43),(88,-.93),(96,.76),(103,-.78),(110,.36),(119,-.4),(127,.55),(137,-.5),(145,.47),(153,-.15))
        breath = math.sin((f-48)*.53)*smooth((f-44)/8)
        force *= 1-smooth((f-86)/40)
        key(shoulder,pose((2,-1,5),(13*force,8*force,12*force),(-.32*force,.72*force,-.22*force)),f)
        key(crown,pose((0,0,5.45),(track(f,(30,0),(35,0),(41,-24),(45,-55),(49,-43),(54,-54),(62,-51),(84,-46),(105,-16),(130,2),(145,-3)),0,0)),f)
        key(chain,pose((0,-.8,5.4),(drag*17,track(f,(30,0),(36,-21),(43,-35),(48,10),(52,-14),(58,3),(65,-10)),drag*9)),f)
        key(objects['Aftershock'],pose((0,-1,5.6),(drag*14,drag*-12,drag*15)),f)
        key(objects['Haunches'],pose((0,1,4),(drag*7,track(f,(30,0),(36,-20),(41,-7),(47,11),(55,-6),(65,-13),(72,17),(80,8),(86,23),(95,6),(104,-5),(115,0)),drag*-11)),f)
        key(objects['Track'],mix(base['Track'],pose((0,-3.15,5.3),
            (track(f,(30,2),(31,-23),(33,-20),(37,16),(40,9),(45,-13),(51,9),(57,-7),(65,3),(71,-14),(81,11),(88,-8),(104,14),(116,7),(127,-19),(134,-15),(144,11),(153,2))+breath*3,
             -10*drag,-24*force+6*drag),(-.22*force,.32*force,0)),smooth((f-30)/1.1)),f)
        key(objects['Bite'],pose((0,-4,5.12),(track(f,(30,-19),(32,1),(37,-27),(42,-8),(46,-26),(55,0),(64,-17),(73,-28),(84,-3),(91,-21),(105,-26),(117,-12),(126,4),(134,3),(147,-24),(153,-17))+breath*3,0,0)),f)
        for side,sign in [('L',1),('R',-1)]:
            down = max(0,sign*math.sin(math.radians(roll)))
            tuck = smooth((down-.22)/.68)
            t = f-(3 if sign<0 else 0)
            reach = track(t,(30,0),(36,.6),(46,.12),(52,.84),(60,.16),(68,.87),(75,.12),
                          (82,.71),(90,.15),(98,.82),(106,.5),(115,.73),(122,.44),(129,1),(136,.9),(144,.27),(153,.49))
            back = smooth((-math.cos(math.radians(roll))-.25)/.66)
            fold = max(tuck,back*.45)
            angles = (-8-11*reach+back*10,-sign*(6+4*reach),sign*((1-fold)*(8*reach-4)-36*fold))
            hook = (-6-9*reach-5*tuck+back*13,sign*3,sign*(20*fold+3*drag))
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
            pivot_leg = (s*1.52,3.8,4.26) if hind else (s*2.7,-.65,4.26)
            flex = leg.name.endswith('flex')
            kick = track(u,(30,0),(35,-.84),(40,.3),(45,.78),(51,-.66),(58,.89),(64,-.91),
                         (70,.8),(77,-.73),(82,.76),(90,-.4),(97,.14),(104,0))
            bend = track(u,(30,0),(36,1),(43,.71),(49,.15),(56,1),(63,.26),(69,1),(75,.16),
                         (82,1),(93,.88),(100,.62),(109,0))
            if not hind and s>0:
                kick += at((33,0),(35,.48),(37,0))
            fold = pose(pivot_leg,(kick*(15 if flex else 33),s*bend*(9 if flex else 15),0),
                        (0,0,bend*(.35 if flex else .9)))
            current = torso @ mix(frozen @ base[leg.name],fold,smooth((f-30)/6))
            plant = 96+(6 if hind else 0)+(4 if s>0 else 0)
            step = smooth((f-plant+13)/13)
            settle = track(f,(98,-1.05),(106,-1.34),(116,-.83),(121,-1),(129,.06),(137,-.12),(145,-.91),(153,-.58))
            fixed = Matrix.Translation((15.18,-4.76,settle if flex else 0)) @ Matrix.Rotation(math.radians(38),4,'Z')
            key(leg,mix(current,fixed,step),f)
        bpy.context.view_layer.update()
        points = {o.name:low(o) for o in checks}
        contact = min((p for n,p in points.items() if n.startswith(('Reliquary','Cathedral','Shoulder','Trunk','Mane','Fused','Reaper'))),key=lambda p:p.z)
        if f>=36:
            bump = track(f,(36,0),(38,.22),(40,0),(45,0),(47,.15),(49,0),(96,0))
            dz = .008-contact.z+bump
            if f>=92:
                dz = max(dz,0)
            for o in [body,*legs]:
                if o!=body and f>=96+(6 if o.name.startswith('Hind') else 0)+(4 if ' L ' in o.name else 0):
                    continue
                o.location.z += dz
                o.keyframe_insert('location',frame=f)
            z += dz
            for p in points.values():
                p.z += dz
        bpy.context.view_layer.update()
        for foot in legs:
            if not foot.name.endswith(' plant'):
                continue
            depth = -min(low(part).z for part in foot.children if part.name in coords)
            if depth>0:
                for ctrl,weight in [(foot,1),(objects[foot.name.replace('plant','flex')],.65)]:
                    ctrl.location.z += depth*weight
                    ctrl.keyframe_insert('location',frame=f)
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
        core.energy = track(f,(30,90),(31,18),(36,55),(45,32),(57,230),(72,155),(93,172),(111,86),(129,420),(145,170))+breath*36
        core.keyframe_insert('energy',frame=f)
    centers[f] = Vector((x,y+1,z))
    jolt = track(f,(35,0),(36,-.38),(37,.24),(39,-.08),(41,0),(45,-.23),(46,.12),(49,0))
    orbit = track(f,(10,-31),(34,-24),(52,-8),(75,6),(102,18),(123,27),(153,24))
    a = math.radians(orbit)
    distance = track(f,(10,34),(30,24),(43,22),(68,20),(90,23),(113,22),(132,21),(153,19))
    height = track(f,(10,4.1),(29,5.1),(44,9),(66,10.6),(93,8.2),(111,5),(128,3.1),(153,4.4))
    jolt += track(f,(29,0),(30,-.31),(31,.22),(34,0),(94,0),(96,-.3),(98,.13),(101,0),(104,-.24),(108,0))
    aim = Vector((x+.7,y-1.42,track(f,(10,4),(30,4.65),(39,4.35),(49,4.64),(78,4.82),
                  (94,4.1),(106,3.42),(128,4.78),(145,3.86),(153,4.1))+jolt))
    camera.location = (aim.x+distance*math.sin(a),aim.y-distance*math.cos(a),height)
    camera.data.lens = track(f,(10,46),(28,33),(36,24),(45,26),(60,24),(88,24),(107,29),(128,30),(153,28))
    view = (Matrix.Translation(camera.location) @ camera.rotation_euler.to_matrix().to_4x4()).inverted()
    limit = camera.data.lens
    for o in checks:
        if not o.name.startswith('Reaper'):
            continue
        if f<36:
            continue
        m = np.asarray(view @ o.matrix_world)
        xyz = coords[o.name] @ m[:3,:3].T + m[:3,3]
        spread = np.maximum(abs(xyz[:,0]),abs(xyz[:,1])*16/9)
        limit = min(limit,.46*camera.data.sensor_width/np.max(spread/-xyz[:,2]))
    lenses[f] = limit
    camera.rotation_euler = (aim-camera.location).to_track_quat('-Z','Y').to_euler()
    camera.rotation_euler.rotate_axis('Z',jolt*.052)
    camera.keyframe_insert('location',frame=f)
    camera.keyframe_insert('rotation_euler',frame=f)

for f in lenses:
    camera.data.lens = lenses[f] if f<36 else min(v+.036*(f-i)**2 for i,v in lenses.items() if i>=36)
    camera.data.keyframe_insert('lens',frame=f)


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
    scene.render.resolution_percentage = 36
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
    scene.render.use_persistent_data = True
    for f in ([10,23,30,36,40,48,57,65,72,81,87,91,96,101,106,115,128,144,153] if draft else range(10,154)):
        scene.frame_set(f)
        if '--profile' in sys.argv:
            scene.camera = scene.objects['Profile']
            scene.camera.location.y = centers[f].y
            scene.camera.data.ortho_scale = 24
        scene.render.filepath = str(job / (('test' if draft else 'fall')+f'-{f:04d}.png'))
        bpy.ops.render.render(write_still=True)
