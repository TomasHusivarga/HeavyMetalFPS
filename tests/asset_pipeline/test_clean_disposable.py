"""Exercise the cleanup boundary in a disposable repository."""

import os
from pathlib import Path
import subprocess
import tempfile
import time
import unittest
from unittest.mock import patch

from scripts import clean_disposable as cleanup


class CleanupTests(unittest.TestCase):
    """Keep approved work independent of scratch age and size."""

    def setUp(self):
        """Create a fresh Git root with no real game data."""
        cache = cleanup.ROOT / ".runtime"
        cache.mkdir(exist_ok=True)
        temp = tempfile.TemporaryDirectory(dir=cache)
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        subprocess.run(["git", "init", "-q", self.root], check=True)

    def sample(self, relative: str, days: int = 9) -> Path:
        """Write a dated four-byte fixture."""
        path = self.root / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(b"test")
        stamp = time.time() - days * cleanup.DAY
        os.utime(path, (stamp, stamp))
        return path

    def test_expiry(self):
        """Only stale, unprotected files in either bin can expire."""
        keep = [self.sample(name) for name in (
            "outputs/references/front.png", "assets/source.blend", "outputs/concepts/old.png",
            "outputs/disposable/held/.keep", "outputs/disposable/held/job/frame.png",
            ".runtime/disposable/source.blend1", ".runtime/tools/tool.exe")]
        stale = [self.sample("outputs/disposable/a/frame.png"), self.sample(".runtime/disposable/tmp")]
        self.assertEqual(cleanup.clean(self.root, False), (2, 8))
        self.assertTrue(all(path.exists() for path in stale))
        self.assertEqual(cleanup.clean(self.root, True), (2, 8))
        self.assertTrue(all(path.exists() for path in keep))
        self.assertFalse(any(path.exists() for path in stale))
        self.assertEqual(cleanup.clean(self.root, True), (0, 0))

    def test_pressure(self):
        """Pressure clears oldest eligible files without touching fresh work."""
        old = self.sample("outputs/disposable/older", 3)
        recent = self.sample(".runtime/disposable/recent", 2)
        fresh = self.sample("outputs/disposable/fresh", 0)
        with patch.object(cleanup, "SOFT_LIMIT", 8):
            self.assertEqual(cleanup.clean(self.root, True), (1, 4))
        self.assertFalse(old.exists())
        self.assertTrue(recent.exists())
        with patch.object(cleanup, "SOFT_LIMIT", 1):
            cleanup.clean(self.root, True)
        self.assertTrue(fresh.exists())

    def test_tracked(self):
        """Refuse to clean a bin if someone has committed source there."""
        path = self.sample("outputs/disposable/data")
        subprocess.run(["git", "-C", self.root, "add", "-f", "--", path], check=True)
        with self.assertRaises(ValueError):
            cleanup.clean(self.root, True)
        self.assertTrue(path.exists())

    def test_link(self):
        """A redirected bin must never expose other directories to deletion."""
        target = self.sample("protected/art.png")
        link = self.root / "outputs/disposable"
        link.parent.mkdir()
        if os.name == "nt":
            subprocess.run(["powershell.exe", "-NoProfile", "-Command",
                            "New-Item -ItemType Junction -Path outputs/disposable -Target protected | Out-Null"],
                           cwd=self.root, check=True)
            self.addCleanup(link.rmdir)
        else:
            link.symlink_to(target.parent, target_is_directory=True)
        self.assertEqual(cleanup.clean(self.root, True), (0, 0))
        self.assertTrue(target.exists())
