from pathlib import Path
import math
import random
import sys
import bpy
import bmesh
import numpy as np
from mathutils import Vector as V, Matrix as M
from mathutils.kdtree import KDTree
from math import sin, cos, pi

root = Path(__file__).resolve().parents[1]
s = bpy.context.scene
assert Path.cwd()==root and s.name=='Pit Razor | Material study'
assert Path(bpy.data.filepath).resolve()==root/'outputs/pit-razor-materials/pit-razor-materials.blend'
job = root/'outputs/disposable/razor-rush'
out = root/'outputs/pit-razor-rush'
for path in (job,out):
    assert path.resolve().is_relative_to(root)
    path.mkdir(parents=True,exist_ok=True)
(job/'.keep').touch()
target = out/'pit-razor-charge.blend'
save = '--save' in sys.argv
if save and target.exists():
    raise FileExistsError(target)
s.name = 'Pit Razor | Last charge'
s.frame_start,s.frame_end,s.render.fps = 1,156,24
s.frame_set(1)
s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage = 960,640,100
s.render.filepath = str(job/'rush-')
s.cycles.samples = 10
s.cycles.max_bounces = 2
s.cycles.use_denoising = True
s.render.use_persistent_data = True
s.render.image_settings.file_format = 'PNG'
s.render.image_settings.color_mode = 'RGB'
s.render.image_settings.compression = 12
s.render.fps_base = 1
F = V((.755,-.656,0)).normalized()
R = V((-F.y,F.x,0))
Z = V((0,0,1))
I = M.Identity(4)
T = M.Translation
def rot(axis,angle):
    return M.Rotation(angle,4,axis)
def p(x,y,z):
    return R*x+F*y+Z*z
def local(v):
    return v.dot(R),v.dot(F),v.z
def pivot(a,r,b=None):
    return T(a if b is None else b)@r@T(-a)
def clamp(t):
    return max(0,min(1,t))
def ease(t):
    t = clamp(t)
    return t*t*(3-2*t)
def cue(f,a,b):
    return ease((f-a)/(b-a))
def track(f,*keys):
    for (a,v),(b,w) in zip(keys,keys[1:]):
        if f<=b:
            return v+(w-v)*cue(f,a,b)
    return keys[-1][1]

H = p(-.28,-.43,3.09)
N = p(.40,.79,4.7)
J = p(.49,1.14,4.77)
B = p(.1,-.22,4.05)
sides = {
'L':(p(-.84,-.33,2.96),p(-1.11,.03,2.44),p(-2.8,-.19,.89),p(-.53,.02,4.55),p(-1.71,-.69,4.10)),
'R':(p(.39,-.44,2.69),p(1.58,.31,1.85),p(1.32,-.65,.67),p(1.23,-.05,4.21),p(1.51,.14,3.65))}
bones = {'Hips':(H,H+Z*.4),'Spine':(H,B),'Skull':(N,N+F*.6),'Jaw':(J,J-Z*.5),
         'Mane':(N+Z*.57,N+Z*.57-F),'Tie':(J,J-R*.5),'Hide':(H,H-Z*.6)}
for side,(h,k,a,u,e) in sides.items():
    bones.update({'Thigh'+side:(h,k),'Shin'+side:(k,a),'Foot'+side:(a,a-Z*.6),
                  'Arm'+side:(u,e),'Blade'+side:(e,e-Z*.7)})
arm = bpy.data.armatures.new('Pit Razor motion')
rig = bpy.data.objects.new('Pit Razor motion',arm)
s.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
for name,(start,end) in bones.items():
    b = arm.edit_bones.new(name)
    b.head,b.tail = start,end
