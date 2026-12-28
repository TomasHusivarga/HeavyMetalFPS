import math
import random
from pathlib import Path
from math import sin, cos, pi, tau
from collections import defaultdict

import bpy
import bmesh
from mathutils import Vector as V

root = Path(__file__).resolve().parents[1]
assert Path.cwd() == root and not bpy.data.filepath
target = root / 'assets/bosses/black-mass-unbound/black-mass-axilla.blend'
if target.exists():
    raise FileExistsError(target)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = 'Black Mass Unbound'
random.seed(42)
rand = random.uniform
parts = defaultdict(lambda: ([], []))


def finish(name, rgb, metal=0, rough=.42, glow=0):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgb, 1)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    bs = nodes.get('Principled BSDF')
    bs.inputs['Metallic'].default_value = metal
    bs.inputs['Roughness'].default_value = rough
    bs.inputs['Emission Color'].default_value = (*rgb, 1)
    bs.inputs['Emission Strength'].default_value = glow
    if glow:
        return m

    def node(kind, x, y):
        item = nodes.new('ShaderNode' + kind)
        item.location = (x, y)
        return item

    position = node('NewGeometry', -1350, 100).outputs['Position']

    def grain(scale, y):
        noise = node('TexNoise', -1100, y)
        noise.inputs['Scale'].default_value = scale
        noise.inputs['Detail'].default_value = 5
        noise.inputs['Roughness'].default_value = .66
        links.new(position, noise.inputs['Vector'])
        return noise.outputs['Fac']

    patina = grain(2.4 if metal > .5 else 4.5, 400)
    grit = grain(49, -100)
    ramp = node('ValToRGB', -800, 420)
    colors = ramp.color_ramp
    colors.elements.remove(colors.elements[1])
    if metal > .5:
        rust = (.115,.019,.008) if name != 'Honed steel' else (.165,.004,.003)
        stops = [(.27, (.018,.002,.001)), (.37, rust), (.41, (.016,.012,.014)),
                 (.54, rgb), (.7, tuple(c*1.48 for c in rgb))]
    else:
        stops = [(.28, tuple(c*.16 for c in rgb)), (.42, tuple(c*.52 for c in rgb)),
                 (.64, tuple(c*1.26 for c in rgb))]
    for i, (pos, color) in enumerate(stops):
        el = colors.elements.new(pos) if i else colors.elements[0]
        el.position = pos
        el.color = (*color, 1)
    links.new(patina, ramp.inputs[0])
    ao = node('AmbientOcclusion', -440, 470)
    ao.samples = 4
    ao.inputs['Distance'].default_value = .31
    links.new(ramp.outputs[0], ao.inputs['Color'])
    links.new(ao.outputs['Color'], bs.inputs['Base Color'])
    variation = node('MapRange', -500, 140)
    for key, value in [('From Min',.35),('From Max',.65),('To Min',rough+.26),('To Max',rough-.12)]:
        variation.inputs[key].default_value = value
    links.new(patina, variation.inputs[0])
    links.new(variation.outputs[0], bs.inputs['Roughness'])
    bump = node('Bump', -340, -260)
    bump.inputs['Strength'].default_value = .34 if metal > .5 else .23
    bump.inputs['Distance'].default_value = .012
    if metal > .5:
        stretch = node('VectorMath', -1300, -520)
        stretch.operation = 'MULTIPLY'
        stretch.inputs[1].default_value = (2.1, 1.6, 14)
        links.new(position, stretch.inputs[0])
        score = node('TexNoise', -1090, -540)
        score.inputs['Scale'].default_value = 5
        score.inputs['Detail'].default_value = 2
        links.new(stretch.outputs[0], score.inputs['Vector'])
        cuts = node('Math', -850, -510)
        cuts.operation = 'LESS_THAN'
        cuts.inputs[1].default_value = .31
        links.new(score.outputs[0], cuts.inputs[0])
        grooves = node('Math', -620, -420)
        grooves.operation = 'SUBTRACT'
        links.new(grit, grooves.inputs[0])
        links.new(cuts.outputs[0], grooves.inputs[1])
        links.new(grooves.outputs[0], bump.inputs['Height'])
    else:
        links.new(grit, bump.inputs['Height'])
    links.new(bump.outputs[0], bs.inputs['Normal'])
    return m


