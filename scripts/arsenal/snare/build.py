import random
from math import cos, pi, sin, tau
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector as V
from mathutils import noise

root = Path(__file__).resolve().parents[3]
out = root / 'outputs/arsenal/snare'
qa = root / 'outputs/qa/arsenal/snare'
scratch = root / '.runtime/disposable/arsenal-snare'
assert root == Path.cwd() and not bpy.data.filepath and (scratch / '.keep').exists()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
rng = random.Random(72)
scene = bpy.context.scene
scene.render.threads_mode = 'FIXED'
scene.render.threads = 1
X, Y, Z = V((1,0,0)), V((0,1,0)), V((0,0,1))
skin, meat, tendon, raw, horn, leather, steel, edge, blood, rag, dark = [
    'Tanned hide','Flayed','Fascia','Sinew','Horn','Leather','Forged','Ground','Clot','Sash','Gullet']
palette = dict(zip([skin,meat,tendon,raw,horn,leather,steel,edge,blood,rag,dark],
                   ['946451','94372d','bd8766','ba5143','d2b88e','392722','816e5f','c8c0aa','5c1110','9c3025','210a09']))
def grit_map():
    size = 256
    y,x = np.indices((size,size))
    rand = np.random.default_rng(42)
    pixels = np.ones((size,size,4),dtype=np.float32)
    value = rand.normal(.82,.11,(size,size))
    for scale,strength in [(32,.12),(12,.09),(4,.08)]:
        tile = rand.normal(0,strength,(scale,scale))
        u,v = x*scale/size,y*scale/size
        i,j = u.astype(int),v.astype(int)
        for dx in (0,1):
            for dy in (0,1):
                value += tile[(j+dy)%scale,(i+dx)%scale]*(1-abs(u-i-dx))*(1-abs(v-j-dy))
    value -= .45*(rand.random((size,size))<.04)
    pixels[:,:,:3] = value.clip(.13,1)[:,:,None]
    tex = bpy.data.images.new('Patina',size,size)
    tex.pixels.foreach_set(pixels.reshape(-1))
    tex.pack()
    return tex

grit = grit_map()
mats = {}
for k in palette:
    m = bpy.data.materials.new(k)
    mats[k] = m
    m.use_nodes = True
    bs = m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Metallic'].default_value = .79 if k in (steel,edge) else 0
    bs.inputs['Roughness'].default_value = {rag:.8,steel:.43,edge:.29,blood:.25,meat:.36}.get(k,.52)
    attr = m.node_tree.nodes.new('ShaderNodeVertexColor')
    attr.layer_name = 'Wear'
    attr.location = (-500,200)
    grain = m.node_tree.nodes.new('ShaderNodeTexImage')
    grain.image = grit
    grain.location = (-750,-150)
    mix = m.node_tree.nodes.new('ShaderNodeMixRGB')
    mix.blend_type = 'MULTIPLY'
    mix.inputs[0].default_value = 1
    mix.location = (-260,200)
    m.node_tree.links.new(grain.outputs[0],mix.inputs[1])
    m.node_tree.links.new(attr.outputs[0],mix.inputs[2])
    m.node_tree.links.new(mix.outputs[0],bs.inputs['Base Color'])

def pivot(name, p, parent=None):
    obj = bpy.data.objects.new(name, None)
    scene.collection.objects.link(obj)
    obj.empty_display_size = .035
    obj.parent = parent
    obj.location = V(p)*.01 - (centers[parent] if parent else V())
    centers[obj] = V(p)*.01
    batches[obj] = ([],[],[],[])
    return obj

centers, batches, flow = {}, {}, {}
base = pivot('Snare', (0,0,0))
hip = pivot('Pelvis', (0,0,125),base)
chest = pivot('Rib cage', (0,0,155),hip)
head = pivot('Trap', (0,-23,214),chest)
jaw = pivot('Mandible', (0,-34,220),head)

def tint(k,p,gain):
    patch = noise.noise(p*.29)
    grain = rng.uniform(-.24,.22)
    t = gain * max(.21, .94 + patch*.57 + grain)
    col = palette[k]
    if k in (steel, edge) and patch+grain < (-.06 if k==steel else -.39):
        col = '9c4823'
    return tuple((v/255)**2.2*t for v in bytes.fromhex(col))+(1,)