bpy.ops.object.mode_set(mode='OBJECT')
rig.select_set(False)
rig.hide_render = True
rest = {b.name:b.matrix_local.copy() for b in arm.bones}
body = []
decals = []
for obj in list(s.objects):
    if obj.hide_render or obj.type not in ('MESH','CURVE'):
        continue
    cid = obj.users_collection[0].name[:2]
    if cid=='09':
        decals.append(obj)
        continue
    if cid not in ('01','02','03','04','05','06','07','10'):
        continue
    for m in list(obj.modifiers):
        if m.type in ('COLLISION','CLOTH'):
            obj.modifiers.remove(m)
    body.append((obj,cid))


def skin(obj,cid,v,center):
    x,y,z = local(v)
    name = obj.name.split('.')[0]
    side = 'L' if center.dot(R)<.03 else 'R'
    def blend(a,b,t):
        if t>=1:
            return {b:1}
        if t<=0:
            return {a:1}
        return {a:1-t,b:t}
    if cid=='01':
        if name=='Carotid':
            return blend('Spine','Skull',ease((y-.35)/.97))
        return blend('Hips','Spine',ease((z-3.05)/.84))
    if cid=='03':
        return {'Blade'+side:1}
    if cid=='02':
        if name in ('Wrist shackle','Rivet','Cuff rim'):
            return {'Blade'+side:1}
        if name.startswith('Far'):
            side = 'R'
        h,k,a,u,e = sides[side]
        t = (v-e).dot((e-u).normalized())*.6+(e.z-z)*.68
        if (v-u).length<.42:
            return blend('Spine','Arm'+side,ease((v-u).length/.42))
        return blend('Arm'+side,'Blade'+side,ease(.51+t*1.9))
    if cid=='04':
        if name.startswith(('Near','Knee','Quad','Flexor')):
            side='L'
        if name.startswith(('Far','Vastus')):
            side='R'
        h,k,a,u,e = sides[side]
        if z<a.z+.32:
            return blend('Foot'+side,'Shin'+side,ease((z-a.z+.12)/.44))
        return blend('Thigh'+side,'Shin'+side,ease(.5+(k.z-z)*1.6))
    if cid=='05':
        if name=='Trouser cuff':
            return blend('Hips','Thigh'+side,ease((3.1-z)/.51))
        return {'Hips':1}
    if cid=='06':
        if name.startswith(('Lower','Chin','Mandible','Jaw plate','Far jaw','Lip','Gore')) or (name in ('Gum socket','Rivet','Far fang') and z<4.64):
            return {'Jaw':1}
        return {'Skull':1}
    if name=='Split leather':
        return blend('Hips','Hide',ease((3.03-z)/.66))
    if name=='Blindfold tail':
        return blend('Skull','Tie',ease((v-J).length/1.14))
    return {'Skull':1}


def bind(obj,weights):
    groups = {}
    for i,parts in enumerate(weights):
        for name,value in parts.items():
            groups.setdefault((name,round(value,2)),[]).append(i)
    for (name,value),indices in groups.items():
        group = obj.vertex_groups.get(name) or obj.vertex_groups.new(name=name)
        group.add(indices,value,'REPLACE')
    mod = obj.modifiers.new('Motion','ARMATURE')
    mod.object = rig

points = []
weights = []
edges = {'L':[], 'R':[]}
for obj,cid in body:
    if cid=='07':
        old = obj.matrix_world.copy()
        obj.parent = rig
        obj.parent_type = 'BONE'
        obj.parent_bone = 'Mane'
        obj.matrix_world = old
        obj.matrix_parent_inverse = (rest['Mane']@T((0,arm.bones['Mane'].length,0))).inverted()
        obj.matrix_basis = old
        continue
    verts = [obj.matrix_world@v.co for v in obj.data.vertices]
    center = sum(verts,V())/len(verts)
    w = [skin(obj,cid,v,center) for v in verts]
    bind(obj,w)
    if cid in ('01','02','03','04','06'):
        points.extend(verts)
        weights.extend(w)
    if cid=='03' and obj.name.startswith(('Punched cleaver','Honed edge')):
        edges['L' if center.dot(R)<.03 else 'R'].extend(verts)
