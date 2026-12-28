import math
import random
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector


root = Path(__file__).resolve().parents[1]
assert Path.cwd() == root and not bpy.data.filepath
job = root/'outputs/duel-sprites'
assert job.resolve().is_relative_to(root)
job.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = 'Dakka | melee'
scene.render.engine = 'CYCLES'
scene.render.film_transparent = True
scene.render.resolution_x = scene.render.resolution_y = 320
scene.render.resolution_percentage = 100
scene.cycles.samples = 4
scene.cycles.max_bounces = 2
scene.render.use_persistent_data = True
scene.world = bpy.data.worlds.new('Mill')
scene.world.color = (.18,.14,.15)
camera = bpy.data.cameras.new('Player')
camera.type = 'ORTHO'
camera.ortho_scale = 6.9
scene.camera = bpy.data.objects.new('Player',camera)
scene.collection.objects.link(scene.camera)
scene.camera.location = (0,-15,3.2)
scene.camera.rotation_euler.x = math.pi/2
for x,y,z,power,color in [(-4,-6,8,1050,(1,.78,.62)),(5,-3,5,670,(.54,.73,1)),(2,3,7,1900,(1,.15,.035))]:
    light = bpy.data.lights.new('Stage','AREA')
    light.energy,light.size,light.color = power,4,color
    lamp = bpy.data.objects.new('Stage',light)
    scene.collection.objects.link(lamp)
    lamp.location = (x,y,z)
    lamp.rotation_euler = (Vector((0,0,3))-lamp.location).to_track_quat('-Z','Y').to_euler()


def material(name,color,metal=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    shader = nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color,1)
    shader.inputs['Roughness'].default_value = .38
    shader.inputs['Metallic'].default_value = metal
    if name=='Eye':
        shader.inputs['Emission Color'].default_value = (1,.08,.002,1)
        shader.inputs['Emission Strength'].default_value = 10
    else:
        noise = nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = 7
        ramp = nodes.new('ShaderNodeValToRGB')
        black,white = ramp.color_ramp.elements
        black.position,white.position = .34,.66
        black.color = (*(c*.15 for c in color),1)
        white.color = (*(c*1.25 for c in color),1)
        mat.node_tree.links.new(noise.outputs['Fac'],ramp.inputs['Fac'])
        mat.node_tree.links.new(ramp.outputs['Color'],shader.inputs['Base Color'])
        bump = nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value = .28
        bump.inputs['Distance'].default_value = .036
        mat.node_tree.links.new(noise.outputs['Fac'],bump.inputs['Height'])
        mat.node_tree.links.new(bump.outputs['Normal'],shader.inputs['Normal'])
    return mat


hide = material('Hide',(.105,.045,.035))
flesh = material('Sinew',(.24,.018,.009))
dark = material('Leather',(.019,.011,.014))
iron = material('Iron',(.235,.21,.185),.76)
edge = material('Edge',(.6,.56,.47),.8)
bone = material('Fang',(.82,.59,.35))
red = material('Band',(.63,.013,.008))
eye = material('Eye',(1,.23,0))
shapes = {}
parts = []


def part(p,size,mat,kind='oval',rot=(0,0,0)):
    if (kind,mat) not in shapes:
        mesh = bpy.data.meshes.new(kind)
        bm = bmesh.new()
        if kind=='box':
            bmesh.ops.create_cube(bm,size=2)
        elif kind=='oval':
            bmesh.ops.create_uvsphere(bm,u_segments=16,v_segments=12,radius=1)
        else:
            bmesh.ops.create_cone(bm,cap_ends=True,segments=10,radius1=1,radius2=0 if kind=='tip' else 1,depth=2)
        bm.to_mesh(mesh)
        bm.free()
        mesh.materials.append(mat)
        for face in mesh.polygons:
            face.use_smooth = kind=='oval'
        shapes[kind,mat] = mesh
    o = bpy.data.objects.new(mat.name,shapes[kind,mat])
    scene.collection.objects.link(o)
    o.location,o.scale,o.rotation_euler = p,size,rot
    parts.append(o)
    return o


def link(a,b,r,mat,kind='oval'):
    a,b = Vector(a),Vector(b)
    d = b-a
    return part((a+b)/2,(r,r,d.length*(.59 if kind=='oval' else .5)),mat,kind,d.to_track_quat('Z','Y').to_euler())