iron = finish('Forged iron', (.086,.078,.084), .76,.43)
rim = finish('Burnished rims', (.36,.246,.167), .79,.35)
steel = finish('Honed steel', (.405,.35,.32), .74,.32)
bone = finish('Ossified mask', (.29,.169,.103), .16,.48)
ivory = finish('Fang', (.68,.416,.214), .08,.34)
black = finish('Obsidian', (.009,.005,.009), .03,.73)
red = finish('Flayed sinew', (.144,.003,.006), .04,.48)
dark = finish('Marrow', (.039,.001,.004), .02,.55)
silk = finish('Crimson shroud', (.248,.003,.009), 0,.66)
fire = finish('Heart', (1,.009,.001), glow=2.1)
hot = finish('Pupil', (1,.116,.008), glow=7)
side = 1
group = 'Trunk'


def mesh(mat, pts, faces):
    verts, polys = parts[group, side, mat]
    offset = len(verts)
    verts.extend((x*side,y,z) for x,y,z in pts)
    polys.extend(tuple(offset+i for i in f) for f in faces)


def tube(mat, path, radii, n=10, axis=None, flat=1, flute=0):
    path = list(map(V,path))
    verts, faces = [], []
    u = V(axis) if axis else None
    for i,p in enumerate(path):
        d = (path[min(i+1,len(path)-1)]-path[max(0,i-1)]).normalized()
        if u is None or abs(d.dot(u)) > .999:
            u = d.orthogonal()
        u = (u-d*u.dot(d)).normalized()
        v = d.cross(u)
        r = radii[i] if isinstance(radii,list) else radii
        for j in range(n):
            a = tau*j/n
            verts.append(p+(u*cos(a)+v*sin(a)*flat)*r*(1-flute*(j%2)))
            k = i*n+j
            l = i*n+(j+1)%n
            if i:
                faces.append((k-n,l-n,l,k))
    faces.extend([tuple(reversed(range(n))),tuple(range(len(verts)-n,len(verts)))])
    mesh(mat,verts,faces)


def oval(mat,p,r):
    angles = [pi*(i+.02)/12.04 for i in range(13)]
    tube(mat,[(p[0],p[1],p[2]-r[2]*cos(a)) for a in angles],
         [r[0]*sin(a) for a in angles],20,(1,0,0),r[1]/r[0])


def spike(mat,a,b,r,bend=(0,0,0),n=10):
    a,b = V(a),V(b)
    tube(mat,[a,a.lerp(b,.35)+V(bend),a.lerp(b,.7)+V(bend)*.8,b],
         [r,r*.75,r*.39,.006],n,flute=.14)


def tendon(path,rs,count=15):
    def smooth(values):
        pts = [values[0],*values,values[-1]]
        result = []
        for a,b,c,d in zip(pts,pts[1:],pts[2:],pts[3:]):
            for t in (0,.25,.5,.75):
                result.append(b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*b-3*c+d-a))))
        return result+[values[-1]]
    path = smooth(list(map(V,path)))
    rs = smooth(rs)
    tube(dark,path,rs,16)
    d = (V(path[-1])-V(path[0])).normalized()
    u = d.orthogonal().normalized()
    v = d.cross(u)
    for j in range(count):
        a = tau*j/count
        line = []
        for i,(p,r) in enumerate(zip(path,rs)):
            t = a+.12*i+.08*sin(i*.64+j)
            line.append(V(p)+(u*cos(t)+v*sin(t))*r*.94)
        tube(random.choice([red,red,dark]),line,[r*.144 for r in rs],7)


def plate(mat,points,crest,edge=.035):
    pts = list(map(V,points))
    n = len(pts)
    mesh(mat,[*pts,V(crest),sum(pts,V())/n*2-V(crest)],
         [(i,(i+1)%n,j) for i in range(n) for j in (n,n+1)])
    tube(rim,pts+[pts[0]],edge,7)
    for i in range(0,n,2):
        tube(rim,[pts[i],crest],edge*.53,6)


