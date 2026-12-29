from math import cos, pi, sin, tau
from pathlib import Path
from random import Random

import bpy
import numpy as np
from mathutils import Matrix, noise
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'outputs/arsenal/kiln'
QA = ROOT / 'outputs/qa/arsenal/kiln'
assert ROOT == Path.cwd() and not bpy.data.filepath
assert OUT.resolve().is_relative_to(ROOT) and QA.resolve().is_relative_to(ROOT)
OUT.mkdir(parents=True, exist_ok=True)
QA.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
rng = Random(501)
scene = bpy.context.scene
palette = {}
materials = {}


def surface_maps():
    size = 512
    random = np.random.default_rng(501)
    y,x = np.mgrid[:size,:size]

    def field(n):
        tile = random.standard_normal((n,n))
        u,v = x*n/size,y*n/size
        i,j = u.astype(int),v.astype(int)
        k,l = (i+1)%n,(j+1)%n
        u,v = u-i,v-j
        return (tile[i,j]*(1-u)+tile[k,j]*u)*(1-v)+(tile[i,l]*(1-u)+tile[k,l]*u)*v

    grain = field(256)
    gouge = np.zeros_like(grain)
    for _ in range(290):
        a = random.choice([.95,2.4,1.56])+random.normal(0,.12)
        i,j = random.integers(0,size,2)
        d = np.arange(0,random.uniform(3,62),.65)
        gouge[(i+d*cos(a)).astype(int)%size,(j+d*sin(a)).astype(int)%size] = random.random()
    scale = .42*field(12)+.32*field(46)+.34*field(110)+.20*grain
    pits = np.clip((-scale-.33)*3.4,0,1)
    value = np.clip(.68+.48*scale-.34*pits-.52*gouge,.085,1)
    height = .13*scale-.31*pits-.46*gouge+.05*grain
    dx,dy = (np.roll(height,1,k)-np.roll(height,-1,k) for k in (1,0))
    normal = np.stack((dx,dy,np.ones_like(dx)),axis=-1)
    normal = normal/np.linalg.norm(normal,axis=-1,keepdims=True)

    def packed(name, rgb, linear=False):
        tex = bpy.data.images.new(name,width=size,height=size,alpha=False)
        if linear:
            tex.colorspace_settings.name = 'Non-Color'
        pixels = np.ones((size,size,4),dtype=np.float32)
        pixels[:,:,:3] = rgb
        tex.pixels.foreach_set(pixels.ravel())
        tex.update()
        tex.pack()
        return tex

    wear = np.stack((value**.44,value**.5,value**.55),axis=-1)
    hot = np.abs(field(9)+.32*field(22)+.121*field(49)+.046*field(105))
    temp = np.clip(1.05-.89*hot+.128*scale,0,1)
    magma = np.stack((np.clip(1.61*temp,.095,1),.83*temp**2.5,.21*temp**5),axis=-1)
    return packed('Heat scale',wear),packed('Pitting',normal*.5+.5,True),packed('Slag',magma)


wear_map, normal_map, slag = surface_maps()


def finish(name, metal, rough, glow=None):
    mat = bpy.data.materials.new(name)
    mat.use_backface_culling = True
    tree = mat.node_tree
    bs = tree.nodes.get('Principled BSDF')
    bs.inputs['Metallic'].default_value = metal
    bs.inputs['Roughness'].default_value = rough
    paint = tree.nodes.new('ShaderNodeVertexColor')
    paint.layer_name = 'Patina'
    paint.location = (-700, 500)
    if glow == 'slag':
        flow = tree.nodes.new('ShaderNodeTexImage')
        flow.location = (-490,10)
        flow.image = slag
        tree.links.new(flow.outputs['Color'],bs.inputs['Emission Color'])
        tree.links.new(flow.outputs['Color'],bs.inputs['Base Color'])
        bs.inputs['Emission Strength'].default_value = 1
        tree.nodes.remove(paint)
    elif glow:
        tree.links.new(paint.outputs['Color'], bs.inputs['Base Color'])
        bs.inputs['Emission Color'].default_value = (*glow, 1)
        bs.inputs['Emission Strength'].default_value = 1
    else:
        wear = tree.nodes.new('ShaderNodeTexImage')
        wear.image = wear_map
        wear.location = (-810,250)
        mix = tree.nodes.new('ShaderNodeMix')
        mix.data_type = 'RGBA'
        mix.blend_type = 'MULTIPLY'
        mix.inputs[0].default_value = 1
        mix.location = (-415,300)
        tree.links.new(wear.outputs['Color'],mix.inputs[6])
        tree.links.new(paint.outputs['Color'],mix.inputs[7])
        tree.links.new(mix.outputs[2],bs.inputs['Base Color'])
        pits = tree.nodes.new('ShaderNodeTexImage')
        pits.image = normal_map
        pits.location = (-810,-125)
        normal = tree.nodes.new('ShaderNodeNormalMap')
        normal.location = (-410,-154)
        normal.inputs['Strength'].default_value = 1.14 if metal > .5 else .68
        tree.links.new(pits.outputs['Color'],normal.inputs['Color'])
        tree.links.new(normal.outputs['Normal'],bs.inputs['Normal'])
    return mat


