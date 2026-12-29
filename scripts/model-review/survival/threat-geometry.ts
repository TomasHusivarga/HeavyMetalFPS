import { Buffer, Constants, Mesh, type Scene, ShaderMaterial } from '@babylonjs/core'
import type { Point } from '../house/map'
import type { Session } from '../house/rules'
import type { Field } from './field'
import { altitude, extent } from './land'

const vertexSource = `
precision highp float;
attribute vec3 position;
attribute vec4 color;
attribute vec2 uv;
uniform mat4 worldViewProjection;
varying vec4 tint;
varying vec2 radial;
void main(){
 tint=color;
 radial=uv;
 gl_Position=worldViewProjection*vec4(position,1.);
}`
const fragmentSource = `
precision highp float;
varying vec4 tint;
varying vec2 radial;
void main(){
 float r=dot(radial,radial);
 float heat=max(0.,1.-r);
 gl_FragColor=vec4(tint.rgb,tint.a*heat*heat);
}`
const capacity = 2048,
  stride = 9
const indices = new Uint16Array(capacity * 6)
for (let q = 0; q < capacity; q++) {
  const v = q * 4
  indices.set([v, v + 1, v + 2, v, v + 2, v + 3], q * 6)
}
function page(scene: Scene, material: ShaderMaterial, name: string, order: number) {
  const mesh = new Mesh(name, scene)
  mesh.alphaIndex = order
  const data = new Float32Array(capacity * 4 * stride)
  const buffer = new Buffer(scene.getEngine(), data, true, stride)
  mesh.setVerticesBuffer(buffer.createVertexBuffer('position', 0, 3))
  mesh.setVerticesBuffer(buffer.createVertexBuffer('color', 3, 4))
  mesh.setVerticesBuffer(buffer.createVertexBuffer('uv', 7, 2))
  mesh.setIndices(indices)
  mesh.material = material
  mesh.isPickable = false
  mesh.alwaysSelectAsActiveMesh = true
  mesh.freezeWorldMatrix()
  mesh.onDisposeObservable.addOnce(() => buffer.dispose())
  return {
    data,
    sync(count: number) {
      mesh.setEnabled(count > 0)
      if (!count) return
      buffer.updateDirectly(data, 0, count)
      mesh.subMeshes[0].indexCount = (count / 4) * 6
    },
  }
}

export function quadBatch(scene: Scene, name: string, fragmentSource: string, additive: boolean) {
  const material = new ShaderMaterial(
    name,
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ['position', 'color', 'uv'],
      uniforms: ['worldViewProjection'],
      samplers: additive ? [] : ['turbulence'],
      needAlphaBlending: true,
    },
  )
  material.alphaMode = additive ? Constants.ALPHA_ADD : Constants.ALPHA_COMBINE
  material.backFaceCulling = false
  material.disableDepthWrite = true
  const next = () =>
    page(scene, material, additive ? 'Incoming' : name, additive ? Number.MAX_VALUE : -1)
  const pages = [next()]
  let used = 0
  function begin() {
    used = 0
  }
  function end() {
    for (let i = 0; i < pages.length; i++)
      pages[i].sync(Math.max(0, Math.min(capacity * 4, used - i * capacity * 4)))
  }
  function write(
    x: number,
    y: number,
    z: number,
    r: number,
    g: number,
    b: number,
    alpha: number,
    u: number,
    v: number,
  ) {
    const index = Math.floor(used / (capacity * 4))
    if (index === pages.length) pages.push(next())
    const data = pages[index].data
    let k = (used++ % (capacity * 4)) * stride
    data[k++] = x
    data[k++] = y
    data[k++] = z
    data[k++] = r
    data[k++] = g
    data[k++] = b
    data[k++] = alpha
    data[k++] = u
    data[k] = v
  }
  return { begin, end, write, material }
}