tree = KDTree(len(points))
for i,v in enumerate(points):
    tree.insert(v,i)
tree.balance()
for obj in decals:
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    obj.data.bevel_resolution = 0
    bpy.ops.object.convert(target='MESH')
    bind(obj,[weights[tree.find(obj.matrix_world@v.co)[1]] for v in obj.data.vertices])
bpy.ops.object.select_all(action='DESELECT')

cloud = {}
for name in bones:
    subset = [tuple(v) for v,w in zip(points,weights) if w.get(name,0)>.55]
    if subset:
        cloud[name] = np.asarray(subset)
def floor(name,m):
    return float((cloud[name]@np.asarray(m[2][:3])).min()+m[2][3])

def reach(name,a,b):
    start,end = bones[name]
    r = (end-start).rotation_difference(b-a).to_matrix().to_4x4()
    return pivot(start,r@M.Scale((b-a).length/(end-start).length,4,(end-start).normalized()),a)

def pose(f):
    time = f-1
    breath = sin(time*pi/18)
    look = cue(f,18,26)
    load = cue(f,35,45)-cue(f,45,54)
    run = cue(f,44,57)
    t = min(f,99)
    phase = (t-53)*pi/7
    step = cos(phase)
    wave = sin(phase)
    hit = cue(f,99,101)
    release = cue(f,104,113)
    fall = cue(f,109,128)
    slam = cue(f,121,129)
    bounce = cue(f,129,133)-cue(f,133,141)
    dying = cue(f,103,127)
    rush = run*(1-cue(f,100,109))
    distance = .405*(t-99) if t>=53 else -18.63+.405*((max(t-43,0)**2)/20-5)
    distance += track(f,(99,0),(101,.46),(104,.49),(114,1.56),(129,2.44),(143,2.95))
    sway = -.12*wave*rush+.085*sin(time*.13)*(1-run)
    lift = -.51*load+.04*breath*(1-run)+rush*(-.26-.17*cos(2*phase-.86))
    lift += .18*hit-.45*release-1.04*fall-1.11*slam+.22*bounce
    move = p(sway-.64*dying,distance,lift)
    turn = .14*wave*rush-.18*look+.36*hit+.58*dying
    hip = pivot(H,rot(Z,turn)@rot(F,.075*step*rush-.33*dying)@rot(R,.34*fall),H+move)
    lean = .08*breath*(1-run)+.19*load+.23*rush-.52*hit+.65*release+.23*fall+.18*slam-.16*bounce
    twist = -.24*step*rush+.05*breath+.45*hit-.38*release
    spine = hip@pivot(H,rot(Z,twist)@rot(F,-.08*wave*rush-.23*hit-.29*fall)@rot(R,lean))
    roll = cue(f,110,129)
    def settle(matrix,point,offset,rotation):
        mix = matrix.to_quaternion().slerp(rotation.to_quaternion(),roll)
        return pivot(point,mix.to_matrix().to_4x4(),(matrix@point).lerp(offset,roll))
    landed = p(-.94,distance-.65,.87+.19*bounce)
    hip = settle(hip,H,landed,rot(Z,.61)@rot(F,-.19)@rot(R,.25))
    flat = rot(Z,.29)@rot(F,-1.18+.16*bounce)@rot(R,.09)
    spine = settle(spine,H,landed,flat)
    head = spine@pivot(N,rot(Z,.23*(1-look)-.01*look+.13*wave*rush+.56*hit-.76*release)@
                        rot(R,-.64*lean+.10*breath*(1-run)-.32*hit+.42*release+.32*slam))
    head = settle(head,N,spine@N,flat@rot(Z,.15)@rot(R,.13+.19*bounce))
    jaw = head@pivot(J,rot(R,-.04*breath*(1-fall)-.075*look-.09*rush-.12*hit+.18*fall))
    mane = head@pivot(N+Z*.56,rot(R,.06*sin(time*.2)*(1-fall)+.18*rush*sin(phase-.9)+.32*hit-.49*release-.13*fall))
    tie = head@pivot(J,rot(R,-.36+.23*sin(time*.37)*(1-fall)+.33*rush*sin(phase+.3)))
    hide = hip@pivot(H,rot(R,-.19*rush+.24*wave*rush-.53*fall)@rot(F,.09*sin(time*.28)*(1-fall)))
    m = {'Hips':hip,'Spine':spine,'Skull':head,'Jaw':jaw,'Mane':mane,'Tie':tie,'Hide':hide}
    for side,(h,k,a,u,e) in sides.items():
        sign = -1 if side=='L' else 1
        theta = phase+(pi if side=='R' else 0)
        cycle = (theta/(2*pi))%1
        swing = clamp((cycle-.36)/.64)
        foot_y = .405*(2.52-cycle*14+14*ease(swing))
        foot_z = 1.18*sin(pi*swing)**2
        foot_x = -.26+sign*(1.12+.19*sin(pi*swing))
        anchor = a+F*distance
        stride = p(foot_x,distance-.4+foot_y,a.z+foot_z)
        ankle = anchor.lerp(stride,cue(f,45 if side=='L' else 49,53 if side=='L' else 59))
        ankle = ankle.lerp(p(-.52+sign*1.35,distance-1.53+sign*.8,a.z-.13),cue(f,102,122))
        ankle = ankle.lerp(p(-2.39+sign*.71,distance-2.39+sign*1.16,.41),cue(f,120,133))
        foot_rot = rot(Z,-sign*.25*rush+.54*dying)@rot(R,-.52*sin(2*pi*swing)*rush+.95*fall)
        foot = pivot(a,foot_rot,ankle)
        dz = max(0,-floor('Foot'+side,foot))
        foot = T(Z*dz)@foot
        ankle.z += dz
        thigh = hip@h
        knee = (k+F*distance).lerp(thigh+p(sign*.58,.66+.54*cos(theta+.38),-.79+.34*sin(theta-.4)),run)
        knee += Z*(-.32*load+.13*hit)
        knee = knee.lerp(p(-1.37+sign*.4,distance-.91+sign*.82,.42+.16*bounce),dying)
        m['Foot'+side] = foot
        m['Thigh'+side] = reach('Thigh'+side,thigh,knee)
        m['Shin'+side] = reach('Shin'+side,knee,ankle)
        pump = -cos(theta-.36)*rush
        lift_arm = cue(f,87,98) if side=='L' else 0
        shoulder = spine@u
        bend = rot(R,-.73*pump-.08*breath+.17*load-.74*lift_arm+(.84 if side=='L' else -.91)*hit)
        arm = pivot(u,rot(Z,-sign*(.17+.59*pump+.3*lift_arm))@rot(F,-sign*(.09-.25*hit))@bend,shoulder)
        elbow = arm@e
        extended = p(.06+sign*.34,distance-.52-sign*1.26,(.58 if sign>0 else .32)+.22*bounce)
        elbow = elbow.lerp(extended,dying)
        arm = reach('Arm'+side,shoulder,elbow)
        blade_r = rot(Z,-sign*(.05+.47*pump))@rot(F,sign*(.05+.19*abs(pump)+.33*hit))@rot(R,
            -.13*breath*(1-run)-.61*pump-.11*rush-1.42*lift_arm-.21*load+(.98 if sign<0 else -.87)*hit)
        blade_r = blade_r.to_quaternion().slerp((rot(Z,-sign*.68)@rot(F,sign*1.41)@rot(R,-.26)).to_quaternion(),dying).to_matrix().to_4x4()
        blade = pivot(e,blade_r,elbow)
        m['Arm'+side] = arm
        m['Blade'+side] = blade
    core = ('Spine','Skull','Jaw','Hips')
    extra = max(0,-min(floor(n,m[n]) for n in core))
    if extra:
        for name in ('Hips','Spine','Skull','Jaw','Tie','Mane','Hide'):
            m[name] = T(Z*extra)@m[name]
        for side,(h,k,a,u,e) in sides.items():
            m['Thigh'+side] = reach('Thigh'+side,m['Hips']@h,m['Shin'+side]@k)
    for side,(h,k,a,u,e) in sides.items():
        blade = m['Blade'+side]
        blade = T(Z*max(0,-floor('Blade'+side,blade)))@blade
        m['Blade'+side] = blade
        m['Arm'+side] = reach('Arm'+side,m['Spine']@u,blade@e)
        thigh = m['Thigh'+side]
        if floor('Arm'+side,m['Arm'+side])<0:
            arm_start = m['Spine']@u
            arm_end = blade@e
            dz = -floor('Arm'+side,m['Arm'+side])
            m['Arm'+side] = reach('Arm'+side,arm_start+Z*dz,arm_end+Z*dz)
            m['Blade'+side] = T(Z*dz)@blade
        contact = cue(f,115,119 if side=='L' else 123)
        if contact:
            blade = m['Blade'+side]
            wrist = blade@e
            verts = np.array([tuple(blade@pt-wrist) for pt in edges[side]])
            direction = V(verts.mean(axis=0))
            axis = direction.cross(-Z).normalized()
            low,high = 0,1.36
            for _ in range(15):
                angle = (low+high)*.5
                clearance = float((verts@np.asarray(rot(axis,angle)[2][:3])).min()+wrist.z)
                if clearance>.018:
                    low = angle
                else:
                    high = angle
            m['Blade'+side] = pivot(wrist,rot(axis,contact*low))@blade
        if floor('Thigh'+side,thigh)<-.01:
            knee = thigh@k
            for _ in range(4):
                knee.z -= min(0,floor('Thigh'+side,thigh))*.27
                thigh = reach('Thigh'+side,m['Hips']@h,knee)
            m['Thigh'+side] = thigh
            m['Shin'+side] = reach('Shin'+side,knee,m['Foot'+side]@a)
    return m,distance

