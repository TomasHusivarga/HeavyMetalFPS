from pathlib import Path
import math
import random
import sys

import bpy
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

root = Path(__file__).resolve().parents[1]
scene = bpy.context.scene
source = root/'outputs/pit-razor-study/pit-razor-study.blend'
assert Path.cwd() == root and Path(bpy.data.filepath).resolve() == source
assert scene.camera.name == 'Study' and scene.name == 'Pit Razor | concept 06'
scene.name = 'Pit Razor | Bloodied'
out = root/'outputs/pit-razor-bloodied'
job = root/'outputs/disposable/razor-bloodied'
for path in (job,out):
    assert path.resolve().is_relative_to(root)
    path.mkdir(exist_ok=True,parents=True)
(job/'.keep').touch()
save = '--save' in sys.argv
target = out/'pit-razor-bloodied.blend'
if save and target.exists():
    raise FileExistsError(target)
rng = random.Random(4655)
rand = rng.uniform
V = Vector
mats = bpy.data.materials
flesh = {'Charred skin','Oxidized flesh','Exposed bundles','Fascia','Gums'}
cloth = {'Cracked leather','Oxblood cotton','Cloth ridge','Worn seams'}
steel = {'Blackened steel','Scrubbed edge','Blade'}


def grain(obj):
    data = obj.data
    n = data.polygons[-1].loop_total
    if n < 8 or len(data.vertices)%n:
        return
    rings = len(data.vertices)//n
    coords = data.attributes.new('Fibre coordinates','FLOAT_VECTOR','POINT')
    radius = min(obj.dimensions)*.46
    length = max(obj.dimensions)
    amount = min(.022,radius*.14)
    if obj.name.startswith(('Upper fang','Lower fang','Far fang')):
        amount *= .5
    values = []
    phase = rand(0,6)
    for vertex in data.vertices:
        i,j = divmod(vertex.index,n)
        t = i/(rings-1)
        a = math.tau*j/n + phase + .13*math.sin(5*t+phase)
        coords.data[vertex.index].vector = (radius*math.cos(a),radius*math.sin(a),t*length*.14)
        p = obj.matrix_world @ vertex.co
        dist = noise.noise(p*10)+.47*noise.noise(p*24)+.45*math.sin(7*a)
        if obj.name.startswith('Torn hide'):
            dist *= 2.8
        values.append(vertex.co+vertex.normal*dist*amount)
    for vertex,value in zip(data.vertices,values):
        vertex.co = value
    data.update()


for obj in list(scene.objects):
    if obj.type!='MESH' or not obj.active_material:
        continue
    if obj.active_material.name in flesh | cloth | {'Tobacco ivory'}:
        grain(obj)


