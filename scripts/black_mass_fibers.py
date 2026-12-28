import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
folder = root / 'assets/bosses/black-mass-unbound'
scene = bpy.context.scene
assert Path.cwd() == root and Path(bpy.data.filepath) == folder / 'black-mass-scarred.blend'
assert scene.name == 'Black Mass Unbound' and scene['role'] == 'BOSSFIGHT'
draft = '--draft' in sys.argv
output = root / ('outputs/disposable/boss-fibers' if draft else 'outputs/black-mass/fibers')
target = (output if draft else folder) / 'black-mass-fibers.blend'
if not draft and target.exists():
    raise FileExistsError(target)
output.mkdir(exist_ok=True, parents=True)
rng = random.Random(731)


def map_fibers(mesh):
    # A circular cross-section keeps the grain continuous around each curved bundle.
    caps = sorted((min(p.vertices),len(p.vertices)) for p in mesh.polygons if len(p.vertices)>4)
    rings = []
    for (first,n),(last,m) in zip(caps[::2],caps[1::2]):
        assert n == m and (last-first)%n == 0
        rings.append((first,last,n))
    assert sum(last-first+n for first,last,n in rings) == len(mesh.vertices)
    mesh.attributes.new('Bundle', 'FLOAT_VECTOR', 'POINT')
    mesh.attributes.new('Rest', 'FLOAT_VECTOR', 'POINT')
    uv = mesh.attributes['Bundle'].data
    rest = mesh.attributes['Rest'].data
    for first,last,n in rings:
        centers = []
        radii = []
        for start in range(first,last+1,n):
            ring = [mesh.vertices[i].co for i in range(start,start+n)]
            center = sum(ring,Vector())/n
            centers.append(center)
            radii.append(sum((p-center).length for p in ring)/n)
        radius = max(.045,sum(radii)/len(radii))
        seed = rng.uniform(0,40)
        phase = rng.uniform(0,math.tau)
        distance = 0
        for k,center in enumerate(centers):
            if k:
                distance += (center-centers[k-1]).length
            for j in range(n):
                idx = first+k*n+j
                a = math.tau*j/n+phase
                uv[idx].vector = (radius*math.cos(a),radius*math.sin(a),seed+distance*.062)
                rest[idx].vector = mesh.vertices[idx].co


def muscle_shader(template):
    mat = template.copy()
    mat.name = 'Flesh | Striated muscle'
    mat.diffuse_color = (.19,.011,.016,1)
    nodes,links = mat.node_tree.nodes,mat.node_tree.links
    nodes.clear()
    rows = {}

    def node(kind,label,column,**params):
        item = nodes.new('ShaderNode'+kind)
        item.label = label
        item.location = ((column-8)*305,rows.get(column,0))
        rows[column] = item.location.y-445
        for key,value in params.items():
            connect(item,key,value)
        return item

    def connect(item,key,value):
        socket = item.inputs[key]
        if isinstance(value,bpy.types.NodeSocket):
            links.new(value,socket)
        else:
            socket.default_value = value

    def noise(label,coord,scale,detail,column):
        return node('TexNoise',label,column,Vector=coord,Scale=scale,Detail=detail,
                    Roughness=.61).outputs['Fac']

    def remap(label,value,low,high,a,b,column):
        return node('MapRange',label,column,Value=value,**{'From Min':low,'From Max':high,
                    'To Min':a,'To Max':b}).outputs[0]

    def product(label,a,b,column):
        mult = node('Math',label,column)
        mult.operation = 'MULTIPLY'
        connect(mult,0,a)
        connect(mult,1,b)
        return mult.outputs[0]

    def palette(label,value,stops,column):
        ramp = node('ValToRGB',label,column,Fac=value)
        elements = ramp.color_ramp.elements
        elements.remove(elements[1])
        for i,(pos,color) in enumerate(stops):
            el = elements.new(pos) if i else elements[0]
            el.position = pos
            el.color = (*color,1)
        return ramp.outputs[0]

    def mix(label,fac,a,b,column):
        return node('MixRGB',label,column,Fac=fac,Color1=a,Color2=b).outputs[0]

    def attribute(name):
        attr = node('Attribute',name,0)
        attr.attribute_name = name
        return attr.outputs['Vector']

    flow,rest = attribute('Bundle'),attribute('Rest')
    distortion = node('TexNoise','Fibre drift',1,Vector=rest,Scale=2.7,Detail=3)
    bend = node('VectorMath','Follow the muscle',2)
    bend.operation = 'MULTIPLY_ADD'
    for i,val in enumerate([distortion.outputs['Color'],(.084,.084,.012),flow]):
        connect(bend,i,val)
    grain = bend.outputs[0]
    cords = noise('Long fibres',grain,11,2.4,3)
    threads = noise('Fine striations',grain,53,2,3)
    bruise = noise('Clotted recesses',rest,2.2,4,1)
    flecks = noise('Broken surface',rest,37,2,1)
    base = palette('Muscle bundles',cords,[
        (.255,(.009,.0003,.001)),(.389,(.043,.001,.004)),(.505,(.185,.006,.012)),
        (.625,(.36,.029,.026)),(.755,(.52,.111,.075))],4)
    strands = palette('Fresh fibres',threads,[
        (.28,(.028,.001,.004)),(.48,(.135,.002,.006)),
        (.604,(.343,.021,.022)),(.716,(.61,.189,.139))],4)
    flesh = mix('Fibrils',.39,base,strands,5)
    dark = remap('Bruising',bruise,.29,.54,.87,0,2)
    flesh = mix('Deep maroon',dark,flesh,(.019,.0007,.005,1),6)
    fascia = product('Torn membrane',remap('Silver skin',bruise,.49,.68,0,.94,3),
                     remap('Stretched filaments',threads,.498,.662,0,1,4),5)
    color = mix('Fascia',fascia,flesh,(.56,.24,.191,1),7)
    moisture = product('Fluid in furrows',remap('Crease',cords,.33,.62,1,.04,4),
                       remap('Wet islands',bruise,.34,.62,.97,.18,4),5)
    rough = remap('Broken sheen',threads,.28,.7,.64,.34,5)
    roughness = remap('Blood film',moisture,0,.64,rough,.18,6)
    deep = node('Bump','Bundle ridges',5,Height=cords,Strength=.63,Distance=.085)
    fine = node('Bump','Tendon grain',6,Height=threads,Normal=deep.outputs[0],
                Strength=.54,Distance=.026)
    micro = node('Bump','Wet surface',7,Height=flecks,Normal=fine.outputs[0],
                 Strength=.19,Distance=.008)
    shade = node('AmbientOcclusion','Contact',8,Color=color,Distance=.195)
    shade.samples = 4
    shader = node('BsdfPrincipled','Exposed muscle',9,Normal=micro.outputs[0],
                  Roughness=roughness,IOR=1.38,**{'Base Color':shade.outputs[0],
                  'Subsurface Weight':.12,'Subsurface Scale':.039,'Subsurface Radius':(1,.27,.15),
                  'Coat Weight':moisture,'Coat Roughness':.21,'Coat Normal':fine.outputs[0]})
    node('OutputMaterial','Surface',10,Surface=shader.outputs[0])
    return mat


