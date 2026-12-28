import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Euler, Matrix, Vector

root = Path(__file__).resolve().parents[1]
folder = root / 'assets/bosses/black-mass-unbound'
scene = bpy.context.scene
assert Path.cwd() == root and Path(bpy.data.filepath) == folder / 'black-mass-crucible.blend'
assert scene.name == '01 | Cold steel' and scene['role'] == 'BOSSFIGHT'
target = folder / 'black-mass-bellbreaker.blend'
draft = '--draft' in sys.argv
if not draft and target.exists():
    raise FileExistsError(target)
job = root / 'outputs/disposable/bellbreaker'
job.mkdir(parents=True, exist_ok=True)
(job / '.keep').touch()
scene.frame_set(1)
scene.frame_end = 144
scene.render.fps = 24
scene.render.resolution_x = 1024
scene.render.resolution_y = 576
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.filepath = '//../../../outputs/disposable/bellbreaker/strike-'
scene.render.use_persistent_data = True
scene.cycles.samples = 6
scene.cycles.use_denoising = True
scene.cycles.use_adaptive_sampling = False
scene.camera = scene.objects['Portrait']
scene.camera.location = (7,-28,8)
scene.camera.rotation_euler = (Vector((0,-1.7,4.52))-scene.camera.location).to_track_quat('-Z','Y').to_euler()
scene.camera.data.ortho_scale = 21.8
controls = bpy.data.collections.new('Bellbreaker | controls')
for stage in bpy.data.scenes:
    stage.collection.children.link(controls)


def control(name, parent=None):
    obj = bpy.data.objects.new(name, None)
    controls.objects.link(obj)
    obj.empty_display_size = .25
    obj.parent = parent
    obj.rotation_mode = 'QUATERNION'
    return obj


body = control('Load')
head = control('Track', body)
jaw = control('Bite', head)
cloth = control('Aftershock', body)
arms = {s: control('Shoulder ' + side, body) for s, side in [(1,'L'),(-1,'R')]}
hooks = {s: control('Scythe ' + side, arms[s]) for s, side in [(1,'L'),(-1,'R')]}
tips = {}
anchors = {s: Vector((s*2.35,-9.41,.016)) for s in (-1,1)}


def smooth(t):
    t = min(1, max(0, t))
    return t*t*(3-2*t)


def bind(obj, driver, weight):
    if obj.type == 'CURVE':
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.convert(target='MESH')
    group = obj.vertex_groups.new(name=driver.name)
    for vertex in obj.data.vertices:
        w = weight(vertex)
        if w > 0:
            group.add([vertex.index], w, 'REPLACE')
    mod = obj.modifiers.new(driver.name, 'HOOK')
    mod.object = driver
    mod.vertex_group = group.name
    mod.matrix_inverse = obj.matrix_world.copy()


for obj in list(scene.objects):
    part = obj.users_collection[0].name
    name = obj.name
    if name in ('Core','Ember'):
        obj.parent = body if name == 'Core' else head
        continue
    if name.startswith('Drawn strand'):
        for frame in range(2,74):
            scene.frame_set(frame)
            obj.keyframe_insert('scale', frame=frame+72)
        scene.frame_set(1)
    if part in ('Talons','Studio',controls.name) or obj.type not in ('MESH','CURVE'):
        continue
    center = obj.matrix_world @ (sum((Vector(c) for c in obj.bound_box), Vector())/8)
    x,y,z = center
    side = 1 if x > 0 else -1
    if name.startswith(('Foreleg','Hind leg')):
        bind(obj, body, lambda v: smooth((v.co.z-1.1)/2.9))
    elif name.startswith('Reaper'):
        side = 1 if name.startswith('Reaper L') else -1
        obj.parent = arms[side]
        if 'Honed steel' in name:
            tips[side] = min(obj.data.vertices,key=lambda v:v.co.z).co.copy()
        bind(obj, hooks[side], lambda v: smooth((-v.co.y-3.85)/1.32))
    elif part == 'Skull' or part == 'Maw':
        obj.parent = head
        if name == 'Fused cranial shield':
            bind(obj, jaw, lambda v: smooth((5.15-v.co.z)/.96))
        elif name.endswith('Fang'):
            bind(obj, jaw, lambda v: float(v.index >= 80 and (v.index-80)%120 in range(40,80)))
        elif name.startswith(('Lower gum','Tongue','Maw L Forged')):
            obj.parent = jaw
    elif part.startswith('Blood') or part == 'Battle damage':
        if name.startswith('Falling bead'):
            obj.hide_render = True
            obj.hide_set(True)
        elif name.startswith('Spatter'):
            continue
        elif abs(x)>4.8 and y<-5:
            obj.parent = hooks[side]
        elif name.startswith(('Jaw runoff','Drawn strand')) and z<4 and abs(x)<.41 and y<-4:
            obj.parent = jaw
        elif y<-3.7:
            obj.parent = head
            if name.startswith('Gum web'):
                bind(obj, jaw, lambda v: smooth((5-v.co.z)/.93))
        else:
            obj.parent = body
    elif part in ('Shroud','Chains'):
        obj.parent = cloth
    else:
        obj.parent = body


