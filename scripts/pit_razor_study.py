import math
import random
import sys
from math import sin, cos, pi
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
assert Path.cwd() == root and not bpy.data.filepath
out = root/'outputs/pit-razor-study'
job = root/'outputs/disposable/razor-study'
for path in (job,out):
    path.mkdir(exist_ok=True,parents=True)
(job/'.keep').touch()
save = '--save' in sys.argv
target = out/'pit-razor-study.blend'
if save and target.exists():
    raise FileExistsError(target)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = 'Pit Razor | concept 06'
scene.render.engine = 'CYCLES'
scene.render.resolution_x,scene.render.resolution_y = 1122,1402
scene.render.resolution_percentage = 100 if save else 60
scene.render.image_settings.file_format = 'PNG'
scene.cycles.samples = 28 if save else 8
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 3
scene.render.use_persistent_data = True
scene.world = bpy.data.worlds.new('Studio')
scene.world.color = (.105,.105,.116)
scene.view_settings.look = 'AgX - Medium High Contrast'
rng = random.Random(1606)
rand = rng.uniform
V = Vector
TAU = pi*2
slope = math.atan(150/730)
origin = V((0,0,(1325-701)*cos(slope)-310*sin(slope)))/200
forward = V((0,cos(slope),-sin(slope)))
up = V((0,sin(slope),cos(slope)))
right = V((1,0,0))


def world(p):
    x,y,d = p[:3]
    return origin + (right*(x-561)+up*(701-y)+forward*d)/200


def group(name):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c


def finish(name,base,rough=.45,metal=0,grain=85,strength=.34,scale=6):
    mat = bpy.data.materials.new(name)
    if bpy.app.version < (5,0,0):
        mat.use_nodes = True
    nodes = mat.node_tree.nodes
    wire = mat.node_tree.links.new
    shader = nodes['Principled BSDF']
    shader.inputs['Metallic'].default_value = metal
    mat.diffuse_color = (*base,1)
    pos = nodes.new('ShaderNodeTexCoord')
    pos.location = (-1120,0)
    def noise(freq,y):
        node = nodes.new('ShaderNodeTexNoise')
        node.location = (-880,y)
        wire(pos.outputs['Object'],node.inputs['Vector'])
        node.inputs['Scale'].default_value = freq
        node.inputs['Detail'].default_value = 5
        node.inputs['Roughness'].default_value = .67
        return node.outputs['Fac']
    micro = noise(grain,-300)
    body = noise(scale,120)
    def shades(source,low,high,y):
        ramp = nodes.new('ShaderNodeValToRGB')
        ramp.location = (-560,y)
        a,b = ramp.color_ramp.elements
        a.position,b.position = .32,.68
        a.color,b.color = (*low,1),(*high,1)
        wire(source,ramp.inputs['Fac'])
        return ramp.outputs['Color']
    contrast = .24 if name in ('Smoke grey','Ground','Blade') else .61
    tint = shades(body,[v*(1-contrast) for v in base],[v*(1+contrast) for v in base],290)
    shader.inputs['Specular IOR Level'].default_value = .14 if name in ('Pitch','Warm strands','Oxblood cotton','Cloth ridge') else .34
    wire(tint,shader.inputs['Base Color'])
    wire(shades(micro,[max(.09,rough-.19)]*3,[rough+.17]*3,20),shader.inputs['Roughness'])
    bump = nodes.new('ShaderNodeBump')
    bump.location = (-270,-230)
    bump.inputs['Strength'].default_value = strength
    bump.inputs['Distance'].default_value = .025
    pitting = nodes.new('ShaderNodeBump')
    pitting.location = (-490,-510)
    pitting.inputs['Strength'].default_value = strength
    pitting.inputs['Distance'].default_value = .047
    wire(noise(25,-650),pitting.inputs['Height'])
    wire(pitting.outputs['Normal'],bump.inputs['Normal'])
    wire(micro,bump.inputs['Height'])
    wire(bump.outputs['Normal'],shader.inputs['Normal'])
    if name in ('Charred skin','Oxidized flesh','Exposed bundles','Fascia','Gums','Tobacco ivory','Clotted blood'):
        shader.inputs['Coat Weight'].default_value = .46 if name=='Charred skin' else .73
        shader.inputs['Coat Roughness'].default_value = .19
        patina = nodes.new('ShaderNodeBump')
        patina.location = (-215,-575)
        patina.inputs['Strength'].default_value = .32
        patina.inputs['Distance'].default_value = .007
        wire(micro,patina.inputs['Height'])
        wire(patina.outputs['Normal'],shader.inputs['Coat Normal'])
    return mat


