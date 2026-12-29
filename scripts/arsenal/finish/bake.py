import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
SCRATCH = ROOT / ".runtime/disposable/roadie/cast"
sys.path.insert(0, str(HERE))
import plating


def finish(kind):
    mat = bpy.data.materials.new("Stage " + kind)
    mat.use_nodes = True
    tree = mat.node_tree
    bs = tree.nodes.get("Principled BSDF")
    color = tree.nodes.new("ShaderNodeVertexColor")
    color.layer_name = "Wear"
    color.location = (-810, 450)
    if kind == "ember":
        tree.links.new(color.outputs[0], bs.inputs["Base Color"])
        bs.inputs["Emission Color"].default_value = (1, 0.045, 0.003, 1)
        bs.inputs["Emission Strength"].default_value = 1.76
        return mat

    def tex(layer, y):
        image = bpy.data.images.load(str(SCRATCH / f"{kind}-{layer}.jpg"))
        image.colorspace_settings.name = "sRGB" if layer == "albedo" else "Non-Color"
        image.pack()
        node = tree.nodes.new("ShaderNodeTexImage")
        node.image = image
        node.location = (-810, y)
        return node.outputs[0]

    albedo = tree.nodes.new("ShaderNodeMixRGB")
    albedo.blend_type = "MULTIPLY"
    albedo.inputs[0].default_value = 1
    albedo.location = (-380, 410)
    tree.links.new(tex("albedo", 240), albedo.inputs[1])
    tree.links.new(color.outputs[0], albedo.inputs[2])
    tree.links.new(albedo.outputs[0], bs.inputs["Base Color"])
    split = tree.nodes.new("ShaderNodeSeparateColor")
    split.location = (-390, 40)
    tree.links.new(tex("finish", -30), split.inputs[0])
    tree.links.new(split.outputs[1], bs.inputs["Roughness"])
    tree.links.new(split.outputs[2], bs.inputs["Metallic"])
    bump = tree.nodes.new("ShaderNodeNormalMap")
    bump.location = (-385, -240)
    bump.inputs[0].default_value = {"plate": 0.81, "thread": 0.57, "sinew": 0.6, "hide": 0.78}[kind]
    tree.links.new(tex("normal", -312), bump.inputs["Color"])
    tree.links.new(bump.outputs[0], bs.inputs["Normal"])
    return mat


def material(name):
    if name == "Liquid pig iron":
        return "slag"
    if name.startswith("Stage "):
        return name[6:]
    if name in {"Furnace", "Fresh melt", "Banked fire", "Red hot fissure", "Pour", "Iron above red heat"}:
        return "ember"
    if any(t in name.lower() for t in ("ground", "forged", "steel", "iron", "nickel")):
        return "plate"
    if name in {"Leather", "Sash", "Wine winding cloth"}:
        return "thread"
    if any(t in name.lower() for t in ("flayed", "sinew", "muscle", "gullet", "tissue", "clot", "fascia")):
        return "sinew"
    return "hide"


def remove_collinear(mesh):
    if not any(f.area < 1e-8 for f in mesh.polygons):
        return
    work = bmesh.new()
    work.from_mesh(mesh)
    scraps = [
        f for f in work.faces
        if f.calc_area() < 1e-6 * max(e.calc_length() for e in f.edges) ** 2
    ]
    if scraps:
        bmesh.ops.delete(work, geom=scraps, context="FACES")
        work.to_mesh(mesh)
        mesh.update()
    work.free()


def make_tree(objects):
    verts, indices = [], []
    for obj in objects:
        mesh = obj.data
        start = len(verts)
        verts.extend(obj.matrix_world @ v.co for v in mesh.vertices)
        indices.extend(tuple(start + j for j in p.vertices) for p in mesh.polygons)
    return BVHTree.FromPolygons(verts, indices, all_triangles=True)


def directions(n=34):
    for i in range(n):
        y = 2 * (i + 0.5) / n - 1
        radius = math.sqrt(1 - y * y)
        yield Vector((radius * math.cos(i * 2.39996323), radius * math.sin(i * 2.39996323), y))


RAYS = list(directions())


def occlusion(p, norm, bvh, span):
    total = hit = 0.0
    start = p + norm * span * 0.011
    for v in RAYS:
        amount = norm.dot(v)
        if amount <= 0.02:
            continue
        total += amount
        d = bvh.ray_cast(start, v, span)[3]
        if d is not None:
            hit += (1 - d / span) ** 2 * amount
    return 1 - 0.81 * hit / total


