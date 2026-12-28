import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
folder = root / 'assets/bosses/black-mass-unbound'
scene = bpy.context.scene
assert Path.cwd() == root and Path(bpy.data.filepath) == folder / 'black-mass-axilla.blend'
assert scene.name == 'Black Mass Unbound' and scene['role'] == 'BOSSFIGHT'
preview = '--draft' in sys.argv
output = root / 'outputs/disposable/boss-blood' if preview else root / 'outputs/black-mass/blood'
target = (output if preview else folder) / 'black-mass-blood.blend'
if not preview and target.exists():
    raise FileExistsError(target)
output.mkdir(exist_ok=True, parents=True)
rng = random.Random(418)


def fiber_coordinates(mesh):
    # Closed strands have two cap polygons. Each ring has the same vertex count.
    attr = mesh.attributes.new('Strand', 'FLOAT_VECTOR', 'POINT')
    caps = sorted((min(p.vertices),len(p.vertices)) for p in mesh.polygons if len(p.vertices)>4)
    for (start,n),(end,m) in zip(caps[::2],caps[1::2]):
        assert n == m and (end-start)%n == 0
        for i in range(start,end+n):
            angle = math.tau*((i-start)%n)/n
            t = ((i-start)//n)*n/(end-start)
            attr.data[i].vector = (math.cos(angle),math.sin(angle),t)


class Surface:
    def __init__(self, mat, kind):
        self.nodes = mat.node_tree.nodes
        self.links = mat.node_tree.links
        self.nodes.clear()
        self.rows = {}
        self.bs = self.node('BsdfPrincipled', 7)
        self.node('OutputMaterial', 8, Surface=self.bs.outputs[0])
        pos = self.node('TexCoord', -2).outputs['Object']
        coord = self.node('SeparateXYZ', -1, Vector=pos)
        height = coord.outputs['Z']
        fine = self.noise(pos, 56, 0)
        stain = self.noise(pos, 4.8, 0)
        grain = self.noise(pos, 17, 0)
        blood = None
        metallic = 0
        depth = .014
        if kind in ('iron','trim','blade','chain','claw'):
            shade = {'iron':(.105,.092,.096),'trim':(.43,.29,.19),
                     'blade':(.46,.395,.36),'chain':(.223,.14,.091),'claw':(.235,.13,.084)}[kind]
            metallic = .8 if kind != 'claw' else .34
            normal = self.node('NewGeometry', -1).outputs['Normal']
            bevel = self.node('Bevel', 0, Radius=.032)
            bevel.samples = 4
            edge = self.node('VectorMath', 1, normal,bevel.outputs[0],operation='DISTANCE').outputs['Value']
            wear = self.map(edge,.018,.25,0,1,2)
            base = self.ramp(stain,[(.24,(.064,.014,.006)),(.36,tuple(c*.4 for c in shade)),
                                    (.66,shade)],1)
            base = self.mix(wear,base,(.67,.52,.397),3)
            rough = self.map(grain,.27,.68,.57,.235,2)
            scratch = self.node('VectorMath',-1,pos,(3,1,27),operation='MULTIPLY').outputs[0]
            cut = self.map(self.noise(scratch,3,0),.32,.37,0,1,1)
            relief = self.math('MULTIPLY',fine,cut,2)
            if kind in ('blade','claw'):
                low = self.map(height,.1,3.8 if kind=='blade' else .68,.18,-.16,1)
                splash = self.math('ADD',self.math('MULTIPLY',grain,.48,1),stain,2)
                blood = self.map(self.math('ADD',splash,low,3),.78,.835,0,1,4)
        elif kind in ('muscle','fang','mane'):
            attr = self.node('Attribute',-2)
            attr.attribute_name = 'Strand'
            strand = attr.outputs['Vector']
            length = self.node('SeparateXYZ',-1,Vector=strand).outputs['Z']
            stretch = self.node('VectorMath',-1,strand,(1,1,.62),operation='MULTIPLY').outputs[0]
            relief = self.noise(stretch,5.2,0)
            if kind == 'fang':
                base = self.ramp(length,[(0,(.046,.009,.005)),(.19,(.45,.21,.091)),
                                         (.47,(.82,.58,.34)),(1,(.54,.34,.19))],1)
                rough = .26
                blood = self.map(self.math('ADD',length,self.math('MULTIPLY',stain,.58,1),2),
                                 1.05,1.11,0,1,3)
            elif kind == 'mane':
                base = self.ramp(relief,[(.29,(.002,.001,.003)),(.67,(.028,.018,.024))],1)
                rough = .51
            else:
                base = self.ramp(relief,[(.3,(.019,.0006,.002)),(.51,(.117,.002,.006)),
                                         (.72,(.35,.025,.02))],1)
                rough = self.map(stain,.3,.68,.21,.46,1)
        elif kind == 'bone':
            base = self.ramp(grain,[(.25,(.068,.022,.008)),(.45,(.273,.16,.098)),
                                    (.73,(.56,.41,.285))],1)
            rough = .43
            relief = fine
            low = self.map(height,4.1,5.85,.32,-.34,1)
            blood = self.map(self.math('ADD',stain,low,2),.595,.665,0,1,3)
        elif kind == 'cloth':
            base = self.ramp(stain,[(.24,(.038,.001,.003)),(.68,(.31,.003,.009))],1)
            rough,relief = .76,fine
            self.set(self.bs,'Sheen Weight',.25)
        elif kind == 'liquid':
            base = self.ramp(stain,[(.25,(.078,.0003,.001)),(.68,(.355,.001,.003))],1)
            rough,relief,depth = .165,grain,.002
            self.set(self.bs,'Coat Weight',.55)
            self.set(self.bs,'Coat Roughness',.105)
        else:
            base = self.ramp(grain,[(.24,(.011,.0005,.001)),(.72,(.092,.002,.004))],1)
            rough,relief = .38,grain
        if blood is not None:
            wet = self.ramp(grain,[(.26,(.04,.0006,.001)),(.61,(.268,.001,.003))],3)
            base = self.mix(blood,base,wet,5)
            rough = self.mix(blood,rough,.18,5)
            metallic = self.math('MULTIPLY',metallic,self.math('SUBTRACT',1,blood,5),6)
            relief = self.math('ADD',relief,blood,5)
        ao = self.node('AmbientOcclusion',6,Distance=.36,Color=base)
        ao.samples = 4
        bump = self.node('Bump',6,Strength=.43,Distance=depth,Height=relief)
        self.set(self.bs,'Normal',bump.outputs[0])
        self.set(self.bs,'Metallic',metallic)
        self.set(self.bs,'Roughness',rough)
        self.set(self.bs,'Base Color',ao.outputs['Color'])

    def set(self,node,key,value):
        socket = node.inputs[key]
        if isinstance(value,bpy.types.NodeSocket):
            self.links.new(value,socket)
        elif socket.type == 'RGBA':
            socket.default_value = (*((value,)*3 if isinstance(value,(int,float)) else value),1)
        else:
            socket.default_value = value

    def node(self,kind,col,*args,operation=None,**kwargs):
        n = self.nodes.new('ShaderNode'+kind)
        n.location = ((col-6)*300,self.rows.get(col,0))
        self.rows[col] = n.location.y-415
        if operation:
            n.operation = operation
        for key,value in [*enumerate(args),*kwargs.items()]:
            self.set(n,key,value)
        return n

    def math(self,op,a,b,col):
        return self.node('Math',col,a,b,operation=op).outputs[0]

    def mix(self,fac,a,b,col):
        return self.node('MixRGB',col,fac,a,b).outputs[0]

    def noise(self,position,scale,col):
        return self.node('TexNoise',col,Vector=position,Scale=scale,Detail=4,Roughness=.64).outputs[0]

    def map(self,value,a,b,c,d,col):
        return self.node('MapRange',col,value,a,b,c,d).outputs[0]

    def ramp(self,value,stops,col):
        n = self.node('ValToRGB',col,Fac=value)
        elements = n.color_ramp.elements
        elements.remove(elements[1])
        for i,(p,color) in enumerate(stops):
            e = elements.new(p) if i else elements[0]
            e.position,e.color = p,(*color,1)
        return n.outputs[0]


kinds = {'Forged iron':'iron','Burnished rims':'trim','Ossified mask':'bone','Fang':'fang',
         'Flayed sinew':'muscle','Marrow':'tissue','Crimson shroud':'cloth'}
materials = {}
for obj in list(scene.objects):
    if obj.type != 'MESH':
        continue
    old = obj.data.materials[0]
    group = obj.users_collection[0].name
    kind = kinds.get(old.name)
    if group == 'Mane':
        kind = 'mane'
    if group == 'Chains':
        kind = 'chain'
    if group == 'Reaper' and old.name == 'Honed steel':
        kind = 'blade'
    if group in ('Foreleg','Hind leg') and kind == 'bone':
        kind = 'claw'
    if not kind:
        continue
    if kind in ('muscle','mane','fang'):
        fiber_coordinates(obj.data)
    if kind not in materials:
        m = old.copy()
        m.name = 'Mass | '+kind.title()
        Surface(m,kind)
        materials[kind] = m
    obj.data.materials[0] = materials[kind]

liquid = materials['tissue'].copy()
liquid.name = 'Mass | Fresh blood'
liquid.diffuse_color = (.29,.001,.002,1)
Surface(liquid,'liquid')
gore = bpy.data.collections.new('Blood | 3 second loop')
scene.collection.children.link(gore)
fps, frames = 24, 72
scene.render.fps = fps
scene.frame_start,scene.frame_end = 1,frames


def strand(name, points, widths, material=liquid, sides=10):
    verts,faces = [],[]
    line = list(map(Vector,points))
    axis = Vector((1,0,0))
    for k,p in enumerate(line):
        tangent = (line[min(k+1,len(line)-1)]-line[max(k-1,0)]).normalized()
        if abs(axis.dot(tangent))>.97:
            axis = tangent.orthogonal()
        axis = (axis-axis.dot(tangent)*tangent).normalized()
        cross = tangent.cross(axis)
        for j in range(sides):
            a = math.tau*j/sides
            verts.append(p+widths[k]*(axis*math.cos(a)+cross*math.sin(a)))
            if k:
                i = k*sides+j
                nxt = k*sides+(j+1)%sides
                faces.append((i-sides,nxt-sides,nxt,i))
    faces.extend((tuple(reversed(range(sides))),tuple(range(len(verts)-sides,len(verts)))))
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts,[],faces)
    assert not data.validate()
    data.update()
    data.materials.append(material)
    for poly in data.polygons:
        poly.use_smooth = True
    obj = bpy.data.objects.new(name,data)
    gore.objects.link(obj)
    return obj