skin = finish('Charred skin',(.038,.026,.023),.32,grain=54,strength=.68)
lean = finish('Oxidized flesh',(.098,.021,.014),.29,grain=54,strength=.62)
raw = finish('Exposed bundles',(.17,.028,.017),.27,strength=.57)
sinew = finish('Fascia',(.156,.059,.038),.33)
gums = finish('Gums',(.12,.012,.008),.25)
blood = finish('Clotted blood',(.095,.003,.001),.2)
bone = finish('Tobacco ivory',(.43,.261,.143),.31,grain=95,strength=.18)
black = finish('Cavity',(.006,.001,.002),.72)
cloth = finish('Oxblood cotton',(.17,.004,.004),.58,grain=220)
fold = finish('Cloth ridge',(.25,.012,.008),.57,grain=192)
leather = finish('Cracked leather',(.025,.018,.017),.51,grain=132,strength=.51)
seam = finish('Worn seams',(.081,.053,.035),.46)
iron = finish('Blackened steel',(.104,.085,.076),.38,.8,96,.52,12)
steel = finish('Scrubbed edge',(.55,.493,.431),.3,.82,122,.26,16)
oxide = finish('Pitting',(.064,.021,.011),.61,.46)
hair = finish('Pitch',(.008,.005,.004),.57,grain=112,strength=.14)
strand = finish('Warm strands',(.022,.015,.012),.43,grain=144,strength=.13)
blade = finish('Blade',(.048,.037,.034),.44,.68,115,.24,17)
floor = finish('Ground',(.052,.047,.044),.49,grain=33,strength=.62,scale=5)
wall = finish('Smoke grey',(.077,.078,.079),.95,grain=10,strength=.02,scale=.65)


def mesh(name,verts,faces,mat,smooth=True,bevel=0,ground=False):
    data = bpy.data.meshes.new(name)
    coords = [world(p) for p in verts]
    if ground:
        for p in coords:
            p.z = max(.001,p.z)
    data.from_pydata(coords,[],faces)
    data.materials.append(mat)
    if data.validate():
        raise ValueError(name)
    data.update()
    if smooth:
        data.polygons.foreach_set('use_smooth',[True]*len(faces))
    obj = bpy.data.objects.new(name,data)
    layer.objects.link(obj)
    if bevel:
        mod = obj.modifiers.new('Worn corners','BEVEL')
        mod.width = bevel/200
        mod.segments = 3
        mod.harden_normals = True
    return obj


def interpolate(seq,count):
    pts = [V(p) for p in seq]
    for i,(b,c) in enumerate(zip(pts,pts[1:])):
        a,d = pts[max(0,i-1)],pts[min(i+2,len(pts)-1)]
        for j in range(count):
            t = j/count
            yield b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
    yield pts[-1]


def loft(name,mat,path,n=24,axis=None,grain=.021,flat=False,steps=4,ground=False):
    rings = list(interpolate([(*p,p[3]) if len(p)==4 else p for p in path],steps))
    verts,faces = [],[]
    for i,(x,y,z,w,h) in enumerate(rings):
        t = rings[min(i+1,len(rings)-1)]-rings[max(i-1,0)]
        a = math.atan2(t[1],t[0])-pi/2 if axis is None else axis
        for j in range(n):
            u = TAU*j/n
            k = 1+grain*(sin(5*u+.17*i)+.57*sin(9*u-.1*i)+.3*cos(15*u+.27*i))
            l = max(.15,w)*cos(u)*k
            verts.append((x+l*cos(a),y+l*sin(a),z+max(.15,h)*sin(u)*k))
            if i:
                b = (i-1)*n+j
                c = (i-1)*n+(j+1)%n
                faces.append((b,b+n,c+n,c))
    faces.extend([tuple(range(n)),tuple(range(len(verts)-1,len(verts)-1-n,-1))])
    return mesh(name,verts,faces,mat,not flat,ground=ground)


def ball(p,r,mat,name='Rivet',ground=False):
    x,y,d = p
    a,b,c = r if isinstance(r,tuple) else (r,r,r)
    return loft(name,mat,[(x,y-b*cos(i*pi/12),d,max(.1,a*sin(i*pi/12)),max(.1,c*sin(i*pi/12))) for i in range(13)],
                18,0,.014,steps=1,ground=ground)


def line(mat,path,r,name='Strand',count=4):
    return loft(name,mat,[(*p,w) for p,w in zip(path,r if isinstance(r,list) else [r]*len(path))],
                n=9 if isinstance(r,list) or r<4 else 14,steps=count)


def plate(name,mat,points,thick=8,edge=1.6):
    n = len(points)
    pts = points+[(x,y,z+thick) for x,y,z in points]
    faces = [tuple(reversed(range(n))),tuple(range(n,n*2))]
    faces.extend((i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n))
    return mesh(name,pts,faces,mat,False,edge)