tendon([(0,-2.8,4.7),(0,-1.7,4.46),(0,0,4.5),(0,1.7,4.12),
        (0,3.8,3.7),(0,5.25,3.2),(0,5.72,3.0)],[.9,1.88,2.05,1.58,1.27,.85,.18],30)
oval(dark,(0,-2.85,5.34),(1.6,1.65,1.36))
for i in range(8):
    y = .2+i*.68
    z = 7.03-i*.268
    w = 1.82-i*.072
    plate(iron,[(-w,y,z-.77),(-.58*w,y-.52,z-.18),(0,y-.6,z),
                (.58*w,y-.52,z-.18),(w,y,z-.77),(.54*w,y+.68,z-.66),
                (0,y+1.35,z-.79),(-.54*w,y+.68,z-.66)],(0,y+.38,z+.17))
    spike(iron,(0,y+.24,z),(0,y+1.02,z+.38),.21)
for i in range(4):
    y,z,w = 5.12+i*.26,5.08-i*.52,1.42-.21*i
    plate(iron,[(-w,y-.42,z-.41),(-w*.54,y-.32,z+.14),(0,y-.18,z+.39),
                (w*.54,y-.32,z+.14),(w,y-.42,z-.41),(0,y+.51,z-1.11)],
          (0,y+.53,z-.23))
group = 'Mane'
for i in range(530):
    a = rand(-1.32,1.32)
    y = rand(-3.9,1.5)
    h = 5.37+.53*cos((y+1.35)*.97)
    p = V((1.45*sin(a),y,h+1.13*cos(a)))
    spike(black,p,p+V((sin(a)*rand(.36,1),rand(.52,1.45),rand(.5,1.14)*cos(a))),
          rand(.11,.24),(0,-.17,.085),7)

group = 'Maw'
oval(dark,(0,-4.12,4.52),(.78,.42,1.02))
oval(black,(0,-4.46,4.48),(.68,.21,.94))
oval(fire,(0,-4.66,4.19),(.207,.12,.22))
oval(hot,(0,-4.76,4.19),(.105,.06,.11))
oval(bone,(0,-4.14,5.63),(1.01,1.17,.72))
oval(bone,(0,-5.17,5.33),(.76,.59,.39))
spike(bone,(0,-5.39,5.36),(0,-3.69,6.99),.43,(0,-.35,.04))
for i in range(5):
    y = -5.76+i*.29
    z = 5.4+i*.29
    plate(bone,[(0,y,z-.25),(.23,y+.09,z+.07),(0,y+.3,z+.43),(-.23,y+.09,z+.07)],
          (0,y-.06,z+.11),.014)
oval(bone,(0,-4.63,3.51),(.46,.29,.26))
spike(iron,(0,-4.6,3.6),(0,-4.57,3.14),.25)
for i in range(13):
    a = tau*i/13
    spike(red,(.38*cos(a),-4.61,4.19+.38*sin(a)),
          (.16*cos(a+.54),-4.81,4.19+.16*sin(a+.54)),.059)
group = 'Sternum'
for i in range(4):
    z = 2.54+i*.32
    spike(iron,(0,-2.48,z+.45),(0,-2.56,z-.54),.49)
tube(fire,[(0,-2.91,2.5),(0,-3.12,3.16),(0,-3.12,3.88)],[.018,.16,.24])