def shade(obj, mats, bvh, span, shaped):
    me = obj.data
    slots = [slot.material.name for slot in obj.material_slots]
    if not slots or not me.vertices:
        raise ValueError(obj.name)
    base = me.color_attributes.active_color
    colors = [tuple(c.color) for c in base.data] if base else None
    by_index = base and base.domain == "POINT"
    for old in list(me.color_attributes):
        me.color_attributes.remove(old)
    keep_uv = shaped or "Liquid pig iron" in slots
    source_uv = [item.uv.copy() for item in me.uv_layers.active.data] if keep_uv else []
    for old in list(me.uv_layers):
        me.uv_layers.remove(old)
    uv = me.uv_layers.new(name="Grain")
    layer = me.color_attributes.new(name="Wear", type="BYTE_COLOR", domain="CORNER")
    me.color_attributes.active_color_index = 0
    me.color_attributes.render_color_index = 0
    assert me.color_attributes.active_color.name == layer.name
    w = obj.matrix_world
    xyz = [w @ v.co for v in me.vertices]
    rot = w.to_3x3().inverted().transposed()
    ao = [occlusion(xyz[v.index], (rot @ v.normal).normalized(), bvh, span) for v in me.vertices]
    slots_by_kind = {}
    original_slots = [p.material_index for p in me.polygons]
    me.materials.clear()
    for name in slots:
        kind = material(name)
        if kind not in slots_by_kind:
            slots_by_kind[kind] = len(me.materials)
            me.materials.append(mats[kind])
    for face, old in zip(me.polygons, original_slots):
        original = slots[old]
        kind = material(original)
        face.material_index = slots_by_kind[kind]
        normal = rot @ face.normal
        axis = max(range(3), key=lambda k: abs(normal[k]))
        u, v = [(1, 2), (0, 2), (0, 1)][axis]
        scale = (0.73 if kind == "plate" else 1.17) / max(0.84, span * 2.0)
        for corner in face.loop_indices:
            i = me.loops[corner].vertex_index
            p = xyz[i]
            if shaped and kind in ("hide", "sinew") and original != "Horn":
                uv.data[corner].uv = source_uv[corner]
            else:
                uv.data[corner].uv = p[u] * scale, p[v] * scale
            r, g, b = colors[i if by_index else corner][:3] if colors else (1, 1, 1)
            dark = ao[i]
            if kind == "slag":
                uv.data[corner].uv = source_uv[corner]
                r = g = b = dark = 1
            elif kind == "ember":
                dark = 1
                if original in ("Furnace", "Red hot fissure", "Banked fire"):
                    r, g, b = 1, 0.045, 0.002
            elif kind == "plate":
                dark *= 1.16
            elif kind == "sinew":
                r, g, b = r * 1.37, g * 0.91, b * 0.95
            elif original in ("Tanned hide", "Scabbed hide"):
                r, g, b = r * 1.09, g * 0.97, b * 1.04
            layer.data[corner].color = (min(1, r * dark), min(1, g * dark), min(1, b * dark), 1)
    me.update()


def sculpt(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    out = ROOT / "outputs/arsenal" / name
    original = out / (name + ".glb")
    assert original.resolve().is_relative_to(ROOT / "outputs/arsenal")
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.import_scene.gltf(filepath=str(original), import_pack_images=True)
    bpy.context.view_layer.update()
    mats = {k: finish(k) for k in ("plate", "hide", "thread", "sinew", "ember")}
    if name == "kiln":
        mats["slag"] = bpy.data.materials["Liquid pig iron"]
    harness = plating.Harness()
    fn = getattr(plating, name.replace("-", "_"), None)
    if fn:
        fn(harness)
    harness.build(mats)
    bpy.context.view_layer.update()
    scene = bpy.context.scene
    objs = [o for o in scene.objects if o.type == "MESH"]
    for obj in objs:
        remove_collinear(obj.data)
    bvh = make_tree(objs)
    span = {"jaw-heavy": 0.58, "press": 1.06, "razorwire": 0.24}.get(name, 0.355)
    for obj in objs:
        shade(obj, mats, bvh, span, name == "snare" and obj.name.endswith(" shell"))
    bpy.ops.wm.save_as_mainfile(filepath=str(out / "stage.blend"))
    bpy.ops.export_scene.gltf(
        filepath=str(out / "stage.glb"), export_format="GLB",
        export_normals=True, export_tangents=True, export_animations=False,
        export_cameras=False, export_lights=False, export_vertex_color="ACTIVE",
    )
    print("CAST", name, len(objs), sum(len(obj.data.polygons) for obj in objs), flush=True)


if __name__ == "__main__":
    assert Path.cwd() == ROOT and (SCRATCH.parent / ".keep").exists() and not bpy.data.filepath
    for entry in sys.argv[sys.argv.index("--") + 1:]:
        assert entry in {"snare", "kiln", "jaw-heavy", "reliquary", "press", "razorwire"}
        sculpt(entry)