def bundle(path,number,span,amp=1):
    for i in range(number):
        w = (i/(number-1)-.5)
        points = []
        for j,(x,y,d) in enumerate(path):
            k = sin(pi*j/(len(path)-1))
            points.append((x+span*w*k+rand(-2,2),y+rand(-3,3),d+abs(w)*span*.24*k+rand(-1,1)))
        line(rng.choice([sinew,lean,raw,lean]),points,[amp*(.34+2.6*sin(pi*j/(len(path)-1))) for j in range(len(path))],'Fibres')


layer = group('01 | Spine and ribcage')
loft('Trunk',skin,[(452,718,36,64,76),(458,630,18,121,121),(473,575,8,105,108),
    (522,501,-2,145,125),(568,424,-3,180,164),(597,350,2,177,170),(633,286,0,143,147),
    (661,241,0,54,76)],48,0,.043)
loft('Carotid',lean,[(548,360,0,122),(657,316,-35,118),(746,321,-94,103),(811,307,-143,78)],32)
loft('Floating ribs',black,[(603,325,-132,50,24),(587,408,-135,102,36),(563,489,-123,91,32),(503,570,-89,41,20)],32,0)
for i in range(5):
    x,y,d = 535-i*19,354+i*43,-196+i*12
    path = [(x,y,d+38),(x+18,y+28,d-1),(x+77,y+52,d-4),(x+126,y+58,d+27),(x+159,y+33,d+100)]
    line(lean if i<3 else skin,path,[6,13,10,8,2],'Torn rib')
    line(sinew if i<3 else bone,[(a,b+4,c-6) for a,b,c in path],[2,4,6,3,.4],'Periosteum')
for i in range(3):
    line(lean,[(539,395+i*40,-169),(601,396+i*25,-169),(692-i*12,357+i*45,-128)],[8,7,3],'Intercostal')
for i in range(3):
    line(lean,[(548,487+34*i,-151),(589,495+26*i,-174),(647-23*i,479+35*i,-151),(686-24*i,456+33*i,-113)],[2,11,8,2],'Serratus')
loft('Pectoral',lean,[(501,365,-145,27,42),(552,345,-156,44,55),(616,347,-145,35,47),(692,414,-104,9,16)])
loft('Far breast',skin,[(642,490,28,18),(710,451,56,48),(790,413,19,29),(811,367,-12,12)])
line(raw,[(406,605,-82),(421,527,-87),(434,434,-94),(480,349,-121)],[19,20,12,4],'Flank')
bundle([(394,592,-102),(419,522,-115),(421,490,-123),(435,425,-131)],7,30,1.3)
bundle([(522,385,-208),(578,342,-210),(613,348,-194),(679,393,-139)],8,25)
for i in range(6):
    line(rng.choice([lean,skin,raw]),[(590+i*11,309,-124),(645+i*11,347,-158),(695+i*11,409,-145),(753+i*7,384,-123)],
         [10,13,10,3],'Neck tendon')


loft('Oblique',skin,[(508,609,-44,27,42),(572,548,-74,42,61),(660,477,-100,55,64),(722,398,-115,42,53),(780,354,-111,48,42)],32)
for i in range(4):
    line(lean,[(497+i*10,595,-101),(575+i*11,546,-138),(662+i*9,483,-166),(709+i*7,397,-175)],[2,9,10,3],'Costal arch')
for i in range(6):
    x,y,d = 493+i*23,297+i*7,81+i*5
    line(skin,[(x,y,d),(x-25,365,d+53),(x-67,459,d+10),(x-97,552,d-12)],[3,19,14,2],'Back muscle')
for i in range(9):
    line(lean,[(432+i*18,550-i*30,92+i*7),(476+i*16,541-i*30,136+i*6),(514+i*12,535-i*30,92+i*6)],[2,9,3],'Vertebra')

layer = group('02 | Sinew and wrists')
loft('Near arm',skin,[(547,331,-147,18),(494,364,-154,67,71),(427,391,-178,55,64),(347,431,-182,54,51),
    (268,461,-204,38,47),(232,492,-219,55,64),(193,591,-240,42),(164,675,-261,46)],36,grain=.036)