def key(obj,f):
    for prop in ('location','rotation_quaternion','scale'):
        obj.keyframe_insert(data_path=prop,frame=f)

cam = s.camera
cam.data.type = 'PERSP'
cam.data.lens = 34
cam.rotation_mode = 'QUATERNION'
s.objects['Backing'].hide_render = True
lights = [(o,o.location.copy()) for o in s.objects if o.type=='LIGHT']
for name,frame in [('Watch',1),('Coil',36),('Charge',47),('Strike',90),('Blast',100),('Slam',129),('Still',146)]:
    s.timeline_markers.new(name,frame=frame)
previous = {}
poses = {}
for f in range(1,157):
    m,distance = pose(f)
    poses[f] = m
    for name,matrix in m.items():
        bone = rig.pose.bones[name]
        basis = rest[name].inverted()@matrix@rest[name]
        loc,q,scale = basis.decompose()
        if name in previous and q.dot(previous[name])<0:
            q.negate()
        previous[name] = q.copy()
        bone.location,bone.rotation_quaternion,bone.scale = loc,q,scale
        key(bone,f)
    for o,location in lights:
        o.location = location+F*distance
        o.keyframe_insert(data_path='location',frame=f)
    run = cue(f,42,99)
    fall = cue(f,109,138)
    az = -.50+.23*cue(f,1,44)+.21*run+.32*fall
    dist = 14.0+5.8*cue(f,27,52)-9.25*run+1.1*fall
    shake = (.15*math.exp(-max(f-100,0)*.32) if f>=100 else 0)+(.12*math.exp(-max(f-129,0)*.39) if f>=129 else 0)
    center = p(.1-.41*fall,distance,3.16-.09*run-1.94*fall)
    cam.location = center+F*(dist*cos(az))+R*(dist*sin(az))+Z*(.48-.45*run+4.25*fall)
    focus = center+p(shake*sin(f*3.71),0,shake*cos(f*2.35))
    cam.rotation_quaternion = (focus-cam.location).to_track_quat('-Z','Y')
    key(cam,f)
    if f in (1,45,57,79,98,102,112,123,129,150):
        print(f,[(k,round(floor(k,v),2)) for k,v in m.items() if k in cloud],flush=True)