def vertical(name,profile):
    return strand(name,[(0,0,-z) for z,r in profile],[r for z,r in profile],sides=14)


def droplet(p, width, length, offset):
    neck = vertical('Drawn strand',[(-.18,1.1),(0,.86),(.14,.46),(.48,.27),(.76,.19),
                                   (.86,.34),(.94,.69),(1,.73),(1.06,.48),(1.08,.015)])
    neck.location = p
    bead = vertical('Falling bead',[(-1.7,.02),(-.58,.69),(0,.84),(.55,.74),(.89,.46),(1,.01)])
    x,y,z = p
    fall = math.sqrt(2*(z-length)/13)
    for frame in range(1,frames+2):
        t = ((frame-1+offset)%frames)/fps
        growth = min(1,t/1.94)
        stretch = .12+.88*growth**2
        if t>=1.94:
            stretch = .12+.88*max(0,1-(t-1.94)/.16)**2
        neck.scale = (width,width,length*stretch)
        neck.keyframe_insert('scale',frame=frame)
        dt = t-1.94
        drop = max(0,z-length-6.5*max(0,dt)**2)
        bead.location = (x,y,drop)
        if 0<=dt<fall:
            bead.scale = (width,width,width*(2.15-.95*dt/fall))
        elif fall<=dt<fall+.13:
            splash = (dt-fall)/.13
            bead.scale = (width*(1+3*splash),width*(1+3*splash),width*(1-splash)*.25)
        else:
            bead.scale = (.00001,)*3
        bead.keyframe_insert('location',frame=frame)
        bead.keyframe_insert('scale',frame=frame)
    for i in range(6):
        blot = vertical('Spatter',[(-.012,.03),(0,1),(.009,.8),(.014,.02)])
        blot.location = (x+(rng.uniform(-.24,.24) if i else 0),y+(rng.uniform(-.19,.19) if i else 0),.006)
        r = width*(3.3 if i==0 else rng.uniform(.28,1.5))
        blot.scale = (r,r*rng.uniform(.48,1.45),1)