def surface(owner,k,rings,closed=False,smooth=True):
    verts,faces,colors,slots = batches[owner]
    n = len(rings[0])
    offset = len(verts)
    for row in rings:
        for p,g in row:
            verts.append(p*.01-centers[owner])
            colors.append(tint(k,p,g))
    if k in (skin,meat,tendon,raw,blood,dark) and not closed:
        widest = max(sum((row[j][0]-row[j-1][0]).length for j in range(n)) for row in rings)
        repeats = max(1,round(widest/68))
        distance = 0
        center = None
        for i,row in enumerate(rings):
            mid = sum((p for p,g in row),V())/n
            if center is not None:
                distance += (mid-center).length
            center = mid
            for j in range(n):
                flow[owner,offset+i*n+j] = (j,n,repeats,distance/68)
    def face(indices):
        faces.append(indices)
        slots.append((k,smooth))
    for i in range(len(rings)-int(not closed)):
        a,b = offset+i*n, offset+((i+1)%len(rings))*n
        for j in range(n):
            l = (j+1)%n
            face((a+j,a+l,b+l,b+j))
    if not closed:
        face(tuple(reversed(range(offset,offset+n))))
        end = offset+n*(len(rings)-1)
        face(tuple(range(end,end+n)))

def sweep(owner,k,path,n=10,axis=X,flat=False,closed=False,rough=.016):
    points = [V(p[:3]) for p in path]
    rows = []
    for i,p in enumerate(points):
        vec = (points[(i+1)%len(points) if closed else min(i+1,len(points)-1)] -
               points[i-1 if closed or i else 0]).normalized()
        if abs(vec.dot(axis)) > .995:
            axis = Z if abs(vec.z)<.9 else Y
        v = vec.cross(axis).normalized()
        u = v.cross(vec)
        r = path[i][3]
        h = path[i][4] if len(path[i])>4 else r
        row = []
        for j in range(n):
            a = tau*j/n
            x,y = cos(a),sin(a)
            if flat:
                x,y = [(1,.68),(.84,1),(-.84,1),(-1,.68),(-1,-.68),(-.84,-1),(.84,-1),(1,-.68)][j]
            g = (1.36 if flat and j in (0,3,4,7) else 1)
            row.append((p+(u*r*x+v*h*y)*(1+rng.uniform(-rough,rough)),g))
        rows.append(row)
    surface(owner,k,rows,closed,not flat)

def muscle(o,k,a,b,r,h=None,bow=(0,0,0),n=10):
    h = h or r
    sweep(o,k,[(*(V(a).lerp(V(b),t)+V(bow)*sin(pi*t)),r*f,h*f)
               for t,f in [(0,.14),(.09,.54),(.24,.86),(.43,1),(.62,.95),(.81,.69),(.94,.39),(1,.1)]],n)

def knob(o,k,p,r,h=None,z=None):
    z = z or r
    muscle(o,k,V(p)-Z*z,V(p)+Z*z,r,h)

def ring(o,k,p,u,v,a,b,r):
    sweep(o,k,[(*(V(p)+u*(cos(i*tau/24)*a)+v*(sin(i*tau/24)*b)),r)
               for i in range(24)],8,u.cross(v),closed=True)

def strap(o,path,w,axis):
    sweep(o,leather,[(*p,w,.83) for p in path],8,axis,True)

def limb(owner,material,start,end,profile,planes,s,n=24):
    axis = (end-start).normalized()
    across = axis.cross(Y).normalized()
    depth = across.cross(axis)
    rows = []
    for t,w,d,side,back in profile:
        p = start.lerp(end,t)+X*(s*side)+Y*back
        row = []
        tension = sin(pi*max(0,min(1,t)))**.68
        for j in range(n):
            angle = tau*j/n
            relief = sum(power*max(0,cos(angle-position-twist*t))**shape
                         for position,twist,shape,power in planes)
            mass = 1+relief*(.35+.65*tension)
            point = p+(across*(s*w*cos(angle))+depth*(d*sin(angle)))*mass
            shade = (.84+.56*relief)*(.85+.15*tension)
            row.append((point,shade))
        rows.append(row)
    surface(owner,material,rows)

