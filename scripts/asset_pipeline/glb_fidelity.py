import argparse
import hashlib
import json
import struct
from pathlib import Path
from zipfile import ZipFile


def header(stream, size):
    preamble = stream.read(20)
    if len(preamble) != 20:
        raise ValueError("Incomplete glTF header")
    magic, version, length, n, kind = struct.unpack("<4sIII4s", preamble)
    if (magic, version, length, kind) != (b"glTF", 2, size, b"JSON") or n > min(
        size - 20, 32 << 20
    ):
        raise ValueError("Expected a complete GLB 2.0 file with a readable JSON chunk")
    data = stream.read(n)
    doc = json.loads(data)
    digest = hashlib.sha256(preamble + data)
    while block := stream.read(1 << 20):
        digest.update(block)
    return doc, digest.hexdigest()


def describe(name, stream, size):
    doc, digest = header(stream, size)
    count = 0
    used = set()
    primitives = []
    for mesh in doc.get("meshes", []):
        for prim in mesh["primitives"]:
            attributes = prim["attributes"]
            elements = doc["accessors"][prim.get("indices", attributes["POSITION"])][
                "count"
            ]
            mode = prim.get("mode", 4)
            count += (
                elements // 3
                if mode == 4
                else max(0, elements - 2)
                if mode in (5, 6)
                else 0
            )
            if "material" in prim:
                used.add(prim["material"])
            primitives.append(attributes)
    maps = {
        "base_color": 0,
        "normal": 0,
        "metallic_roughness": 0,
        "occlusion": 0,
        "emissive": 0,
    }
    for index in used:
        mat = doc["materials"][index]
        pbr = mat.get("pbrMetallicRoughness", {})
        maps["base_color"] += int("baseColorTexture" in pbr)
        maps["normal"] += int("normalTexture" in mat)
        maps["metallic_roughness"] += int("metallicRoughnessTexture" in pbr)
        maps["occlusion"] += int("occlusionTexture" in mat)
        maps["emissive"] += int("emissiveTexture" in mat)
    return {
        "file": name,
        "glb_sha256": digest,
        "bytes": size,
        "mesh_triangles": count,
        "primitives": len(primitives),
        "primitives_with_uv": sum("TEXCOORD_0" in a for a in primitives),
        "primitives_with_tangents": sum("TANGENT" in a for a in primitives),
        "used_materials": len(used),
        "material_bindings": maps,
        "images": len(doc.get("images", [])),
        "external_resources": sum(
            "uri" in entry and not entry["uri"].startswith("data:")
            for key in ("images", "buffers")
            for entry in doc.get(key, [])
        ),
        "skins": len(doc.get("skins", [])),
        "clips": len(doc.get("animations", [])),
    }


def inventory(path):
    if path.suffix.lower() == ".glb":
        with path.open("rb") as stream:
            yield describe(path.name, stream, path.stat().st_size)
        return
    if path.suffix.lower() != ".zip":
        raise ValueError("Pass named GLB or ZIP files")
    with ZipFile(path) as archive:
        members = [i for i in archive.infolist() if i.filename.lower().endswith(".glb")]
        if not members or sum(i.file_size for i in members) > 2 << 30:
            raise ValueError("Expected a ZIP containing up to 2 GiB of GLB data")
        for member in members:
            with archive.open(member) as stream:
                yield describe(
                    f"{path.name}/{member.filename}", stream, member.file_size
                )


def report(references, candidates):
    groups = {"references": [], "candidates": []}
    seen = {}
    for key, items in zip(groups, (references, candidates), strict=True):
        for path in items:
            for model in inventory(path):
                fingerprint = model["glb_sha256"]
                if fingerprint in seen:
                    owner, prior = seen[fingerprint]
                    if owner != key:
                        raise ValueError(
                            "Identical model supplied on both sides of the comparison"
                        )
                    prior.setdefault("aliases", []).append(model["file"])
                else:
                    seen[fingerprint] = key, model
                    groups[key].append(model)
    if not groups["references"]:
        raise ValueError("Supply at least one approved external quality reference")
    return groups


def main():
    parser = argparse.ArgumentParser(
        description="Review GLB mesh and material inventories separately."
    )
    parser.add_argument("--reference", type=Path, action="append", required=True)
    parser.add_argument("--candidate", type=Path, action="append", default=[])
    args = parser.parse_args()
    print(json.dumps(report(args.reference, args.candidate), indent=2))


if __name__ == "__main__":
    main()
