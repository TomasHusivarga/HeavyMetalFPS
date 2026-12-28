import base64
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED


root = Path(__file__).resolve().parents[1]
src = root/'demo'
out = root/'outputs/browser-demo'
out.mkdir(parents=True,exist_ok=True)


def uri(path, mime):
    return 'data:'+mime+';base64,'+base64.b64encode(path.read_bytes()).decode('ascii')


sprites = [uri(root/f'outputs/disposable/melee/razor-{i:02d}.png','image/png') for i in range(21)]
foley = root/'outputs/black-mass/motion/foley/source'
sounds = {name:uri(foley/f'{name}.wav','audio/wav') for name in ('shot','iron','roar','crash')
          if (foley/f'{name}.wav').exists()}
html = (src/'index.html').read_text(encoding='utf-8')
html = html.replace('/*MEDIA*/', 'const media = '+json.dumps(dict(sprites=sprites,sounds=sounds))+';')
html = html.replace('/*DUEL*/',(src/'duel.js').read_text(encoding='utf-8'))
page = out/'Pit-Razor.html'
page.write_text(html,encoding='utf-8')
with ZipFile(out/'Pit-Razor.zip','w',ZIP_DEFLATED) as archive:
    archive.write(page,page.name)
