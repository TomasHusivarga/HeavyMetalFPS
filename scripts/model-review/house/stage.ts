import {
  MeshBuilder as B,
  Mesh,
  type Scene,
  Texture,
  Vector3 as V,
  VertexData,
} from '@babylonjs/core'
import { imageURI } from './assets'
import { type Block, elevation, gantry } from './map'
import type { Shop } from './steel'
import type { Surfaces } from './vista'

export function drape(scene: Scene, x: number, cloth: Surfaces['chain']) {
  const paths = Array.from({ length: 81 }, (_, i) => {
    const u = i / 80
    const tear =
      0.22 * Math.sin(i * 31) ** 2 + 0.81 * Math.sin(i * 1.76) ** 14 + 0.43 * Math.cos(i * 0.32)
    return Array.from({ length: 21 }, (_, j) => {
      const v = j / 20
      const fold = 0.17 * Math.sin(24 * u + 2 * v) + 0.08 * Math.sin(51 * u - v)
      return new V(
        x + 3.55 * (u - 0.5) + Math.sign(x) * 0.53 * v * v,
        10.72 - 4.83 * v - tear * v ** 8,
        -8 + fold * Math.min(1, 6 * v) + 0.74 * v * v,
      )
    })
  })
  const mesh = B.CreateRibbon(
    'Tour standard',
    { pathArray: paths, sideOrientation: Mesh.DOUBLESIDE },
    scene,
  )
  const uv = mesh.getVerticesData('uv')
  if (!uv) throw new Error('Missing standard texture coordinates')
  for (let k = 0; k < uv.length / 2; k++) {
    uv[k * 2] = Math.floor((k % (81 * 21)) / 21) / 80
    uv[k * 2 + 1] = 1 - (k % 21) / 20
  }
  mesh.setVerticesData('uv', uv)
  mesh.material = cloth
}
export function stageFront(scene: Scene, shop: Shop, s: Surfaces, arch: string, braced = true) {
  const skin = shop.mat('Cast iron', '#696260')
  const face = new Texture(imageURI(arch), scene)
  face.hasAlpha = true
  skin.diffuseTexture = face
  skin.backFaceCulling = false
  skin.emissiveColor.set(0.06, 0.055, 0.05)
  skin.specularColor.set(0.06, 0.06, 0.06)
  const shell = new Mesh('Proscenium', scene),
    data = new VertexData()
  const positions = [],
    indices = [],
    uv = [],
    normals: number[] = []
  const cols = 96,
    rows = 64
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      const u = i / cols,
        v = j / rows,
        x = (u - 0.5) * 49,
        y = 4 + 25 * v
      const depth = 3.4 * Math.exp(-((x * x) / 108 + (y - 18) ** 2 / 55)) - 0.009 * x * x
      positions.push(x, y, -24 + depth)
      uv.push(u, v)
      const n = j * (cols + 1) + i
      if (i && j) indices.push(n - cols - 2, n - cols - 1, n, n - cols - 2, n, n - 1)
    }
  VertexData.ComputeNormals(positions, indices, normals, { useRightHandedSystem: true })
  data.positions = positions
  data.indices = indices
  data.uvs = uv
  data.normals = normals
  data.applyToMesh(shell)
  shell.material = skin
  if (braced) supports(shop, s)
}
function supports(shop: Shop, s: Surfaces) {
  for (const sign of [-1, 1]) {
    for (const x of [9, 16, 19]) {
      for (const z of [-26, -24]) shop.box(s.steel, x * sign, 5, z, 0.38, 34, 0.38)
      for (let y = -10; y < 22; y += 2) {
        shop.box(s.chain, x * sign, y, -25, 0.21, 2.95, 0.2).rotation.x = (y % 4 ? 1 : -1) * 0.785
      }
    }
    for (let i = 0; i < 9; i++) {
      const y = 18 - i * 1.14,
        z = -21 + Math.sin(i * 0.32) * 0.65
      shop.box(s.steel, sign * 14, y, z, 3.3, 1.1, 1.6)
      shop.box(s.grate, sign * 14, y, z + 0.81, 3.12, 0.97, 0.05)
    }
    shop.box(s.chain, sign * 14, 19, -23, 0.22, 0.28, 5)
    shop.box(s.chain, sign * 14, 19.5, -25, 11, 0.85, 0.85)
    shop.box(s.steel, sign * 9, 3, -22, 2.7, 9, 5)
  }
  shop.box(s.chain, 0, 21, -25, 38, 0.68, 0.74)
}
export function tourPass(shop: Shop, s: Surfaces, root: Mesh) {
  const { box, sign, mat } = shop
  const red = mat('tour laminate', '#c82311', 0.85)
  box(s.caseSkin, 0, -0.17, 0, 1.22, 0.34, 0.74, root)
  box(s.steel, 0, 0.15, -0.34, 1.22, 0.54, 0.08, root)
  box(red, 0, 0.18, 0, 0.42, 0.58, 0.07, root)
  const badge = sign('crew pass', 0, 0.18, 0.04, 0.39, 0.56, (c) => {
    c.fillStyle = '#ffefd2'
    c.lineWidth = 28
    c.strokeStyle = '#ffefd2'
    c.strokeRect(38, 40, 948, 1380)
    c.font = '900 315px Impact,Arial'
    c.textAlign = 'center'
    c.fillText('TOUR', 512, 470, 856)
    c.fillText('CREW', 512, 800, 860)
    for (let i = 0; i < 41; i++) c.fillRect(110 + i * 20, 950, 5 + ((i * 7) % 12), 300)
  })
  badge.parent = root
  const loop = B.CreateTorus('lanyard', { diameter: 0.36, thickness: 0.036 }, root.getScene())
  loop.material = s.chain
  loop.parent = root
  loop.rotation.x = Math.PI / 2
  loop.position.set(0, 0.61, 0)
}
export function ghosts(scene: Scene, shop: Shop, src: string) {
  const mat = shop.mat('Lost audience', '#ffffff')
  const tex = new Texture(imageURI(src), scene)
  tex.hasAlpha = true
  mat.emissiveTexture = tex
  mat.diffuseTexture = tex
  mat.useAlphaFromDiffuseTexture = true
  mat.disableLighting = true
  const echo = B.CreatePlane(
    'Echo',
    { width: 22, height: 7.33, sideOrientation: Mesh.DOUBLESIDE },
    scene,
  )
  echo.position.set(0, 3.57, -6.4)
  echo.material = mat
  mat.alpha = 0
  return (t: number) => {
    mat.alpha = 0.91 * Math.max(0, Math.min(1, (t - 0.55) * 6, (1.55 - t) * 4))
    echo.isVisible = mat.alpha > 0
  }
}
export function wings(shop: Shop, s: Surfaces) {
  const { box, rod, mat } = shop
  const blue = mat('sidelight', '#46cef3', 1.25),
    paint = mat('safety', '#e5a331')
  const { edge, front, back, run } = gantry
  const deckY = (z: number) => elevation({ x: edge, z })
  for (const [a, b] of [
    [back, back + run],
    [back + run, front - run],
    [front - run, front],
  ]) {
    const ya = deckY(a),
      yb = deckY(b),
      dy = yb - ya
    const length = Math.hypot(b - a, dy),
      angle = -Math.atan2(dy, b - a)
    const top = box(
      s.grate,
      13,
      (ya + yb) / 2 - 0.085,
      (a + b) / 2,
      6,
      0.17 * Math.cos(angle),
      length,
    )
    top.rotation.x = angle
    top.position.z -= Math.sin(angle) * 0.085 * Math.cos(angle)
    top.position.y += 0.085 * Math.sin(angle) ** 2
    for (const x of [edge, 16]) {
      for (const h of [0.16, 0.62, 1.08])
        rod(h === 0.16 ? blue : s.chain, new V(x, ya + h, a), new V(x, yb + h, b), 0.047)
      for (let z = a; z < b; z += 2) box(s.chain, x, deckY(z) + 0.54, z, 0.14, 1.12, 0.14)
    }
    for (let z = a + 0.25; z < b; z += 0.5) {
      const h = deckY(z)
      box(s.steel, 13, h / 2 - 0.115, z, 5.98, h + 0.02, 0.5)
      if (dy) box(s.chain, 13, h + 0.004, z, 5.88, 0.028, 0.075).rotation.x = angle
    }
  }
  for (const x of [10, 16]) box(s.chain, x, 0.54, front, 0.14, 1.12, 0.14)
  for (const z of [-6, -2, 2, 6, 10]) {
    const y = deckY(z)
    box(s.steel, 16, y + 2.5, z, 0.24, 5, 0.26)
    box(s.chain, 15.46, y + 5, z, 1.32, 0.19, 0.22)
    rod(s.steel, new V(15, y + 5, z), new V(14.55, y + 4.26, z), 0.34)
    rod(blue, new V(14.55, y + 4.26, z), new V(14.52, y + 4.21, z), 0.27)
  }
  loading(shop, s, paint)
}
function loading(shop: Shop, s: Surfaces, paint: Surfaces['chain']) {
  const { box, mat, rod } = shop
  const amber = mat('sodium', '#ffab3d', 1.55)
  for (const x of [-15.95, -8.4]) {
    box(s.steel, x, 3, -3, 0.34, 6, 0.48)
    box(paint, x, 5.6, -3, 0.44, 0.28, 0.6)
    box(amber, x, 5, -2.74, 0.35, 0.29, 0.12)
  }
  box(s.cargo, -12, 6, -3, 8.5, 0.75, 0.66)
  box(s.steel, -13.1, 5.62, -3, 1.68, 0.7, 0.95)
  for (const x of [-13.4, -12.8]) rod(s.chain, new V(x, 5.5, -3), new V(x, 4.38, -3), 0.038)
  box(paint, -13.1, 4.37, -3, 0.92, 0.46, 0.58)
  for (let z = -9; z < 16; z += 0.56) {
    box(paint, -15.58, 0.018, z, 0.44, 0.036, 0.24).rotation.y = 0.52
  }
  for (const x of [-11.4, -8.48]) box(paint, x, 0.009, 5, 0.07, 0.018, 6.6)
  for (const x of [-9.7, 13])
    for (const z of [13, 14]) {
      for (const sign of [-1, 1])
        box(paint, x + sign * 0.4, 0.014, z, 0.18, 0.028, 1.16).rotation.y = sign * 0.86
    }
}
export function fittings(shop: Shop, s: Surfaces, b: Block) {
  const { x, z, d, h, kind } = b
  const { box, rod } = shop
  if (kind === 'desk') {
    for (let i = -9; i <= 9; i++) {
      const px = x + i * 0.106
      box(s.chain, px, h + 0.01, z + 0.2, 0.06, 0.025, 0.5)
      box(s.bronze, px, h + 0.04, z + 0.23 + 0.14 * Math.sin(i), 0.085, 0.06, 0.08)
      for (let j = 0; j < 3; j++)
        box(j === 1 ? s.bronze : s.steel, px, h + 0.04, z - 0.15 - j * 0.14, 0.072, 0.097, 0.083)
    }
  }
  if (kind === 'freight') {
    for (const sign of [-1, 1]) {
      const front = z + sign * (d / 2 + 0.045)
      for (const dx of [-1.76, -0.38, 0.38, 1.76])
        rod(s.chain, new V(x + dx, 0.1, front), new V(x + dx, h - 0.1, front), 0.058)
      for (const dx of [-1.07, 1.07]) box(s.steel, x + dx, 1, front, 1.5, 0.105, 0.11)
    }
  }
  if (kind === 'case') flightCase(shop, s, b)
}
function flightCase({ box }: Shop, s: Surfaces, { x, z, w, d, h }: Block) {
  for (const sign of [-1, 1]) {
    for (const k of [-1, 1])
      box(s.chain, x + sign * (w / 2 - 0.06), h / 2, z + (k * d) / 2, 0.16, h, 0.13)
    box(s.chain, x, h * 0.76, z + (sign * d) / 2, w, 0.075, 0.09)
    for (const dx of [-w * 0.26, w * 0.26])
      box(s.bronze, x + dx, h * 0.76, z + sign * (d / 2 + 0.05), 0.19, 0.24, 0.1)
  }
}
