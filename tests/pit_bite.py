import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

scene = bpy.context.scene
assert scene.name == 'Pit Razor | Forged'
scene.frame_set(1)
graph = bpy.context.evaluated_depsgraph_get()


def surface(obj):
    evaluated = obj.evaluated_get(graph)
    mesh = evaluated.to_mesh()
    tree = BVHTree.FromPolygons(
        [evaluated.matrix_world @ v.co for v in mesh.vertices],
        [list(p.vertices) for p in mesh.polygons],
    )
    evaluated.to_mesh_clear()
    return tree


def parts(*names):
    return {obj.name: surface(obj) for obj in scene.objects
            if not obj.hide_render and obj.name.partition('.')[0] in names}


lower = parts('Lower fang', 'Incisor')
upper = parts('Upper fang')
armor = parts('Open throat', 'Mouth lining', 'Tongue', 'Jaw plate', 'Chin guard', 'Chin wrap', 'Lip')
gums = parts('Gingiva', 'Lower gum', 'Gum socket')
assert len(lower) >= 12 and len(upper) >= 14 and len(armor) >= 7 and gums
failures = []
for name, tooth in lower.items():
    obj = scene.objects[name]
    jaw = obj.vertex_groups['Jaw']
    assert all(jaw.weight(v.index) > .999 for v in obj.data.vertices)
    if not any(tooth.overlap(gum) for gum in gums.values()):
        failures.append((name, 'unseated'))
    for part, other in {**armor, **upper, **lower}.items():
        if name != part and tooth.overlap(other):
            failures.append((name, part))
assert not failures, failures
print('Jaw clearance checked:', len(lower), 'lower teeth')


forward = Vector((.755, -.656, 0)).normalized()
left = Vector((-forward.y, forward.x, 0))
lining = parts('Mouth lining', 'Open throat')
assert len(lining) == 1
obj = scene.objects[next(iter(lining))]


def rest_surface(mesh):
    return BVHTree.FromPolygons([mesh.matrix_world @ v.co for v in mesh.data.vertices],
                                [list(p.vertices) for p in mesh.data.polygons])


rest = rest_surface(obj)


def depth(offset):
    origin = left*(.645+offset) + forward*1.86 + Vector((0, 0, 4.62))
    distance = rest.ray_cast(origin, -forward)[3]
    assert distance is not None, 'Hole in mouth lining'
    return distance


assert depth(0) > max(depth(-.22), depth(.22)) + .15, 'Throat bulges into the bite'

plate = rest_surface(scene.objects['Jaw plate'])
skull = rest_surface(scene.objects['Cranium'])
for offset in (-.50, -.45, -.40):
    for height in (4.62, 4.69, 4.75):
        origin = left*(.645+offset) + forward*2 + Vector((0, 0, height))
        guard = plate.ray_cast(origin, -forward)[3]
        cheek = skull.ray_cast(origin, -forward)[3]
        assert guard is not None
        assert cheek is None or cheek > guard + .025, (offset, height, 'Skull through jaw plate')