s.world.color = (.034,.031,.042)
s.objects['Concrete'].scale = (4,4,1)
stage = bpy.data.collections.new('11 | Mill floor')
s.collection.children.link(stage)
def material(name,rgb,metal,rough,fire=0):
    m = bpy.data.materials.new(name)
    bs = m.node_tree.nodes['Principled BSDF']
    bs.inputs['Base Color'].default_value = (*rgb,1)
    bs.inputs['Metallic'].default_value = metal
    bs.inputs['Roughness'].default_value = rough
    bs.inputs['Emission Color'].default_value = (*rgb,1)
    bs.inputs['Emission Strength'].default_value = fire
    return m
joint = material('Joint',(.009,.007,.006),.58,.51)
glow = material('Furnace',(.95,.105,.006),.15,.42,1.3)
rail = material('Gunmetal',(.094,.082,.073),.79,.31)
def box(x,y,z,w,d,h,mat):
    mesh = bpy.data.meshes.new(mat.name)
    mesh.from_pydata([(a*.5,b*.5,c*.5) for a in (-1,1) for b in (-1,1) for c in (-1,1)],[],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)])
    o = bpy.data.objects.new(mat.name,mesh)
    o.location = p(x,y,z)
    o.rotation_euler.z = math.atan2(R.y,R.x)
    o.scale = (w,d,h)
    o.data.materials.append(mat)
    stage.objects.link(o)