loft('Deltoid',lean,[(558,294,-123,15),(525,331,-185,37,48),(497,396,-211,44,55),(467,434,-189,13)],32)
loft('Triceps',skin,[(475,333,-172,14),(421,372,-213,40),(353,421,-211,23),(272,445,-226,6)])
loft('Biceps',skin,[(403,405,-211,12),(365,441,-217,34),(309,463,-212,26),(258,469,-225,8)])
loft('Extensor',lean,[(267,423,-219,8),(234,453,-258,43),(211,509,-260,52),(177,576,-260,33),(167,629,-265,22)],36)
for path in [
    [(546,300,-156),(501,345,-242),(475,409,-257),(413,421,-230)],
    [(467,361,-198),(425,381,-253),(363,420,-244),(267,448,-244)],
    [(390,416,-242),(355,447,-253),(318,465,-239),(245,483,-268)],
    [(270,425,-248),(237,446,-299),(235,508,-317),(200,568,-300),(183,639,-299)],
    [(216,444,-275),(194,473,-306),(185,529,-313),(158,595,-297),(144,644,-293)],
    [(165,578,-297),(191,536,-321),(235,507,-324),(285,462,-261)]]:
    line(lean,path,[3]+[9]*(len(path)-2)+[2],'Tendon')
    bundle([(x,y,z-9) for x,y,z in path],6,22)
loft('Radial muscle',lean,[(264,439,-261,7),(248,467,-274,28),(227,521,-280,26),(186,605,-276,17),(177,634,-267,6)])
loft('Far arm',skin,[(699,356,124,39),(742,397,148,63),(780,481,169,43),(826,541,173,54),(861,604,168,41)],34)
loft('Far elbow',lean,[(737,412,120,23),(772,486,132,34),(814,538,138,26),(850,575,124,17)])
bundle([(747,435,92),(773,488,97),(802,521,103),(822,547,111)],7,30)
for x,y,d,angle in [(171,641,-262,.34),(839,550,171,-.52)]:
    path = [(x-h*sin(angle),y+h*cos(angle),d,w,w*.96) for h,w in [(-29,50),(-26,56),(24,57),(29,54)]]
    loft('Wrist shackle',iron,path,36,angle,.013)
    for h in [-28,25]:
        loft('Cuff rim',steel,[(x-a*sin(angle),y+a*cos(angle),d,56) for a in (h,h+3)],36,angle)
    for i in [-.93,0,.93]:
        ball((x+51*sin(i)*cos(angle),y+51*sin(i)*sin(angle),d-55*cos(i)),(8,8,5),steel)


def cleaver(corners,hole,r):
    a,b,c,d = [V(p) for p in corners]
    normal = (b-a).cross(d-a).normalized()
    c.z -= (c-a).dot(normal)/normal.z
    outer = []
    for p,q in [(a,b),(b,c),(c,d),(d,a)]:
        for i in range(20):
            t = i/20
            pt = p.lerp(q,t)
            if p==a:
                pt += (d-a).normalized()*sin(pi*t)*(23 if r>20 else 8)
            outer.append(pt)
    center = V(hole)
    center.z -= (center-a).dot(normal)/normal.z
    if normal.z<0:
        normal.negate()
    inside = [center+(p-center).normalized()*r for p in outer]
    n = len(outer)
    vertices = inside+outer+[p+normal*14 for p in inside+outer]
    faces = []
    for i in range(n):
        j = (i+1)%n
        faces.extend([(i,j,j+n,i+n),(i+2*n,i+3*n,j+3*n,j+2*n),(i,i+2*n,j+2*n,j),(i+n,j+n,j+3*n,i+3*n)])
    body = mesh('Punched cleaver',vertices,faces,blade,False,1.9)
    body.data.materials.append(oxide)
    for j in range(0,n*4,4):
        body.data.polygons[j+2].material_index=1
    edge = []
    for i in range(101):
        t = i/100
        base = d.lerp(c,t)
        outwards = (d-a).normalized()
        edge += [base-outwards*rand(1,6)-normal*2,base+outwards*rand(26,30)+normal*4]
    cut = mesh('Honed edge',edge,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(100)],steel,False)
    cut.data.materials.append(blood)
    for i,face in enumerate(cut.data.polygons):
        if i<8 or 12<i<19 or 27<i<31 or rng.random()<.025:
            face.material_index=1
    mod = cut.modifiers.new('Grind','SOLIDIFY')
    mod.thickness = .024
    for i in range(170):
        t = rand(.08,.94)
        p = d.lerp(c,t).lerp(a.lerp(b,t),rand(.02,.59))-normal*.6
        line(rng.choice([oxide,iron,iron,steel]),[p,p+(a-d).normalized()*rand(9,53)],[rand(.1,.48),.06],'Grind mark',1)
    for i in range(130):
        t = rand(.01,.99)
        p = d.lerp(c,t)
        v = (a-d).normalized()
        start = p+v*rand(-23,4)-normal*2
        line(rng.choice([oxide,steel,steel,iron]),[start,start+v*rand(6,37)],[rand(.3,1.35),.15],'Score',1)
    for i in range(120):
        t = rand(.04,.96)**1.65
        p = d.lerp(c,t)+(a-d).normalized()*rand(-24,32)-normal*2
        ball(p,rand(.55,3.1),blood,'Spatter')


