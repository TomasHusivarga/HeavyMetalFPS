import json
import struct
import tempfile
import unittest
from pathlib import Path
from zipfile import ZipFile

from scripts.asset_pipeline.glb_fidelity import report


def glb(mode=4):
    doc = {
        "asset": {"version": "2.0"},
        "accessors": [{"count": 6}, {"count": 12}],
        "meshes": [
            {
                "primitives": [
                    {
                        "attributes": {"POSITION": 0, "TEXCOORD_0": 0},
                        "indices": 1,
                        "mode": mode,
                        "material": 0,
                    }
                ]
            }
        ],
        "nodes": [{"mesh": 0}, {"mesh": 0}],
        "images": [{"uri": "outside.png"}],
        "materials": [
            {"normalTexture": {"index": 0}},
            {"emissiveTexture": {"index": 0}},
        ],
    }
    data = json.dumps(doc).encode()
    data += b" " * (-len(data) % 4)
    return (
        struct.pack("<4sIII4s", b"glTF", 2, 20 + len(data), len(data), b"JSON") + data
    )


class QualityReferenceTests(unittest.TestCase):
    def setUp(self):
        work = tempfile.TemporaryDirectory()
        self.addCleanup(work.cleanup)
        self.root = Path(work.name)
        self.ref = self.root / "example.glb"
        self.ref.write_bytes(glb())

    def test_candidates_never_fill_in_for_references(self):
        with self.assertRaises(ValueError):
            report([], [self.ref])

    def test_indexed_meshes_and_bound_materials_only(self):
        other = self.root / "other.glb"
        other.write_bytes(glb(5))
        stats = report([self.ref], [other])
        a = stats["references"][0]
        self.assertEqual(a["mesh_triangles"], 4)
        self.assertEqual(a["material_bindings"]["normal"], 1)
        self.assertEqual(a["material_bindings"]["emissive"], 0)
        self.assertEqual(a["external_resources"], 1)
        self.assertEqual(stats["candidates"][0]["mesh_triangles"], 10)
        self.assertEqual(len(list(self.root.iterdir())), 2)

    def test_duplicate_models_in_archives_and_across_sets(self):
        archive = self.root / "example.zip"
        with ZipFile(archive, "w") as z:
            z.writestr("source/duplicate.GLB", glb())
            z.writestr("misc/data.txt", "skip")
        result = report([archive, self.ref], [])
        self.assertEqual(len(result["references"]), 1)
        self.assertEqual(result["references"][0]["aliases"], [self.ref.name])
        with self.assertRaises(ValueError):
            report([archive], [self.ref])
        self.assertFalse((self.root / "source").exists())

    def test_reject_incomplete_binary(self):
        self.ref.write_bytes(glb()[:-4])
        with self.assertRaises(ValueError):
            report([self.ref], [])