iron = finish('Scale and forged iron', .76, .39)
hide = finish('Flayed hide', .04, .46)
ivory = finish('Horn and dentine', .02, .54)
coals = finish('Banked fire', .10, .49, (1, .075, .001))
melt = finish('Fresh melt', .07, .36, (1, .34, .018))
lava = finish('Liquid pig iron',.12,.45,'slag')
for mat, table in (
    (iron, {'scale': '383339', 'steel': '71696a', 'bright': 'bfb1a0',
            'brass': 'b17440', 'rust': '854428', 'black': '211e25'}),
    (hide, {'wine': '48181b', 'muscle': '832324', 'cord': 'b6503f',
            'gullet': '230f16', 'char': '382628'}),
    (ivory, {'bone': 'c2a488', 'root': '84594b', 'fang': 'f1d9a8'}),
    (coals, {'heat': 'ff4807'}), (melt, {'gold': 'ffbf32'}), (lava, {'liquid':'ff9635'})
):
    for key, rgb in table.items():
        palette[key] = V([(v / 255) ** 2.2 for v in bytes.fromhex(rgb)])
        materials[key] = mat


parts = []
components = []


class Part:
    def __init__(self, name, origin, parent=None):
        parts.append(self)
        self.origin = V(origin)
        self.mesh = bpy.data.meshes.new(name)
        self.obj = bpy.data.objects.new(name, self.mesh)
        scene.collection.objects.link(self.obj)
        if parent:
            self.obj.parent = parent.obj
        self.obj.location = self.origin - parent.origin if parent else self.origin
        self.verts, self.faces, self.paint, self.slots = [], [], [], []
        self.smooth = []

    def add(self, rings, color, smooth=True, closed=False, caps=True):
        base, n = len(self.verts), len(rings[0])
        start = len(self.faces)
        for i, ring in enumerate(rings):
            c = color[i] if isinstance(color, list) else color
            for point in ring:
                p = V(point)
                self.verts.append(p - self.origin)
                patina = noise.noise(p * 7) * .52 + noise.noise(p * 36) * .42
                tint = palette[c] * max(.19, .94 + patina + rng.uniform(-.17, .17))
                if materials[c] == iron and patina < -.23:
                    tint = tint.lerp(palette['rust'], .36)
                self.paint.append((*[min(1, x) for x in tint], 1))

        def face(ids, index, soft):
            key = color[index] if isinstance(color, list) else color
            m = materials[key]
            if m.name not in self.mesh.materials:
                self.mesh.materials.append(m)
            self.slots.append(self.mesh.materials.find(m.name))
            self.faces.append(ids)
            self.smooth.append(soft)

        for i in range(len(rings) if closed else len(rings)-1):
            a, b = base + i*n, base + ((i+1) % len(rings))*n
            for j in range(n):
                k = (j+1) % n
                face((a+j, a+k, b+k, b+j), i, smooth)
        if caps and not closed:
            face(tuple(reversed(range(base, base+n))), 0, False)
            face(tuple(range(len(self.verts)-n, len(self.verts))), -1, False)
        points = [v+self.origin for v in self.verts[base:]]
        tree = BVHTree.FromPolygons(points,[[j-base for j in f] for f in self.faces[start:]])
        components.append((tree,self.obj.name,tuple(round(x,3) for x in points[0])))

    def commit(self):
        mesh = self.mesh
        mesh.from_pydata(self.verts, [], self.faces)
        assert not mesh.validate(), mesh.name
        mesh.polygons.foreach_set('material_index', self.slots)
        mesh.polygons.foreach_set('use_smooth', self.smooth)
        col = mesh.color_attributes.new(name='Patina', type='BYTE_COLOR', domain='POINT')
        col.data.foreach_set('color', [v for rgba in self.paint for v in rgba])
        mesh.color_attributes.active_color = col
        mesh.update()
        uv = mesh.uv_layers.new(name='Scale')
        for poly in mesh.polygons:
            omit = max(range(3),key=lambda j: abs(poly.normal[j]))
            for idx in poly.loop_indices:
                v = self.verts[mesh.loops[idx].vertex_index]
                if self.obj.name.startswith('Salvo'):
                    uv.data[idx].uv = (v.x*2.6+self.origin.x*2,v.z*2.6+self.origin.z*2)
                elif self.obj.data.materials[poly.material_index] == lava:
                    uv.data[idx].uv = (v.x*.91,v.y*.91)
                else:
                    uv.data[idx].uv = (v[(omit+1)%3]*2.05,v[(omit+2)%3]*2.05)