layer = group('03 | Punched cleavers')
loft('Near socket',iron,[(169,640,-261,46,46),(163,678,-268,52,48),(160,711,-272,52,32),(153,743,-270,35,13)],24,0,.026)
loft('Far socket',iron,[(831,537,174,49,51),(842,573,156,55,43),(858,614,150,46,28),(860,644,143,45,19)],24,0)
cleaver([(129,642,-301),(396,906,-372),(296,1039,-401),(80,796,-318)],(326,927,-377),25)
cleaver([(834,548,134),(1072,677,90),(1044,775,92),(806,635,137)],(1037,700,97),14)

layer = group('04 | Digitigrade legs')
loft('Near leg',skin,[(441,665,-31,62),(425,731,-90,83),(421,781,-153,67),(336,881,-187,44),
    (260,965,-233,44),(193,1040,-279,29),(165,1143,-314,44),(159,1215,-329,54)],36,grain=.036)
loft('Quadriceps',lean,[(389,701,-112,18),(394,758,-177,53),(412,801,-199,40),(390,846,-193,21)])
loft('Knee plate',lean,[(386,753,-191,13),(426,792,-213,36),(402,834,-215,24),(360,870,-193,9)])
for path in [[(388,731,-194),(428,775,-240),(439,810,-248),(403,850,-236),(345,901,-218)],
             [(272,945,-265),(205,1035,-321),(179,1125,-360),(208,1224,-368)],
             [(233,992,-299),(176,1061,-335),(131,1156,-363),(132,1239,-375)],
             [(816,847,178),(749,899,223),(688,987,278),(626,1047,314),(680,1118,335)],
             [(629,663,44),(680,718,66),(752,794,123),(849,853,185)]]:
    line(lean if len(path)==5 else skin,path,[4]+[12]*(len(path)-2)+[2],'Ligament')
    bundle([(x,y,d-10) for x,y,d in path],9,32,1.3)
loft('Near heel',skin,[(162,1110,-311,29),(153,1162,-302,52),(152,1224,-304,63),(184,1271,-300,70)],32,0)
bundle([(368,732,-156),(400,779,-237),(422,809,-242),(370,870,-207)],7,31)
bundle([(314,912,-228),(237,998,-273),(178,1094,-329),(147,1194,-362)],6,33)
for i in [-1,0,1]:
    line(lean,[(141+17*i,1146,-343),(156+25*i,1209,-359),(192+42*i,1258,-351)],[5,11,4],'Flexor')
loft('Far leg',skin,[(546,689,116,68),(648,717,148,79),(742,766,202,67),(811,836,229,50)],36)
loft('Far shin',skin,[(819,809,225,38),(810,859,244,51),(740,912,285,38),(677,991,326,31),
    (635,1051,362,41),(669,1114,397,43)],36)
loft('Far heel',skin,[(630,1031,359,32),(631,1067,369,41),(665,1111,385,43),(704,1145,408,51)],32,0)
loft('Vastus',lean,[(626,670,96,7),(716,730,139,25),(785,793,172,26),(833,841,198,7)])
for path in [[(648,690,79),(702,723,101),(780,781,136),(841,844,191)],
             [(816,855,184),(752,915,235),(692,987,293),(639,1045,321)],
             [(604,683,83),(674,740,52),(750,806,124),(814,857,176)]]:
    bundle(path,8,42)
for x,y,d,k in [(184,1324,-310,1),(699,1173,420,.72)]:
    for side in (-1,1):
        cx = x+side*37*k
        loft('Cloven hoof',skin,[(cx-29*k,y-113*k,d,28*k,47*k),(cx-21*k,y-66*k,d,43*k,47*k),
             (cx+15*k,y-15*k,d,38*k,53*k),(cx+18*k,y+8*k,d,36*k,49*k)],28,0,ground=True)
        loft('Steel toe',iron,[(cx-14*k,y-78*k,d-12*k,26*k,46*k),(cx-8*k,y-66*k,d-14*k,34*k,52*k),
             (cx+17*k,y-11*k,d-21*k,39*k,64*k),(cx+19*k,y+16*k,d-10*k,38*k,59*k)],9,0,.012,True,ground=True)
        line(steel,[(cx-37*k,y-62*k,d-53*k),(cx-9*k,y-73*k,d-65*k),(cx+12*k,y-69*k,d-51*k)],[1,2,1],'Toe rim')
        line(steel,[(cx+16*k,y-69*k,d-51*k),(cx+38*k,y-39*k,d-65*k),(cx+50*k,y-7*k,d-59*k)],[1,1.8,1],'Toe edge')
        ball((cx-17*k,y-49*k,d-71*k),4*k,steel)


