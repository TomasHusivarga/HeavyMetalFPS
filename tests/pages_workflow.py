import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from zipfile import ZipFile

import yaml

ROOT = Path(__file__).resolve().parents[1]
BASH = Path(os.environ.get("ProgramFiles", "C:/Program Files")) / "Git/bin/bash.exe"


class PagesWorkflow(unittest.TestCase):
    def test_only_runtime_files_reach_pages(self):
        workflow = yaml.safe_load((ROOT / ".github/workflows/showcase.yml").read_text("utf-8"))
        step = workflow["jobs"]["package"]["steps"][0]["run"]
        bash = str(BASH) if os.name == "nt" else "bash"
        subprocess.run([bash, "--noprofile", "--norc", "-n"], input=step, text=True, check=True)
        cache = ROOT / ".runtime" / "tmp" / "pages-check"
        cache.mkdir(parents=True, exist_ok=True)
        self.assertTrue(cache.resolve().is_relative_to(ROOT))
        shared = {
            "index.html", "Dakka-Showcase.html", "showcase.js", "House-Lights.html",
            "Pit-Razor.glb", "Black-Mass.glb",
        }
        public = shared | {
            "media/iron-2.glb", "media/riff.mp3", "media/skin-bfde284851adef091234.jpg",
            "game.js", "stage/model.glb", "stage/roadie.glb", "stage/cannon.glb", "stage/arch.png",
            "stage/canyon.png", "stage/crowd.png", "stage/panels.png", "stage/material.png",
            "stage/riff.mp3", "stage/boots.mp3", "stage/shot.wav", "stage/crash.wav",
            "stage/iron.wav", "stage/roar.wav", "stage/scrape.wav",
        }
        private = {
            "qa/model.glb", "media/design.png", "media/private/file.glb", "source.zip",
            "media/concept.jpg", "media/skin-bfde284851adef09123.jpg", "media/skin-reference.jpg",
            "media/skin-bfde284851adef091234.jpg.js", "media/refs/skin-bfde284851adef091234.jpg",
            "stage/debug.glb", "stage/concept.png", "stage/boots.wav", "stage/test.js",
            "test.js", "stage/reference.mp3",
        }
        unpack = step[step.index("unzip showcase.zip"):]
        for tag, files, missing in [
            ("showcase-ba06fac", shared, ""),
            ("showcase-next", public, ""),
            ("showcase-next", public, "stage/model.glb"),
            ("showcase-next", public, "game.js"),
        ]:
            with self.subTest(tag=tag, missing=missing), tempfile.TemporaryDirectory(dir=cache) as folder:
                with ZipFile(Path(folder) / "showcase.zip", "w") as archive:
                    for path in files | private:
                        if path != missing:
                            archive.writestr(path, path)
                result = subprocess.run(
                    [bash, "--noprofile", "--norc", "-eu"], cwd=folder, input=unpack, text=True,
                    env={**os.environ, "TAG": tag}, capture_output=True, check=False,
                )
                if missing:
                    self.assertNotEqual(result.returncode, 0)
                    self.assertIn(missing, result.stderr)
                else:
                    self.assertEqual(result.returncode, 0, result.stderr)
                    site = Path(folder) / "site"
                    actual = {p.relative_to(site).as_posix() for p in site.rglob("*") if p.is_file()}
                    self.assertEqual(actual, files)


if __name__ == "__main__":
    unittest.main()
