import struct
import sys
import tempfile
import unittest
import zlib
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(PROJECT_ROOT))

from scripts.asset_pipeline.png_rgba_metrics import png_metrics


def png_chunk(chunk_type: bytes, data: bytes) -> bytes:
    checksum = zlib.crc32(chunk_type + data) & 0xFFFFFFFF
    return struct.pack(">I", len(data)) + chunk_type + data + struct.pack(">I", checksum)


def write_indexed_png(path: Path) -> None:
    width = height = 4
    header = struct.pack(">IIBBBBB", width, height, 8, 3, 0, 0, 0)
    palette = bytes((255, 0, 0, 0, 255, 0, 0, 0, 255))
    transparency = bytes((0, 128, 255))
    indices = ((0, 0, 1, 1), (0, 0, 1, 1), (2, 2, 2, 2), (2, 2, 2, 2))
    scanlines = b"".join(b"\x00" + bytes(row) for row in indices)
    payload = b"\x89PNG\r\n\x1a\n"
    payload += png_chunk(b"IHDR", header)
    payload += png_chunk(b"PLTE", palette)
    payload += png_chunk(b"tRNS", transparency)
    payload += png_chunk(b"IDAT", zlib.compress(scanlines))
    payload += png_chunk(b"IEND", b"")
    path.write_bytes(payload)


class PngRgbaMetricsTests(unittest.TestCase):
    def test_indexed_png_transparency_is_decoded_from_palette(self) -> None:
        temp_root = PROJECT_ROOT / ".runtime" / "tmp" / "png-metrics-tests"
        temp_root.mkdir(parents=True, exist_ok=True)
        self.assertTrue(temp_root.resolve().is_relative_to(PROJECT_ROOT))
        with tempfile.TemporaryDirectory(dir=temp_root) as directory:
            path = Path(directory) / "indexed-alpha.png"
            write_indexed_png(path)
            metrics = png_metrics(path, cell_size=2, columns=2, rows=2, padding=0)
        self.assertEqual((metrics["width"], metrics["height"]), (4, 4))
        self.assertEqual(metrics["color_type"], 3)
        self.assertEqual(metrics["transparent_pixel_count"], 4)
        self.assertEqual(metrics["semi_transparent_pixel_count"], 4)
        self.assertEqual(metrics["opaque_pixel_count"], 8)
        self.assertEqual(metrics["nontransparent_pixels_by_cell"], [0, 4, 4, 4])


if __name__ == "__main__":
    unittest.main()