def shade(mat):
    tree = mat.node_tree
    wire = tree.links.new
    shader = tree.nodes['Principled BSDF']
    name = mat.name
    def node(kind,x,y):
        item = tree.nodes.new('ShaderNode'+kind)
        item.location = (x,y)
        return item

    def texture(coord,scale,x,y,distortion=.25):
        item = node('TexNoise',x,y)
        wire(coord,item.inputs['Vector'])
        item.inputs['Scale'].default_value = scale
        item.inputs['Detail'].default_value = 4
        item.inputs['Roughness'].default_value = .64
        item.inputs['Distortion'].default_value = distortion
        return item.outputs['Fac']

    def ramp(factor,stops,x,y):
        item = node('ValToRGB',x,y)
        stops_out = item.color_ramp.elements
        for i,(pos,color) in enumerate(stops):
            e = stops_out[i] if i<2 else stops_out.new(pos)
            e.position = pos
            e.color = (*(color if isinstance(color,tuple) else (color,)*3),1)
        wire(factor,item.inputs[0])
        return item.outputs[0]

    def mix(first,second,weight,x,y,method='MIX'):
        item = node('MixRGB',x,y)
        item.blend_type = method
        for socket,value in zip(item.inputs,(weight,first,second)):
            if isinstance(value,tuple):
                socket.default_value = (*value,1)
            elif isinstance(value,float):
                socket.default_value = value
            else:
                wire(value,socket)
        return item.outputs[0]

    coord = node('NewGeometry',-2260,1340).outputs['Position']
    pools = texture(coord,6,-2020,1440,.46)
    breakup = texture(coord,43,-2020,1050)
    pool = mix(pools,breakup,.36,-1760,1420)
    base = shader.inputs['Base Color'].links[0].from_socket
    tissue = name in flesh
    exposed = tissue and name!='Charred skin'
    dry = name in steel | cloth
    lo = .484 if exposed else .57 if dry else .554
    if name in ('Scrubbed edge','Blade','Tobacco ivory'):
        lo = .551 if name=='Blade' else .522
    if name in cloth:
        lo = .602
    if name=='Clotted blood':
        lo = .33
    wet = ramp(pool,[(lo-.04,0),(lo+.019,.82),(lo+.075,1)],-1460,1480)
    stain = ramp(breakup,[(.32,(.015,.0003,.0005)),(.53,(.073,.0014,.001)),(.68,(.19,.005,.003))],-1460,1130)
    if tissue or name in cloth:
        axis = node('Attribute',-2140,610)
        axis.attribute_name = 'Fibre coordinates'
        strands = texture(axis.outputs['Vector'],58,-1900,660,.19)
        colour = ramp(strands,[(.33,.12),(.47,.52),(.59,1.0),(.71,.55)],-1630,670)
        base = mix(base,colour,.87,-263,615,'MULTIPLY')
        height = mix(strands,breakup,.22,-1270,610)
        bump = node('Bump',-975,610)
        bump.inputs['Distance'].default_value = .021
        bump.inputs['Strength'].default_value = .68
        wire(height,bump.inputs['Height'])
        previous = shader.inputs['Normal'].links[0].from_socket
        wire(previous,bump.inputs['Normal'])
        wire(bump.outputs[0],shader.inputs['Normal'])
        wire(bump.outputs[0],shader.inputs['Coat Normal'])
    if name in ('Blade','Scrubbed edge','Oxblood cotton','Cloth ridge'):
        base = mix(base,((.43,.34,.31) if name in steel else (.84,.61,.52)),.83,-214,880,'MULTIPLY')
    if name=='Tobacco ivory':
        base = mix(base,(.82,.67,.5),.67,-214,880,'MULTIPLY')
    tint = mix(base,stain,wet,40,890)
    if tissue:
        ao = node('AmbientOcclusion',-626,1330)
        ao.samples = 4
        ao.inputs['Distance'].default_value = .135
        shade_mask = ramp(ao.outputs['AO'],[(.13,.14),(.87,1)],-346,1330)
        tint = mix(tint,shade_mask,.92,268,950,'MULTIPLY')
    wire(tint,shader.inputs['Base Color'])
    rough = ramp(pool,[(lo-.09,.52 if dry else .48),(lo+.01,.33),(lo+.09,.145)],-985,1560)
    wire(rough,shader.inputs['Roughness'])
    wire(wet,shader.inputs['Coat Weight'])
    shader.inputs['Coat Roughness'].default_value = .125
    shader.inputs['Specular IOR Level'].default_value = .22 if tissue else .3
    if name in steel:
        wire(ramp(pool,[(lo-.01,.81),(lo+.05,.04)],-598,1710),shader.inputs['Metallic'])
    shader.location = (566,410)
    tree.nodes['Material Output'].location = (890,410)


for name in sorted(flesh | cloth | steel | {'Tobacco ivory','Clotted blood'}):
    shade(mats[name])

verts,faces = [],[]
for obj in scene.objects:
    if obj.type!='MESH' or obj.name in {'Concrete','Backing'}:
        continue
    start = len(verts)
    verts.extend(obj.matrix_world @ v.co for v in obj.data.vertices)
    faces.extend(tuple(start+i for i in f.vertices) for f in obj.data.polygons)
surface = BVHTree.FromPolygons(verts,faces)
cam = scene.camera.matrix_world
direction = cam.to_3x3() @ V((0,0,-1))


def hit(x,y):
    start = cam @ V(((x-561)/200,(701-y)/200,0))
    return surface.ray_cast(start,direction)[0]


gore = bpy.data.collections.new('09 | Clots and runnels')
scene.collection.children.link(gore)
fresh = mats.new('Fresh arterial blood')
bs = fresh.node_tree.nodes['Principled BSDF']
bs.inputs['Base Color'].default_value = (.154,.0019,.001,1)
bs.inputs['Roughness'].default_value = .185
bs.inputs['Coat Weight'].default_value = .62
bs.inputs['Coat Roughness'].default_value = .118
fresh.diffuse_color = (.154,.0019,.001,1)


def trails(mat):
    data = bpy.data.curves.new(mat.name,'CURVE')
    data.dimensions = '3D'
    data.bevel_depth = 1/200
    data.bevel_resolution = 2
    data.use_fill_caps = True
    data.materials.append(mat)
    obj = bpy.data.objects.new(mat.name,data)
    gore.objects.link(obj)
    return data


bright,dark = trails(fresh),trails(mats['Clotted blood'])


def stroke(data,pts):
    if len(pts)<2:
        return
    spline = data.splines.new('POLY')
    spline.points.add(len(pts)-1)
    for pt,(co,r) in zip(spline.points,pts):
        pt.co = (*co,1)
        pt.radius = r


