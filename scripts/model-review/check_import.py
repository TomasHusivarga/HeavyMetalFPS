from pathlib import Path
import bpy

root = Path(__file__).resolve().parents[2]
out = root/'outputs/pit-razor-runtime'
assert Path.cwd() == root and out.resolve().is_relative_to(root)
assert not bpy.data.filepath
for stem in ('Pit-Razor-web','Pit-Razor'):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    bpy.ops.import_scene.gltf(disable_bone_shape=True,filepath=str(out/(stem+'.glb')))
    meshes = [obj for obj in scene.objects if obj.type=='MESH']
    arm, = [obj for obj in scene.objects if obj.type=='ARMATURE']
    assert len(arm.data.bones) == 17
    assert [b.name for b in arm.data.bones if not b.parent] == ['Hips']
    print('import', [o.name for o in meshes],list(bpy.data.actions.keys()))
    assert len(meshes) == 2 and len(bpy.data.actions)==0
    assert all(o.find_armature()==arm and len(o.data.materials)==1 for o in meshes)
    assert all(abs(sum(g.weight for g in v.groups)-1)<.001 for o in meshes for v in o.data.vertices)
    assert sum(len(o.data.loop_triangles) for o in meshes) < 80000
    world_z = [(o.matrix_world@v.co).z for o in meshes for v in o.data.vertices]
    assert abs(min(world_z)) < .001 and 2.12 < max(world_z) < 2.15
    print(stem, len(meshes),len(arm.data.bones),min(world_z),max(world_z),flush=True)