def pose(pivot, angles, offset=(0,0,0)):
    rotation = Euler(tuple(math.radians(v) for v in angles)).to_matrix().to_4x4()
    return Matrix.Translation(Vector(pivot)+Vector(offset)) @ rotation @ Matrix.Translation(-Vector(pivot))


def key(obj, matrix, frame):
    obj.location = matrix.to_translation()
    obj.rotation_quaternion = matrix.to_quaternion()
    obj.keyframe_insert('location', frame=frame)
    obj.keyframe_insert('rotation_quaternion', frame=frame)


def curve(f, *keys):
    for (a, v), (b, w) in zip(keys, keys[1:]):
        if f <= b:
            return v+(w-v)*smooth((f-a)/(b-a))
    return keys[-1][1]


def lift(f):
    return curve(f,(1,0),(23,0),(34,-.14),(55,1),(62,.96),(69,-.55),
                 (74,-.32),(78,-.47),(92,-.27),(103,.45),(113,-.15),(129,.04),(145,0))


def attack(f, side, torso):
    t = f-(4 if side == 1 else 0)
    socket = (side*1.76,-2,4.01)
    elbow = (side*4.47,-3.86,2.88)
    raised = curve(t,(1,0),(27,.08),(34,0),(55,1),(60,.97),(67,0),(94,0),(103,.41),(126,0))
    close = curve(t,(1,0),(31,-.15),(52,-.32),(59,-.3),(67,1),(94,1),(108,.44),(126,0))
    joint = pose(elbow,(-17*raised,side*10*raised,-side*19*close))
    def swing(angle):
        return pose(socket,(angle,-side*13*raised,-side*20*close))
    goal = .016+raised*6.7
    lo, hi = -75, 38
    for _ in range(18):
        mid = (lo+hi)/2
        if (torso @ swing(mid) @ joint @ tips[side]).z > goal:
            lo = mid
        else:
            hi = mid
    arm = swing(mid)
    point = torso @ arm @ joint @ tips[side]
    lock = curve(t,(1,0),(60,0),(67,1),(94,1),(103,0))
    correction = anchors[side]-point
    correction.z = 0
    joint.translation += (torso @ arm).to_3x3().transposed() @ (correction*lock)
    point = torso @ arm @ joint @ tips[side]
    if 67 <= t <= 94:
        assert (point-anchors[side]).length < .002
    assert abs(point.z-goal)<.002, (f,side,point,goal)
    key(arms[side], arm, f)
    key(hooks[side], joint, f)
    return point


for label, frame in [('Sight',1),('Brace',25),('Raise',35),('Lock',55),('Drop',60),
                     ('First impact',67),('Second impact',71),('Expose',75),('Tear free',95),('Settle',127)]:
    scene.timeline_markers.new(label,frame=frame)