def trunk():
    rows = []
    for z,w,d,y in [
        (136,18,12,0),(144,19,14,0),(150,18,14,0),(155,18.5,14.4,0),
        (161,20,15,0),(166,22,17,0),(172,26,18,0),(179,30,20,-1),
        (184,33,21,-1),(191,36,22,-2),(198,37,22,-2),(204,34,20,-3),
        (210,28,18,-4),(215,22,17,-6),(221,13,13,-7)
    ]:
        ring = []
        for j in range(32):
            a = tau*j/32
            x,front = cos(a),-sin(a)
            side = abs(x)
            groove = max(0,1-side*5)*max(0,front)
            oblique = max(0,1-abs(side-.72)*4)
            fold = max(0,1-abs(z-164)/23)
            wall = 1+.08*oblique*fold
            sternum = min(1,max(0,(z-169)/15)) * min(1,(221-z)/22)
            bulge = (1-groove)*max(0,front)**2*(fold*2.7+sternum*3.1)
            p = V((w*x*wall,y-d*front-bulge,z+.85*x*oblique))
            ring.append((p,.92-.39*groove+.13*oblique))
        rows.append(ring)
    surface(chest,skin,rows)
    for s in (-1,1):
        # The lower bands meet at the waist and broaden toward the false ribs.
        rows = []
        for z,outer,y,d in [
            (143,4.2,-13,1.8),(147,6.8,-14.5,2.4),(153,8.2,-16,3.8),
            (155,8.6,-15.7,3.4),(156,8.8,-15.9,3.1),(159,9.3,-17,4.4),
            (163,9.4,-17.5,4.2),(164.5,9.8,-17.4,3.0),(166,10,-17.9,4.0),
            (170,10.5,-19.2,4.5),(173,10.8,-19.7,3.8),(175,11.4,-19.8,3.4),
            (179,13,-20,4.1),(184,14.6,-20.3,3.6),(188,12,-19,1.9)
        ]:
            ring = []
            for j in range(16):
                a = tau*j/16
                u = (1+cos(a))*.5
                dx = .42+outer*u
                dy = y+sin(a)*d+u*u*1.6
                dz = z+(u-.4)*(1.6+.7*s)+.58*s*sin(z*.44)
                shade = .86+.17*sin(a)*-1-.18*abs(cos(a))+.065*s
                ring.append((V((s*dx,dy,dz)),shade))
            rows.append(ring)
        surface(chest,skin,rows)
        for i in range(4):
            z = 155+i*7
            sweep(chest,tendon,[
                (s*(8+i),-14-i*1.7,z-5,1.4,1),
                (s*(13+i*1.6),-13.1-i*1.82,z,2.5,1.8),
                (s*(17+i*2.3),-10.4-i*1.55,z+5,3.2,1.68),
                (s*(21+i*2.8),-5.8-i,z+9,2.1,1.2),
                (s*(20+i*3),-2,z+12,.92,.72)
            ],10,Z,rough=.035)

sweep(hip,skin,[(0,1,101,9,8),(0,1,108,20,13),(0,1,120,26,17),(0,0,134,23,15),(0,0,150,17,13),(0,0,158,17,12)],20)
trunk()
sweep(chest,meat,[(0,5,196,19,13),(0,1,211,21,17),(0,-9,220,19,16),(0,-21,224,17,15),(0,-34,225,17,13)],16,Z)
for s in (-1,1):
    knob(hip,skin,(s*12,10,117),12,10,14)
    muscle(chest,skin,(s*12,6,137),(s*31,1,199),10,13,(0,3,0))
    muscle(chest,meat,(s*4,15,168),(s*29,10,203),10,6,(0,3,0))
    muscle(chest,skin,(s*32,7,194),(s*7,-12,228),9,10,(0,4,0))
    muscle(chest,skin,(s*6,11,140),(s*6,16,206),5,5)
    muscle(chest,skin,(s*2,-20,183),(s*32,-10,201),10,7,(0,-4,0))
    muscle(chest,meat,(s*2,-20,189),(s*15,-22,222),5,5)
    for i in range(4):
        muscle(chest,raw if i%2 else skin,(s*(6+i*4),-12,203),(s*14,-33,225-i*4),3,3,(s*2,0,3))
    for i in range(3):
        muscle(chest,tendon,(s*(9+i*4),12,182),(s*(24+i*3),9,204),1.6,1.8,(0,5,0),7)

