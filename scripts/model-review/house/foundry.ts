import { MeshBuilder as B, type Scene, Vector3 as V } from '@babylonjs/core'
import type { Shop } from './steel'
import type { Surfaces } from './vista'

function bridge({ box, rod }: Shop, s: Surfaces) {
  const span = box(s.bridge, 0, -0.52, 25.25, 9.5, 1.04, 11.5)
  span.receiveShadows = true
  for (const x of [-2.375, 0, 2.375]) {
    box(s.steel, x, 0.001, 25.25, 0.04, 0.006, 11.5)
    for (let j = 0; j < 20; j++) {
      const z = 19.78 + 0.573 * j
      for (const side of [-1, 1]) {
        const px = x + 0.118 * side
        rod(s.chain, new V(px, 0, z), new V(px, 0.024, z), 0.045, 0.035)
      }
    }
  }
  for (const z of [19.5, 22.375, 25.25, 28.125]) {
    box(s.steel, 0, 0.002, z, 8.52, 0.012, 0.038)
  }
  for (const side of [-1, 1]) {
    const edge = 3.93 * side
    box(s.steel, edge, 0.035, 25.1, 0.195, 0.079, 11.2)
    for (const z of [20.35, 22.15, 24.3, 26.35, 28.6]) {
      box(s.chain, edge, 0.49, z, 0.13, 1.08, 0.24).rotation.z = -side * 0.22
      box(s.steel, edge, 0.081, z, 0.34, 0.155, 0.38)
      box(s.steel, edge + side * 0.11, 0.96, z, 0.182, 0.129, 0.37)
      for (const y of [0.23, 0.86]) {
        const p = new V(edge - side * (0.115 - y * 0.22), y, z)
        rod(s.chain, p, p.add(new V(-0.11 * side, 0, 0)), 0.053, 0.048)
      }
    }
    for (const y of [0.5, 0.69]) box(s.steel, side * 4.12, y, 25, 0.063, 0.078, 10.4)
  }
}

function girder({ box }: Shop, s: Surfaces, from: V, to: V, r: number) {
  const beam = box(
    s.steel,
    (from.x + to.x) / 2,
    (from.y + to.y) / 2,
    (from.z + to.z) / 2,
    r,
    r,
    V.Distance(from, to),
  )
  beam.lookAt(to)
  return beam
}

function tower(shop: Shop, s: Surfaces, x: number, z: number, top: number) {
  const { box, rod } = shop
  const side = Math.sign(x)
  for (const i of [-1, 1]) {
    for (const j of [-1, 1]) {
      box(s.steel, x + i, (top - 12) / 2, z + j, 0.218, top + 12, 0.218)
    }
    for (let h = -12; h < top; h += 2) {
      const a = h % 4 ? -1 : 1
      girder(shop, s, new V(x - a, h, z + i), new V(x + a, h + 2, z + i), 0.112)
      girder(shop, s, new V(x + i, h, z + a), new V(x + i, h + 2, z - a), 0.112)
    }
  }
  for (let y = -8; y <= top; y += 4) {
    box(s.chain, x, y, z, 2.49, 0.18, 2.49)
    box(s.steel, x, y - 0.16, z, 2.21, 0.17, 2.21)
  }
  for (const h of [4, top - 4]) {
    box(s.chain, x, h, z, 3.8, 0.14, 3.28)
    for (const a of [-1, 1]) {
      for (const b of [-1, 1])
        box(s.steel, x + 1.79 * a, h + 0.53, z + 1.54 * b, 0.092, 1.07, 0.092)
      for (const y of [0.61, 1.07]) {
        box(s.chain, x, h + y, z + 1.54 * a, 3.6, 0.06, 0.073)
        box(s.chain, x + 1.79 * a, h + y, z, 0.068, 0.062, 3.1)
      }
      box(s.fire, x + a * 1.35, h - 0.06, z + 1.623, 0.43, 0.09, 0.062)
    }
  }
  const h = top - 0.4
  box(s.chain, x - side * 1.15, h, z, 5.25, 0.46, 0.54)
  girder(shop, s, new V(x - side, h - 2, z), new V(x - side * 3.1, h, z), 0.16)
  for (const shift of [-0.26, 0.26])
    rod(
      s.steel,
      new V(x - side * 3.25 + shift, h, z),
      new V(x - side * 3.25 + shift, h - 3, z),
      0.044,
    )
  const hook = new V(x - side * 3.25, h - 3, z)
  box(s.winch, hook.x, hook.y, z, 0.92, 0.78, 0.62)
  rod(s.chain, hook.add(new V(0, 0, 0.28)), hook.add(new V(0, 0, 0.42)), 0.251)
  const loop = B.CreateTorus(
    'Grab',
    { diameter: 0.67, thickness: 0.148, tessellation: 18 },
    s.chain.getScene(),
  )
  loop.position.copyFrom(hook).y -= 0.652
  loop.rotation.x = Math.PI / 2
  loop.material = s.chain
}