for i in range(-10,6):
    box(0,i*3,.003,32,.032,.006,joint)
    for sign in (-1,1):
        box(sign*4.8,i*3,.015,.42,2.96,.028,rail)
        box(sign*4.8,i*3,.033,.081,2.28,.01,glow)
        if i%2==0:
            box(sign*8.6,i*3,5,1.05,1,10,rail)
            box(sign*8.6,i*3+.52,3,.14,.08,4.7,glow)
            box(sign*8.04,i*3,2,.08,.23,2.65,glow)
for sign in (-1,1):
    box(sign*11,0,7,.34,68,14,joint)
    box(sign*2.7,0,.002,.025,62,.004,joint)
box(0,-31,7,24,1,14,joint)
box(0,0,12,25,66,.5,joint)
for i in range(-7,8):
    box(i*1.17,-30.46,3,.06,.05,4.5,glow)
rng = random.Random(962)
rand = rng.uniform
blood = material('Spray',(.153,.0008,.001),.06,.22)
dark = material('Pooling blood',(.045,.0003,.0006),.12,.25)
shard = material('Bone chips',(.52,.28,.13),.04,.46)
flash = material('Sparks',(1,.41,.035),0,.29,12)
for mat in (blood,dark):
    bs = mat.node_tree.nodes['Principled BSDF']
    bs.inputs['Coat Weight'].default_value = .83
    bs.inputs['Coat Roughness'].default_value = .13
    bs.inputs['Emission Color'].default_value = (.035,.0001,.0001,1)
    bs.inputs['Emission Strength'].default_value = .32
fx = bpy.data.collections.new('12 | Impact')
s.collection.children.link(fx)
templates = {}
for material_slot in [blood,dark,shard,flash]:
    mesh = bpy.data.meshes.new(material_slot.name)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm,subdivisions=2,radius=1)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(material_slot)
    if material_slot!=shard:
        for poly in mesh.polygons:
            poly.use_smooth=True
    templates[material_slot] = mesh