for i,(y,z) in enumerate([(14,151),(17,161),(20,171),(21,181),(21,191),(20,201),(16,211),(10,219),(2,226),(-8,231),(-18,235),(-28,236)]):
    knob(chest,skin,(0,y,z),5,4,6)
    d = min(13,3+i*1.4) if i<9 else 13-(i-8)*2
    sweep(chest,horn,[(0,y-3,z-2,5,5),(0,y+2,z+2,4,4),(0,y+d*.6,z+6,3,3),(0,y+d,z+8,2,2),(0,y+d+3,z+7,.45)],9)


sweep(head,dark,[(0,-26,222,16,13),(0,-36,221,18,14),(0,-44,220,16,13),(0,-46,220,13,10)],20)
sweep(head,meat,[(0,-28,230,14,7),(0,-40,232,18,7),(0,-56,233,16,5),(0,-67,234,11,3),(0,-71,234,5,2)],18)
sweep(jaw,blood,[(0,-30,214,13,9),(0,-42,209,17,7),(0,-55,205,15,5),(0,-66,203,10,3),(0,-69,203,4,2)],16)
muscle(jaw,raw,(0,-39,211),(0,-66,205),9,4,(0,0,3))
for s in (-1,1):
    for i in range(5):
        a,b = s*(9+i*1.6),-39-i*2.7
        sweep(head,meat,[(a,b,232,2.4),(a-s*2,b-2,223,1.3),(a-s*2,b-1,215,.6),(a-s*4,b+1,207,2.1)],7)
    sweep(head,steel,[(s*19,-36,211,2.3,4),(s*20,-31,214,2.5,4),(s*20,-31,227,2.5,4),(s*19,-38,230,2.5,4)],8,X,True)
    for z in (214,228):
        for size,k,x in [(4.8,leather,20),(3.8,steel,21),(2.1,edge,23)]:
            sweep(head,k,[(s*(x-2),-36,z,size),(s*(x+1),-36,z,size),(s*(x+1.6),-36,z,size*.8)],10,Z)
for o,sign in [(head,1),(jaw,-1)]:
    def rail(t,sign=sign):
        return V((19.5*sin(t),-35-39*cos(t),221+sign*(8+7*cos(t))-(2 if sign<0 else 0)))
    angles = [(i/56-.5)*pi for i in range(57)]
    sweep(o,steel,[(*rail(t),4.4,2) for t in angles],8,Z,True)
    sweep(o,edge,[(*(rail(t)+Z*(sign*4.2)),.51,1.7) for t in angles],8,Z,True)
    for i in range(14):
        t = (i/14-.5)*pi+pi/28
        p = rail(t)-Z*sign*3.6
        tangent = (rail(t+.01)-rail(t-.01)).normalized()
        radius = (rail(t+pi/28)-rail(t-pi/28)).length*.5
        length = rng.uniform(6,9)
        tip = p-Z*sign*length+Y*1.5+tangent*(sign*.65)
        sweep(o,steel,[(*p,radius,1.78),(*p.lerp(tip,.38),radius*.69,1.47),(*tip,.15,.22)],8,tangent,True)
        sweep(o,edge,[(*(p+tangent*radius*.93),.45,1.65),(*tip,.10,.2)],6,tangent)
        if i%2==0:
            knob(o,edge,rail(t)+V((sin(t),-cos(t),0))*1.85,.85)
        if sign==1 and i in (3,6,9):
            sweep(head,blood,[(*p,1.1),(*(p-Z*6+Y),.4),(*(p-Z*13+Y*2),.2),(*(p-Z*25+Y*2),.95)],6)

