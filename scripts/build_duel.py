import base64
import json
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from asset_pipeline.png_rgba_metrics import png_metrics

root = Path(__file__).resolve().parents[1]
src = root / 'demo'
fixture = os.getenv('DUEL_FIXTURE') == '1'
out = root / 'outputs' / ('disposable/duel-fixture' if fixture else 'browser-demo')
sprites_dir = root / 'outputs/duel-sprites'
foley = root / 'outputs/black-mass/motion/foley/source'
name = 'Pit-Razor.html'


def uri(data, mime):
    return 'data:' + mime + ';base64,' + base64.b64encode(data).decode('ascii')


def assets():
    if fixture:
        pixel = b'<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><circle cx="16" cy="16" r="12"/></svg>'
        return dict(sprites=[uri(pixel, 'image/svg+xml')] * 21, sounds={})
    sprites = []
    for i in range(21):
        path = sprites_dir / f'razor-{i:02d}.png'
        metrics = png_metrics(path, 320, 1, 1, 0)
        if not metrics['opaque_pixel_count'] or not metrics['transparent_pixel_count']:
            raise ValueError(f'Expected a visible sprite with transparency in {path}')
        sprites.append(uri(path.read_bytes(), 'image/png'))
    sounds = {key: uri((foley / f'{key}.wav').read_bytes(), 'audio/wav')
              for key in ('shot', 'iron', 'roar', 'crash') if (foley / f'{key}.wav').is_file()}
    return dict(sprites=sprites, sounds=sounds)


def package():
    bundle = subprocess.check_output(['node', 'scripts/bundle-duel.mjs'], cwd=root).decode('utf-8')
    template = (src / 'index.html').read_text(encoding='utf-8')
    if template.count('/*MEDIA*/') != 1 or template.count('/*DUEL*/') != 1:
        raise ValueError('Missing or duplicated game entry point')
    html = template.replace('/*MEDIA*/', 'const media = ' + json.dumps(assets()) + ';')
    data = html.replace('/*DUEL*/', bundle).encode('utf-8')
    if len(data) > 6 * 1024 * 1024:
        raise ValueError('Standalone game exceeded 6 MiB')
    with TemporaryDirectory(dir=out) as tmp:
        page = Path(tmp) / name
        page.write_bytes(data)
        archive = page.with_suffix('.zip')
        with ZipFile(archive, 'w') as package:
            package.writestr(ZipInfo(name), data, compress_type=ZIP_DEFLATED)
        with ZipFile(archive) as check:
            if check.namelist() != [name] or check.read(name) != data:
                raise ValueError('Archive differs from the offline build')
        page.replace(out / name)
        archive.replace(out / archive.name)
    print(f'{len(data):,} bytes in {out / name}')


if __name__ == '__main__':
    out.mkdir(parents=True, exist_ok=True)
    if fixture:
        (out / '.keep').touch()
    package()
