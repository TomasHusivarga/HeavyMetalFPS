import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Euler, Matrix, Vector

root = Path(__file__).resolve().parents[1]
folder = root / 'assets/bosses/black-mass-unbound'
scene = bpy.context.scene
assert Path.cwd() == root and Path(bpy.data.filepath) == folder / 'black-mass-bellbreaker.blend'
assert scene.name == '01 | Cold steel' and scene['role'] == 'BOSSFIGHT'
target = folder / 'black-mass-maul.blend'
draft = '--draft' in sys.argv
if not draft and target.exists():
    raise FileExistsError(target)
job = root / 'outputs/disposable/maul'
job.mkdir(parents=True, exist_ok=True)
(job / '.keep').touch()
scene.frame_set(1)
scene.frame_end = 60
scene.timeline_markers.clear()
scene.render.filepath = '//../../../outputs/disposable/maul/hunt-'
scene.cycles.samples = 4
objects = scene.objects
rig = bpy.data.collections['Bellbreaker | controls']
rig.name = 'Maul | motion'
for obj in rig.objects:
    obj.animation_data_clear()
    obj.matrix_basis = Matrix.Identity(4)
objects['Core'].data.animation_data_clear()
for obj in list(bpy.data.collections['Bellbreaker | hot chips'].objects):
    bpy.data.objects.remove(obj,do_unlink=True)
bpy.data.collections.remove(bpy.data.collections['Bellbreaker | hot chips'])
for obj in bpy.data.collections['Blood | 3 second loop'].objects:
    if obj.name.startswith('Spatter'):
        obj.hide_render = True
        obj.hide_set(True)


def driver(name):
    obj = bpy.data.objects.new(name, None)
    rig.objects.link(obj)
    obj.rotation_mode = 'QUATERNION'
    obj.empty_display_size = .25
    return obj


def smooth(t):
    t = min(1,max(0,t))
    return t*t*(3-2*t)


def curve(f,*keys):
    for (a,v),(b,w) in zip(keys,keys[1:]):
        if f <= b:
            return v+(w-v)*smooth((f-a)/(b-a))
    return keys[-1][1]


def pose(pivot,angles,offset=(0,0,0)):
    rotation = Euler(tuple(math.radians(v) for v in angles)).to_matrix().to_4x4()
    return Matrix.Translation(Vector(pivot)+Vector(offset)) @ rotation @ Matrix.Translation(-Vector(pivot))


def key(obj,matrix,f):
    obj.location = matrix.to_translation()
    obj.rotation_quaternion = matrix.to_quaternion()
    obj.keyframe_insert('location',frame=f)
    obj.keyframe_insert('rotation_quaternion',frame=f)


def travel(f):
    if f <= 25:
        return (25-f)*.73+12.6
    if f <= 39:
        return (39-f)*.9
    t = min(1,(f-39)/12)
    return -5.4*t*(2-t)


def flight(f):
    t = max(0,min(1,(f-25)/14))
    return 12.6*t*(1-t)


def bind_leg(obj,control,weight):
    group = obj.vertex_groups.new(name=control.name)
    for vertex in obj.data.vertices:
        w = weight(vertex.co.z)
        if w>0:
            group.add([vertex.index],w,'REPLACE')
    mod = obj.modifiers.new(control.name,'HOOK')
    mod.object = control
    mod.vertex_group = group.name
    mod.matrix_inverse = obj.matrix_world.copy()


legs = []
for side,sign in [('L',1),('R',-1)]:
    for rear in (False,True):
        prefix = ('Hind leg ' if rear else 'Foreleg ')+side
        foot = driver(prefix+' plant')
        knee = driver(prefix+' flex')
        for obj in list(objects):
            if obj.name in rig.objects or not obj.name.startswith(prefix+' '):
                continue
            if obj.users_collection[0].name == 'Talons':
                obj.parent = foot
            else:
                obj.modifiers.clear()
                obj.parent = knee
                bind_leg(obj,objects['Load'],lambda z:smooth((z-2.45)/1.66))
                bind_leg(obj,foot,lambda z:smooth((2.26-z)/1.37))
        shift = 0 if sign==1 else -2
        contacts = [(a+shift,b+shift) for a,b in (
            [(-2,1),(10,13),(22,25),(46,49),(55,68)] if rear else
            [(-8,-5),(4,7),(16,19),(41,44),(51,68)])]
        legs.append((foot,knee,rear,sign,contacts))


