import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector as V

root = Path(__file__).resolve().parents[1]
folder = root / 'assets/bosses/black-mass-unbound'
scene = bpy.context.scene
assert Path.cwd() == root and Path(bpy.data.filepath) == folder / 'black-mass-fibers.blend'
assert scene.name == 'Black Mass Unbound' and scene['role'] == 'BOSSFIGHT'
draft = '--draft' in sys.argv
output = root / ('outputs/disposable/boss-talons' if draft else 'outputs/black-mass/talons')
target = (output if draft else folder) / 'black-mass-talons.blend'
if not draft and target.exists():
    raise FileExistsError(target)
output.mkdir(exist_ok=True, parents=True)
feet = bpy.data.collections.new('Talons')
scene.collection.children.link(feet)
iron = bpy.data.materials['Mass | Iron']
hide = bpy.data.materials['Mass | Chain'].copy()
hide.name = 'Scaly hide'
horn = bpy.data.materials['Mass | Claw'].copy()
horn.name = 'Talon | weathered horn'
for mat, shade, metal in [(hide,(.074,.042,.034),.16),(horn,(.425,.285,.18),.27)]:
    nodes = mat.node_tree.nodes
    ramp = nodes['Color Ramp'].color_ramp.elements
    ramp[-1].color = (*shade,1)
    ramp[0].color = (.026,.007,.004,1)
    bs = nodes['Principled BSDF']
    bs.inputs['Metallic'].default_value = metal
    if bs.inputs['Metallic'].links:
        mat.node_tree.links.remove(bs.inputs['Metallic'].links[0])


def strip_old_foot(name):
    for suffix,count,start,end in [('Forged iron',884,486,866),('Burnished rims',597,100,420)]:
        mesh = scene.objects[name+' '+suffix].data
        assert len(mesh.vertices)==count
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bm.verts.ensure_lookup_table()
        # The shin and its trim share meshes with the old foot.
        remove = set(bm.verts[start:end])
        assert all(e.other_vert(v) in remove for v in remove for e in v.link_edges)
        assert max(v.co.z for v in remove)<1.1
        bmesh.ops.delete(bm,geom=list(remove),context='VERTS')
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
    claws = scene.objects[name+' Ossified mask']
    assert len(claws.data.vertices)==232 and max(v.co.z for v in claws.data.vertices)<1
    bpy.data.objects.remove(claws,do_unlink=True)


def loft(label,mat,rings,smooth=True):
    size = len(rings[0])
    verts = [(side*p.x,p.y,p.z) for ring in rings for p in ring]
    faces = [tuple(reversed(range(size))),tuple(range(len(verts)-size,len(verts)))]
    for k in range(1,len(rings)):
        for j in range(size):
            i = k*size+j
            n = k*size+(j+1)%size
            faces.append((i-size,n-size,n,i))
    data = bpy.data.meshes.new(label)
    data.from_pydata(verts,[],faces)
    assert not data.validate()
    bm = bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(data)
    bm.free()
    data.update()
    for poly in data.polygons:
        poly.use_smooth = smooth and len(poly.vertices)==4
    obj = bpy.data.objects.new(name+' | '+label,data)
    data.materials.append(mat)
    feet.objects.link(obj)
    return obj


def curved(label,points,widths,axis):
    rings = []
    for i,(p,w) in enumerate(zip(points,widths)):
        d = (points[min(i+1,len(points)-1)]-points[max(0,i-1)]).normalized()
        up = axis.cross(d).normalized()
        ring = []
        for j in range(16):
            a = math.tau*j/16
            flute = 1 if j%2==0 else .927
            ring.append(p+w*flute*(axis*math.cos(a)*.75+up*math.sin(a)))
        rings.append(ring)
    loft(label,horn,rings)