for side in (1,-1):
    random.seed(27)
    group = 'Skull'
    oval(black,(.51,-5.17,5.63),(.322,.25,.156))
    oval(fire,(.48,-5.38,5.61),(.105,.058,.047))
    oval(hot,(.48,-5.433,5.6),(.024,.014,.035))
    oval(black,(.095,-5.737,5.24),(.088,.04,.109))
    spike(bone,(.24,-5.39,5.75),(1.21,-3.66,6.37),.24,(.16,-.45,.01))
    spike(bone,(.24,-4.99,5.97),(.72,-3.3,6.86),.32,(.04,-.34,.04))
    plate(bone,[(.13,-5.61,5.51),(.61,-5.19,6.13),(1.16,-4.22,6.31),
                (.83,-4.88,5.79),(.47,-5.46,5.63)],(.61,-5.41,5.91),.018)
    plate(bone,[(.37,-5.56,5.24),(.76,-5.16,5.49),(1.21,-4.08,5.56),
                (.98,-4.37,5.02),(.77,-5.08,4.98)],(.89,-5.09,5.31),.019)
    for i in range(3):
        spike(bone,(.78,-4.62,5.6-i*.27),(1.28,-3.25,5.95-i*.43),.24)
    tube(ivory,[(.64,-5.24,5.18),(.74,-5.39,4.97),(.83,-5.5,4.58),
                (.84,-5.41,4.11),(.73,-5.16,3.69)],[.205,.186,.142,.08,.006],16)
    tube(bone,[(.85,-4.04,5.28),(.78,-4.05,4.67),(.58,-4.32,3.95),
               (.31,-4.66,3.54),(0,-4.66,3.48)],[.27,.21,.157,.157,.12],10,flute=.22)
    for i in range(5):
        x = .075+i*.122
        spike(ivory,(x,-5.61+i*.035,5.16),(x,-5.65+i*.036,4.76-.12*(i%2)),.093)
        spike(ivory,(x,-4.82+i*.11,3.57+i*.09),(x,-4.91+i*.11,3.85+i*.11),.086)
        spike(ivory,(.73,-5+i*.185,5.2),(.71,-5.1+i*.185,4.8+.06*i),.093)
    group = 'Rib cage'
    for i in range(6):
        z = 2.45+i*.36
        w = 1.65+.14*i
        path = [(0,-3.02,z),(.61,-2.91,z-.15),(w*.57,-2.79,z-.18),(w*.81,-2.44,z+.13),
                (w,-1.62,z+.87),(w*.93,-.62,z+1.49)]
        tube(iron,path,[.028,.116,.15,.173,.19,.09],8,flute=.21)
        tube(rim,[(x,y-.1,h+.047) for x,y,h in path],[.007,.03,.04,.044,.04,.01],7)
        spike(fire,(0,-3.09,z),(.45,-3,z+.43),.029)
    for rear in (False,True):
        group = 'Hind leg' if rear else 'Foreleg'
        x,y = (1.55,4.51) if rear else (3.32,-1.56)
        knee = (1.74,3.04,2.52) if rear else (2.99,.23,2.53)
        hock = (1.67,4.99,1.97) if rear else (3.17,-.87,1.63)
        ankle = (x,y,.78)
        tendon([(1.1,3.8,4.26) if rear else (1.9,-.35,5.1),
                (1.72,3.59,3.55) if rear else (2.87,-.25,3.67),knee],[.78,.91,.56],23)
        oval(iron,knee,(.59,.66,.57))
        tube(iron,[knee,hock,ankle],[.54,.41,.38],12,flute=.2)
        for j in range(5):
            p = V(hock).lerp(V(ankle),j/5)
            tube(iron,[p+V((0,0,.24)),p,p+V((0,0,-.17))],[.37,.48,.36],10,flute=.13)
            tube(rim,[p,p+V((0,0,.035))],.49,10,flute=.13)
        spike(iron,V(knee)+V((0,-.45,.32)),V(knee)+V((0,-.68,-.58)),.33)
        oval(iron,(x,y,.44),(.71,.7,.44))
        for j in range(4):
            t = j-1.5
            toe = V((x+t*(.39 if rear else .53),y-1.32+.28*t*t,.51))
            start = V(ankle)+V((t*.19,0,-.05))
            tube(iron,[start,start.lerp(toe,.57),toe],[.28,.254,.215])
            for k in range(1,5):
                p = start.lerp(toe,k*.21)
                tube(rim,[p,p+(toe-start)*.042],.251,10,flute=.13)
            tube(bone,[toe,toe+V((t*.13,-.26,0)),toe+V((t*.23,-.52,-.17)),
                       toe+V((t*.26,-.64,-.50965))],[.196,.177,.104,.001],12,flute=.17)
        spike(bone,(x,y+.39,.51),(x+.23,y+.96,.04),.17,(0,.14,.12))
        for i in range(3):
            p = V(hock).lerp(V(ankle),i*.27)
            plate(iron,[p+V((-.36,-.29,.21)),p+V((0,-.43,.34)),p+V((.36,-.29,.21)),
                        p+V((0,-.51,-.24))],p+V((0,-.56,.1)),.021)
    group = 'Reaper'
    socket = (1.76,-1.79,4.13)
    oval(dark,socket,(.51,.49,.53))
    for i in range(7):
        a = i*pi/6
        tube(red,[(1.43,-1.62,4.43+.19*cos(a)),
                  (1.85+.43*cos(a),-1.95,4.12+.51*sin(a)),
                  (2.24+.32*cos(a),-2.27,4.02+.36*sin(a))],
             [.095,.134,.061],9)
    tendon([socket,(2.43,-2.27,4.05),(3.42,-2.65,3.85),(4.47,-3.26,3.54),
            (5.24,-4.83,4.45),(5.62,-5.27,4.92),(6.19,-5.89,4.15),
            (6.34,-6.15,3.13)],[.41,.45,.56,.46,.54,.49,.5,.36],21)
    for x,y,z in [(4.42,-3.24,3.63),(5.56,-5.17,4.93),(5.97,-5.7,4.56),(6.32,-6.07,3.89)]:
        oval(iron,(x,y,z),(.506,.51,.51))
        plate(iron,[(x-.53,y-.48,z+.26),(x-.34,y-.28,z+.58),
                    (x+.4,y-.32,z+.41),(x+.55,y-.56,z-.07),(x+.18,y-.66,z-.72)],
              (x,y-.76,z+.07))
    for i in range(3):
        x,y,z = 2.85+i*.49,-2.68-i*.24,4.64-i*.15
        plate(iron,[(x-.29,y+.12,z-.28),(x+.19,y+.08,z+.13),
                    (x+.66,y-.28,z-.14),(x+.46,y-.69,z-.76),
                    (x-.08,y-.46,z-.53)],(x+.23,y-.51,z+.02),.022)
    blade = [(6.33,-6.05,3.99),(6.57,-6.4,3.28),(6.65,-6.53,2.38),
             (6.47,-6.63,1.49),(6.12,-6.72,.68),(5.66,-6.81,.018)]
    widths = [.39,.53,.47,.334,.17,.008]
    tube(steel,blade,widths,4,(1,0,0),.48)
    tube(rim,[(x,y-w*.487,z) for (x,y,z),w in zip(blade,widths)],
         [.044,.04,.034,.027,.014,.003],6)
    for sign in (-1,1):
        tube(rim if sign>0 else steel,[(x+sign*w*.96,y,z) for (x,y,z),w in zip(blade,widths)],
             [.052,.052,.04,.03,.02,.004],6)
    for i in range(3):
        p = V(blade[i+1])+V((-widths[i+1]*.77,0,.25))
        spike(steel,p,p+V((-.32,0,-.74+i*.13)),.22,(-.13,0,.05))
    group = 'Shoulder'
    oval(dark,(2.51,-.82,5.39),(1.11,1.38,1.29))
    for j in range(39):
        a = tau*j/39 + rand(-.065,.065)
        line = []
        for k in range(12):
            t = pi*(.045+.91*k/11)
            b = a+t*.51+.14*sin(3*t+a)+.05*sin(6*t+j)
            line.append((2.51+1.09*sin(t)*cos(b),-.82+1.35*sin(t)*sin(b),5.39+1.28*cos(t)))
        width = rand(.046,.108)
        tube(red if j%3 else dark,line,[.016+width*sin(pi*k/11) for k in range(12)],7)
        if j%2:
            tube(dark,[(x,y-.085,z) for x,y,z in line],[.006+.027*sin(pi*k/11) for k in range(12)],6)
    for i in range(5):
        a = -1.32+i*.62
        p = V((2.51+.82*cos(a),-.82+.87*sin(a),6.12))
        spike(iron,p,p+V((.52*cos(a),.84*sin(a),.88-.085*i)),.226)
        oval(rim,p,(.23,.23,.118))
    for i in range(3):
        p = V((2.01+i*.32,-1.98-.13*sin(i),5.74-i*.11))
        spike(iron,p,p+V((.4,-.17,.77)),.19)
    group = 'Reliquary'

    def outer(u,v,h=0):
        return V((3.57+h-.085*v,-.82+u-.12*v,5.39+v))

    outline = [(-.42,1.51),(.42,1.51),(1.02,.68),(.49,-1.32),
               (0,-1.66),(-.49,-1.32),(-1.02,.68)]
    lid = [outer(u,v,.18) for u,v in outline]
    base = [outer(u,v,-.24) for u,v in outline]
    n = len(lid)
    mesh(iron,lid+base,[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
         + [tuple(range(n)),tuple(reversed(range(n,2*n)))])
    for loop in (lid,base,[outer(u*.85,v*.88,.205) for u,v in outline]):
        tube(rim,loop+[loop[0]],.041,8)
    for u,v in outline:
        oval(steel,outer(.92*u,.93*v,.205),(.053,)*3)
    for u,v in [(0,.98),(0,-.96),(.48,.39),(-.48,.39)]:
        p = outer(u,v,.28)
        tube(rim,[outer(0,.39,.28),p],[.084,.065],8)
        oval(steel,p,(.073,.115,.115))
    group = 'Shroud'
    for j in range(5):
        verts,faces = [],[]
        for i in range(30):
            t = i/29
            for k in range(7):
                a = k/6-.5
                x = 2.42+t*(1.95+.32*(j%3))+.16*sin(8*t+j)
                y = -.8+t*(3+j*.58)+.14*sin(16*t+j+6*a)
                z = (6+1.52*sin(t*2.7+j*.39)+j*.17 if j<2 else
                     5.13-t*(3.92-.31*(j-2))+.28*sin(7*t+j))
                verts.append((x,y,z+a*(1-t**4)*.69+.076*sin(16*t+5*a)))
                n = len(verts)-1
                if i and k and (i<24 or k!=j):
                    faces.append((n-8,n-7,n,n-1))
        mesh(silk,verts,faces)
    group = 'Chains'
    for j in range(2):
        def anchor(t):
            return V((2.29+(2.98-j*.75)*sin(pi*t)-.53*t,
                      -1.42+5.4*t,6.85-1.89*t-(.44+j*2.35)*sin(pi*t)))
        for k in range(37):
            t = k/36
            d = (anchor(t+.01)-anchor(t-.01)).normalized()
            u = d.cross(V((0,0,1))).normalized()
            v = d.cross(u)
            a = .5+pi/2*k
            points = [anchor(t)+d*.205*cos(i*tau/16)+(u*cos(a)+v*sin(a))*.108*sin(i*tau/16)
                      for i in range(17)]
            tube(rim,points,.048,8)

side = 1
group = 'Cathedral halo'


def arch(t,r,y=0):
    return V((r*sin(t),y,4.76+r*cos(t)))


for r in (3.36,3.83):
    tube(iron,[arch(i*.015,r) for i in range(-95,96)],.119,8)
    for y in (-.11,.11):
        tube(rim,[arch(i*.015,r,y) for i in range(-95,96)],.032,8)
for i in range(-14,15):
    t = i*.09
    tube(iron,[arch(t-.049,3.37),arch(t,3.82),arch(t+.049,3.37)],.037,7)
    spike(rim,arch(t,3.87),arch(t,4.13),.069)
for i in range(-4,5):
    t = i*.266
    p = arch(t,3.51)
    tip = arch(t,4.75-.09*abs(i))
    tube(iron,[arch(t,2.77),p,arch(t,3.66),tip],[.007,.215,.169,.005],8,flute=.29)
    for y in (-.19,.19):
        plate(iron,[arch(t,2.77),arch(t-.054,3.46,y*.64),tip,
                    arch(t+.054,3.46,y*.64)],arch(t,3.51,y*1.35),.021)

collections = {}
for (name,s,mat),(verts,faces) in parts.items():
    if name not in collections:
        collections[name] = bpy.data.collections.new(name)
        scene.collection.children.link(collections[name])
    data = bpy.data.meshes.new(name)
    if name == 'Reaper':
        verts = [(x,y-1.07*min(1,max(0,(-y-1)/4)),z-.65*math.exp(-((y+3.45)/1.28)**2)) for x,y,z in verts]
    if name in ('Skull','Maw'):
        verts = [(x,y,z+.23) for x,y,z in verts]
    if name == 'Rib cage':
        verts = [(x,y,z+.13*abs(x)) for x,y,z in verts]
    data.from_pydata(verts,[],faces)
    assert not data.validate(verbose=True), name
    bm = bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    if mat in (bone, iron, steel):
        for edge in bm.edges:
            edge.smooth = edge.calc_face_angle(0) < math.radians(47)
    bm.to_mesh(data)
    bm.free()
    data.update()
    obj = bpy.data.objects.new(name+(' L ' if s==1 else ' R ')+mat.name,data)
    collections[name].objects.link(obj)
    data.materials.append(mat)
    for f in data.polygons:
        f.use_smooth = True

studio = bpy.data.collections.new('Studio')
scene.collection.children.link(studio)
focus = V((0,-.55,4.71))


def place(data,pos):
    obj = bpy.data.objects.new(data.name,data)
    studio.objects.link(obj)
    obj.location = pos
    obj.rotation_euler = (focus-V(pos)).to_track_quat('-Z','Y').to_euler()
    return obj


for name,pos,power,color,size in [
        ('Softbox',(-6,-10,13),1900,(1,.8,.67),5),
        ('Fill',(8,-7,8),950,(.67,.76,1),4),
        ('Rim',(-4,8,11),3400,(.75,.8,1),3),
        ('Copper',(7,6,6),1650,(1,.24,.1),3),
        ('Ember',(0,-4.98,4.41),110,(1,.024,.002),0),
        ('Core',(0,-3.47,3.28),260,(1,.018,.002),0)]:
    light = bpy.data.lights.new(name,'AREA' if size else 'POINT')
    light.energy,light.color = power,color
    if size:
        light.shape = 'DISK'
        light.size = size
    place(light,pos)
scene.world = bpy.data.worlds.new('Slate')
scene.world.color = (.161,.155,.17)
for name,pos,width in [('Front',(0,-32,4.71),15.6),('Profile',(32,-.85,4.71),16.6),
                       ('Rear',(0,32,4.71),15.6),('Portrait',(11,-24,8),19.8)]:
    cam = place(bpy.data.cameras.new(name),pos)
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = width
    scene.camera = cam
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        space = area.spaces.active
        space.overlay.show_overlays = False
        space.shading.color_type = 'MATERIAL'
        space.shading.show_cavity = True
        space.shading.type = 'RENDERED'
        space.region_3d.view_distance = 19
        space.region_3d.view_location = focus
        space.region_3d.view_rotation = scene.objects['Front'].rotation_euler.to_quaternion()
floor = bpy.data.meshes.new('Studio floor')
floor.from_pydata([(-100,-100,0),(100,-100,0),(100,100,0),(-100,100,0)],[],[(0,1,2,3)])
ground = bpy.data.objects.new('Shadow floor',floor)
studio.objects.link(ground)
ground.hide_set(True)
basalt = bpy.data.materials.new('Basalt')
basalt.diffuse_color = (.035,.032,.039,1)
floor.materials.append(basalt)
scene.render.engine = 'CYCLES'
scene.cycles.samples = 16
scene.cycles.preview_samples = 8
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.cycles.max_bounces = 2
scene.cycles.use_denoising = True
scene.render.resolution_x,scene.render.resolution_y = 1536,1024
scene.render.resolution_percentage = 100
scene.render.filepath = '//../../../outputs/black-mass/axilla/front.png'
scene.camera = scene.objects['Front']
scene['role'] = 'BOSSFIGHT'
bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