def sweep(part, path, radii, color, n=10, axis=(1, 0, 0), smooth=True, twist=0):
    path = list(map(V, path))
    rings = []
    x = V(axis)
    for i, (p, r) in enumerate(zip(path, radii, strict=True)):
        tangent = (path[min(len(path)-1, i+1)] - path[max(i-1, 0)]).normalized()
        y = tangent.cross(x)
        if y.length < .001:
            y = tangent.orthogonal()
        y.normalize()
        x = y.cross(tangent).normalized()
        u, v = r if isinstance(r, tuple) else (r, r)
        rings.append([p + x * (u*cos(a*tau/n+twist)) + y * (v*sin(a*tau/n+twist))
                      for a in range(n)])
    part.add(rings, color, smooth)


def spindle(part, a, b, radius, color, n=12, smooth=False):
    a, b = V(a), V(b)
    sweep(part, [a, a.lerp(b, .12), a.lerp(b, .88), b],
          [radius*.88, radius, radius, radius*.88], color, n, smooth=smooth)


def lump(part, pos, size, color, angles=(0, 0, 0), n=14, rows=9, rough=.035):
    from mathutils import Euler
    rot = Euler(angles).to_matrix()
    rings = []
    for i in range(rows):
        t = -pi/2+.065+(pi-.13)*i/(rows-1)
        ring = []
        for j in range(n):
            u = tau*j/n
            p = V((size[0]*cos(t)*cos(u), size[1]*cos(t)*sin(u), size[2]*sin(t)))
            ring.append(V(pos) + rot @ (p*rng.uniform(1-rough, 1+rough)))
        rings.append(ring)
    part.add(rings, color)


def bolt(part, a, direction, radius):
    d = V(direction).normalized()*radius
    spindle(part, V(a)-d*.5, V(a)+d*.18, radius*1.25, 'black', 10)
    spindle(part, a, V(a)+d*.76, radius, 'bright', 6)


body = Part('Kiln • Thorax', (0, 0, 0))
lump(body, (0, .08, .95), (.68, 1.15, .55), 'wine', n=26, rows=16)
lump(body, (0, -.37, 1.13), (.81, .62, .46), 'char', n=22, rows=12)
lump(body, (0, .77, .87), (.57, .61, .46), 'muscle', n=18)
lump(body, (0, 0, .55), (.44, .77, .22), 'heat')
for i in range(7):
    y = -.51+i*.17
    w = .65-.014*i
    sweep(body, [(s*w, y+.14*abs(s), .36+.60*s*s) for s in (-1,-.86,-.68,-.46,0,.46,.68,.86,1)],
          [.095, .09, .084, .069, .065, .069, .084, .09, .095], 'scale', 8, smooth=False)

pot = Part('Crucible • Trunnion', (0, .14, 1.32), body)
tilt = Matrix.Rotation(.29, 3, 'X')


def radial(a, r, h):
    return pot.origin + tilt @ V((r*sin(a), -r*cos(a), h))


def lathe(profile, n=36):
    pot.add([[radial(tau*j/n, r, z) for j in range(n)] for r, z, c in profile],
            [c for r, z, c in profile], False, closed=True)


lathe([(.37,-.24,'scale'),(.55,.14,'scale'),(.615,.46,'steel'),(.67,.48,'bright'),
       (.69,.55,'steel'),(.68,.61,'bright'),(.65,.624,'steel'),(.55,.624,'black'),
       (.523,.59,'rust'),(.50,.46,'heat'),(.39,.04,'black'),(.29,-.24,'black')])
