from base64 import b64encode
from hashlib import sha256
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

outputs = Path(__file__).resolve().parents[2] / 'outputs'
site = outputs / 'showcase-pages'
house = outputs / 'browser-demo/House-Lights.html'
files = [site / name for name in ('index.html', 'showcase.js', 'Pit-Razor.glb', 'Black-Mass.glb')]
script = files[1].read_bytes()
entry = house.read_bytes()
for path in files[2:]:
    model = (outputs / (path.stem.lower() + '-hd') / (path.stem + '-web.glb')).read_bytes()
    version = sha256(model).hexdigest()[:12]
    asset = f'{path.name}?v={version}'.encode()
    if path.read_bytes() != model or asset not in script:
        raise ValueError(f'Rebuild showcase for {path.name}')
    if path.stem == 'Pit-Razor':
        embedded = b'"model":"' + b64encode(model) + b'"'
        if entry.count(embedded) != 1 or b'Pit-Razor.glb?v=' not in entry:
            raise ValueError('Rebuild House Lights for this Pit Razor')
        entry = entry.replace(embedded, b'"model":"' + asset + b'"')
        preload = b'<link rel="preload" as="fetch" crossorigin href="' + asset + b'">'
        entry = entry.replace(b'<title>', preload + b'<title>', 1)

archive = outputs / 'showcase.zip'
with ZipFile(archive, 'w', compression=ZIP_DEFLATED, compresslevel=2) as package:
    package.writestr('index.html', entry)
    package.write(files[0], 'Dakka-Showcase.html')
    for path in files[1:]:
        package.write(path, path.name)
    package.writestr('House-Lights.html', (
        '<!doctype html><title>House Lights</title>'
        '<script>location.replace("./"+location.search+location.hash)</script>'
        '<a href="./">House Lights</a>'
    ))
with ZipFile(archive) as package:
    if package.testzip():
        raise ValueError('Corrupt Pages archive')
print(archive, sha256(archive.read_bytes()).hexdigest())
