import { Mesh, MeshBuilder, type Scene, type StandardMaterial, Vector3 as V } from '@babylonjs/core'
import type { Shop } from './steel'
import type { Surfaces } from './vista'

export function breakerHandle(
  scene: Scene,
  { box, rod, mat }: Shop,
  s: Surfaces,
  live: StandardMaterial,
) {
  const enamel = mat('Red enamel', '#f7411a', 0.67)
  const base = new V(0, 1.316, -2.36)
  box(s.chain, 0, 1.235, -2.445, 0.89, 0.83, 0.183)
  box(s.steel, 0, 1.235, -2.363, 0.68, 0.73, 0.079)
  for (const side of [-1, 1]) {
    const x = 0.184 * side
    box(s.bronze, x, 1.223, -2.294, 0.047, 0.641, 0.084)
    for (const y of [0.955, 1.487]) rod(s.steel, new V(x, y, -2.28), new V(x, y, -2.228), 0.035)
    for (const z of [-3.34, -2.66]) box(s.bronze, 0.687 * side, 1.744, z, 0.174, 0.075, 0.205)
  }
  const pin = new V(0.343, 0, 0)
  rod(s.chain, base.subtract(pin), base.add(pin), 0.112)
  const pivot = new Mesh('Breaker pivot', scene)
  pivot.position.copyFrom(base)
  const handle = rod(enamel, new V(-0.44, 0.489, 0), new V(0.44, 0.489, 0), 0.083)
  handle.parent = pivot
  for (const sign of [-1, 1]) {
    const x = 0.14 * sign
    box(s.bronze, x, 0.236, 0, 0.065, 0.492, 0.078, pivot)
    box(s.chain, x, 0.27, 0.039, 0.037, 0.288, 0.017, pivot)
    for (const a of [0.18, 0.421]) {
      rod(
        s.steel,
        new V(sign * (a - 0.021), 0.489, 0),
        new V(sign * (a + 0.021), 0.489, 0),
        0.089,
      ).parent = pivot
    }
  }
  let start = -1
  return (power: boolean, time: number) => {
    if (!power) start = -1
    else if (start < 0) start = time
    const t = power ? Math.min(1, (time - start) * 4.3) : 0
    pivot.rotation.x = 0.417 + 1.887 * t * t * (3 - 2 * t) + 0.18 * Math.sin(t ** 3 * Math.PI)
    handle.material = power ? live : enamel
    return t
  }
}

export function suppliesCase(
  scene: Scene,
  shop: Shop,
  s: Surfaces,
  root: Mesh,
  medical: boolean,
  mark: StandardMaterial,
) {
  const { box, rod } = shop
  const start = scene.meshes.length
  if (medical) traumaBag(scene, shop, s, mark)
  else cartridgeCase(shop, s, mark)
  for (const side of [-1, 1]) {
    const x = side * 0.352
    for (const face of [-1, 1]) {
      box(s.chain, x, 0, face * 0.336, 0.076, 0.586, 0.04)
      box(s.bronze, x, 0.068, face * 0.369, 0.117, 0.13, 0.034)
      box(s.steel, x, 0.068, face * 0.394, 0.069, 0.081, 0.017)
    }
    box(s.chain, x, 0.298, 0, 0.076, 0.084, 0.646)
    box(s.chain, x, -0.306, 0, 0.076, 0.068, 0.646)
    for (const z of [-0.131, 0.131]) {
      const a = new V(side * 0.469, 0.099, z)
      rod(s.bronze, a, a.add(new V(side * 0.087, 0, 0)), 0.033)
    }
    rod(s.chain, new V(side * 0.55, 0.099, -0.145), new V(side * 0.55, 0.099, 0.145), 0.032)
  }
  const parts = scene.meshes.slice(start) as Mesh[]
  for (const metal of new Set(parts.map((m) => m.material))) {
    const same = parts.filter((m) => m.material === metal)
    const part = same.length === 1 ? same[0] : Mesh.MergeMeshes(same, true, true)
    if (part) part.parent = root
  }
}

function traumaBag(scene: Scene, { box }: Shop, s: Surfaces, mark: StandardMaterial) {
  const paths = Array.from({ length: 6 }, (_, j) => {
    const top = j === 0 || j === 5
    const z = [-0.33, -0.322, -0.26, 0.26, 0.322, 0.33][j]
    return Array.from({ length: 33 }, (_, i) => {
      const a = (2 * Math.PI * i) / 32
      const round = (v: number) => Math.sign(v) * Math.abs(v) ** 0.36
      return new V(
        round(Math.sin(a)) * (top ? 0.424 : 0.522),
        round(Math.cos(a)) * (top ? 0.234 : 0.338),
        z,
      )
    })
  })
  const bag = MeshBuilder.CreateRibbon(
    'Medic bag',
    { pathArray: paths, sideOrientation: Mesh.DOUBLESIDE },
    scene,
  )
  bag.material = s.caseSkin
  box(s.caseSkin, 0, 0, 0, 0.845, 0.466, 0.662)
  for (const sign of [-1, 1]) {
    box(mark, 0, 0, sign * 0.339, 0.437, 0.124, 0.021)
    box(mark, 0, 0, sign * 0.34, 0.124, 0.444, 0.021)
  }
  box(mark, 0, 0.342, 0, 0.445, 0.012, 0.123)
  box(mark, 0, 0.343, 0, 0.123, 0.012, 0.415)
}

function cartridgeCase({ box, rod }: Shop, s: Surfaces, mark: StandardMaterial) {
  box(s.steel, 0, 0, 0, 1, 0.62, 0.667)
  for (const y of [-0.279, 0.207, 0.307]) box(s.chain, 0, y, 0, 1.024, 0.055, 0.694)
  for (const face of [-1, 1]) {
    const z = face * 0.373
    box(s.steel, 0, 0, face * 0.347, 0.558, 0.462, 0.056)
    for (const n of [-1, 0, 1]) {
      const x = n * 0.169
      const p = (y: number) => new V(x, y, z)
      rod(s.bronze, p(-0.214), p(0.102), 0.057)
      rod(mark, p(0.089), p(0.17), 0.053, 0.035)
      rod(mark, p(0.17), p(0.22), 0.035, 0.004)
      rod(s.bronze, p(-0.232), p(-0.197), 0.061)
      rod(s.chain, p(-0.152), p(-0.096), 0.062)
      if (face === 1) box(mark, x, 0.343, 0, 0.089, 0.014, 0.29)
    }
  }
}