for z, r in ((.09,.54), (.39,.61)):
    lathe([(r-.035,z-.04,'black'),(r+.018,z-.04,'steel'),(r+.034,z-.026,'bright'),
           (r+.034,z+.028,'steel'),(r+.018,z+.04,'black'),(r-.035,z+.04,'black')])
spindle(pot, radial(0,0,.29), radial(0,0,.406), .527, 'liquid', 36)
for i in range(18):
    a = tau*i/18
    sweep(pot, [radial(a,r,h) for r,h in ((.515,.045),(.598,.17),(.649,.425),(.664,.53))],
          [(.062,.04),(.08,.035),(.094,.042),(.076,.03)], 'scale', 8,
          (cos(a),sin(a),0), False)
    bolt(pot, radial(a,.684,.531), radial(a,1,0)-pot.origin,.031)
    if i % 2:
        sweep(pot, [radial(a,.64,.59),radial(a,.662,.66),radial(a,.69,.74)],
              [.056,.048,.005], ['steel','bright','black'], 6, smooth=False)
    for j in range(3):
        h = .159+j*.083
        r = .563+j*.017
        sweep(pot, [radial(a+d,r,h) for d in (.064,.174,.284)],
              [.021,.028,.021], 'heat', 6)
        sweep(pot, [radial(a+d,r+.014,h+.034) for d in (.048,.174,.300)],
              [.019,.031,.019], 'steel', 5, smooth=False)
for i in range(16):
    a, r = rng.uniform(0,tau),rng.uniform(.06,.434)
    sweep(pot,[radial(a+.15*j,r+.007*j,.405) for j in range(7)],
          [.004,.011,.014,.017,.013,.008,.003],rng.choice(['gold','gold','rust']),6)