def gait(f,leg):
    foot,knee,rear,sign,contacts = leg
    base = (1.55*sign,4.51,.78) if rear else (3.32*sign,-1.56,.78)
    def plant(a,b):
        return travel((a+b)/2)
    height = angle = 0
    for i,(start,end) in enumerate(contacts):
        if start<=f<=end:
            y = plant(start,end)
            break
        if start>f:
            a,b = contacts[i-1]
            t = (f-b)/(start-b)
            arc = math.sin(math.pi*t)
            if start-b>14:
                if rear:
                    reach = curve(f,(b,plant(a,b)-travel(b)),(29,2.4),(34,1.9),(41,-1.15),(start,plant(start,end)-travel(start)))
                    height = flight(f)*.82 + 1.32*arc
                else:
                    reach = curve(f,(b,plant(a,b)-travel(b)),(23,1.6),(26,.2),(32,-2.36),(37,-2.18),(start,plant(start,end)-travel(start)))
                    height = flight(f)+1.48*arc
                y = travel(f)+reach
            else:
                y = plant(a,b)+(plant(start,end)-plant(a,b))*smooth(t)
                height = (1.34 if rear else 1.56)*arc*min(1,.17+abs(plant(a,b)-plant(start,end))*.22)
            angle = min(30,26*height)*arc*math.cos(math.pi*t)
            break
    key(foot,pose(base,(angle,0,0),(0,y,height)),f)
    bend = (y-travel(f))*.54+(.31 if rear else -.32)*math.sin((f-1)*math.tau/12)
    pivot = (sign*1.74,3.04,2.52) if rear else (sign*2.99,.23,2.53)
    key(knee,pose(pivot,(-bend*18,0,0),(0,travel(f)+bend,.54*height+.46*flight(f))),f)


camera = scene.camera
camera.data.type = 'PERSP'
camera.data.lens = 40
light_carrier = driver('Tracking lights')
for o in list(objects):
    if o.type=='LIGHT' and not o.parent:
        o.parent = light_carrier

floor = objects['Shadow floor'].active_material
tree = floor.node_tree
bs = tree.nodes['Principled BSDF']
coords = tree.nodes.new('ShaderNodeTexCoord')
noise = tree.nodes.new('ShaderNodeTexNoise')
noise.inputs['Scale'].default_value = 1.7
noise.inputs['Detail'].default_value = 6
bump = tree.nodes.new('ShaderNodeBump')
bump.inputs['Strength'].default_value = .46
bump.inputs['Distance'].default_value = .085
tree.links.new(coords.outputs['Object'],noise.inputs['Vector'])
tree.links.new(noise.outputs[0],bump.inputs['Height'])
tree.links.new(bump.outputs[0],bs.inputs['Normal'])
bs.inputs['Roughness'].default_value = .54
for i in range(-5,12):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(0,i*4,.001))
    strip = bpy.context.object
    strip.name = 'Stage seam'
    strip.dimensions = (41,.067,.007)
    strip.data.materials.append(bpy.data.materials['Mass | Iron'])

tips = {side:min(objects['Reaper '+side+' Honed steel'].data.vertices,key=lambda v:v.co.z).co.copy() for side in ('L','R')}
hits = {}
for label,frame in [('Gallop',1),('Rake',14),('Coil',22),('Launch',25),('Full reach',32),
                    ('Hook',38),('Front catch',39),('Rear catch',44),('Reset',55)]:
    scene.timeline_markers.new(label,frame=frame)