fascia = mats.new('Torn membranes')
bs = fascia.node_tree.nodes['Principled BSDF']
bs.inputs['Base Color'].default_value = (.213,.076,.045,1)
bs.inputs['Roughness'].default_value = .29
fascia.diffuse_color = (.213,.076,.045,1)
membrane = trails(fascia)
filaments = random.Random(199)
for span,path in [
        (28,[(162,612),(172,566),(208,504),(219,449),(242,427)]),
        (24,[(188,608),(222,531),(250,501),(263,453),(311,423)]),
        (17,[(166,582),(185,541),(240,512),(261,486)]),
        (19,[(266,455),(326,441),(382,397),(419,376)]),
        (28,[(461,404),(493,372),(513,327),(554,306)]),
        (20,[(523,382),(585,347),(624,351),(674,393)]),
        (13,[(528,418),(592,439),(651,449),(673,473)]),
        (23,[(426,443),(415,495),(407,550),(389,583)]),
        (22,[(369,741),(424,781),(438,808),(397,853),(358,886)]),
        (12,[(156,1216),(155,1158),(182,1096),(209,1039)]),
        (16,[(635,1037),(700,968),(730,920),(809,862)]),
        (19,[(665,684),(729,729),(800,792),(842,844)]),
        (16,[(398,765),(429,789),(442,818),(399,861)]),
        (14,[(551,451),(605,477),(657,500),(680,469)]),
        (12,[(725,454),(766,489),(801,519),(825,546)]),
        (13,[(592,318),(628,336),(648,377),(686,397)])]:
    for j in range(20):
        data = filaments.choice([membrane,bright,dark,dark,bright])
        spread = filaments.uniform(-span,span)
        radius = filaments.uniform(.34,1.58) if data!=membrane else filaments.uniform(.3,.92)
        pts = []
        steps = (len(path)-1)*19
        for i in range(filaments.randrange(0,steps//3),steps-filaments.randrange(0,steps//4)):
            k = i//19
            t = i/19-k
            a,b = V(path[k]),V(path[k+1])
            axis = (b-a).normalized()
            p = a.lerp(b,t)+V((-axis.y,axis.x))*(spread*math.sin(math.pi*i/steps)+1.4*math.sin(i*.32+j))
            q = hit(*p)
            if q is None or (pts and (q-pts[-1][0]).length>.048):
                stroke(data,pts)
                pts = []
            if q is not None:
                pts.append((q,radius*filaments.uniform(.49,1.22)))
        stroke(data,pts)

for x,y,width,height,count in [(225,479,34,38,116),(181,567,25,40,65),(487,390,41,33,96),
        (425,510,18,53,105),(617,463,67,42,68),(428,797,32,28,88),(892,328,40,9,65),
        (871,425,40,14,92),(147,884,39,39,166),(222,975,34,32,108),(852,670,30,19,65),
        (166,654,38,32,60),(774,288,19,15,32),(160,1219,29,25,39)]:
    for i in range(count):
        u,v = rng.gauss(x,width*.8),rng.gauss(y,height*.8)
        p = hit(u,v)
        if p is None:
            continue
        r = .34+rand(0,1)**3*2.85
        data = bright if rng.random()<.37 else dark
        pts = [(p,r*.28),(p-direction*.001,r)]
        n = rng.randint(4,17) if i%11==0 else 1
        for j in range(n):
            u += rand(-.9,.9)
            v += rand(.5,2.1)
            q = hit(u,v)
            if q is None or (p-q).length>.047:
                break
            pts.append((q,r*rand(.49,1.08)))
            p = q
        pts.append((p+direction*.002,.1))
        stroke(data,pts)

for x,y,length,r in [(121,874,18,2.8),(168,928,32,3.2),(231,986,17,1.9),(848,665,15,2),
                     (919,704,22,2.5),(892,457,13,1.9),(409,514,22,2.5),(818,391,16,1.8)]:
    p = hit(x,y)
    if p is None:
        continue
    stroke(bright,[(p+V((0,0,-length*t/200)),r*k) for t,k in
                   [(0,1.2),(.18,.69),(.64,.33),(.86,.95),(.94,.8),(1,.12)]])

for obj in scene.objects:
    if obj.type=='LIGHT':
        if obj.location.z==2:
            obj.data.energy = 49
        if obj.location.x==-4:
            obj.data.energy = 740
            obj.data.size = 1.65

scene.render.filepath = str(out/'study.png' if save else job/'draft.png')
scene.render.resolution_percentage = 100 if save else 65
scene.cycles.samples = 24 if save else 8
if save:
    bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
bpy.ops.render.render(write_still=True)
if '--turn' in sys.argv:
    scene.render.resolution_percentage = 54
    scene.cycles.samples = 8
    scene.objects['Backing'].hide_render = True
    for label in ('Front','Profile','Rear'):
        scene.camera = scene.objects[label]
        scene.render.filepath = str(job/(label+'.png'))
        bpy.ops.render.render(write_still=True)
