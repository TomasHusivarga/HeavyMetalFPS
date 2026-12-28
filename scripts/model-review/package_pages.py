from base64 import b64encode
from hashlib import sha256
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

outputs = Path(__file__).resolve().parents[2] / 'outputs'
site = outputs / 'showcase-pages'
house = outputs / 'browser-demo/House-Lights.html'
files = [site / name for name in ('index.html', 'showcase.js', 'Pit-Razor.glb', 'Black-Mass.glb')]
script = files[1].read_bytes()
for path in files[2:]:
    model = (outputs / (path.stem.lower() + '-hd') / (path.stem + '-web.glb')).read_bytes()
    version = sha256(model).hexdigest()[:12]
    if path.read_bytes() != model or f'{path.name}?v={version}'.encode() not in script:
        raise ValueError(f'Rebuild showcase for {path.name}')
    if path.stem == 'Pit-Razor' and b64encode(model) not in house.read_bytes():
        raise ValueError('Rebuild House Lights for this Pit Razor')

archive = outputs / 'showcase.zip'
with ZipFile(archive, 'w', compression=ZIP_DEFLATED, compresslevel=2) as package:
    package.write(house, 'index.html')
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
