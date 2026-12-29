import re
from hashlib import sha256
from json import loads
from pathlib import Path
from struct import unpack_from
from unittest import TestCase, main
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "outputs"


class SurvivalPackage(TestCase):
    def test_six_enemies_reference_one_copy_of_each_shared_finish(self):
        catalog = loads((ROOT / "scripts/model-review/tour/catalog.json").read_text("utf-8"))
        with ZipFile(OUT / "showcase.zip") as archive:
            skins = {name for name in archive.namelist() if name.endswith(".jpg")}
            users = {name: set() for name in skins}
            sources = 0
            packed = sum(archive.getinfo(name).file_size for name in skins)
            for key, spec in catalog.items():
                if not spec["path"].endswith("/stage.glb"):
                    continue
                model = archive.read(f"media/{key}.glb")
                packed += len(model)
                sources += (OUT / spec["path"]).stat().st_size
                size = unpack_from("<I", model, 12)[0]
                images = loads(model[20:20 + size])["images"]
                for image in images:
                    if "uri" in image:
                        name = "media/" + image["uri"]
                        self.assertIn(name, skins)
                        users[name].add(key)
            self.assertEqual(len(skins), 12)
            self.assertTrue(all(len(keys) >= 2 for keys in users.values()))
            self.assertGreater(sources - packed, 8_500_000)

    def test_game_preloads_the_shared_cannon_before_startup(self):
        with ZipFile(OUT / "showcase.zip") as archive:
            shell = archive.read("index.html")
            cannon = archive.read("stage/cannon.glb")
            self.assertEqual(cannon, (OUT / "roadie/jawbreaker.glb").read_bytes())
            url = b"stage/cannon.glb?v=" + sha256(cannon).hexdigest()[:12].encode()
            self.assertIn(b'"cannon":"' + url + b'"', shell)
            hints = re.findall(rb'<link rel="preload" as="fetch" crossorigin href="([^"]+)">', shell)
            self.assertEqual([href for href in hints if b"cannon.glb" in href], [url])
            self.assertLess(shell.index(b'href="' + url), shell.index(b'src="game.js?'))
            legacy = archive.read("House-Lights.html")
            self.assertIn(b'location.replace("./"+location.search+"#house:"+location.hash)', legacy)
            self.assertNotIn(b"cannon.glb", legacy)
            self.assertNotIn(b"cannon.glb", archive.read("Dakka-Showcase.html"))

    def test_combat_skin_is_loaded_once_without_the_showcase_textures(self):
        with ZipFile(OUT / "showcase.zip") as archive:
            play = "stage/model.glb"
            original = "Pit-Razor.glb"
            self.assertIn(play, archive.namelist())
            shell = archive.read("index.html")
            self.assertNotIn(original.encode(), shell)
            self.assertIn(b'as="fetch" crossorigin href="stage/model.glb?v=', shell)
            self.assertIn(b'Pit-Razor.glb?v=', archive.read("showcase.js"))
            self.assertEqual(archive.read(original), (OUT / "pit-razor-hd/Pit-Razor-web.glb").read_bytes())
            self.assertEqual(archive.read(play), (OUT / "pit-razor-hd/Pit-Razor-combat.glb").read_bytes())
            self.assertLess(archive.getinfo(play).file_size, archive.getinfo(original).file_size * .75)

    def test_versioned_runtime_has_an_immediate_loading_screen(self):
        with ZipFile(OUT / "showcase.zip") as archive:
            shell = archive.read("index.html")
            self.assertLess(len(shell), 1024 * 1024, "Keep binary resources outside the opening page")
            self.assertIn(b'id="loading"', shell)
            self.assertLess(shell.index(b'id="loading"'), shell.index(b'src="game.js?'))
            self.assertIn(b"Babylon.js", archive.read("game.js"))
            self.assertNotIn(b"data:model/gltf-binary;base64,", shell)
            for path in archive.namelist():
                if path.endswith(".jpg"):
                    digest = sha256(archive.read(path)).hexdigest()[:20]
                    self.assertEqual(path, f"media/skin-{digest}.jpg")
                elif path == "game.js" or path.startswith(("stage/", "media/")):
                    digest = sha256(archive.read(path)).hexdigest()[:12]
                    self.assertIn(f"{path}?v={digest}".encode(), shell, path)
            urls = re.findall(rb'(?:media|stage)/[\w-]+\.\w+\?v=[0-9a-f]{12}', shell)
            for url in urls:
                self.assertIn(url.split(b"?")[0].decode(), archive.namelist())
            self.assertNotIn(b"stage/roadie.glb", archive.read("game.js"))
            self.assertLess(archive.getinfo("index.html").compress_size, 500_000)

    def test_portable_file_keeps_its_own_models(self):
        game = (OUT / "browser-demo/House-Lights.html").read_bytes()
        self.assertIn(b"data:model/gltf-binary;base64,", game)
        self.assertNotIn(b'src="game.js?', game)
        self.assertNotIn(b"stage/roadie.glb?", game)


if __name__ == "__main__":
    main()