for f in range(1,61):
    y = travel(f)
    air = flight(f)
    phase = (f-3)*math.tau/12
    run = 1-smooth((f-19)/6)
    compression = curve(f,(1,-.28),(19,-.28),(23,-.88),(26,0),(38,0),(42,-.91),(49,-.18),(55,-.56),(60,-.41))
    pitch = run*6*math.sin(phase)+curve(f,(1,3),(20,3),(23,6),(26,-12),(32,-2),(39,10),(43,7),(49,-2),(60,4))
    twist = run*3*math.sin(phase)+curve(f,(1,0),(10,8),(15,-9),(21,0),(30,6),(36,7),(40,-8),(46,2),(60,0))
    torso = pose((0,1,4),(pitch,twist*.42,twist),(0,y,air+compression-.29*run*math.cos(phase)))
    key(objects['Load'],torso,f)
    key(light_carrier,Matrix.Translation((0,y,air*.45)),f)
    key(objects['Track'],pose((0,-3.15,5.3),(-pitch*.7+curve(f,(1,4),(24,9),(31,6),(38,-7),(42,10),(50,-5),(60,5)),0,-twist*.9)),f)
    key(objects['Bite'],pose((0,-4,5.12),(curve(f,(1,-25),(10,-20),(14,-2),(21,-28),(29,-21),(36,2),(41,-26),(48,-3),(60,-22)),0,0)),f)
    key(objects['Aftershock'],pose((0,-.8,5.8),(run*5*math.sin(phase-1)+curve(f,(1,4),(23,9),(30,-4),(39,13),(45,-8),(55,0)),0,-twist*.6)),f)
    for leg in legs:
        gait(f,leg)
    for side,sign in [('L',1),('R',-1)]:
        t = f if sign==1 else f-2
        rake = curve(f,(1,0),(9,-.35),(15,1),(20,0)) if sign==1 else 0
        cut = curve(t,(1,0),(23,0),(29,-.48),(34,-.31),(38,1),(41,.93),(49,-.25),(60,0))
        fold = curve(t,(1,0),(20,0),(26,.55),(33,1),(38,0),(47,0),(53,.34),(60,0))
        yaw = -sign*(28*cut+34*rake+5*run*math.sin(phase))
        elbow = pose((sign*4.47,-3.86,2.88),(-12*fold,sign*(8*fold-6*rake),yaw*.52))
        goal = air+curve(t,(1,1.52),(21,1.52),(25,1.01),(32,3.72),(34,3.47),(38,.018),(43,.018),(50,1.7),(60,.62))
        goal += run*(.68*sign*math.cos(phase)+.36*rake)
        if t>=38 and t<=43:
            goal = .018
        def swing(angle):
            return pose((sign*1.76,-2,4.01),(angle,-sign*(6+9*fold),yaw))
        lo,hi = -82,46
        for _ in range(18):
            angle = (lo+hi)/2
            point = torso @ swing(angle) @ elbow @ tips[side]
            if point.z>goal:
                lo = angle
            else:
                hi = angle
        assert abs(point.z-goal)<.01,(f,side,point,goal)
        key(objects['Shoulder '+side],swing(angle),f)
        key(objects['Scythe '+side],elbow,f)
        if t in (38,40,42):
            hits[f,side] = point
    cam_y = -29.8 + .84*y
    camera.location = (11+.94*y,cam_y,5.3+run*1.6)
    aim = Vector((0,y-2.2-.17*y,4.08+air*.56))
    camera.rotation_euler = (aim-camera.location).to_track_quat('-Z','Y').to_euler()
    camera.keyframe_insert('location',frame=f)
    camera.keyframe_insert('rotation_euler',frame=f)
    core = objects['Core'].data
    core.energy = curve(f,(1,55),(21,32),(35,115),(43,62),(60,30))
    core.keyframe_insert('energy',frame=f)

rng = random.Random(51)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=1)
seed = bpy.context.object
mesh = seed.data
mesh.materials.append(bpy.data.materials['Pupil'])
bpy.data.objects.remove(seed,do_unlink=True)
for (f,side),point in hits.items():
    for _ in range(17):
        chip = bpy.data.objects.new('Skid spark',mesh)
        rig.objects.link(chip)
        velocity = Vector((rng.uniform(-8,8),rng.uniform(1,13),rng.uniform(1,6)))
        for k in range(-1,11):
            t = (k+.44)/24
            chip.location = point+velocity*t-Vector((0,0,16*t*t))
            chip.rotation_euler = (velocity-Vector((0,0,32*t))).to_track_quat('Z','Y').to_euler()
            chip.scale = Vector((.018,.018,.14))*max(0,1-2.6*t) if k>=0 and chip.location.z>.02 else Vector()
            for prop in ('location','scale','rotation_euler'):
                chip.keyframe_insert(prop,frame=f+k)

scene.frame_set(1)
if draft:
    scene.render.resolution_percentage = 42
    scene.cycles.samples = 2
    scene.cycles.device = 'CPU'
else:
    bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
    bpy.ops.wm.open_mainfile(filepath=str(target))
    scene = bpy.context.scene
    scene.cycles.device = 'CPU'
for f in ([4,14,23,30,36,39,43,51,60] if draft else range(1,61)):
    scene.frame_set(f)
    scene.render.filepath = str(job / (('test' if draft else 'hunt')+f'-{f:04d}.png'))
    bpy.ops.render.render(write_still=True)