layer = group('05 | Leather and studs')
loft('Shorts',leather,[(444,595,22,121,128),(457,658,21,145,151),(487,713,28,173,145),
    (490,758,16,128,121),(469,795,25,48,59)],36,0,.045)
for x,y,d,w,ang in [(394,714,-105,80,.34),(633,710,90,84,.58)]:
    loft('Trouser cuff',leather,[(x+4,y-56,d,w*.84,w),(x+5,y-37,d,w,w*1.14),
         (x,y-6,d,w*1.08,w),(x+3,y+22,d,w*.97,w*.92)],36,ang,.062)
    for i in range(5):
        h = i*9
        line(rng.choice([leather,leather,seam]),[(x-w,y+h,d-21),(x-34,y-46+h,d-79),(x+26,y-41+h,d-90),(x+w,y-10+h,d-56)],
            [1,rand(3,8),rand(2,7),1],'Gather')
for i in range(6):
    x = 373+i*28
    line(leather,[(349,650,-94),(x,664,-163),(502,715+i*13,-169),(572+i*5,782+i*15,-136)],[2,8,6,1],'Creased hem')
for x,y,d in [(288,756,-147),(308,828,-131),(402,876,-74),(461,870,-96),(526,892,-131),
               (539,831,-106),(593,917,-122),(633,807,-29),(666,863,20),(710,795,58)]:
    top = 476+(x-476)*.68
    z = min(d,-143) if x>460 and x<610 else d
    bend = rand(-19,18)
    if x==593:
        bend = -14
    loft('Torn hide',leather,[(top,635,z+37,16,8),((top+x)/2,676,z-24,33,10),
         (x-18,(y+682)/2,z-18,17,7),(x+bend,y-28,z,9,3),(x,y,z+6,.4,1)],14,grain=.18)
    line(seam,[(top-8,642,z+31),((top+x)/2-18,674,z-34),(x-28,(y+682)/2,z-23),(x+bend-4,y-28,z-3)],[.4,1.3,1,.1],'Raw edge')
loft('Belt',leather,[(466,581,0,124,145),(465,595,0,132,147),(457,639,0,129,148),(454,651,0,125,146)],48,.083,.01)
for y in [589,644]:
    line(seam,[(339,y-6,-76),(398,y-2,-134),(482,y+8,-156),(547,y+10,-119),(592,y-3,-85)],2,'Piping')
for i in range(29):
    a = TAU*i/29
    for j in [-1,1]:
        p = V((460+131*sin(a),616+11*sin(a)+j*12,-150*cos(a)))
        vec = V((cos(a),.083*cos(a),sin(a)))*10
        v = V((0,10,0))
        mesh('Pyramid',[p-vec-v,p+vec-v,p+vec+v,p-vec+v,p+V((sin(a),0,-cos(a)))*12],
             [(0,1,4),(1,2,4),(2,3,4),(3,0,4),(3,2,1,0)],steel,False,.72)

layer = group('06 | Skull and muzzle')
loft('Cranium',skin,[(800,134,-131,15,20),(794,166,-145,88,84),(815,208,-150,114,106),
     (845,248,-162,115,116),(853,298,-163,118,101),(837,327,-166,93,97),(805,366,-159,57,79),(788,399,-151,27,42)],48,0,.023)
loft('Open throat',black,[(866,288,-169,68,64),(878,326,-178,86,86),(867,368,-179,71,69),
     (874,413,-180,58,77),(874,442,-174,41,53)],36,0)
loft('Mandible',skin,[(784,331,-161,46,74),(796,374,-169,38,66),(846,429,-183,38,75),(905,447,-178,21,50)],32)
loft('Far jaw',skin,[(783,307,-99,36,51),(797,366,-106,42,45),(851,424,-131,28,40),(901,444,-146,17,46)])
line(gums,[(815,328,-242),(848,313,-257),(892,317,-270),(942,326,-239),(957,334,-187)],[10,16,19,16,11],'Upper gum')
line(gums,[(812,374,-227),(844,401,-241),(878,421,-248),(922,417,-213),(931,395,-176)],[9,15,16,14,9],'Lower gum')
for i,(x,y,d,w,l) in enumerate([(834,321,-235,6,16),(846,320,-256,7,23),(858,322,-269,8,31),
    (872,323,-275,7,24),(887,326,-280,10,40),(904,330,-276,9,27),(920,333,-265,9,27),
    (936,335,-243,8,29),(948,335,-216,7,32),(957,336,-194,6,40)]):
    ball((x,y+1,d+2),(w+2,9,9),gums,'Gum socket')
    loft('Upper fang',bone,[(x,y-6,d,3),(x+1,y+6,d-3,w*1.13),(x-1,y+l*.58,d-5,w*.94),(x-4,y+l,d-4,1)],14,0,.03)
