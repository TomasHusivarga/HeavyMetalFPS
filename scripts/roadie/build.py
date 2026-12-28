import math
import sys
from pathlib import Path

import bpy
from mathutils import Euler, Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from chassis import body
from forge import Forge, finishes
from standby import standby
from upper import arms, mask, pack, shoulders

OUT = HERE.parents[1] / "outputs" / "roadie"
QA = OUT.parent / "qa" / "roadie"
QA.mkdir(parents=True, exist_ok=True)
OUT.mkdir(exist_ok=True)
pi = math.pi


def weapon(f):
    bpy.ops.import_scene.gltf(
        filepath=str(OUT.parent / "jawbreaker" / "jawbreaker.glb")
    )
    colors = {
        "leather": "hide",
        "chrome": "rim",
        "edge": "steel",
        "dark": "black",
        "fire": "hot",
        "iron": "iron",
        "brass": "brass",
        "red": "red",
    }
    center = Vector((-0.787, -0.239, 1.261))
    f.joint("Grip", center, (-0.787, -0.31, 0.88), "HandR")
    f.bind("Jawbreaker", "Grip")
    rotation = Euler((-1.37, 0, pi)).to_matrix()
    for obj in list(bpy.context.scene.objects):
        if obj.type != "MESH" or obj.name.startswith(("Grasp", "Loader")):
            continue
        coords = [
            center + rotation @ (obj.matrix_world @ v.co) * 1.44
            for v in obj.data.vertices
        ]
        name = obj.data.materials[0].name
        f.mesh(
            colors[name],
            coords,
            [p.vertices[:] for p in obj.data.polygons],
            smooth=False,
        )
    bpy.ops.wm.read_factory_settings(use_empty=True)


def studio(scene):
    scene.world = bpy.data.worlds.new("Loading bay")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (
        0.16,
        0.18,
        0.23,
        1,
    )
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.46

    def area(name, pos, watts, tint, size):
        light = bpy.data.lights.new(name, "AREA")
        light.energy = watts
        light.color = tint
        light.shape = "DISK"
        light.size = size
        obj = bpy.data.objects.new(name, light)
        scene.collection.objects.link(obj)
        obj.location = pos
        obj.rotation_euler = (
            (Vector((0, 0, 1.58)) - obj.location).to_track_quat("-Z", "Y").to_euler()
        )

    area("Loading door", (-3, -4.5, 5.4), 641, (1, 0.84, 0.68), 3.7)
    area("Truss", (3, -1.7, 3.8), 389, (0.69, 0.78, 1), 2.6)
    area("Furnace", (0.9, 3.5, 3.2), 720, (1, 0.33, 0.126), 2.4)
    area("Overhead", (-1, 1, 6), 640, (0.73, 0.89, 1), 2.7)
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, -0.001))
    floor = bpy.context.object
    floor.name = "Studio deck"
    surface = bpy.data.materials.new("QA floor")
    surface.diffuse_color = (0.025, 0.025, 0.034, 1)
    surface.roughness = 0.63
    floor.data.materials.append(surface)
    camera = bpy.data.objects.new("Camera", bpy.data.cameras.new("Portrait"))
    scene.collection.objects.link(camera)
    scene.camera = camera
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 6
    scene.cycles.max_bounces = 3
    scene.cycles.use_denoising = True
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    pose_camera(scene, -0.46)


def pose_camera(scene, t):
    scene.render.resolution_x = 720
    scene.render.resolution_y = 904
    camera = scene.camera
    camera.location = (math.sin(t) * 6.8, -math.cos(t) * 6.8, 1.76)
    camera.data.lens = 72
    camera.rotation_euler = (
        (Vector((0, 0, 1.49)) - camera.location).to_track_quat("-Z", "Y").to_euler()
    )


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    f = Forge()
    body(f)
    mask(f)
    shoulders(f)
    pack(f)
    arms(f)
    weapon(f)
    mats = finishes(OUT / "roadie-atlas.png")
    rig = f.create(mats)
    scene = bpy.context.scene
    scene.name = "Dead Air - Roadie 02A"
    studio(scene)
    standby(scene, rig)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.context.preferences.filepaths.file_preview_type = "NONE"
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            view = area.spaces.active
            view.overlay.show_overlays = False
            view.shading.type = "MATERIAL"
            view.region_3d.view_perspective = "CAMERA"
    bpy.ops.object.select_all(action="DESELECT")
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.context.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "Roadie-02A.blend"))
    for m in mats.values():
        tree = m.node_tree
        bs = tree.nodes.get("Principled BSDF")
        tree.links.new(
            next(n for n in tree.nodes if n.type == "TEX_IMAGE").outputs["Color"],
            bs.inputs["Base Color"],
        )
        for link in list(bs.inputs["Normal"].links):
            tree.links.remove(link)
    for o in rig.children:
        o.select_set(True)
    dest = OUT / "Roadie.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(dest),
        export_format="GLB",
        use_selection=True,
        export_animations=True,
        export_frame_range=True,
        export_armature_object_remove=True,
        export_vertex_color="ACTIVE",
        export_all_vertex_colors=False,
        export_image_format="JPEG",
        export_jpeg_quality=92,
        export_yup=True,
    )
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(dest))
    objects = list(bpy.context.scene.objects)
    arm = next(o for o in objects if o.type == "ARMATURE")
    assert bpy.data.actions, "Missing standby animation"
    assert set(f.joints) == {b.name for b in arm.data.bones}
    zs = []
    triangles = 0
    assert set(f.parts).issubset({o.name for o in objects if o.type == "MESH"})
    for o in objects:
        if o.name not in f.parts:
            continue
        assert o.data.uv_layers and o.data.color_attributes and o.data.materials, o.name
        assert not o.data.validate(verbose=True), o.name
        assert all(
            abs(sum(g.weight for g in v.groups) - 1) < 1e-4 for v in o.data.vertices
        ), o.name
        triangles += len(o.data.polygons)
        zs.extend((o.matrix_world @ v.co).z for v in o.data.vertices)
    print(
        "Round trip",
        len(arm.data.bones),
        "bones",
        triangles,
        "triangles",
        min(zs),
        max(zs),
        "m",
        dest.stat().st_size,
        "bytes",
        flush=True,
    )
    assert abs(max(zs) - 3) < 0.001 and abs(min(zs)) < 0.001


def views():
    bpy.ops.wm.open_mainfile(filepath=str(OUT / "Roadie-02A.blend"))
    scene = bpy.context.scene
    scene.frame_set(0)
    if "--hero" in sys.argv:
        scene.frame_set(53)
        scene.render.filepath = str(QA / "hero.png")
        bpy.ops.render.render(write_still=True)
    if "--beats" in sys.argv:
        pose_camera(scene, -0.23)
        scene.render.resolution_percentage = 59
        for frame in [1, 32, 41, 46, 71, 91, 99, 128]:
            scene.frame_set(frame)
            scene.render.filepath = str(QA / f"standby-{frame}.png")
            bpy.ops.render.render(write_still=True)
    if "--angles" in sys.argv:
        scene.frame_set(0)
        for i in range(8):
            pose_camera(scene, i * pi / 4)
            scene.render.resolution_percentage = 67
            scene.render.filepath = str(QA / f"view-{i}.png")
            bpy.ops.render.render(write_still=True)


if "--preview" not in sys.argv:
    build()
if set(sys.argv).intersection(("--hero", "--angles", "--beats")):
    views()