def add_filaments(obj, collection, materials):
    mesh = obj.data
    caps = sorted((min(p.vertices),len(p.vertices)) for p in mesh.polygons if len(p.vertices)>4)
    curves = bpy.data.curves.new(obj.name+' | fascia','CURVE')
    curves.dimensions = '3D'
    curves.bevel_depth = .012
    curves.bevel_resolution = 1
    curves.resolution_u = 3
    for mat in materials:
        curves.materials.append(mat)
    for (first,n),(last,_) in zip(caps[::2],caps[1::2]):
        count = (last-first)//n+1
        if count<8 or n not in (7,8,16):
            continue
        broad = n==16
        for strand in range(62 if broad else 3):
            angle = rng.random()*n
            start = rng.uniform(.03,.54)
            length = rng.uniform(.24,min(.53,.98-start))
            twist = rng.uniform(-.91,.91)
            width = rng.uniform(.58,1.56) if broad else rng.uniform(.31,.77)
            spline = curves.splines.new('POLY')
            spline.material_index = rng.choices([0,1,2],weights=[4,4,2])[0]
            spline.points.add(18)
            for i,point in enumerate(spline.points):
                t = i/18
                along = min(.99,start+length*t)*(count-1)
                around = angle+twist*t+.082*math.sin(9*t+angle)
                ring = first+n*int(along)
                j = int(math.floor(around))
                f = around-j
                offset = math.sin(math.pi*t)**.52
                def sample(k):
                    a,b = mesh.vertices[k+j%n],mesh.vertices[k+(j+1)%n]
                    normal = a.normal.lerp(b.normal,f).normalized()
                    return a.co.lerp(b.co,f)+normal*width*(.025*offset-.017)
                p = sample(ring).lerp(sample(ring+n),along-int(along))
                point.co = (*p,1)
                point.radius = width*(.09+.91*offset)*rng.uniform(.83,1.12)
    if curves.splines:
        collection.objects.link(bpy.data.objects.new(curves.name,curves))
    else:
        bpy.data.curves.remove(curves)


fascia = bpy.data.collections.new('Fascia | raised fibres')
scene.collection.children.link(fascia)
membrane = bpy.data.materials.new('Flesh | Tendon')
membrane.use_nodes = True
bs = membrane.node_tree.nodes.get('Principled BSDF')
bs.inputs['Base Color'].default_value = (.49,.227,.162,1)
bs.inputs['Roughness'].default_value = .37
filaments = [bpy.data.materials['Mass | Tissue'],bpy.data.materials['Mass | Fresh blood'],membrane]
material = muscle_shader(bpy.data.materials['Mass | Muscle'])
for obj in list(scene.objects):
    if obj.type != 'MESH' or obj.users_collection[0].name not in {
            'Trunk','Foreleg','Hind leg','Reaper','Shoulder'}:
        continue
    if obj.data.materials[0].name in {'Mass | Muscle','Mass | Tissue'}:
        map_fibers(obj.data)
        obj.data.materials[0] = material
        add_filaments(obj,fascia,filaments)

scene.render.filepath = '//../../../outputs/black-mass/fibers/front.png'
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
if draft:
    scene.camera = scene.objects['Front']
    scene.camera.location.x = 3.55
    scene.camera.location.z = 4.2
    scene.camera.data.ortho_scale = 5.1
    scene.render.resolution_percentage = 49
    scene.cycles.samples = 8
    scene.render.filepath = str(output / 'after.png')
    bpy.ops.render.render(write_still=True)