for i,(x,y,d,l) in enumerate([(835,393,-247,23),(848,401,-252,22),(860,408,-259,21),
                               (878,419,-262,42),(895,423,-253,23),(910,424,-242,24),(924,416,-224,28),(936,401,-188,24)]):
    ball((x,y,d+2),(10,9,9),gums,'Gum socket')
    loft('Lower fang',bone,[(x+4,y-l,d,1),(x+2,y-l*.34,d,7),(x,y,d,8),(x-3,y+6,d,4)],14,0,.026)
for i in range(8):
    a = (i+1)*pi/9
    x = 840+108*i/8
    z = -184+84*sin(a)
    for y,h in [(323,24),(412,-21)]:
        ball((x,y,z),11,gums,'Gum socket')
        loft('Far fang',bone,[(x,y,z,9),(x+1,y+h*.45,z,7),(x-2,y+h,z,1)],14,0)
plate('Jaw plate',iron,[(769,308,-236),(819,312,-248),(829,363,-245),(863,420,-260),(843,446,-258),(780,399,-238)],15,4)
plate('Chin guard',iron,[(843,414,-266),(880,429,-265),(923,430,-261),(914,465,-263),(859,454,-265)],19,3)
line(blood,[(821,351,-252),(836,391,-260),(864,418,-272),(902,431,-268),(927,415,-234)],[1,4,6,6,2],'Gore')
line(steel,[(774,313,-247),(785,381,-253),(852,448,-270),(909,466,-268)],2,'Lip')
for x,y in [(785,331),(792,369),(810,393),(844,419),(865,441),(892,447),(909,452)]:
    ball((x,y,-273 if x>840 else -257),4.6,steel)
loft('Brow band',iron,[(856,237,-151,104,121),(861,246,-157,113,133),(867,280,-165,111,118),
     (861,301,-165,109,117)],48,.068,.015)
for i in range(20):
    a = i*TAU/20
    ball((863+112*sin(a),254+11*sin(a),-162-135*cos(a)),5.9,steel)
loft('Blindfold',cloth,[(867,263,-163,107,130),(865,269,-165,115,136),(858,300,-164,118,132),
     (856,318,-165,109,124)],56,.125,.027)
for i in range(10):
    t = i/10
    line(rng.choice([fold,cloth,cloth,gums]),[(754,268+t*34,-234),(815,263+t*41+rand(-6,6),-298),
         (887,268+t*48+rand(-5,5),-300),(959,283+t*43,-251),(972,293+t*34,-191)],[1,rand(2,6),rand(2,6),3,.7],'Crease')
for i in range(3):
    loft('Trailing ribbon',cloth if i!=1 else fold,[(835,273+i*6,-299,8,4),(777,295+i*4,-306,8,4),
         (718,308+i*4,-269,6,3),(658,258+i*8,-236,8,3),(606,267+i*5,-196,5,2),(561+i*18,296,-163,.4,.4)],12,grain=.13)
for i in range(21):
    t = i/20
    x = 837+116*t
    line(blood,[(x,313+11*t,-283+85*t**4),(x+1,321+10*t,-285+85*t**4),(x-2,rand(323,334)+10*t,-281+85*t**4)],[1.2,2,.25],'Fang stains')
layer = group('07 | Mane')
def mane(name,material,locks,diameter):
    data = bpy.data.curves.new(name,'CURVE')
    data.dimensions = '3D'
    data.bevel_depth = diameter/200
    data.bevel_resolution = 0 if diameter<2 else 2
    data.materials.append(material)
    obj = bpy.data.objects.new(name,data)
    layer.objects.link(obj)
    for path in locks:
        points = list(interpolate(path,6))
        strand = data.splines.new('POLY')
        strand.points.add(len(points)-1)
        for i,p in enumerate(points):
            strand.points[i].co = (*world(p),1)
            strand.points[i].radius = min(1.0,(len(points)-i)/len(points)*2.1)*p[3]