for s, side in ((-1,'R'),(1,'L')):
    spindle(body, (s*.41,.14,1.32), (s*.78,.14,1.32), .21, 'scale', 16)
    spindle(body, (s*.755,.14,1.32), (s*.81,.14,1.32), .169, 'brass', 16)
    spindle(body, (s*.79,.14,1.32), (s*.84,.14,1.32), .123, 'steel', 8)
    bolt(body, (s*.84,.14,1.32), (s,0,0), .072)
    for i in range(5):
        y = .03+i*.178
        sweep(body, [(s*.45,y,1.37), (s*.63,y+.03,1.14),
                     (s*.694,y+.064,.94), (s*.64,y+.1,.75), (s*.48,y+.16,.58)],
              [.089,.082,.073,.06,.021], ['root','bone','bone','root','root'])
    for i in range(4):
        x = .46+i*.053
        sweep(body, [(s*x,-.29,1.22),(s*(x+.10),-.01,1.09),
                     (s*(x+.16),.32,.93-i*.06),(s*x,.82,.81)],
              [.048,.043,.039,.061], ['wine','cord','muscle','wine'], 8)
    sweep(body, [(s*.32,.24,1.44),(s*.45,.67,1.31),(s*.48,.96,1.07),
                 (s*.375,1.19,.79),(s*.165,1.18,.66)],
          [.10,.086,.084,.071,.04], 'black',12)
    for i in range(5):
        sweep(body, [(s*(.22+.045*i),.51+.105*i,1.3-.048*i),
                     (s*(.27+.045*i),.67+.105*i,1.46-.052*i),
                     (s*(.31+.048*i),.83+.105*i,1.51-.062*i)],
              [(.11,.115),(.089,.078),(.008,.01)], ['root','bone','fang'],8)

    upper = Part('Fore • '+side+' • Shoulder', (s*.63,-.44,1.03), body)
    elbow = (s*1.16,-.28,.82)
    wrist = (s*1.29,-1.03,.285)
    fore = Part('Fore • '+side+' • Ulna', elbow, upper)
    hand = Part('Fore • '+side+' • Knuckles', wrist, fore)
    lump(upper, (s*.788,-.447,1.045), (.389,.36,.404), 'muscle', (.16,s*.24,0))
    sweep(upper, [(s*.57,-.46,1.11),(s*.86,-.46,1.04),(s*1.02,-.36,.91),elbow],
          [.245,.318,.266,.17], 'wine',16)
    for i in range(7):
        a = i*.38
        sweep(upper, [(s*.6,-.54,1.10),
                      (s*.80,-.458-.285*cos(a),1.01-.265*sin(a)),
                      (s*1.03,-.39-.21*cos(a),.92-.22*sin(a)),elbow],
              [.04,.052,.044,.024], ['wine','muscle','cord','wine'],8)
    for i in range(3):
        x, y, z = .693+i*.199, -.46+i*.064, 1.412-i*.107
        sweep(upper, [(s*(x-.14),y,z-.169),(s*(x-.065),y,z-.009),
                      (s*(x+.059),y+.015,z-.023),(s*(x+.162),y+.022,z-.167),
                      (s*(x+.231),y+.047,z-.30)],
              [(.24,.079),(.343,.115),(.344,.106),(.30,.067),(.187,.018)],
              ['scale','steel','scale','black','bright'], 10, (0,1,0),False)
        sweep(upper, [(s*x,y-.32,z-.104),(s*(x+.033),y-.338,z-.046),
                      (s*(x+.132),y-.30,z-.141),(s*(x+.211),y-.156,z-.30)],
              [.068,.073,.056,.008], ['root','bone','bone','fang'],8)
        mount = (s*(x+.091),y-.189,z-.065)
        spindle(upper, (s*(x+.022),y-.096,z-.162), mount, .024, 'scale', 8)
        bolt(upper,mount,(s*.6,-.6,.6),.033)
        sweep(upper, [(s*x,y,z-.07),(s*(x+.092),y+.055,z+.113),
                      (s*(x+.216),y+.204,z+.187)],
              [.103,.074,.006], ['steel','bright','scale'],7,smooth=False)
    lump(fore, elbow, (.239,.256,.242), 'char')
    for i in range(5):
        x = .697+i*.061
        sweep(upper, [(s*x,-.637,1.20),(s*(x+.032),-.794,1.08+i*.011),
                      (s*(x+.089),-.751,.909+i*.014),(s*(x+.203),-.586,.768+i*.021)],
              [.034,.031,.024,.021],['wine','muscle','cord','wine'],7)
    sweep(upper,[(s*.833,-.788,1.294),(s*.987,-.772,1.125),
                 (s*1.118,-.634,.981),(s*1.193,-.415,.892)],
          [(.062,.025),(.074,.042),(.065,.037),(.048,.025)],'black',8,smooth=False)
    for x,y,z in ((.943,-.791,1.177),(1.045,-.731,1.068),(1.132,-.63,.98)):
        bolt(upper,(s*x,y,z),(s*.39,-.9,.13),.029)
    sweep(fore,[elbow,(s*1.235,-.53,.68),(s*1.3,-.74,.50),wrist],
          [.179,.266,.247,.157], 'muscle',16)
    for i in range(6):
        a = -.2+i*.49
        sweep(fore,[elbow,(s*(1.243-.244*cos(a)),-.517-.113*sin(a),.667+.20*sin(a)),
                    (s*(1.28-.216*cos(a)),-.775-.125*sin(a),.5+.165*sin(a)),wrist],
              [.031,.045,.042,.032],['wine','cord','muscle','wine'],8)
    spindle(fore,(s*1.28,-.812,.459),(s*1.30,-1.015,.289),.241,'scale',12)
    for y,z in ((-.826,.45),(-.98,.319)):
        spindle(fore,(s*1.289,y,z),(s*1.289,y-.032,z-.027),.252,'steel',12)
    for i in range(8):
        a = i*tau/8
        d = V((cos(a),-.642*sin(a),.767*sin(a)))
        bolt(fore,V((s*1.289,-.923,.365))+d*.228,d,.026)
    for i in range(2):
        y,z = -.48-.189*i,.764-.125*i
        sweep(fore,[(s*1.34,y+.214,z+.108),(s*1.436,y+.04,z),
                    (s*1.47,y-.169,z-.134),(s*1.386,y-.34,z-.245)],
              [(.116,.055),(.211,.081),(.189,.079),(.067,.026)],
              ['bright','steel','scale','bright'],8,(0,-.58,.81),False)
        bolt(fore,(s*1.506,y,z),(s,0,0),.044)
    lump(hand, (s*1.282,-1.113,.216),(.283,.224,.183),'char')
    for i in range(4):
        x = 1.084+i*.133
        y = -1.289+.041*abs(i-1.4)
        sweep(hand,[(s*x,y+.105,.259),(s*x,y,.232),(s*x,y-.057,.126),
                    (s*x,y-.036,.034),(s*x,y+.064,.057)],
              [.074,.091,.081,.071,.05],'wine',10)
        sweep(hand,[(s*x,y+.164,.302),(s*x,y+.029,.276),(s*x,y-.089,.189),
                    (s*x,y-.102,.063),(s*x,y-.082,0)],
              [(.069,.045),(.093,.076),(.084,.056),(.072,.048),(.057,.03)],
              ['scale','steel','scale','bright','black'],8,smooth=False,twist=pi/8)
        bolt(hand,(s*x,y-.082,.225),(0,-.82,.57),.028)
        sweep(hand,[(s*x,y-.074,.079),(s*x,y-.166,.058),(s*(x-.019),y-.25,.008)],
              [.054,.038,.006],['root','bone','fang'],7)
    sweep(hand,[(s*1.139,-1.07,.221),(s*1.005,-1.084,.178),
                (s*.945,-1.161,.091),(s*.970,-1.255,.022)],
          [.109,.099,.063,.01],['wine','root','bone','fang'])

    hip = Part('Hind • '+side+' • Femur', (s*.50,.771,.878), body)
    knee = (s*.972,.458,.645)
    shin = Part('Hind • '+side+' • Hock', knee, hip)
    ankle = (s*.948,1.134,.264)
    foot = Part('Hind • '+side+' • Foot', ankle, shin)
    lump(hip, (s*.769,.727,.811), (.332,.491,.384), 'wine', (.35,0,s*.422))
    sweep(hip,[(s*.495,.947,.792),(s*.78,.821,.911),(s*.938,.603,.764),knee],
          [.271,.356,.303,.202],'muscle',16)
    for i in range(6):
        sweep(hip,[(s*.528,.989,.947),(s*(.767+i*.057),1.075-.038*i,.933-.052*i),
                   (s*(.941+i*.042),.773,.796-.043*i),knee],
              [.06,.053,.041,.039], ['wine','cord','muscle','wine'],9)
    for i in range(3):
        x = .679+i*.175
        y = .88-i*.128
        z = 1.106-i*.073
        sweep(hip,[(s*(x-.12),y+.067,z-.039),(s*x,y,z+.04),
                   (s*(x+.154),y-.029,z-.051),(s*(x+.258),y+.011,z-.25)],
              [(.17,.067),(.29,.103),(.274,.071),(.084,.024)],
              ['root','bone','bone','root'],9,(0,1,0))
    lump(shin,knee,(.214,.22,.209),'black')
    for i in range(4):
        z = .651+.066*i
        sweep(hip,[(s*.58,1.001,z+.016),(s*.741,1.16,z),
                   (s*.948,1.041,z-.024),(s*1.074,.796,z-.131)],
              [.051,.041,.032,.019],['wine','muscle','cord','wine'],8)
    spindle(shin,(s*1.028,.45,.643),(s*1.182,.45,.643),.154,'steel')
    bolt(shin,(s*1.181,.45,.643),(s,0,0),.077)
    sweep(shin,[knee,(s*1.02,.739,.425),(s*.981,1.045,.379),ankle],
          [.18,.167,.143,.131],'char',14)
    for i in range(3):
        sweep(shin,[(s*1.115,.51,.574),(s*1.16,.728,.38+i*.049),
                    (s*1.124,1.14,.344+i*.027),ankle],
              [.05,.039,.034,.024],['wine','muscle','cord','root'],8)
    spindle(shin,(s*.968,1.104,.422),ankle,.178,'scale')
    lump(foot,(s*.944,1.051,.15),(.235,.255,.147),'wine')
    sweep(foot,[(s*.944,1.191,.264),(s*.948,1.266,.201),
                (s*.948,1.288,.114),(s*.948,1.187,.041)],
          [(.147,.063),(.195,.072),(.161,.069),(.128,.047)],
          ['scale','steel','black','scale'],8,smooth=False)
    bolt(foot,(s*.948,1.333,.157),(0,1,0),.044)
    for i in range(3):
        x = .792+.157*i
        sweep(foot,[(s*x,1.034,.201),(s*x,.864,.17),(s*x,.802,.077),(s*x,.81,0)],
              [.08,.113,.108,.096],['char','steel','scale','black'],8,smooth=False)
        sweep(foot,[(s*x,.792,.129),(s*x,.67,.085),(s*(x+.019),.584,.019)],
              [.074,.046,.006],['root','bone','fang'],8)