for s in (-1,1):
    name = 'Right' if s<0 else 'Left'
    knee = V((s*38,-27 if s<0 else -6,89))
    hock = V((s*58,6 if s<0 else 34,42))
    foot = V((s*66,-16 if s<0 else 14,12))
    thigh = pivot(name+' thigh',(s*16,0,119),hip)
    shin = pivot(name+' shank',knee,thigh)
    heel = pivot(name+' hock',hock,shin)
    hoof = pivot(name+' hoof',foot,heel)
    hipjoint = V((s*16,0,122))
    limb(thigh,skin,hipjoint,knee,[
        (-.17,6,6,-1,0),(-.09,12,10,0,0),(.05,14,13,0,0),
        (.22,13.3,13.6,0,0),(.34,14.4,14.4,1,-1),(.48,14,14.3,1.3,-1.7),
        (.60,13.2,13.7,1.3,-1.6),(.73,12.4,12.1,.9,-1.4),
        (.84,10.6,10.7,.45,-1),(.92,9.3,9.8,0,-.8),
        (1.02,8.7,8.4,0,0),(1.11,5.1,5.6,0,0),(1.15,2.1,2.4,0,0)
    ],[(-1.88,.54,9,.12),(-.43,-.28,7,.14),(-1.12,-.08,31,-.06),
       (1.06,.53,5,.13),(2.62,.73,8,.08)],s)
    sweep(thigh,tendon,[(*(hipjoint-Y*7),2),(*(hipjoint.lerp(knee,.34)-Y*13+X*s*5),2.7),
                        (*(hipjoint.lerp(knee,.7)-Y*11+X*s*6),2),(*(knee-Y*5+X*s*4),1.2)],8)
    limb(shin,skin,knee,hock,[
        (-.13,5.4,6.6,0,-1),(-.07,8.9,9.7,0,-1.3),(.03,9.4,9.6,0,-1),
        (.12,9.1,9.3,0,-.9),(.19,9.7,10.8,.4,.4),(.28,10.6,12,.87,1.4),
        (.39,10.4,11.8,1,1.9),(.5,9.5,10.5,1.1,2.2),(.63,8.35,9.6,.6,2.1),
        (.77,7.2,8,.2,1.7),(.86,6.55,7.5,0,1.1),(.93,6.95,7.45,0,1.2),
        (1.01,6.35,6.5,0,1),(1.08,4.1,4.8,0,0),(1.12,2,2,0,0)
    ],[(1.13,.14,9,.17),(2.39,-.21,10,.1),(-1.56,.31,18,.1),
       (-.99,.53,15,-.065),(-.41,.63,7,.117)],s)
    sweep(shin,tendon,[(*(knee+Z*6-Y*4),3.6,2.3),(*(knee+Z*1.6-Y*7),5.4,3.8),
                       (*(knee-Z*3-Y*7),4.4,2.4),(*(knee-Z*8-Y*4),2.1,1.1)],12)
    limb(heel,skin,hock,foot,[
        (-.19,3.8,3.8,0,.7),(-.12,6.3,6.6,0,1.1),(-.02,7.6,8.2,0,1.4),
        (.087,7.34,7.98,0,1.15),(.18,6.8,7.5,.1,.76),(.31,6.3,6.8,.18,.55),
        (.46,6.25,6.8,.3,.2),(.63,6.7,7.2,.4,-.3),(.79,7.75,8.2,.2,-.8),
        (.92,9.6,9.5,.05,-1),(1,10.4,9.5,0,-1),(1.07,8.8,7.3,0,-1.5),
        (1.11,7,5.1,0,-2)
    ],[(-1.31,-.36,8,.13),(.44,.07,10,.15),(2.47,.05,12,.12),
       (-.43,-.31,26,-.091)],s,20)
    for j in (-1,1):
        sweep(heel,tendon,[(*(hock+X*j*5+Z*2),1.35),(*(hock.lerp(foot,.34)+X*j*5.7-Y*1.5),1.5),
                           (*(hock.lerp(foot,.69)+X*j*6.2-Y*2.7),1.3),(*(foot+X*j*7-Y*4),2.1)],7)
        p = foot+X*j*5-Y*5
        sweep(hoof,leather,[(*(p+Y*4+Z*4),3.7,6),(*(p+Y*2),4.7,8),(*(p-Z*6),5.1,10),(*(p-Z*11),5.2,11),(*(p-Z*12),4.7,10.4)],12,rough=0)
        sweep(hoof,skin,[(*(p+Y*6+Z*7),3.4,4),(*(p+Y*4+Z*3),4.7,6),(*(p+Y*2-Z*2),4.8,8.4)],10)
    sweep(heel,leather,[(*(foot+Y*7+Z*7),3),(*(foot+Y*12+Z*3),2.7),(*(foot+Y*12-Z*2),.3)],8)
    cuff = hipjoint.lerp(knee,.24)
    across = (knee-hipjoint).normalized().cross(X).normalized()
    along = across.cross((knee-hipjoint).normalized())
    ring(thigh,leather,cuff,along,across,13.2,13.7,1.8)

def arm_shape(owner,start,end,side,scale,profile,planes):
    rings = [(t,w*scale,d*scale,dx*scale,dy*scale) for t,w,d,dx,dy in profile]
    limb(owner,meat if side<0 else skin,start,end,rings,planes,side)