locks,wisps,glints = [],[],[]
for j in range(65):
    t = rand(-1,1)
    near = rand(-1,1)
    root_depth = -151+near*106
    arch = rand(-46,48)
    end = rand(219,508)
    ys = [220+t*31,169+t*58,137+t*65,162+t*66,173+t*76,187+t*72,236+t*72,277+t*87]
    xs = [876-t*48,818-t*62,723-t*46,618,535,465,362,269]
    xs = [x+(end-269)*(i/7)**1.5 for i,x in enumerate(xs)]
    path = [(x+rand(-19,19),max(55,y+arch*sin(i*.93)+rand(-29,29)),root_depth+min(1,i/4)*rand(78,180),rand(.71,1.22))
            for i,(x,y) in enumerate(zip(xs,ys))]
    if j<29:
        locks.append(path)
    for k in range(23):
        width = 12 if k<21 else 39
        offset = rand(-width,width)
        dz = rand(-24,17)
        sub = [(x+rand(-width,width),y+offset+rand(-width,width)*.51,z+dz+rand(-11,11),rand(.46,1.3)) for x,y,z,r in path]
        (glints if k%4==0 else wisps).append(sub)
for j in range(21):
    t = j/20
    path = [(912-79*t,233+5*t,-232-48*t,1),(839-50*t,188+35*t,-267,1),(753,173+64*t,-262,1),
            (667,rand(115,210),-212,1),(566,rand(109,196),-160,1),(419,rand(131,248),-111,.9),(rand(270,460),rand(157,350),-88,.5)]
    for k in range(18):
        sub = [(x+rand(-14,14),y+rand(-13,13),z+rand(-15,15),r) for x,y,z,r in path]
        (glints if k%4==0 else wisps).append(sub)
mane('Undercoat',hair,locks,10)
mane('Flyaways',hair,wisps,.92)
mane('Filaments',strand,glints,.67)


layer = group('08 | Photography')
for obj in list(scene.objects):
    if obj.type=='MESH':
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        bm.to_mesh(obj.data)
        bm.free()
        obj.data.update()
        obj.select_set(True)
bpy.context.view_layer.objects.active = next(o for o in scene.objects if o.type=='MESH')
bpy.ops.object.origin_set(type='ORIGIN_GEOMETRY',center='BOUNDS')
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.mesh.primitive_plane_add(size=70,location=(0,0,0))
ground = bpy.context.object
ground.name = 'Concrete'
ground.data.materials.append(floor)
bpy.ops.mesh.primitive_plane_add(size=62,location=(0,4.35,9),rotation=(pi/2,0,0))
backdrop = bpy.context.object
backdrop.name = 'Backing'
backdrop.data.materials.append(wall)
wall_shader = wall.node_tree.nodes['Principled BSDF']
wall_shader.inputs['Base Color'].default_value = (.001,.001,.001,1)
wall.node_tree.links.new(wall_shader.inputs['Base Color'].links[0].from_socket,wall_shader.inputs['Emission Color'])
wall.node_tree.links.remove(wall_shader.inputs['Base Color'].links[0])
wall_shader.inputs['Emission Strength'].default_value = 1.4
wall_shader.inputs['Specular IOR Level'].default_value = 0
for x,y,z,power,color,size in [(-4,-5,9,825,(1,.95,.93),3),(5,-4,5,225,(.83,.88,1),3),
                                  (5,4.2,5,940,(1,.38,.068),1.2),(-3,2,8,490,(.85,.89,1),2.7),
                                  (-3,-3,2,97,(1,.9,.82),.92),
                                  (0,-1,10,280,(1,.98,.95),4)]:
    data = bpy.data.lights.new('Softbox','AREA')
    data.energy,data.color,data.size = power,color,size
    light = bpy.data.objects.new('Softbox',data)
    layer.objects.link(light)
    light.location = (x,y,z)
    light.rotation_euler = (origin-light.location).to_track_quat('-Z','Y').to_euler()
for angle,label in [(0,'Study'),(49,'Front'),(-46,'Profile'),(-131,'Rear')]:
    a = math.radians(angle)
    camera = bpy.data.cameras.new(label)
    camera.type = 'ORTHO'
    camera.ortho_scale = 7.01 if angle==0 else 8.95
    cam = bpy.data.objects.new(label,camera)
    layer.objects.link(cam)
    cam.location = origin+V((sin(a)*cos(slope),-cos(a)*cos(slope),sin(slope)))*15
    cam.rotation_euler = (origin-cam.location).to_track_quat('-Z','Y').to_euler()
scene.camera = scene.objects['Study']
scene.render.filepath = str(out/'study.png' if save else job/'draft.png')
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.region_3d.view_perspective = 'CAMERA'
        area.spaces.active.overlay.show_overlays = False
        area.spaces.active.shading.color_type = 'MATERIAL'
if save:
    bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
bpy.ops.render.render(write_still=True)
if '--turn' in sys.argv:
    scene.render.resolution_percentage = 60 if save else 42
    scene.cycles.samples = 12 if save else 4
    backdrop.hide_render = True
    for label in ('Front','Profile','Rear'):
        scene.camera = scene.objects[label]
        scene.render.filepath = str(job/(label+'.png'))
        bpy.ops.render.render(write_still=True)