head = Part('Breech • Skull',(0,-.725,.984),body)
jaw = Part('Breech • Lower jaw',(0,-1.021,.611),head)
lump(head,(0,-.921,.879),(.606,.539,.499),'wine',n=24,rows=13)
lump(head,(0,-1.178,.776),(.49,.324,.415),'gullet',n=22)
lump(head,(0,-1.221,1.135),(.482,.365,.197),'char',n=22)
lump(jaw,(0,-1.233,.424),(.446,.374,.134),'wine',n=20)
sweep(jaw, [(-.42,-1.14,.485),(-.356,-1.412,.415),(-.196,-1.559,.361),
            (0,-1.608,.346),(.196,-1.559,.361),(.356,-1.412,.415),(.42,-1.14,.485)],
      [(.089,.114),(.103,.111),(.078,.098),(.083,.103),(.078,.098),(.103,.111),(.089,.114)],
      'scale',10,(0,0,1),False)
for s in (-1,1):
    for i in range(5):
        sweep(head,[(s*.469,-.68,1.087-i*.087),(s*(.576-.012*i),-.969,1.071-i*.093),
                    (s*.427,-1.321,1.118-i*.099),(s*.391,-1.433,1.041-i*.106)],
              [.071,.065,.044,.036],['char','muscle','cord','wine'],9)
    spindle(head,(s*.439,-1.063,.711),(s*.589,-1.063,.711),.155,'scale',14)
    bolt(head,(s*.592,-1.063,.711),(s,0,0),.09)
    sweep(jaw,[(s*.492,-1.021,.718),(s*.51,-1.233,.508),(s*.404,-1.452,.378),
               (s*.228,-1.579,.305),(s*.038,-1.66,.225)],
          [.091,.124,.088,.064,.016],['black','steel','scale','bright','black'],8,smooth=False)
    for i in range(5):
        x = .067+.065*i
        y = -1.571+.006*i*i
        z = .427+.009*i
        sweep(jaw,[(s*x,y,z-.063),(s*x,y-.022,z+.027),(s*(x-.017),y-.021,z+.124+.018*(i%2))],
              [.04,.034,.004],['root','bone','fang'],7)
        sweep(head,[(s*x,y+.039,1.127),(s*x,y,1.053),(s*(x-.014),y-.012,.956+.018*(i%2))],
              [.041,.037,.005],['root','bone','fang'],7)
    sweep(head,[(s*.344,-1.347,1.116),(s*.398,-1.46,1.017),(s*.453,-1.502,.857),
                (s*.445,-1.541,.698),(s*.377,-1.592,.569)],
          [.136,.104,.074,.052,.006],['root','bone','bone','fang','fang'],12)
    sweep(jaw,[(s*.366,-1.405,.398),(s*.461,-1.443,.472),(s*.524,-1.482,.603),
               (s*.543,-1.525,.728)],
          [.09,.073,.043,.005],['root','bone','fang','fang'],10)
    lump(head,(s*.267,-1.469,1.172),(.201,.074,.081),'gullet',(.04,-s*.331,s*.402))
    lump(head,(s*.266,-1.517,1.171),(.134,.042,.032),'gold',(.05,-s*.346,s*.433))
    for i in range(3):
        x = .048+.076*i
        y = -1.629+.052*i
        z = 1.109+.104*i
        sweep(head,[(s*x,y,z),(s*(x+.153),y+.069,z+.133),
                    (s*(x+.356),y+.248,z+.213),(s*(x+.47),y+.488,z+.266)],
              [(.042,.027),(.105,.072),(.111,.084),(.018,.014)],
              ['root','bone','bone','fang'],8,(0,-1,0),False)
    sweep(head,[(s*.014,-1.688,1.045),(s*.069,-1.629,1.177),
                (s*.082,-1.456,1.341),(s*.122,-1.199,1.444),(s*.166,-.949,1.509)],
          [(.015,.02),(.079,.064),(.099,.083),(.074,.057),(.008,.01)],
          ['root','bone','bone','bone','fang'],8,smooth=False)
    for i in range(3):
        sweep(head,[(s*.446,-1.318,1.028-i*.092),(s*.57,-1.189,1.102-i*.109),
                    (s*.701,-.911,1.249-i*.093)],
              [.065,.079,.011],['steel','scale','bright'],7,smooth=False)
    for i in range(4):
        x = .154+.106*i
        sweep(head,[(s*x,-1.063,1.236),(s*x,-.992,1.356),
                    (s*(x+.07),-.787,1.393),(s*(x+.18),-.537,1.224)],
              [.057,.052,.048,.045],['char','muscle','cord','wine'],8)
