import json
import struct
import subprocess
import sys
from io import BytesIO
from pathlib import Path
from unittest import TestCase, main

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
HD = ROOT / "outputs/pit-razor-hd"


def read_model(path):
    data = path.read_bytes()
    size = struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20:20 + size])
    binary = memoryview(data)[28 + size:]
    views = []
    for view in doc["bufferViews"]:
        offset = view.pop("byteOffset", 0)
        views.append(binary[offset:offset + view["byteLength"]])
    del doc["buffers"][0]["byteLength"]
    return doc, views


class CombatTextures(TestCase):
    def test_combat_preserves_hd_rig_and_materials(self):
        combat = HD / "Pit-Razor-combat.glb"
        self.assertLess(combat.stat().st_size, 24_000_000)
        source, original = read_model(HD / "Pit-Razor.glb")
        result, packed = read_model(combat)
        edges = {"Normal": 3072, "Surface": 3072, "Color": 4096}
        self.assertCountEqual([image["name"] for image in source["images"]], edges)
        textures = set()
        for image in source["images"]:
            index = image["bufferView"]
            textures.add(index)
            self.assertEqual(image["mimeType"], "image/png")
            image["mimeType"] = "image/jpeg"
            source["bufferViews"][index]["byteLength"] = len(packed[index])
            with Image.open(BytesIO(packed[index])) as picture:
                self.assertEqual(picture.size, (edges[image["name"]],) * 2)
                self.assertEqual(picture.format, "JPEG")
                self.assertEqual(picture.layers, 3)
                # FFmpeg can use equal 1x2 sampling factors for 4:4:4.
                self.assertEqual(len({layer[1:3] for layer in picture.layer}), 1)
                picture.load()
        self.assertEqual(source, result)
        for index, chunk in enumerate(original):
            if index not in textures:
                self.assertEqual(chunk, packed[index], f"buffer view {index}")

    def test_combat_requires_hd_razor(self):
        for flags in ([], ["--boss"], ["--boss", "--hd"]):
            with self.subTest(flags=flags):
                result = subprocess.run(
                    [sys.executable, "-B", ROOT / "scripts/model-review/compact.py", "--combat", *flags],
                    cwd=ROOT / "tests", capture_output=True, text=True, check=False,
                )
                self.assertNotEqual(result.returncode, 0)
                self.assertIn("--combat requires", result.stderr)


if __name__ == "__main__":
    main()