function conveyor(scene: Scene, shop: Shop, s: Surfaces, side: number) {
  const { box } = shop
  const x = side * 18
  for (const y of [2.4, 8.3]) {
    box(s.steel, x, y, -5, 2.71, 0.31, 22)
    box(s.grate, x, y - 0.478, -5, 2.77, 0.68, 22)
    for (const i of [-1, 1]) {
      const px = x + 1.27 * i
      for (let j = 0; j < 12; j++) {
        box(s.chain, px, y + 0.58, 6 - j * 2, 0.09, 1.08, 0.11)
        if (j % 3 === 0) box(s.fire, px, y - 0.5, 6 - j * 2, 0.12, 0.099, 1.2)
      }
      for (const h of [0.48, 1.07]) box(s.chain, px, y + h, -5, 0.08, 0.08, 22.1)
    }
  }
  for (let cable = 0; cable < 4; cable++) {
    const path = Array.from({ length: 31 }, (_, i) => {
      const u = i / 30
      return new V(
        x + 0.27 * cable,
        12.1 + 5.9 * u - (4.8 + 0.66 * cable) * u * (1 - u),
        5.87 - 21.87 * u,
      )
    })
    const wire = B.CreateTube(
      'Feeder',
      { path, radius: 0.042 + cable * 0.012, tessellation: 7 },
      scene,
    )
    wire.material = s.steel
  }
}

function furnace(scene: Scene, shop: Shop, s: Surfaces, side: number) {
  const { box, rod } = shop
  const z = side > 0 ? -6.5 : 2
  const x = side * 24
  const top = side > 0 ? 7.4 : 5.54
  const base = new V(x, -11.6, z)
  const lip = new V(x, top, z)
  rod(s.steel, base, lip, 3.02, 2.58)
  for (let i = 0; i < 6; i++) {
    const y = top - 0.38 - i * 2.85
    rod(s.chain, new V(x, y, z), new V(x, y + 0.28, z), 2.95 + i * 0.07)
    rod(s.fire, new V(x, y - 0.16, z), new V(x, y - 0.04, z), 2.74 + i * 0.07)
  }
  rod(s.fire, lip, lip.add(new V(0, 0.15, 0)), 2.51)
  for (const dx of [-1.6, 1.6]) box(s.chain, x + dx, top + 1.17, z, 0.59, 3.2, 0.73)
  box(s.chain, x, top + 2.6, z, 4.12, 0.52, 0.73)
  const cast = (dx: number) =>
    Array.from({ length: 28 }, (_, i) => {
      const a = i / 27
      return new V(
        x + dx + 0.075 * Math.cos(a * 18 + dx),
        top + 0.14 - (top + 11.85) * a * a,
        z + 2.45 + 5.4 * a,
      )
    })
  for (const dx of [-0.34, 0, 0.35]) {
    const pour = B.CreateTube(
      'Pour',
      {
        path: cast(dx),
        radiusFunction: (i) => (0.39 - (0.16 * i) / 27) * (1 + 0.115 * Math.sin(i * 1.9 + dx)),
        tessellation: 9,
      },
      scene,
    )
    pour.material = dx ? s.fire : s.hot
  }
}

export function foundry(scene: Scene, shop: Shop, s: Surfaces) {
  bridge(shop, s)
  for (const side of [-1, 1]) {
    tower(shop, s, side * 18, 6, 16)
    tower(shop, s, side * 18, -16, 24)
    conveyor(scene, shop, s, side)
    furnace(scene, shop, s, side)
  }
}
