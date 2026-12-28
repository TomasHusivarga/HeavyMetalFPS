import {
  MeshBuilder as B,
  Color3,
  type StandardMaterial as Mat,
  Mesh,
  type Scene,
  Texture,
  Vector3 as V,
  VertexData,
} from '@babylonjs/core'
import type { Shop } from './steel'

export async function landscape(scene: Scene, shop: Shop, canyon: string, atlas: string) {
  const { paint, mat, box, rod } = shop
  const img = new Image()
  img.src = `data:image/png;base64,${atlas}`
  await img.decode()
  function surface(name: string, index: number, tint: string, u = 1, v = 1) {
    const m = mat(name, tint)
    const w = img.width / 2,
      h = img.height / 2
    const tex = paint(name, 640, 640, (c) =>
      c.drawImage(
        img,
        (index % 2) * w + 5,
        Math.floor(index / 2) * h + 5,
        w - 10,
        h - 10,
        0,
        0,
        640,
        640,
      ),
    )
    tex.uScale = u
    tex.vScale = v
    tex.anisotropicFilteringLevel = 8
    tex.wrapU = tex.wrapV = Texture.MIRROR_ADDRESSMODE
    m.diffuseTexture = tex
    m.specularColor.set(0.045, 0.037, 0.03)
    return m
  }
  const dome = B.CreateSphere(
    'Horizon',
    { diameter: 380, segments: 48, sideOrientation: Mesh.BACKSIDE },
    scene,
  )
  const sky = mat('Ash clouds', '#000000')
  sky.disableLighting = true
  sky.emissiveTexture = new Texture(`data:image/png;base64,${canyon}`, scene, false, false)
  dome.material = sky
  dome.applyFog = false
  dome.infiniteDistance = true
  dome.rotation.y = -0.42
  const bone = surface('fossil', 0, '#e1c4a0'),
    ivory = surface('tooth', 0, '#fff6ce'),
    rock = surface('basalt', 0, '#4b3835', 2, 3)
  const deck = surface('road', 2, '#736773', 8, 9),
    steel = surface('road cases', 1, '#716674')
  const bronze = surface('bronze', 3, '#ffb561', 1, 4),
    chain = surface('chains', 1, '#93705b')
  const fire = mat('melt', '#ff4304', 1.45)
  const lava = surface('molten iron', 2, '#ff3707', 8, 9)
  lava.emissiveColor.set(0.95, 0.085, 0.003)
  box(lava, 0, -12, 0, 185, 1, 175)
  function lump(
    m: Mat,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tilt = 0,
  ) {
    const b = B.CreateSphere(
      m.name,
      { diameterX: w, diameterY: h, diameterZ: d, segments: 16 },
      scene,
    )
    const p = b.getVerticesData('position')
    if (p) {
      for (let i = 0; i < p.length; i += 3) {
        const a =
          1 +
          0.048 * Math.sin(p[i] * 2 + p[i + 1]) * Math.cos(p[i + 2] * 2.7) +
          0.035 * Math.cos(p[i + 1] * 5 + p[i + 2])
        for (let j = 0; j < 3; j++) p[i + j] *= a
      }
      b.setVerticesData('position', p)
      const normals = b.getVerticesData('normal')
      const indices = b.getIndices()
      if (normals && indices) {
        VertexData.ComputeNormals(p, indices, normals, {
          useRightHandedSystem: scene.useRightHandedSystem,
        })
        b.setVerticesData('normal', normals)
      }
    }
    b.rotation.z = tilt
    b.position.set(x, y, z)
    b.material = m
    return b
  }
  function fang(m: Mat, base: V, curve: V, end: V, width: number) {
    const path = Array.from({ length: 21 }, (_, i) => {
      const t = i / 20
      return base
        .scale((1 - t) ** 2)
        .add(curve.scale(2 * t * (1 - t)))
        .add(end.scale(t * t))
    })
    const mesh = B.CreateTube(
      'tusk',
      {
        path,
        radiusFunction: (i) => width * (1 - i / 20) ** 0.7 * (1 + 0.035 * Math.sin(i * 2.7)),
        tessellation: 18,
        cap: Mesh.CAP_START,
      },
      scene,
    )
    mesh.material = m
    return mesh
  }
  function jaw(s: number) {
    lump(rock, 25 * s, -1, -17, 13, 39, 19, -s * 0.13)
    lump(bone, 16.8 * s, 12.6, -16, 10, 19, 12, -s * 0.33)
    lump(bone, 8 * s, 14.2, -13, 22, 8, 11, -s * 0.19)
    lump(bone, 9 * s, 17.4, -14, 17, 5, 11, s * 0.26)
    lump(rock, 10 * s, 15.2, -9.6, 6, 3.8, 2.4, s * 0.3)
    fang(bone, new V(12 * s, 14, -14), new V(30 * s, 9, -9), new V(31 * s, 31, -13), 3.7)
    fang(bone, new V(13 * s, 12, -15), new V(22 * s, 12, -5), new V(24 * s, 17, 1), 2.3)
    for (let i = 0; i < 6; i++) {
      const x = (1.15 + i * 2.32) * s,
        y = 12.8 - 0.22 * i,
        z = -8.9 - 0.099 * i * i
      const size = [3.5, 4, 5.5, 9.2, 6.9, 5][i]
      lump(bone, x, y, z, 3.5, 4.2, 3.7, s * 0.18)
      fang(
        ivory,
        new V(x, y - 0.8, z),
        new V(x + s * 0.2, y - size * 0.72, z + 2.35),
        new V(x - s * 1.1, y - size, z + 0.28),
        i === 3 ? 1.38 : 1.04,
      )
    }
  }
  function canyonSide(s: number) {
    for (let j = 0; j < 25; j++) {
      const z = 42 - j * 4.5,
        x = s * (38 + 6 * Math.cos(j * 2.3) + (j % 4))
      const h = 14 + 10 * Math.sin(j * 1.41) + (j % 7)
      lump(rock, x, -9, z, 8 + (j % 6), h * 0.98, 9, s * 0.16)
    }
    for (let i = 0; i < 16; i++) {
      const x = s * (13 + i * 1.45),
        y = 8 + Math.sin(i * 0.65) * 5 + 0.6 * i,
        z = -39 - i * 0.62
      rod(chain, new V(x, -11, z), new V(x, y, z), 0.7)
      for (const h of [y - 1, y - 1.6, 1]) rod(bronze, new V(x, h, z), new V(x, h + 0.22, z), 0.78)
    }
    for (let i = 0; i < 8; i++) {
      const x = s * (11 + i * 3)
      rod(fire, new V(x, -12, -29), new V(x, -2 - (i % 4), -29), 0.3 + (i % 3) * 0.38)
      lump(rock, x, -7, -31, 6, 11, 4)
    }
  }
  for (const s of [-1, 1]) {
    jaw(s)
    canyonSide(s)
  }
  for (let i = 0; i < 24; i++)
    lump(rock, Math.sin(i * 41) * 59, -12, 45 + Math.cos(i) * 8, 13, 19 + (i % 6) * 5, 15)
  const staticParts = scene.meshes.filter(
    (m) =>
      m !== dome &&
      m.material &&
      [rock, bone, ivory, bronze, fire, chain].includes(m.material as Mat),
  )
  for (const m of new Set(staticParts.map((p) => p.material))) {
    const parts = staticParts.filter((p) => p.material === m) as Mesh[]
    if (parts.length > 1) Mesh.MergeMeshes(parts, true, true)
  }
  return { deck, steel, bone, bronze, chain, fire, fang, rock, ivory }
}
export type Surfaces = Awaited<ReturnType<typeof landscape>>
export function bell(scene: Scene, { rod, mat, box }: Shop, { bronze, chain, fire }: Surfaces) {
  const pivot = new Mesh('yoke', scene)
  pivot.position.set(0, 17, -36)
  const profile = [
    [0, 0],
    [3, 0],
    [4, -0.6],
    [4.7, -1.7],
    [5, -3],
    [5.3, -7],
    [6.05, -10],
    [7.8, -12.1],
    [8, -12.75],
    [7.7, -13],
    [7.2, -13],
    [5.2, -10],
    [4.2, -6],
    [3.6, -2],
    [0, -1],
  ]
  const body = B.CreateLathe(
    'Great bell',
    {
      shape: profile.map(([x, y]) => new V(x, y, 0)),
      tessellation: 84,
      sideOrientation: Mesh.DOUBLESIDE,
    },
    scene,
  )
  const vertices = body.getVerticesData('position'),
    uv = body.getVerticesData('uv')
  if (vertices && uv) {
    for (let i = 0; i < uv.length / 2; i++) {
      const y = vertices[3 * i + 1]
      uv[2 * i] = y / 13
      uv[2 * i + 1] = Math.atan2(vertices[i * 3], vertices[i * 3 + 2]) / (Math.PI * 2) + 0.375
    }
    body.setVerticesData('uv', uv)
  }
  body.material = bronze
  body.parent = pivot
  const trim = mat('aged brass', '#976235')
  for (const [y, r] of [
    [-0.6, 4],
    [-1.85, 4.79],
    [-2.2, 4.88],
    [-8.75, 5.8],
    [-9.2, 5.9],
    [-12.56, 8],
    [-12.95, 7.63],
  ]) {
    const ring = B.CreateTorus(
      'casting',
      { diameter: 2 * r, thickness: 0.31, tessellation: 72 },
      scene,
    )
    ring.material = trim
    ring.parent = pivot
    ring.position.y = y
  }
  const split = [
    [0, -2.1, 5],
    [0.4, -3.9, 5.25],
    [-0.35, -4.8, 5.4],
    [0.05, -6.8, 5.52],
    [-0.48, -7.2, 5.56],
    [0.28, -9.35, 6.1],
    [-0.29, -10, 6.23],
    [0.55, -12.25, 8.04],
    [0.15, -13, 7.96],
  ]
  const fissure = B.CreateTube(
    'fracture',
    { path: split.map((p) => V.FromArray(p)), radius: 0.125 },
    scene,
  )
  fissure.material = fire
  fissure.parent = pivot
  const clapper = rod(chain, V.Zero(), new V(0, -14, 0), 0.44)
  clapper.parent = pivot
  const ball = B.CreateSphere('striker', { diameter: 2.1 }, scene)
  ball.position.y = -14
  ball.material = trim
  ball.parent = pivot
  const links: Mesh[] = []
  for (const s of [-1, 1])
    for (const z of [-1, 1]) {
      const end = new V(s * 26, 31, -36 + z * 13)
      const start = pivot.position.add(new V(0, 0.1, 0))
      const dir = end.subtract(start).normalize()
      for (let j = 0; j < 29; j++) {
        const link = B.CreateTorus(
          'link',
          { diameter: 1.45, thickness: 0.33, tessellation: 10 },
          scene,
        )
        links.push(link)
        link.material = chain
        link.position.copyFrom(start.add(dir.scale(j * 1.095)))
        link.lookAt(end)
        link.scaling.z = 1.5
        link.rotate(V.Forward(), ((j % 2) * Math.PI) / 2)
      }
      rod(chain, new V(end.x, -11, end.z), end, 1.3)
      rod(trim, end, end.add(new V(0, 5, 0)), 1.6, 0.01)
    }
  Mesh.MergeMeshes(links, true, true)
  const pool = mat('flow', '#ff6314', 1.8)
  for (const s of [-1, 1]) {
    box(chain, s * 5.25, -0.14, -25, 7.3, 1.44, 2)
    for (let i = 0; i < 7; i++) box(bronze, s * (2.3 + i), -0.18, -24, 0.72, 1.38, 0.96)
    box(chain, s * 8, -6, -25, 1.4, 12, 2)
  }
  const streams = Array.from({ length: 26 }, (_, j) => {
    const x = (j % 2 ? 1 : -1) * (2.25 + j * 0.24)
    const y = -0.38 - Math.cos(j * 2.7) * 0.4
    const fall = rod(pool, new V(x, -12, -23.66), new V(x, y, -23.66), 0.32, 0.2)
    return { fall, y }
  })
  let struck = -1
  return (power: boolean, time: number) => {
    if (!power) struck = -1
    else if (struck < 0) struck = time
    const t = time - struck
    for (const [i, { fall, y }] of streams.entries()) {
      fall.position.y = (y - 12) / 2 + 0.13 * Math.sin(time * 5 + i)
      fall.scaling.x = power ? 1.54 + 0.15 * Math.sin(time * 6 + i) : 0.27
      fall.isVisible = power || i % 4 === 0
    }
    pivot.rotation.z = power
      ? 0.54 * Math.sin(t * 2.3) * Math.exp(-t * 0.12)
      : 0.025 * Math.sin(time)
    fire.emissiveColor.copyFrom(Color3.FromHexString(power ? '#ff8b18' : '#ff4104'))
  }
}