for s in (-1,1):
    strand('Clotted fang',[(s*.86,-5.51,4.68),(s*.82,-5.42,4.4),
                           (s*.767,-5.25,4.04),(s*.73,-5.16,3.911)],
           [.03,.093,.055,.029])
    droplet((s*.735,-5.164,3.934),.055,.83 if s<0 else .58,43 if s<0 else 34)
    for i in range(3):
        x = .5+.074*i+rng.uniform(-.034,.022)
        strand('Gum web',[(s*x,-5.45,5.34),(s*(x+.054),-5.39,4.99),
                          (s*(x+rng.uniform(-.11,.065)),-5.15,4.64),(s*(x-.027),-4.65,4.32),
                          (s*(x-.105),-4.47,4.09)],
               [.064,.038,.011+i*.003,.024,.062])
    for i in range(3):
        h = (2.79,2.02,1.26)[i]
        x = (5.84,5.976,5.90)[i]*s
        y = (-7.47,-7.60,-7.70)[i]
        strand('Hook residue',[(x+s*.248,y,h+.48),(x+s*.057,y,h+.23),(x,y,h)],
               [.088,.086,.029])
        droplet((x,y,h+.02),.043+.013*(i%2),(.56,.47,.35)[i],(38+17*i+9*s)%72)
    for j in range(4):
        x = .66+j*.18+rng.uniform(-.046,.046)
        y = -2.985+.11*j
        z = 2.43+.06*j+rng.uniform(-.055,.055)
        strand('Torn intercostal tissue',[(s*(x+.08),y,z+1.36),(s*x,y-.06,z+1.04),
              (s*(x+rng.uniform(-.13,.09)),y-.08,z+.81),(s*(x+rng.uniform(-.09,.12)),y-.12,z+.54),
              (s*(x+rng.uniform(-.11,.1)),y-.06,z+.29),(s*x,y+.1,z-.04)],
              [.074,.035,.063,.029,.048,.077],liquid if j%2 else materials['muscle'])
    droplet((s*.845,-2.841,2.458),.049,.65,23 if s>0 else 44)
    for i in range(3):
        x = s*(.075+.122*i)
        droplet((x,-5.65+i*.036,5.023-.12*(i%2)),.029,.38+.13*i,(40+i*21+13*s)%72)
    strand('Jaw runoff',[(s*.49,-4.55,4.29),(s*.44,-4.77,3.94),
                         (s*.285,-4.875,3.72),(s*.13,-4.84,3.58)],
           [.033,.069,.083,.045])
    droplet((s*.149,-4.835,3.586),.047,.62,35 if s>0 else 66)
    for i in range(4 if s<0 else 2):
        x = s*(6.04+.095*i)
        y = -7.57-.024*i
        strand('Ragged flesh',[(s*6.38,y,2.57),(x,y,2.26),(x-.055*s,y,2.11),
                              (x+.014*s,y-.02,1.89),(x+.062*s,y,1.51+.105*i)],
               [.048,.07,.029,.044,.004],liquid if i%2 else materials['muscle'])
scene.frame_set(1)
scene.render.use_persistent_data = True
scene.render.filepath = '//../../../outputs/black-mass/blood/front.png'
bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
if preview:
    scene.cycles.samples = 7
    scene.render.resolution_percentage = 68
    scene.render.filepath = str(output / 'test.png')
    bpy.ops.render.render(write_still=True)
