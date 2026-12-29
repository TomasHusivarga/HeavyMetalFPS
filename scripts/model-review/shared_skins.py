from collections import Counter
from hashlib import sha256
from json import dumps, loads
from struct import pack, unpack_from

_STAGE_MODELS = {'snare', 'jaw-heavy', 'press', 'reliquary', 'kiln', 'razorwire'}


def _read_stage(raw: bytes):
    if len(raw) < 28 or len(raw) % 4:
        raise ValueError('Invalid stage GLB size')
    magic, version, length, size, kind = unpack_from('<4sIII4s', raw)
    if ((magic, version, length, kind) != (b'glTF', 2, len(raw), b'JSON')
            or size % 4 or size + 28 > length):
        raise ValueError('Invalid stage GLB header')
    doc = loads(raw[20:20 + size])
    binary = memoryview(raw)[28 + size:]
    if unpack_from('<I4s', raw, 20 + size) != (len(binary), b'BIN\0'):
        raise ValueError('Invalid stage BIN chunk')
    buffer, = doc['buffers']
    limit = buffer['byteLength']
    if ('uri' in buffer or not 0 <= len(binary) - limit <= 3 or doc['asset']['version'] != '2.0'
            or set(doc.get('extensionsUsed', [])) - {'KHR_materials_emissive_strength'}):
        raise ValueError('Unsupported stage layout')

    views = []
    for view in doc['bufferViews']:
        start = view.get('byteOffset', 0)
        end = start + view['byteLength']
        if view['buffer'] != 0 or start % 4 or not 0 <= start < end <= limit:
            raise ValueError('Invalid stage buffer view')
        views.append(binary[start:end])

    # These exports use only direct accessor references and separate image views.
    geometry = {item['bufferView'] for item in doc['accessors']}
    if any('sparse' in item for item in doc['accessors']):
        raise ValueError('Unsupported sparse stage accessor')
    images = {}
    for image in doc['images']:
        index = image['bufferView']
        if 'uri' in image or index in geometry or not 0 <= index < len(views):
            raise ValueError('Expected a dedicated embedded image')
        data = bytes(views[index])
        png = image['mimeType'] == 'image/png' and data.startswith(b'\x89PNG\r\n\x1a\n')
        jpeg = (image['mimeType'] == 'image/jpeg' and data.startswith(b'\xff\xd8\xff')
                and data.endswith(b'\xff\xd9'))
        if not (png or jpeg):
            raise ValueError('Invalid stage image format')
        images[index] = data
    if geometry | images.keys() != set(range(len(views))):
        raise ValueError('Unresolved stage buffer views')
    return doc, views, images


def _compact(doc: dict, views: list[memoryview], images: dict[int, bytes],
             shared: dict[bytes, str]) -> bytes:
    binary = bytearray()
    kept = []
    remap = {}
    for index, view in enumerate(doc['bufferViews']):
        if index in images and images[index] in shared:
            continue
        remap[index] = len(kept)
        kept.append({**view, 'byteOffset': len(binary)})
        binary.extend(views[index])
        binary.extend(b'\0' * (-len(binary) % 4))
    for image in doc['images']:
        index = image.pop('bufferView')
        if images[index] in shared:
            image['uri'] = shared[images[index]]
        else:
            image['bufferView'] = remap[index]
    for accessor in doc['accessors']:
        accessor['bufferView'] = remap[accessor['bufferView']]
    doc['bufferViews'] = kept
    doc['buffers'][0]['byteLength'] = len(binary)
    header = dumps(doc, separators=(',', ':'), allow_nan=False).encode()
    header += b' ' * (-len(header) % 4)
    length = 28 + len(header) + len(binary)
    return (pack('<4sIII4s', b'glTF', 2, length, len(header), b'JSON') + header
            + pack('<I4s', len(binary), b'BIN\0') + binary)


def share_skins(models: dict[str, bytes]) -> dict[str, bytes]:
    if models.keys() - _STAGE_MODELS:
        raise ValueError('Expected stage models only')
    try:
        stages = {name: _read_stage(raw) for name, raw in models.items()}
    except (KeyError, TypeError, AttributeError) as error:
        raise ValueError('Invalid stage GLB layout') from error
    owners = Counter(data for _, _, images in stages.values() for data in dict.fromkeys(images.values()))
    shared = {data: f'skin-{sha256(data).hexdigest()[:20]}.jpg'
              for data, count in owners.items() if count > 1 and data.startswith(b'\xff\xd8')}
    files = {name: data for data, name in shared.items()}
    if len(files) != len(shared):
        raise ValueError('Conflicting stage skin filenames')
    models.update({name: _compact(doc, views, images, shared)
                   for name, (doc, views, images) in stages.items()
                   if any(data in shared for data in images.values())})
    return files
