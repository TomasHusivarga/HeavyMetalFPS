import json
from pathlib import Path
import struct
from io import BytesIO

import numpy as np
from PIL import Image


def check(path):
    data = path.read_bytes()
    size = struct.unpack_from('<I',data,12)[0]
    doc = json.loads(data[20:20+size])
    def view(index):
        v = doc['bufferViews'][index]
        start = 28+size+v.get('byteOffset',0)
        return memoryview(data)[start:start+v['byteLength']]
    def read(index,width):
        a = doc['accessors'][index]
        dtype = {5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]
        return np.frombuffer(view(a['bufferView']),dtype,count=a['count']*(1 if a['type']=='SCALAR' else width),
                             offset=a.get('byteOffset',0)).reshape(-1,width)

    primitive = doc['meshes'][0]['primitives'][0]
    indices = read(primitive['indices'],3)
    attrs = primitive['attributes']
    xyz = read(attrs['POSITION'],3)[indices]
    x,y,z = xyz.mean(axis=1).T
    uv = read(attrs['TEXCOORD_0'],2)[indices]
    material = doc['materials'][primitive['material']]['pbrMetallicRoughness']
    tex = doc['textures'][material['baseColorTexture']['index']]
    pixels = np.asarray(Image.open(BytesIO(view(doc['images'][tex['source']]['bufferView']))))
    size = len(pixels)
    area = np.linalg.norm(np.cross(xyz[:,1]-xyz[:,0],xyz[:,2]-xyz[:,0]),axis=1)*.5
    mask = (z>2.55)&(y>2.66)&(abs(x)<.57)&(area>.0002)
    assert mask.sum()>3000
    # Discard interior faces occluded from the low frontal player view.
    view = np.array([0,1.7,4.4])
    points = xyz-view
    candidates = np.flatnonzero(mask)
    centers = points[candidates].mean(1)
    visible = np.ones(len(candidates),dtype=bool)
    proj = points[:,:,:2]/-points[:,:,2:]
    uv_center = centers[:,:2]/-centers[:,2:]
    lo,hi = proj.min(1),proj.max(1)
    possible = np.flatnonzero((hi>=uv_center.min(0)).all(1)&
                              (lo<=uv_center.max(0)).all(1)&(points[:,:,2].max(1)>centers[:,2].min()))
    for face in possible:
        hit = np.flatnonzero(visible & (uv_center>=lo[face]).all(1)&(uv_center<=hi[face]).all(1))
        if not len(hit):
            continue
        a,b,c = proj[face]
        m = np.stack((a-c,b-c))
        if abs(np.linalg.det(m))<1e-14:
            continue
        ab = (uv_center[hit]-c)@np.linalg.inv(m)
        weights = np.column_stack((ab,1-ab.sum(1)))
        depth = 1/(weights@(1/points[face,:,2]))
        visible[hit[(weights.min(1)>=0)&(depth>centers[hit,2]+1e-5)]]=False
    mask[candidates] = visible & (y[candidates]>3.0)
    print('visible',mask.sum())
    assert mask.sum()>100
    u,v = (uv[mask].mean(axis=1)*size).astype(int).T
    holes = (pixels[v,u,:3].max(axis=1)<10).mean()
    coverage = np.abs(np.linalg.det(uv[mask,1:]-uv[mask,:1]))*size*size*.5
    print('Skull',size,'dark fraction',holes,'median texels',np.median(coverage))
    assert holes<.01 and np.median(coverage)>12


if __name__ == '__main__':
    import sys
    check(Path(sys.argv[1]))
