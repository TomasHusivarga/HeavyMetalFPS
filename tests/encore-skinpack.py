import json
import struct
import sys
from collections import defaultdict
from hashlib import sha256
from pathlib import Path
from unittest import TestCase, main

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts/model-review'))
from shared_skins import share_skins


def decode(raw):
    magic, version, length, size, kind = struct.unpack_from('<4sIII4s', raw)
    if (magic, version, length, kind, size % 4) != (b'glTF', 2, len(raw), b'JSON', 0):
        raise ValueError('Bad GLB header')
    doc = json.loads(raw[20:20 + size])
    binary = memoryview(raw)[28 + size:]
    if struct.unpack_from('<I4s', raw, 20 + size) != (len(binary), b'BIN\0') or len(binary) % 4:
        raise ValueError('Bad binary chunk')
    return doc, binary


def view_bytes(doc, binary, index):
    view = doc['bufferViews'][index]
    start = view.get('byteOffset', 0)
    return binary[start:start + view['byteLength']]


class SharedSkins(TestCase):
    @classmethod
    def setUpClass(cls):
        cls.models = {key: (ROOT / 'outputs/arsenal' / key / 'stage.glb').read_bytes()
                      for key in ('snare', 'jaw-heavy', 'press', 'reliquary', 'kiln', 'razorwire')}

    def test_lossless_pages_payload(self):
        packed = self.models.copy()
        skins = share_skins(packed)
        originals = {key: decode(raw) for key, raw in self.models.items()}
        owners = defaultdict(set)
        for key, (doc, binary) in originals.items():
            for image in doc['images']:
                owners[sha256(view_bytes(doc, binary, image['bufferView'])).hexdigest()].add(key)
        self.assertEqual(sum(len(doc['images']) for doc, _ in originals.values()), 52)
        self.assertEqual(len(owners), 13)
        self.assertEqual(set(skins), {f'skin-{h[:20]}.jpg' for h, keys in owners.items() if len(keys) > 1})
        self.assertEqual(packed.keys(), self.models.keys())
        for key, (source, binary) in originals.items():
            result, payload = decode(packed[key])
            removed = set()
            for image in source['images']:
                original = view_bytes(source, binary, image['bufferView'])
                digest = sha256(original).hexdigest()
                if len(owners[digest]) > 1:
                    image['uri'] = f'skin-{digest[:20]}.jpg'
                    self.assertEqual(skins[image['uri']], original)
                    removed.add(image.pop('bufferView'))
            kept = [i for i in range(len(source['bufferViews'])) if i not in removed]
            cursor = 0
            for new, old in enumerate(kept):
                original = view_bytes(source, binary, old)
                self.assertEqual(view_bytes(result, payload, new), original)
                source['bufferViews'][old]['byteOffset'] = cursor
                cursor += (len(original) + 3) & ~3
            self.assertEqual(len(payload), cursor)
            source['buffers'][0]['byteLength'] = cursor
            source['bufferViews'] = [source['bufferViews'][i] for i in kept]
            for item in source['accessors'] + source['images']:
                if 'bufferView' in item:
                    item['bufferView'] = kept.index(item['bufferView'])
            self.assertEqual(result, source, key)
        before = sum(map(len, self.models.values()))
        after = sum(map(len, packed.values())) + sum(map(len, skins.values()))
        self.assertGreater(before - after, 8_500_000)

    def test_single_model_keeps_all_jpegs_embedded(self):
        models = {'snare': self.models['snare']}
        self.assertEqual(share_skins(models), {})
        self.assertEqual(models['snare'], self.models['snare'])

    def test_unsafe_input_leaves_all_sources_intact(self):
        raw = self.models['kiln']
        for bad in (raw[:-4], raw.replace(b'BIN\0', b'BAD!', 1),
                    raw.replace(b'image/jpeg', b'image/webp', 1),
                    raw.replace(b'"bufferView":6,', b'"bufferView":0,', 1)):
            self.assertNotEqual(bad, raw)
            models = {**self.models, 'kiln': bad}
            before = models.copy()
            with self.assertRaises(ValueError):
                share_skins(models)
            self.assertEqual(models, before)


if __name__ == '__main__':
    main()