for s in (-1,1):
    big = s<0
    a = V((-32,-3,198) if big else (32,-2,195))
    b = V((-68,1,163) if big else (54,9,165))
    c = V((-86,-33,132) if big else (76,-9,149))
    arm = pivot('Cast shoulder' if big else 'Raking shoulder',a,chest)
    fore = pivot('Cast elbow' if big else 'Raking elbow',b,arm)
    hand = pivot('Grip' if big else 'Claw',c,fore)
    f = 1 if big else .6
    arm_shape(arm,a,b,s,f,[
        (-.29,5.3,5.2,0,0),(-.21,11.3,11.7,.3,0),(-.1,15.4,14.4,.7,-.5),
        (.025,17.4,16.3,1,-1),(.15,17.8,16.5,1.8,-1.25),(.23,16.5,15.2,2,-1),
        (.33,14.15,14.8,1.4,-.23),(.42,13.4,15.7,.75,0),(.56,13.1,15,.5,.5),
        (.7,12.6,14.6,.3,.28),(.81,11.4,13.3,0,.1),(.93,10.6,10.8,0,.1),
        (1.04,9.3,10.2,0,.6),(1.15,5,5,0,.6)
    ],[(-1.6,.06,6,.12),(.45,.31,5,.11),(-.61,.12,23,-.09),
       (2.12,-.12,8,.13),(-2.87,.42,7,.13)])
    arm_shape(fore,b,c,s,f,[
        (-.17,5.3,5.5,.4,1),(-.1,9.1,9.4,.8,1),(.02,11.4,11.5,.6,.35),
        (.13,12.8,13.2,1.1,0),(.25,13.4,13.7,1.3,-.4),(.38,13.4,13.2,1.5,-.4),
        (.51,12.6,12.2,1.2,-.5),(.63,11.5,11.2,.92,-.65),(.76,10.2,9.65,.3,-.7),
        (.87,8.35,8.41,.2,-.34),(.96,8.3,8.3,0,0),(1.07,8.1,7.3,0,0),(1.14,4,4,0,0)
    ],[(-1.21,-.57,9,.16),(-.48,-.46,34,-.065),(.26,-.37,7,.12),
       (1.1,-.28,13,.1),(2.47,.07,6,.13),(-2.4,-.16,10,.12)])
    u = (c-b).normalized().cross(Y).normalized()
    v = u.cross((c-b).normalized())
    for i in range(5 if big else 3):
        angle = -2.35+i*.61
        strand = []
        for t,r,size in [(.04,8,.7),(.21,13,2.1),(.37,13.8,2.32),
                         (.54,12.45,1.8),(.74,9.8,1.65),(.93,7.65,1.1),(1.05,5,.6)]:
            theta = angle-.49*t
            p = b.lerp(c,t)+(u*(s*cos(theta))+v*sin(theta))*(r*f)
            strand.append((*p,size*f))
        sweep(fore,raw if big else tendon,strand,8)
    if big:
        knob(hand,meat,(-86,-37,125),11,10,13)
        for i in range(4):
            x = -94+5*i
            z = 122+abs(i-1)*1.5
            sweep(hand,meat,[(x,-34,131,3.6),(x,-41,z+3,4),(x,-46,z,3.5),(x,-46,z-6,3.3),(x,-42,z-10,3),(x,-38,z-8,2)],10)
            muscle(hand,raw,(x,-39,133),(x,-48,z),1.6,1.5,n=7)
        sweep(hand,meat,[(-79,-36,130,5),(-74,-41,125,5),(-75,-46,120,4),(-80,-47,118,3)],10)
    else:
        muscle(hand,skin,c+Z*4,(84,-15,139),6,5)
        for j in (-1,0,1):
            p = V((82+j*3,-15+j*2,142))
            q = p+V((7+j*3,-6,-5))
            sweep(hand,skin,[(*p,3.3),(*q,3),(*(q+V((3,-3,-5))),2.1)],9)
            sweep(hand,horn,[(*(q+V((2,-2,-3))),2.3),(*(q+V((4,-4,-9))),1.7),(*(q+V((3,-6,-15))),.9),(*(q+V((0,-7,-19))),.1)],8)
        sweep(hand,skin,[(78,-13,144,3),(75,-19,139,2.7),(76,-21,134,2)],8)
        sweep(hand,horn,[(76,-21,135,2),(78,-23,130,1.4),(84,-24,126,.15)],8)
        ring(hand,leather,c,X,Y,5,5,1.25)