def model(frame):
    phase = frame*math.pi/6
    attack = [0]*12+[-.26,-.53,-.65,-.4,.51,1,.6,.18,0]
    strike = attack[frame]
    hurt = frame==20
    run = 1 if frame<12 else 0
    bob = .18*abs(math.sin(phase))*run-.24*strike
    z = (3.37)+bob
    x = .15*math.cos(phase)*run + (.49 if hurt else 0)
    rng = random.Random(12)
    for s in (-1,1):
        hip = (x+s*.43,.24,z-.92)
        swing = run*s*math.sin(phase)
        knee = (s*(.74),-.54+swing*.55,1.31+bob+.32*max(0,-swing))
        foot = (s*(.91),.22+swing,.25+.55*run*max(0,s*math.cos(phase)))
        link(hip,knee,.35,hide)
        link((hip[0],.04,hip[2]),knee,.27,flesh)
        link(knee,foot,.26,hide)
        part(knee,(.3,.28,.32),iron)
        for i in (-1,1):
            part((foot[0]+i*.145,foot[1]-.14,foot[2]),(.17,.43,.24),dark)
            part((foot[0]+i*.145,foot[1]-.42,foot[2]-.07),(.16,.23,.15),iron)
    part((x,.2,z-.96),(.79,.53,.58),dark)
    part((x,0,z),((1),.68,1.26),hide)
    part((x,0,z-.74),(.79,.67,.16),dark,'ring')
    for i in range(-4,5):
        part((x+i*.167,-.67+.015*i*i,z-.74),(.06,.068,.062),edge,'box',(0,.8,0))
    part((x,0,z+1.01),(.65,.56,.61),flesh)
    for s in (-1,1):
        part((x+s*.43,-.44,z+.4),(.62,.34,.36),flesh,'oval',(0,-s*.25,0))
        for i in range(4):
            link((x+s*.77,-.32,z+.18-i*.2),(x+s*.12,-.67,z-.05-i*.2),.098,hide)
        size = .9
        shoulder = (x+s*size,0,z+.55)
        drive = strike*(1 if s<0 else .52)-s*math.sin(phase)*run*.36
        elbow = (x+s*(1.88+.2*size-.45*drive),-.32-drive,z-.2-.23*size+.38*drive)
        hand = (s*(1.94-1.25*drive),-1.18-drive*1.65,z-(1.37)+drive*1.42)
        r = .34*size
        part(shoulder,(r*1.32,r,r*1.24),hide)
        link(shoulder,elbow,r,flesh)
        link(elbow,hand,r*.91,flesh)
        for i in (-1,1):
            link(Vector(elbow)+Vector((.12*i,-r*.78,0)),Vector(hand)+Vector((.05*i,-r*.68,0)),r*.24,hide)
        part(Vector(hand).lerp(Vector(elbow),.23),(r*1.19,)*2+(.18,),iron,'ring',
             (Vector(elbow)-Vector(hand)).to_track_quat('Z','Y').to_euler())
        part(elbow,(r*.86,)*3,hide)
        part(hand,(r*1.13,)*3,dark)
        angle = s*(.45+drive*.86)
        center = Vector(hand)+Vector((-.62*math.sin(angle),-.16,-.62*math.cos(angle)))
        part(center,(.43,.105,.78),iron,'box',(0,angle,0))
        part(center+Vector((s*.32*math.cos(angle),-.012,-s*.32*math.sin(angle))),(.109,.11,.78),edge,'box',(0,angle,0))
        part(center+Vector((-.29*math.sin(angle),-.11,-.29*math.cos(angle))),(.085,.065,.085),dark)
    h = z+1.1+(.35 if hurt else 0)
    for i in range(58):
        side = (-1)**i
        mid = (x+side*rng.uniform(.39,.94),-.35,h+rng.uniform(.27,.91))
        link((x,-.68,h+.4),mid,.21,dark)
        link(mid,(mid[0]+side*rng.uniform(.32,1.3)+.27*math.sin(phase)*run,.23,h-rng.uniform(.05,1.4)+.24*math.sin(phase+i)*run),.21,dark,'tip')
    part((x,-.83,h),(.63,.51,.77),hide)
    part((x,-1.27,h-.22),(.57,.2,.43),dark)
    for i in range(-4,5):
        for s in (-1,1):
            p = (x+i*.103,-1.46+.01*i*i,h-.23+s*.25+.008*i*i)
            link(p,(p[0],p[1]-.06,p[2]-s*(.21 if abs(i)==3 else .135)),.069,bone,'tip')
    part((x,-.93,h+.21),(.73,.63,.18),red,'ring',(0,.13,0))
    part((x,-1.15,h-.57),(.52,.3,.11),iron)
    for i in range(7):
        part((x+.15*(i-3),-1.42,h-.53+.009*(i-3)**2),(.031,.035,.038),edge)
    for s in (-1,1):
        link((x+.55*s,-1.15,h+.21),(x+s*1.45,-.66,h+.26+math.sin(phase)*.29),.1,red,'tip')
        for i in range(4):
            link((x+s*.83,-.43,z+.63-i*.1),(x+s*.12,-.75,z+.34-i*.07),.054,flesh)


scene.frame_start,scene.frame_end = 1,21
scene.render.fps = 24
model(0)
rig = parts.copy()
for frame in range(21):
    scene.frame_set(frame+1)
    if frame:
        parts.clear()
        model(frame)
    assert len(parts)==len(rig)
    for obj,pose in zip(rig,parts):
        if frame:
            obj.matrix_basis = pose.matrix_basis
            bpy.data.objects.remove(pose,do_unlink=True)
        for prop in ('location','scale','rotation_euler'):
            obj.keyframe_insert(prop,frame=frame+1)
    scene.render.filepath = str(job/f'razor-{frame:02d}.png')
    bpy.ops.render.render(write_still=True)
scene.frame_set(1)
scene.render.filepath = '//duel-sprites/razor-'
bpy.ops.wm.save_as_mainfile(filepath=str(root/'outputs/pit-razor.blend'),compress=True)