for i,(x,y,z) in enumerate(((-.146,-1.495,.624),(.146,-1.495,.624),(0,-1.537,.866))):
    shot = Part('Salvo • '+str(i+1),(x,y,z),head)
    lump(shot,shot.origin,(.153,.153,.153),'liquid',n=20,rows=13,rough=.038)

for i in range(5):
    y,z = .62+i*.163,1.336-i*.054
    sweep(body,[(0,y-.136,z-.091),(0,y,z),(0,y+.151,z-.063),
                (0,y+.205,z-.192)],
          [(.199,.045),(.302,.096),(.217,.068),(.056,.026)],
          ['black','steel','scale','bright'],8,smooth=False)
    for s in (-1,1):
        bolt(body,(s*.129,y+.051,z+.058),(s*.35,.41,.8),.035)


connected = {0}
pending = set(range(1,len(components)))
while connected:
    tree = components[connected.pop()][0]
    touches = {i for i in pending if tree.overlap(components[i][0])}
    pending.difference_update(touches)
    connected.update(touches)
print('Separate shells:',len(pending),[components[i][1:] for i in sorted(pending)][:55],flush=True)
assert not pending

for part in parts:
    for vertex in part.verts:
        if vertex.z + part.origin.z < .014:
            vertex.z = -part.origin.z
        vertex *= .931
    part.obj.location *= .931
    part.commit()