def drop(mat):
    o = bpy.data.objects.new(mat.name,templates[mat])
    o.rotation_mode = 'QUATERNION'
    fx.objects.link(o)
    return o

def blast(start,origin,count,sparks=False):
    for i in range(count):
        seed = start+rng.choice([0,0,0,1,1,2])
        bone = i%17==0
        obj = drop(flash if sparks else shard if bone else rng.choice([blood,blood,dark]))
        size = rand(.012,.036) if sparks else rand(.009,.048) if i%10 else rand(.045,.111)
        src = origin+p(rand(-.34,.34),rand(-.16,.22),rand(-.22,.21))
        vel = p(rand(-.68,.74),rand(-.46,.22),rand(-.17,.54))
        if i%3==0:
            vel *= .56
        if sparks:
            vel = p(rand(-.51,.25),rand(-.23,.36),rand(.05,.34))
            src.z = .12
        if start>115:
            vel *= .62
            src.z = .25
        obj.scale = (0,0,0)
        obj.keyframe_insert(data_path='scale',frame=seed-1)
        gravity = .043
        for age in range(40):
            v = vel-Z*gravity*age
            obj.location = src+vel*age-Z*(.5*gravity*age*age)
            obj.rotation_quaternion = v.to_track_quat('Z','Y')
            stretch = min(v.length*.47,size*rand(1.35,6.1))
            obj.scale = (size,size*.72,stretch)
            if obj.location.z<.035 or (sparks and age>6):
                obj.location.z = .016
                obj.scale = (0,0,0) if sparks else (size*2.9,size*1.4,.011 if not bone else size*.56)
                obj.rotation_quaternion = rot(Z,rand(-pi,pi)).to_quaternion()
                key(obj,seed+age)
                break
            key(obj,seed+age)

wound = poses[99]['Spine']@p(.17,.48,4.27)
blast(100,wound,395)
blast(119,p(-1.48,2.4,.15),50,True)
blast(126,p(.53,2.61,.3),82)
for i in range(41):
    obj = drop(dark if i%4 else blood)
    a = rand(-pi,pi)
    r = rand(.03,1.22)
    obj.location = p(.46+r*cos(a),3.29+.79*r*sin(a),.014+i*.00042)
    obj.scale = (0,0,0)
    obj.keyframe_insert(data_path='scale',frame=123+int(9*r))
    obj.scale = (rand(.29,.93),rand(.15,.55),.012)
    obj.rotation_quaternion = rot(Z,a).to_quaternion()
    obj.keyframe_insert(data_path='scale',frame=rng.randint(144,164))
lamp = bpy.data.lights.new('Muzzle','POINT')
lamp.color = (1,.49,.21)
lamp.shadow_soft_size = 1.15
burst = bpy.data.objects.new('Muzzle',lamp)
fx.objects.link(burst)
burst.location = wound+F*3.2+Z*.56
for frame,value in [(99,0),(100,4100),(101,880),(102,100),(103,0)]:
    lamp.energy = value
    lamp.keyframe_insert(data_path='energy',frame=frame)

s.cycles.device = 'CPU'
s.frame_set(1)
if save:
    sys.path.insert(0,str(root/'scripts'))
    from mix_pit_razor_rush import mix
    mix()
    editor = s.sequence_editor_create()
    track = editor.strips.new_sound('Last charge',str(job/'foley.wav'),1,1)
    track.sound.pack()
    bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
if '--preview' in sys.argv:
    s.render.resolution_percentage = 48
    s.cycles.samples = 3
    for f in map(int,sys.argv[sys.argv.index('--preview')+1:]):
        s.frame_set(f)
        s.render.filepath = str(job/f'check-{f:03d}.png')
        bpy.ops.render.render(write_still=True)
if '--render' in sys.argv:
    bpy.ops.render.render(animation=True)