def toe(direction,reach,width,back=False):
    d = V((*direction,0)).normalized()
    across = V((-d.y,d.x,0))
    up = V((0,0,1))
    base = V((x,y,0))
    def point(t,z):
        return base+d*reach*t+up*z

    rings = []
    profile = [(-.84,-.97),(-.39,-1),(.39,-1),(.84,-.97),(1,-.38),
               (.95,.28),(.66,.83),(0,1),(-.66,.83),(-.95,.28),(-1,-.38)]
    for t,w,h,sole in [(0,1.04,.77,.09),(.22,.98,.69,.012),(.38,.88,.51,0),
                       (.55,1,.57,0),(.71,.78,.42,.015),(.87,1,.58,0),(1,.74,.5,.057),(1.095,.44,.28,.14),(1.13,.14,.12,.245)]:
        rings.append([point(t,sole+(b+1)*h/2)+across*a*w*width for a,b in profile])
    loft('Rear digit' if back else 'Grounded digit',hide,rings)

    for i,(t,h,w) in enumerate([(.19,.76,1.03),(.34,.62,.99),(.49,.58,1.03),
                                (.62,.48,.96),(.75,.49,.95),(.87,.57,1.09),(.98,.54,.91)]):
        rings = []
        for offset,lift,scale in [(-.14,-.103,.84),(-.035,.04,1),(.038,.016,.95),(.059,-.048,.91)]:
            ring = []
            for a,b in [(-1,-.2),(-.82,-.075),(0,.018),(.82,-.075),(1,-.2),(.68,-.22),(0,-.17),(-.68,-.22)]:
                ring.append(point(t+offset+.043*(1-abs(a)),h+lift+b)+across*a*w*width*scale)
            rings.append(ring)
        loft('Scute',iron if i%3==0 else hide,rings,False)

    length = (.74 if back else .92)*size
    start = point(.94,.409)
    talon = [start+d*length*t+up*z for t,z in
             [(0,0),(.22,.096),(.49,.132),(.73,.07),(.92,-.061),
              (1,-.211),(.99,-.326),(.91,-.4082)]]
    curved('Hook',talon,[width*w for w in (.72,.74,.636,.464,.32,.178,.081,.003)],across)


for side in (1,-1):
    for rear in (False,True):
        name = ('Hind leg' if rear else 'Foreleg')+(' L' if side==1 else ' R')
        strip_old_foot(name)
        x,y,size = (1.55,4.51,.84) if rear else (3.32,-1.56,1)
        rings = []
        for z,rx,ry,shift in [(.023,.405,.48,-.1),(.18,.51,.525,-.09),(.44,.5,.49,-.063),
                              (.66,.45,.43,0),(.9,.37,.38,.08),(1.11,.34,.33,.15)]:
            rings.append([V((x+rx*size*math.cos(a),y+shift+ry*math.sin(a),z))
                          for a in (math.tau*j/12 for j in range(12))])
        loft('Instep',hide,rings)
        for k in range(3):
            z = .54+.175*k
            plates = []
            for t,flare in [(0,.81),(.27,1.03),(.54,1.02),(.65,.87)]:
                rx = (.57-.051*k)*size*flare
                ry = (.612-.05*k)*flare
                plates.append([V((x+rx*math.cos(a),y-.09+.1*k+ry*math.sin(a),
                                  z+.39*t+.047*math.cos(6*a)-.086*abs(math.sin(a))))
                               for a in (math.tau*j/24 for j in range(24))])
            loft('Ankle scales',iron,plates,False)

        toe((-.62,-1),1.28*size,.284*size)
        toe((.094,-1),1.68*size,.338*size)
        toe((.92,-1),1.36*size,.301*size)
        toe((-.23,1),.83*size,.28*size,True)
        spur = V((x+.26,y+.16,.91))
        curved('Hock spur',[spur+V(v) for v in [(0,0,0),(.16,.18,.01),(.32,.43,.13),(.36,.64,.34)]],
               [.19,.157,.091,.005],V((.86,-.51,0)).normalized())

scene.render.filepath = '//../../../outputs/black-mass/talons/front.png'
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
if draft:
    scene.cycles.samples = 5
    scene.render.resolution_percentage = 60
    for view in ('Front','Profile','Portrait'):
        scene.camera = scene.objects[view]
        scene.camera.location.z -= 3.52
        scene.camera.data.ortho_scale = 10.9 if view=='Front' else 16
        scene.render.filepath = str(output / (view.lower()+'.png'))
        bpy.ops.render.render(write_still=True)
