import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from scripts.asset_pipeline.turntable_grid import report, views


class TurntableTests(unittest.TestCase):
    def setUp(self):
        cache = ROOT / ".runtime" / "tmp" / "turntable-tests"
        cache.mkdir(parents=True, exist_ok=True)
        self.assertTrue(cache.resolve().is_relative_to(ROOT))
        self.temp = tempfile.TemporaryDirectory(dir=cache)
        self.addCleanup(self.temp.cleanup)
        self.source = str(Path(self.temp.name) / "design #1-{angle}.png")
        self.candidate = str(Path(self.temp.name) / "draft-{angle}.jpg")
        for pattern in (self.source, self.candidate):
            for degree in range(0, 360, 45):
                Path(pattern.format(angle=degree)).touch()

    def test_orders_pairs_and_escapes_paths(self):
        page = report(self.source, self.candidate)
        self.assertEqual(page.count("<section>"), 8)
        self.assertEqual(page.count("<img "), 16)
        self.assertLess(page.index("design%20%231-45.png"), page.index("draft-45.jpg"))
        self.assertLess(page.index("draft-90.jpg"), page.index("draft-135.jpg"))
        self.assertIn("draft-315.jpg", page)

    def test_incomplete_turn_must_not_silently_repeat_the_front(self):
        Path(self.candidate.format(angle=225)).unlink()
        with self.assertRaises(FileNotFoundError):
            report(self.source, self.candidate)
        with self.assertRaises(ValueError):
            views(self.source.format(angle=0))

    def test_rejects_self_comparison(self):
        with self.assertRaises(ValueError):
            report(self.source, self.source)


if __name__ == "__main__":
    unittest.main()