export function threatGeometry(scene: Scene) {
  const batch = quadBatch(scene, 'Embers', fragmentSource, true)
  let eyeX = 0,
    eyeY = 0,
    eyeZ = 0,
    rightX = 1,
    rightZ = 0,
    upX = 0,
    upY = 1,
    upZ = 0
  function begin(g: Session) {
    batch.begin()
    source = undefined
    eyeX = g.player.x
    eyeY = g.y
    eyeZ = g.player.z
    rightX = Math.cos(g.yaw)
    rightZ = Math.sin(g.yaw)
    upX = -rightZ * Math.sin(g.pitch)
    upY = Math.cos(g.pitch)
    upZ = rightX * Math.sin(g.pitch)
  }
  function vertex(x: number, y: number, z: number, color: number, alpha: number, u = 0, v = 0) {
    batch.write(
      x,
      y,
      z,
      (color >> 16) / 255,
      ((color >> 8) & 255) / 255,
      (color & 255) / 255,
      alpha,
      u,
      v,
    )
  }
  function glow(x: number, y: number, z: number, r: number, color: number, alpha: number) {
    const distanceSq = (eyeX - x) ** 2 + (eyeY - y) ** 2 + (eyeZ - z) ** 2
    r = Math.min(r, 0.38 * Math.sqrt(distanceSq))
    const ax = rightX * r,
      az = rightZ * r,
      bx = upX * r,
      by = upY * r,
      bz = upZ * r
    vertex(x - ax - bx, y - by, z - az - bz, color, alpha, -1, -1)
    vertex(x + ax - bx, y - by, z + az - bz, color, alpha, 1, -1)
    vertex(x + ax + bx, y + by, z + az + bz, color, alpha, 1, 1)
    vertex(x - ax + bx, y + by, z - az + bz, color, alpha, -1, 1)
  }
  function beam(
    x: number,
    y: number,
    z: number,
    tx: number,
    ty: number,
    tz: number,
    r: number,
    endR: number,
    color: number,
    alpha: number,
    fade = 0,
  ) {
    const dx = tx - x,
      dy = ty - y,
      dz = tz - z
    const a = dy * (eyeZ - z) - dz * (eyeY - y),
      b = dz * (eyeX - x) - dx * (eyeZ - z),
      c = dx * (eyeY - y) - dy * (eyeX - x)
    const scale = 1 / Math.max(0.00001, Math.sqrt(a * a + b * b + c * c))
    const bx = a * scale,
      by = b * scale,
      bz = c * scale
    vertex(x - bx * r, y - by * r, z - bz * r, color, alpha)
    vertex(x + bx * r, y + by * r, z + bz * r, color, alpha)
    vertex(tx + bx * endR, ty + by * endR, tz + bz * endR, color, fade)
    vertex(tx - bx * endR, ty - by * endR, tz - bz * endR, color, fade)
  }
  let cover = new Float32Array(96),
    count = 0
  let source: Point | undefined
  function clip(p: Point, r: number, field: Field) {
    source = p
    count = Math.max(48, Math.ceil(r * 3) * 4)
    if (cover.length < count) cover = new Float32Array(count * 2)
    for (let i = 0; i < count; i++) {
      const a = ((i + 0.5) * Math.PI * 2) / count
      cover[i] = field.trace(p, Math.sin(a), Math.cos(a), r, 0)
    }
  }
  function ring(
    p: Point,
    r: number,
    width: number,
    color: number,
    alpha: number,
    height = 0,
    inner = alpha,
    gap = 0,
  ) {
    const n = Math.max(24, Math.ceil(r * 3) * 4)
    const inside = Math.max(0, r - width)
    let x = p.x,
      z = p.z + r,
      a = p.x,
      b = p.z + inside
    for (let i = 1; i <= n; i++) {
      const angle = (i * 2 * Math.PI) / n,
        s = Math.sin(angle),
        c = Math.cos(angle)
      const nx = p.x + s * r,
        nz = p.z + c * r,
        na = p.x + s * inside,
        nb = p.z + c * inside
      const visible = source !== p || cover[Math.floor(((i - 0.5) * count) / n)] >= r - width * 0.5
      if (visible && (!gap || i % gap) && Math.max(Math.abs(nx), Math.abs(nz)) <= extent) {
        vertex(x, altitude(x, z) + 0.07, z, color, alpha)
        vertex(nx, altitude(nx, nz) + 0.07, nz, color, alpha)
        vertex(na, altitude(na, nb) + 0.07 + height, nb, color, inner)
        vertex(a, altitude(a, b) + 0.07 + height, b, color, inner)
      }
      x = nx
      z = nz
      a = na
      b = nb
    }
  }
  return { begin, end: batch.end, glow, beam, ring, clip }
}
