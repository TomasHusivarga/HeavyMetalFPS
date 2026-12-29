from base64 import b64encode
from hashlib import sha256
from json import dumps, loads
from pathlib import Path
from re import fullmatch
from zipfile import ZIP_DEFLATED, ZipFile

from shared_skins import share_skins


def versioned(name, raw):
    return f'{name}?v={sha256(raw).hexdigest()[:12]}'


def standby(path):
    still = path.read_bytes()
    if not still.startswith(b'RIFF') or still[8:12] != b'WEBP':
        raise ValueError(f'Capture a fresh Roadie opening frame for {path.name}')
    return b'data:image/webp;base64,' + b64encode(still)


outputs = Path(__file__).resolve().parents[2] / 'outputs'
site = outputs / 'showcase-pages'
house = outputs / 'browser-demo/House-Lights.html'
files = [site / name for name in ('index.html', 'showcase.js', 'Pit-Razor.glb', 'Black-Mass.glb')]
script = files[1].read_bytes()
entry = house.read_bytes()
for path in files[2:]:
    model = (outputs / (path.stem.lower() + '-hd') / (path.stem + '-web.glb')).read_bytes()
    asset = versioned(path.name, model).encode()
    if path.read_bytes() != model or asset not in script:
        raise ValueError(f'Rebuild showcase for {path.name}')

catalog = loads((outputs.parent / 'scripts/model-review/tour/catalog.json').read_text(encoding='utf-8'))
header = b'window.rack='
prefix, marker, content = entry.partition(header)
embedded, divider, tail = content.partition(b';window.sounds=')
if not marker or not divider:
    raise ValueError('Missing game media bank')
rack = loads(embedded)
if set(rack) != set(catalog):
    raise ValueError('Rebuild for the current media list')
payloads = {}
for key, spec in catalog.items():
    media = (outputs / spec['path']).resolve()
    ext = '.mp3' if 'kind' in spec else '.glb'
    if (not fullmatch('[a-z0-9-]+', key) or media.suffix != ext
            or not media.is_relative_to(outputs / 'arsenal')):
        raise ValueError(f'Invalid media entry: {key}')
    raw = media.read_bytes()
    mime = 'audio/mpeg' if ext == '.mp3' else 'model/gltf-binary'
    if not raw or rack[key] != f'data:{mime};base64,' + b64encode(raw).decode('ascii'):
        raise ValueError(f'Rebuild with the current {key}')
    filename = f'media/{key}{ext}'
    rack[key] = versioned(filename, raw)
    payloads[filename] = raw
actors = {key: payloads[f'media/{key}.glb'] for key, spec in catalog.items()
          if spec['path'].endswith('/stage.glb')}
skins = share_skins(actors)
for key, model in actors.items():
    filename = f'media/{key}.glb'
    rack[key] = versioned(filename, model)
    payloads[filename] = model
for name, data in skins.items():
    payloads['media/' + name] = data
bank, marker, tail = tail.partition(b';window.house=')
embedded, seam, tail = tail.partition(b';</script>')
if not marker or not seam:
    raise ValueError('Missing stage media bank')
stage = loads(embedded)
approved = loads((outputs.parent / 'scripts/model-review/house/media.json').read_text(encoding='utf-8'))
if set(stage) != set(approved):
    raise ValueError('Rebuild for the current stage')
for key, relative in approved.items():
    media = (outputs / relative).resolve()
    if (not fullmatch('[a-z0-9-]+', key) or media.suffix not in {'.png', '.mp3', '.wav', '.glb'}
            or not media.is_relative_to(outputs)):
        raise ValueError(f'Invalid stage media: {key}')
    raw = media.read_bytes()
    if not raw or stage[key] != b64encode(raw).decode('ascii'):
        raise ValueError(f'Rebuild with the current stage asset {key}')
    filename = f'stage/{key}{media.suffix}'
    stage[key] = versioned(filename, raw)
    payloads[filename] = raw

opening, edge, tail = tail.partition(b'<script id="runtime">')
runtime, end, closing = tail.partition(b'</script>')
if not edge or not end or not runtime.startswith(b'/*! Babylon.js'):
    raise ValueError('Missing game runtime')
payloads['game.js'] = runtime
engine = versioned('game.js', runtime).encode()
fallback = (
    b"document.getElementById('load-status').textContent='Download interrupted';"
    b"const retry=document.getElementById('play');retry.disabled=false;"
    b"retry.textContent='Retry';retry.onclick=()=>location.reload()"
)
entry = (prefix + header + dumps(rack, separators=(',', ':')).encode() + divider + bank + marker
         + dumps(stage, separators=(',', ':')).encode() + seam + opening
         + b'<script src="' + engine + b'" onerror="' + fallback + b'">' + end + closing)
preload = (b'<link rel="preload" as="script" href="' + engine + b'">' +
           b''.join(b'<link rel="preload" as="fetch" crossorigin href="' + stage[key].encode() + b'">'
                    for key in ('model', 'cannon')) +
           b''.join(b'<link rel="preload" as="image" href="' + stage[key].encode() + b'">'
                    for key in ('material', 'panels', 'arch', 'canyon')))
entry = entry.replace(b'<title>', preload + b'<title>', 1)
poster = (b'<picture><source media="(min-aspect-ratio: 19/10)" srcset="' +
          standby(outputs / 'roadie/standby-wide.webp') + b'">' +
          b'<img id="standby" alt="" src="' + standby(outputs / 'roadie/standby.webp') +
          b'"></picture>')
entry = entry.replace(b'</canvas>', b'</canvas>' + poster, 1)
archive = outputs / 'showcase.zip'
with ZipFile(archive, 'w', compression=ZIP_DEFLATED, compresslevel=2) as package:
    package.writestr('index.html', entry)
    for name, data in payloads.items():
        package.writestr(name, data)
    package.write(files[0], 'Dakka-Showcase.html')
    for path in files[1:]:
        package.write(path, path.name)
    package.writestr('House-Lights.html', (
        '<!doctype html><title>House Lights</title>'
        '<script>location.replace("./"+location.search+"#house:"+location.hash)</script>'
        '<a href="./">House Lights</a>'
    ))
with ZipFile(archive) as package:
    if package.testzip():
        raise ValueError('Corrupt Pages archive')
print(archive, sha256(archive.read_bytes()).hexdigest())
