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
        public = {
            "index.html", "Dakka-Showcase.html", "showcase.js", "House-Lights.html",
            "Pit-Razor.glb", "Black-Mass.glb", "media/iron-2.glb", "media/riff.mp3",
            "game.js", "stage/model.glb", "stage/roadie.glb", "stage/cannon.glb", "stage/arch.png",
            "stage/canyon.png", "stage/crowd.png", "stage/panels.png", "stage/material.png",
            "stage/riff.mp3", "stage/boots.mp3", "stage/shot.wav", "stage/crash.wav",
            "stage/iron.wav", "stage/roar.wav", "stage/scrape.wav",
        }
        private = {
            "qa/model.glb", "media/design.png", "media/private/file.glb", "source.zip",
            "stage/debug.glb", "stage/concept.png", "stage/boots.wav", "stage/test.js",
            "test.js", "stage/reference.mp3",
        }
        with tempfile.TemporaryDirectory(dir=cache) as folder:
            with ZipFile(Path(folder) / "showcase.zip", "w") as archive:
                for path in public | private:
                    archive.writestr(path, path)
            unpack = step[step.index("unzip showcase.zip"):]
            subprocess.run(
                [bash, "--noprofile", "--norc", "-eu"], cwd=folder, input=unpack, text=True, check=True,
                stdout=subprocess.DEVNULL,
            )
            site = Path(folder) / "site"
            self.assertEqual({p.relative_to(site).as_posix() for p in site.rglob("*") if p.is_file()}, public)


if __name__ == "__main__":
    unittest.main()