bpy.context.view_layer.update()
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            space = area.spaces.active
            space.shading.color_type = 'VERTEX'
            space.region_3d.view_distance = 5
            space.region_3d.view_location = (0,0,1)
            space.region_3d.view_rotation = V((3,-7,2)).to_track_quat('Z','Y')
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'kiln.blend'),compress=True)
for part in parts:
    modifier = part.obj.modifiers.new('Triangulate for tangent space','TRIANGULATE')
    modifier.min_vertices = 4
bpy.ops.export_scene.gltf(filepath=str(OUT/'kiln.glb'), export_format='GLB',
                          export_normals=True, export_materials='EXPORT', export_tangents=True, export_apply=True,
                          export_vertex_color='ACTIVE',
                          export_cameras=False, export_lights=False)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(OUT/'kiln.glb'))
scene = bpy.context.scene
objects = list(scene.objects)
assert len(objects) == len(parts)
points = []
count = 0
for obj in objects:
    assert obj.type == 'MESH' and obj.data.color_attributes and obj.data.materials, obj.name
    assert not obj.data.validate(), obj.name
    coords = [obj.matrix_world @ v.co for v in obj.data.vertices]
    if 'Knuckles' in obj.name or 'Foot' in obj.name:
        assert abs(min(p.z for p in coords)) < .0001
    points.extend(coords)
    count += len(obj.data.loop_triangles)
extents = [(min(a),max(a)) for a in zip(*points)]
print('Verified',len(objects),'parts',count,'triangles',len(bpy.data.materials),'materials',extents,flush=True)
assert 1.95 < extents[2][1] < 2.09
assert extents[2][0] >= -.0001
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 4
scene.cycles.max_bounces = 3
scene.cycles.use_denoising = True
scene.render.resolution_percentage = 100
scene.render.resolution_x = 720
scene.render.resolution_y = 540
scene.render.image_settings.file_format = 'PNG'
scene.world = bpy.data.worlds.new('Studio')
scene.world.color = (.095,.10,.118)
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
for pos, color, watts, span in (
    ((-3,-4,5),(1,.82,.72),430,3),
    ((4,-2,3),(.72,.83,1),270,2.4),
    ((1,4,4),(1,.72,.49),820,2),
):
    bpy.ops.object.light_add(type='AREA',location=pos)
    light = bpy.context.object
    light.rotation_euler = (V((0,0,1))-V(pos)).to_track_quat('-Z','Y').to_euler()
    light.data.energy = watts
    light.data.color = color
    light.data.shape = 'DISK'
    light.data.size = span
bpy.ops.object.camera_add()
cam = scene.camera = bpy.context.object
cam.data.lens = 49
for label, pos in (
    ('loaded',(3.75,-5.7,2.74)), ('front',(0,-6.05,1.43)),
    ('side',(6.63,0,1.83)),('rear',(-3.9,5.78,2.96)),
    ('overhead',(-2.48,-5.04,7.12))
):
    cam.location = pos
    cam.rotation_euler = (V((0,-.12,.931))-V(pos)).to_track_quat('-Z','Y').to_euler()
    scene.render.filepath = str(QA/(label+'.png'))
    bpy.ops.render.render(write_still=True)
