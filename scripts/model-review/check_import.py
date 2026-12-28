from pathlib import Path
import bpy

import sys
boss = '--boss' in sys.argv
stem = 'Black-Mass' if boss else 'Pit-Razor'
folder = 'black-mass-runtime' if boss else 'pit-razor-runtime'

if '--hd' in sys.argv:
    folder = folder.replace('-runtime','-hd')
root = Path(__file__).resolve().parents[2]
out = root/'outputs'/folder
assert Path.cwd() == root and out.resolve().is_relative_to(root)
assert not bpy.data.filepath
for model in (stem+'-web',stem):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    bpy.ops.import_scene.gltf(disable_bone_shape=True,filepath=str(out/(model+'.glb')))
    meshes = [obj for obj in scene.objects if obj.type=='MESH']
    arm, = [obj for obj in scene.objects if obj.type=='ARMATURE']
    assert len(arm.data.bones) == (20 if boss else 17)
    assert [b.name for b in arm.data.bones if not b.parent] == ['Hips']
    print('import', [o.name for o in meshes],list(bpy.data.actions.keys()))
    assert len(meshes) == (3 if boss else 2) and len(bpy.data.actions)==0
    assert all(o.find_armature()==arm and len(o.data.materials)==1 for o in meshes)
    assert all(abs(sum(g.weight for g in v.groups)-1)<.001 for o in meshes for v in o.data.vertices)
    assert sum(len(o.data.loop_triangles) for o in meshes) < (155000 if boss else 80000)
    world_z = [(o.matrix_world@v.co).z for o in meshes for v in o.data.vertices]
    assert abs(min(world_z)) < .01
    assert abs(max(world_z)-(4.765 if boss else 2.135)) < .025
    print(model, len(meshes),len(arm.data.bones),min(world_z),max(world_z),flush=True)