for s in (-1,1):
    strap(chest,[(s*14,-25,183),(s*18,-26,196),(s*22,-21,205),(s*22,-13,214),(s*22,-6,217),(s*21,5,215),(s*19,16,206),(s*16,22,197),(s*14,23,187),(s*8,22,176),(0,21,166),(-s*10,16,154),(-s*16,10,145),(-s*19,1,141)],2.65,X)
    strap(chest,[(s*15,-25,182),(s*15,-22,175),(s*15,-18,166),(s*15,-14,157),(s*17,-9,149),(s*19,1,141)],2.45,X)
    ring(chest,steel,(s*14,-25,183),X,Z,4.6,4.6,1)
    strap(chest,[(s*13,-25,182),(s*8,-25,178),(0,-23,174)],2,Z)
    for p in [(s*18,-27,196),(s*15,-19,166),(s*19,17,206),(s*14,24,187)]:
        knob(chest,steel,p,.9)
ring(chest,steel,(0,-24,174),X,Z,3.8,4,1)
for z in [137,143]:
    ring(hip,steel,(0,0,z),X,Y,22,16.3,.57)
sweep(hip,leather,[(22*cos(tau*i/48),16.4*sin(tau*i/48),140,3.5,1.4) for i in range(48)],8,Z,True,True)
for i in range(24):
    a = tau*i/24
    knob(hip,steel if i%3 else edge,(23.4*cos(a),17.8*sin(a),140),.85)
ring(hip,steel,(-7,-17,140),X,Z,5,4,1.25)
ring(hip,steel,(-18,-12,132),X,Z,4.5,5,1.25)

def cloth(side,width,length,k,offset):
    rows = []
    for i in range(22):
        t = i/21
        row = []
        for j in [*range(19),*reversed(range(19))]:
            u = j/9-1
            hem = (sin(11*u)*5+sin(21*u)*4+abs(u)*11+max(0,1-abs(u+.44)*10)*18)
            x = offset+width*u*(1+.25*sin(t*5)-.28*t)+10*t*t+3*sin(6*t)
            y = side*(16+10*sin(t*2.7)+3*t+2*sin(8*u+t*4)+sin(14*u-t*5)-4*u*u+(.32 if len(row)<19 else -.32))
            z = 139-t*length+t**6*hem
            row.append((V((x,y,z)),.83+.24*sin(u*8+t*4)))
        rows.append(row)
    surface(hip,k,rows)
cloth(-1,15,119,rag,2)
cloth(1,16,83,rag,0)
for s in (-1,1):
    strap(hip,[(s*15,-12,139),(s*23,-12,133),(s*29,-13,124),(s*31,-14,112),(s*33,-14,102)],3,X)

previous = next(o for o in batches if o.name=='Grip')
for i in range(7):
    p = V((-86+.25*i*i,-40-i*1.6,117-i*9.6))
    link = pivot(f'Cable {i:02d}',p,previous)
    a = .24+i*pi/2
    ring(link,steel,p,V((cos(a),sin(a),0)),V((-.05*i,.16,1)).normalized(),4.3,6.6,1.45)
    previous = link
blade = pivot('Reaping hook',(-74,-51,53),previous)
ring(blade,steel,(-74,-51,50),Y,Z,4,6,1.9)
curve = [(-76,48,3),(-72,45,6),(-66,40,7),(-58,36,7.3),(-49,34,7.5),(-40,34,7.5),(-32,36,7.1),(-25,40,6.5),(-20,46,5.6),(-18,53,4.3),(-19,60,3),(-22,66,1.8),(-28,72,.1)]
rows = []
for i,(x,z,w) in enumerate(curve):
    a,b = curve[max(i-1,0)],curve[min(i+1,len(curve)-1)]
    normal = V((a[1]-b[1],0,b[0]-a[0])).normalized()
    p = V((x,-52-.11*(x+74),z))
    rows.append([(p+normal*w*r+Y*y*min(1,w/4),g) for r,y,g in [(1,0,1.6),(.56,-2,1.3),(-.74,-2.5,.7),(-1,-1.7,.6),(-1,1.7,.62),(-.74,2.5,.75),(.56,2,1.3)]])
