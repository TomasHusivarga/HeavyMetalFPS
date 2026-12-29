import random
from math import cos, pi, sin, tau
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector as V
from mathutils import noise

root = Path(__file__).resolve().parents[3]
assert root == Path.cwd() and not bpy.data.filepath
dest = root / 'outputs/arsenal/jaw-heavy/jaw-heavy'
qa = root / 'outputs/qa/arsenal/jaw-heavy'
scratch = root / '.runtime/disposable/arsenal-jaw-heavy'
for folder in (scratch,qa,dest.parent):
    folder.mkdir(parents=True,exist_ok=True)
(scratch / '.keep').touch()
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.threads_mode = 'FIXED'
scene.render.threads = 1
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.render.use_persistent_data = False
bpy.context.preferences.filepaths.save_version = 0
bpy.context.preferences.filepaths.file_preview_type = 'NONE'
random.seed(308)
rng = np.random.default_rng(77)

def grain():
    n = 512
    a = np.zeros((n,n))
    for scale in [1,2,4,8,16,32,64]:
        t = rng.normal(size=(n//scale, n//scale))
        for axis in (0,1):
            v = np.arange(n)/scale
            f = v % 1
            if axis == 0:
                f = f[:,None]
            t = t.take(v.astype(int),axis)*(1-f)+t.take(v.astype(int)+1,axis,mode='wrap')*f
        a += t
    g = np.ones((n,n,4),dtype=np.float32)
    g[:,:,:3] = np.clip(.81 + a[:,:,None]*.087,.19,1)
    im = bpy.data.images.new('Pitted ash',n,n,alpha=False)
    im.pixels.foreach_set(g.ravel())
    im.pack()
    return im

ash = grain()
mats = {}
def material(name,metal,rough,glow=0):
    m = bpy.data.materials.new(name)
    if not m.node_tree:
        m.use_nodes = True
    nodes = m.node_tree.nodes
    link = m.node_tree.links.new
    bs = nodes.get('Principled BSDF')
    bs.inputs['Metallic'].default_value = metal
    bs.inputs['Roughness'].default_value = rough
    vc = nodes.new('ShaderNodeVertexColor')
    vc.layer_name = 'Patina'
    vc.location = (-750,220)
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = ash
    tex.location = (-750,-30)
    mix = nodes.new('ShaderNodeMixRGB')
    mix.location = (-360,230)
    mix.blend_type = 'MULTIPLY'
    mix.inputs[0].default_value = 1
    link(vc.outputs[0],mix.inputs[1])
    link(tex.outputs[0],mix.inputs[2])
    link(mix.outputs[0],bs.inputs['Base Color'])
    if glow:
        bs.inputs['Emission Color'].default_value = (1,.15,.003,1)
        bs.inputs['Emission Strength'].default_value = glow
    mats[name] = m
    return name

hide = material('Scabbed hide',.08,.54)
wet = material('Sinew',0,.33)
ivory = material('Dentine',.03,.37)
iron = material('Wrought steel',.78,.41)
fire = material('Furnace',0,.3,1)
slate = (.117,.086,.073)
stone = (.19,.151,.126)
coal = (.052,.034,.032)
red = (.27,.042,.032)
blood = (.16,.009,.006)
black = (.024,.002,.003)
bone = (.59,.35,.175)
metal = (.176,.155,.14)
rust = (.265,.085,.033)
silver = (.47,.415,.35)
Y = V((0,1,0))
X = V((1,0,0))
Z = V((0,0,1))

class Section:
    def __init__(self,name,center,parent=None):
        self.obj = bpy.data.objects.new(name,bpy.data.meshes.new(name))
        scene.collection.objects.link(self.obj)
        self.center = V(center)
        if parent:
            self.obj.parent = parent.obj
        self.obj.location = self.center - (parent.center if parent else V())
        self.verts,self.faces,self.colors,self.surfaces,self.uv = [],[],[],[],[]
        parts.append(self)

    def finish(self):
        mesh = self.obj.data
        mesh.from_pydata(self.verts,[],self.faces)
        assert not mesh.validate()
        keys = list(dict.fromkeys(self.surfaces))
        for key in keys:
            mesh.materials.append(mats[key])
        for p,key in zip(mesh.polygons,self.surfaces):
            p.material_index = keys.index(key)
            p.use_smooth = key != iron
        col = mesh.color_attributes.new(name='Patina',type='BYTE_COLOR',domain='POINT')
        for c,rgb in zip(col.data,self.colors):
            c.color = (*rgb,1)
        uv = mesh.uv_layers.new()
        uv.data.foreach_set('uv',np.asarray(self.uv,dtype=np.float32).ravel())
        mesh.update()

parts = []
def tube(points,radii,color=slate,mat=hide,n=12,axis=Y,depth=1,rough=.045,angle=0):
    points = list(map(V,points))
    start = len(part.verts)
    phase = random.random()*tau
    length = 0
    prev = 0
    a = None
    for i,(p,r) in enumerate(zip(points,radii)):
        tangent = (points[min(i+1,len(points)-1)]-points[max(0,i-1)]).normalized()
        if a is None:
            b = tangent.cross(axis if abs(tangent.dot(axis))<.96 else X).normalized()
        else:
            b = tangent.cross(a).normalized()
        a = b.cross(tangent).normalized()
        if i:
            length += (p-points[i-1]).length
        for j in range(n):
            t = j*tau/n+angle
            radius = r*(1+rough*(sin(5*t+phase+length*4)+random.uniform(-1,1)))
            pos = p+radius*(a*cos(t)*depth+b*sin(t))
            part.verts.append(pos-part.center)
            tint = color[i] if isinstance(color,list) else color
            f = noise.noise(pos*8)+.5*noise.noise(pos*29)
            if mat==iron and f>.32:
                tint = rust
            part.colors.append(tuple(max(.001,min(1,k*(.94+.49*f+random.uniform(-.06,.06)))) for k in tint))
            if i:
                v = start+(i-1)*n
                k = (j+1)%n
                part.faces.append((v+j,v+k,v+k+n,v+j+n))
                part.surfaces.append(mat)
                part.uv.extend([(j/n,prev),((j+1)/n,prev),((j+1)/n,length),(j/n,length)])
        prev = length
    for end in (0,1):
        ids = list(range(n))
        if not end:
            ids.reverse()
        part.faces.append(tuple(start+end*(len(points)-1)*n+j for j in ids))
        part.surfaces.append(mat)
        part.uv.extend([(.5+.47*cos(tau*j/n),.5+.47*sin(tau*j/n)) for j in ids])

def lobe(p,q,r,c=slate,m=hide,d=1,n=12,axis=Y):
    p,q = V(p),V(q)
    tube([p.lerp(q,t) for t in (0,.09,.26,.45,.68,.89,1)],
         [r*f for f in (.13,.62,.92,1,.83,.5,.1)],c,m,n,axis,d)

def arc(p,q,h,r,c=slate,m=hide,d=1,n=10):
    pts = [V(p).lerp(V(q),i/7)+V(h)*sin(pi*i/7) for i in range(8)]
    tube(pts,[r*f for f in (.48,.85,1,.94,.79,.52,.27,.035)],c,m,n,Y,d)

part = body = Section('03 Jawbreaker | Thorax',(0,0,1.35))
tube([(0,y,z) for z,y in [(1.07,.08),(1.28,.09),(1.53,.1),(1.85,.13),(2.2,.13),(2.57,.14),(2.85,.12),(3.1,.08),(3.29,.04),(3.39,.02)]],
     [.24,.49,.59,.7,.85,.96,.93,.73,.47,.14],coal,hide,32,Y,.67)
lobe((0,-.31,1.19),(0,-.42,3.37),.565,black,wet,.55,32)
for i in range(10):
    z = 1.36+i*.209
    y = .42+.367*sin(pi*(i+.4)/10)
    arc((0,y-.18,z-.13),(0,y+.045,z+.18),(0,.074,0),.145,stone,hide,1.12,12)
for side in (-1,1):
    s = side
    def P(x,y,z,s=s):
        return V((s*x,y,z))
    part = body
    lobe(P(.24,.23,1.3),P(.76,.19,3.15),.41,slate,hide,1.12,18)
    lobe(P(.08,.02,3.24),P(1.22,.08,2.77),.353,slate,hide,1.29,18)
    for i in range(6):
        z = 1.48+i*.235
        w = .55+i*.075
        arc(P(w,-.07,z+.34),P(.04,.55+.13*sin(i*.63),z-.1),(s*.025,.305,.04),.19,stone if i%2 else slate,hide,1,14)
        arc(P(w,.02,z+.23),P(.22,-.41,z-.22),(s*.081,-.25,-.056),.18,slate,hide,1,14)
    for i in range(4):
        arc(P(.55+i*.1,-.19,3.03-i*.06),P(.025,-.53,3.36-i*.075),(s*-.035,-.14,.135),.151-i*.012,stone if i%2==0 else slate,hide,1,14)
        arc(P(.05,.46+.068*i,3.216-.174*i),P(.89,.205,2.964-.085*i),
            (s*.034,.235,.073),.147,slate if i%2 else stone,hide,1,12)
    for i in range(9):
        x = .045+.048*i
        bend = sin(i*4.2+s)
        arc(P(x*.26,-.434,1.23),P(x,-.58+.01*i,2.31+.129*bend),(s*.066*bend,-.172+.032*bend,.09),.062,blood if i%2 else black,wet,.89,8)
        arc(P(x,-.52,3.22),P(x*.7,-.575,2.39-.105*bend),(s*.044*bend,-.15,.016),.065,black if i%3 else blood,wet,.85,8)
        if i in (2,4,6,8):
            arc(P(x,-.577,2.16+.135*bend),P(x*.38,-.536,1.35),(s*.062*bend,-.156,-.02),.019,red,wet,1,7)
            arc(P(x,-.58,2.58),P(x*.81,-.601,3.04),(s*.024,-.124,.016),.019,red,wet,1,7)
        arc(P(.4,-.536,2.65-.05*i),P(.135,-.64,2.29+.082*bend),(s*.019,-.098,.041*bend),
            .044,blood if i%3 else black,wet,1,8)
    lobe(P(.098,-.58,2.23),P(.105,-.62,2.45),.104,black,wet,1,14)
    lobe(P(.081,-.702,2.318),P(.124,-.703,2.357),.025,(1,.3,.01),fire,1,14)
    arc(P(.245,-.61,2.5),P(.017,-.715,2.364),(0,-.05,-.015),.059,black,wet)
    rows = [(1.47,.263,-.118),(1.68,.383,-.15),(1.91,.46,-.10),(2.164,.513,-.18),(2.51,.515,-.036),(2.728,.458,-.13),(2.984,.365,-.191),(3.12,.226,-.169)]
    for i,(z,w,dz) in enumerate(rows):
        z += (.049 if s>0 else -.043)*sin(i*4+1)
        y = -.51-.12*sin(pi*i/8)
        base = P(w,y,z)
        arc(P(w+.22,-.21,z+.21),base,(s*.041,-.131,-.016),.142,stone,hide,.98,14)
        lobe(base+P(.07,.058,.081),base+P(-.055,-.065,-.076),.125,blood,wet,.95,14)
        reach = (.223,.265,.334,.382,.317,.397,.296,.147)[i]+s*.035*sin(i+1)
        arc(base+P(.035,.05,.016),base+P(-reach,-.278,dz+.05*s),(s*.048,-.093,.082 if i>3 else -.084),
            .063 if i not in (3,5) else .084,[blood,rust,(.4,.175,.071),bone,bone,bone,(.76,.54,.32),bone],ivory,1,14)
        if i:
            lobe(base+P(.04,.034,.09),P(rows[i-1][1],-.56,rows[i-1][0]),.084,red,wet,.88,10)

    shoulder = P(1.02,0,2.85)
    elbow = P(1.6,-.015,1.91 if s<0 else 2.08)
    wrist = P(1.44,-.61,.812) if s<0 else P(1.49,-1.03,1.855)
    part = upper = Section('Deltoid '+str(s),shoulder,body)
    lobe(shoulder+P(-.28,0,.15),elbow+P(.07,0,-.17),.355,red,wet,1.12,18)
    lobe(shoulder+P(-.29,.02,.168),shoulder+P(.36,.03,-.415),.416,slate,hide,1.09,20)
    for i in range(7):
        a = i*tau/7
        offset = P(.29*cos(a),.31*sin(a),.148*cos(a))
        arc(shoulder+P(-.13,0,.16)+offset*.47,elbow+offset*.55,offset*.58,
            .169,stone if i%2 else slate,hide,1,14)
    for i in range(7):
        x = i*.047-.145
        arc(shoulder+P(x,-.254,-.239),elbow+P(x*.45,-.21,.016),(s*.074,-.105,0),.046,red if i%2 else blood,wet,1,8)
    lobe(elbow+P(0,0,.27),elbow+P(.043,0,-.24),.267,coal)
    part = fore = Section('Radius '+str(s),elbow,upper)
    u = (wrist-elbow).normalized()
    b = u.cross(X).normalized()
    a = b.cross(u).normalized()
    lobe(elbow-u*.16,wrist+u*.3,.315,red,wet,1.03,18,X)
    for i in range(16):
        t = i*tau/16
        offset = a*cos(t)+b*sin(t)
        lobe(elbow+offset*.19,wrist+offset*.22+u*.18,.067,red if i%3 else blood,wet,1,8,X)
        if i%2==0:
            lobe(elbow+offset*.158-u*.112,wrist+offset*.31-u*.182,.138,stone if i%4 else slate,hide,1,12,X)
    def band(mid,r,h,u=u):
        tube([mid+u*h*t for t in (-.5,-.4,.4,.5)],[r-.027,r,r,r-.027],
             [silver,metal,metal,silver],iron,10,X,1,0,pi/10)
    band(wrist-u*.215,.373,.164)
    part = Section('Hammer '+str(s),wrist,fore)
    for i in range(3):
        mid = wrist+u*(.068+i*.19)
        r = .386+i*.028
        band(mid,r,.18)
        for j in range(10):
            t = j*tau/10
            out = a*cos(t)+b*sin(t)
            p = mid+out*r*.935
            tube([p,p+out*.019,p+out*.032],[.038,.038,.03],silver if i==1 else rust,iron,6,u,1,0)
    tube([wrist+u*t for t in (-.03,.49,.547)],[.32,.391,.36],coal,iron,10,X,1,0,pi/10)
    for j in range(7):
        t = j*tau/6
        p = wrist+u*.526+(a*cos(t)+b*sin(t))*(.245 if j<6 else 0)
        tube([p,p+u*.043,p+u*(.19 if j<6 else .233)],[.098,.091,.005],[rust,metal,silver],iron,4,X,1,0,.31)
    if s<0:
        part = Section('Broken restraint',wrist-u*.215,fore)
        start = wrist-u*.215+P(.39,0,-.031)
        for i in range(6):
            center = start-Z*i*.142
            direction = X if i%2==0 else Y
            steps = 20 if i<5 else 15
            path = [center+direction*.069*cos(t*tau/20)+Z*.102*sin(t*tau/20) for t in range(steps+1)]
            tube(path,[.024]*len(path),metal,iron,8,direction.cross(Z),1,.018)

    hip = P(.325,.129,1.296)
    knee = P(.69,-.169,.793)
    ankle = P(.615,.167,.341)
    part = thigh = Section('Femur '+str(s),hip,body)
    lobe(hip+P(-.163,.09,.19),knee+P(.062,-.031,-.117),.345,coal,hide,1.145,18)
    for i in range(7):
        t = i*tau/7
        offset = P(.194*cos(t),.264*sin(t),.126*cos(t))
        lobe(hip+offset+Z*.069,knee+offset*.65-Z*.083,.169,slate if i%2 else stone,hide,1,12)
    part = calf = Section('Hock '+str(s),knee,thigh)
    lobe(knee+P(.019,-.02,.148),ankle-Z*.129,.216,coal,hide,1,16)
    lobe(knee+P(.04,-.128,.168),knee+P(.02,-.169,-.135),.155,stone)
    for i in range(6):
        t = i*tau/6
        offset = P(.15*cos(t),.108*sin(t),.073*sin(t))
        lobe(knee+offset,ankle+offset*.68,.099,slate if i%2 else stone)
    part = Section('Talons '+str(s),ankle,calf)
    tube([P(.62,.08,.0),P(.62,.08,.066),P(.62,.101,.2),ankle,ankle+Z*.10],
         [.162,.188,.169,.132,.075],slate,hide,16,Y,1.27,0)
    for j in range(-1,2):
        toe = P(.66+j*.147,-.303+.069*abs(j),.112)
        lobe(ankle+P(.079*j,0,-.064),toe,.112,stone,hide,1.04,14,X)
        lobe(toe+Y*.133,toe-Y*.049,.101,slate,hide,1,12,X)
        tube([toe+Y*.038,toe-Y*.036,toe-Y*.109-Z*.035,toe-Y*.16-Z*.098],
             [.061,.064,.043,.005],[coal,stone,bone,bone],ivory,10,X,1,.015)
    for v in part.verts:
        v.z = max(-ankle.z, v.z)

for section in parts:
    section.finish()
bpy.ops.wm.save_as_mainfile(filepath=str(dest.with_suffix('.blend')))
bpy.ops.export_scene.gltf(filepath=str(dest.with_suffix('.glb')),export_format='GLB',
                          export_cameras=False,export_lights=False,export_yup=True,
                          export_vertex_color='ACTIVE',export_all_vertex_colors=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(dest.with_suffix('.glb')))
scene = bpy.context.scene
objects = [o for o in scene.objects if o.type=='MESH']
coords = np.array([o.matrix_world @ v.co for o in objects for v in o.data.vertices])
print('IMPORT',len(objects),len(bpy.data.materials),len(coords),sum(len(o.data.loop_triangles) for o in objects),coords.min(0),coords.max(0),flush=True)
assert all(o.data.uv_layers and o.data.color_attributes and o.data.materials for o in objects)
assert abs(coords[:,2].min()) < .001 and 3.40 < coords[:,2].max() < 3.50
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 5
scene.cycles.max_bounces = 2
scene.cycles.use_denoising = True
scene.cycles.denoiser = 'OPENIMAGEDENOISE'
scene.cycles.denoising_use_gpu = False
scene.render.threads_mode = 'FIXED'
scene.render.threads = 1
scene.world = bpy.data.worlds.new('Slate')
scene.world.color = (.13,.143,.162)
target = V((0,-.16,1.715))
def aim(obj):
    obj.rotation_euler = (target-obj.location).to_track_quat('-Z','Y').to_euler()
for pos,power,tint in [((-3,-4,6),630,(1,.85,.7)),((4,-3,3),340,(.69,.81,1)),((2,3,5),820,(1,.58,.34))]:
    bpy.ops.object.light_add(type='AREA',location=pos)
    lamp = bpy.context.object
    lamp.data.energy = power
    lamp.data.size = 3
    lamp.data.color = tint
    aim(lamp)
bpy.ops.object.camera_add()
cam = scene.camera = bpy.context.object
cam.data.type = 'ORTHO'
cam.data.ortho_scale = 4.68
for i in range(8):
    angle = i*pi/4
    cam.location = target+V((sin(angle)*9,-cos(angle)*9,.49))
    cam.data.ortho_scale = 5.08 if i%2 else 4.68
    aim(cam)
    scene.render.resolution_x = 768 if i==0 else 384
    scene.render.resolution_y = 640 if i==0 else 320
    scene.render.filepath = str(qa/f'view-{i}.png')
    bpy.ops.render.render(write_still=True)