for f in range(1,146):
    breath = math.sin((f-1)*math.tau/72)
    load = lift(f)
    lean = curve(f,(1,0),(18,.16),(31,-.22),(57,-.43),(69,.85),(76,.62),(90,.58),(104,-.24),(125,0))
    twist = curve(f,(1,0),(23,-4),(47,5),(60,4),(67,-5),(72,2),(79,0),(93,-2),(110,3),(130,0))
    torso = pose((0,1.3,4),(-6*load,twist*.44,twist),(.025*twist,-lean,.27*load+.055*breath))
    key(body,torso,f)
    nod = curve(f,(1,0),(19,5),(33,12),(50,-10),(60,-6),(71,9),(81,-13),(92,-19),(102,7),(119,-3),(145,0))
    key(head,pose((0,-3.15,5.3),(nod+2*breath,-twist*.6,-twist*.84)),f)
    bite = curve(f,(1,0),(20,-24),(35,-30),(48,1),(61,-16),(70,-26),(80,1),(92,0),(109,-24),(137,0))
    key(jaw,pose((0,-4,5.12),(bite,0,0)),f)
    lag = lift(f-5)-load if f <= scene.frame_end else 0
    key(cloth,pose((0,-.8,5.8),(9*lag,0,1.3*math.sin(math.tau*(f-1)/48))),f)
    points = [attack(f,s,torso) for s in (-1,1)]
    if f in (1,55,67,71,93,145):
        print(f, [tuple(round(c,2) for c in p) for p in points], flush=True)
    core = scene.objects['Core'].data
    core.energy = curve(f,(1,25),(34,15),(60,85),(71,38),(77,145),(94,112),(105,25),(145,25))
    core.keyframe_insert('energy', frame=f)

def strikes():
    rng = random.Random(72)
    sparks = bpy.data.collections.new('Bellbreaker | hot chips')
    scene.collection.children.link(sparks)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1)
    seed = bpy.context.object
    mesh = seed.data
    mesh.materials.append(bpy.data.materials['Pupil'])
    bpy.data.objects.remove(seed, do_unlink=True)
    for side, impact in ((-1,67),(1,71)):
        origin = anchors[side]
        light = bpy.data.lights.new('Strike flash', 'POINT')
        light.color = (1,.15,.018)
        light.shadow_soft_size = .35
        flash = bpy.data.objects.new(light.name,light)
        sparks.objects.link(flash)
        flash.location = origin + Vector((0,0,.24))
        for df, power in [(-1,0),(0,420),(1,155),(4,0)]:
            light.energy = power
            light.keyframe_insert('energy', frame=impact+df)
        for _ in range(28):
            hot = bpy.data.objects.new('Scale',mesh)
            sparks.objects.link(hot)
            angle = rng.uniform(0,math.tau)
            speed = rng.uniform(2,9)
            velocity = Vector((speed*math.cos(angle),speed*math.sin(angle),rng.uniform(1,6)))
            for df in range(-1,14):
                time = max(0,df+.42)/24
                hot.location = origin + velocity*time - Vector((0,0,13*time*time))
                hot.rotation_euler = (velocity-Vector((0,0,26*time))).to_track_quat('Z','Y').to_euler()
                hot.scale = Vector((.018,.018,.129)) * max(0,1-time*2.5) if df >= 0 and hot.location.z>.025 else Vector()
                for prop in ('location','scale','rotation_euler'):
                    hot.keyframe_insert(prop, frame=impact+df)
                if df>=0 and not hot.scale.length:
                    break


scene.frame_set(1)
strikes()
scene.frame_set(1)
if not draft:
    bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
    bpy.ops.wm.open_mainfile(filepath=str(target))
    scene = bpy.context.scene
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'OPTIX'
prefs.get_devices()
for device in prefs.devices:
    device.use = device.type == 'OPTIX'
assert any(d.use for d in prefs.devices)
scene.cycles.device = 'GPU'
if draft:
    scene.render.resolution_percentage = 55
    scene.cycles.samples = 3
for f in ([1,55,66,72,86,104] if draft else range(1,145)):
    scene.frame_set(f)
    scene.render.filepath = str(job / (('test' if draft else 'strike') + f'-{f:04d}.png'))
    bpy.ops.render.render(write_still=True)