surface(blade,steel,rows,smooth=False)
sweep(blade,edge,[(*row[0][0],.45) for row in rows],6,Y)
for i in (5,7,9):
    p = rows[i][3][0]
    sweep(blade,blood,[(*(p+Z),.9),(*(p-Z*2),.34),(*(p-Z*4),.15),(*(p-Z*4.8),.47),(*(p-Z*5.4),.13)],6)

for owner,(verts,faces,colors,slots) in batches.items():
    if not verts:
        continue
    mesh = bpy.data.meshes.new(owner.name)
    mesh.from_pydata(verts,[],faces)
    keys = sorted({k for k,_ in slots})
    for k in keys:
        mesh.materials.append(mats[k])
    for f,(k,smooth) in zip(mesh.polygons,slots):
        f.material_index = keys.index(k)
        f.use_smooth = smooth
    attr = mesh.color_attributes.new(name='Wear',type='BYTE_COLOR',domain='POINT')
    for el,col in zip(attr.data,colors):
        el.color = col
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    uv = mesh.uv_layers.new(name='Surface')
    for face in mesh.polygons:
        fiber = len(face.vertices)==4 and (owner,face.vertices[0]) in flow
        if fiber:
            wrap = any(flow[owner,i][0]>1 for i in face.vertices)
        axis = max(range(3),key=lambda j:abs(face.normal[j]))
        for idx in face.loop_indices:
            i = mesh.loops[idx].vertex_index
            if fiber:
                j,n,repeats,v = flow[owner,i]
                uv.data[idx].uv = (1 if wrap and j==0 else j/n)*repeats,v
            else:
                p = mesh.vertices[i].co + centers[owner]
                uv.data[idx].uv = p[(axis+1)%3]*3.6,p[(axis+2)%3]*3.6
    assert not mesh.validate(),owner.name
    obj = bpy.data.objects.new(owner.name+' shell',mesh)
    scene.collection.objects.link(obj)
    obj.parent = owner
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(out/'snare.blend'))
glb = out/'snare.glb'
bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_normals=True,
                          export_cameras=False,export_lights=False,export_animations=False,
                          export_vertex_color='ACTIVE')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(glb))
scene = bpy.context.scene
bpy.context.view_layer.update()
objects = [o for o in scene.objects if o.type=='MESH']
coords = [o.matrix_world@v.co for o in objects for v in o.data.vertices]
lo,hi = [V([f(p[i] for p in coords) for i in range(3)]) for f in (min,max)]
print('Imported',len(objects),'meshes',sum(len(o.data.polygons) for o in objects),'tris',lo,hi,len(bpy.data.materials),'materials',flush=True)
assert all(o.data.color_attributes and o.data.materials and not o.data.validate() for o in objects)
assert abs(lo.z)<.001 and 2.4<hi.z<2.52

scene.render.engine='CYCLES'
scene.cycles.device='CPU'
scene.cycles.samples=12
scene.cycles.max_bounces=2
scene.cycles.use_denoising=True
scene.render.threads_mode='FIXED'
scene.render.threads=1
scene.world = bpy.data.worlds.new('Slate')
scene.world.color=(.085,.092,.105)
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.view_settings.view_transform='AgX'
target = V((0,-.1,1.23))
def look(obj,p):
    obj.location=p
    obj.rotation_euler=(target-V(p)).to_track_quat('-Z','Y').to_euler()
for i,p in enumerate([(-3,-4,5),(4,-1,3),(1,3,4),(-4,2,2)]):
    data = bpy.data.lights.new('Softbox','AREA')
    data.energy=[390,145,410,155][i]
    data.shape='DISK'
    data.size=3
    obj=bpy.data.objects.new('Softbox',data)
    scene.collection.objects.link(obj)
    look(obj,p)
cam=bpy.data.cameras.new('Review')
cam.type='ORTHO'
cam.ortho_scale=2.78
scene.camera=bpy.data.objects.new('Review',cam)
scene.collection.objects.link(scene.camera)
for angle in [-30,0,180,-90,90,-45,45,135,225]:
    a=angle*pi/180
    look(scene.camera,target+V((sin(a)*6,-cos(a)*6,.45)))
    scene.render.resolution_x,scene.render.resolution_y=(660,770) if angle==-30 else (360,420)
    scene.render.filepath=str(qa/f'view{angle}.png')
    bpy.ops.render.render(write_still=True)
