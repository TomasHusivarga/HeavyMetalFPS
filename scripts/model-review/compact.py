import json
from pathlib import Path
import struct
import subprocess

import sys
boss = '--boss' in sys.argv
stem = 'Black-Mass' if boss else 'Pit-Razor'
folder = 'black-mass-runtime' if boss else 'pit-razor-runtime'

if '--hd' in sys.argv:
    folder = folder.replace('-runtime','-hd')
root = Path(__file__).resolve().parents[2]
out = root/'outputs'/folder
assert Path.cwd() == root and out.resolve().is_relative_to(root)
data = (out/f'{stem}.glb').read_bytes()
size = struct.unpack_from('<I',data,12)[0]
doc = json.loads(data[20:20+size])
source = memoryview(data)[28+size:]
images = {image['bufferView']:image for image in doc['images']}
payload = bytearray()
for i,view in enumerate(doc['bufferViews']):
    start = view.get('byteOffset',0)
    chunk = source[start:start+view['byteLength']]
    if i in images and images[i]['name'] != 'Emission':
        # Keep independent channels at full resolution, including packed surface data.
        chunk = subprocess.run(['ffmpeg','-loglevel','error','-i','pipe:0','-frames:v','1',
                                '-pix_fmt','yuvj444p','-q:v','2','-f','mjpeg','pipe:1'],
                               input=bytes(chunk),stdout=subprocess.PIPE,check=True).stdout
        assert chunk.startswith(b'\xff\xd8')
        images[i]['mimeType'] = 'image/jpeg'
    view['byteOffset'] = len(payload)
    view['byteLength'] = len(chunk)
    payload.extend(chunk)
    payload.extend(bytes(-len(payload)%4))
doc['buffers'][0]['byteLength'] = len(payload)
header = json.dumps(doc,separators=(',',':')).encode()
header += b' '*(-len(header)%4)
length = 28+len(header)+len(payload)
assert length < len(data)
(out/f'{stem}-web.glb').write_bytes(
    struct.pack('<4sIII4s',b'glTF',2,length,len(header),b'JSON')+header+
    struct.pack('<I4s',len(payload),b'BIN\x00')+payload)
print(len(data),length)
