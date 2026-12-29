import type { Scene } from '@babylonjs/core'
import type { Point } from '../house/map'
import type { Session } from '../house/rules'
import { workshop } from '../house/steel'
import { ironworks } from './castings'
import { altitude, terrain } from './land'
import { altars, barrels, caches } from './venues'

const steel = '#b4afab',
  rubber = '#221d23',
  brass = '#ffb453',
  gold = '#ffb326',
  electric = '#42baff'
const sides = [-1, 1]

export function salvage(scene: Scene) {
  const { mat } = workshop(scene)
  const body = mat('Tour hardware', '#ffffff')
  body.specularColor.set(0.42, 0.37, 0.31)
  body.specularPower = 48
  const lamp = mat('Pilot lights', '#ffffff', 1)
  const shop = ironworks(scene)
  const { box, pipe, ring } = shop
  const flush: (() => void)[] = []

  function batch(name: string, capacity: number) {
    const meshes = shop.finish(name)
    let matrices = new Float32Array(16 * capacity),
      count = 0
    for (const mesh of meshes) {
      mesh.alwaysSelectAsActiveMesh = true
      mesh.thinInstanceSetBuffer('matrix', matrices, 16, false)
      mesh.setEnabled(false)
    }
    flush.push(() => {
      for (const mesh of meshes) {
        if (mesh.isEnabled() !== !!count) mesh.setEnabled(count > 0)
        if (!count) continue
        mesh.thinInstanceCount = count
        mesh.thinInstanceBufferUpdated('matrix')
      }
      count = 0
    })
    return (p: Point, y: number, angle = 0, size = 1, grounded = false) => {
      const i = count++ * 16
      if (i === matrices.length) {
        const expanded = new Float32Array(i * 2)
        expanded.set(matrices)
        matrices = expanded
        for (const mesh of meshes) mesh.thinInstanceSetBuffer('matrix', matrices, 16, false)
      }
      const c = Math.cos(angle) * size,
        s = Math.sin(angle) * size
      const dx = grounded ? altitude(p.x + 0.5, p.z) - altitude(p.x - 0.5, p.z) : 0
      const dz = grounded ? altitude(p.x, p.z + 0.5) - altitude(p.x, p.z - 0.5) : 0
      matrices[i] = c
      matrices[i + 1] = c * dx - s * dz
      matrices[i + 2] = -s
      matrices[i + 5] = size
      matrices[i + 8] = s
      matrices[i + 9] = s * dx + c * dz
      matrices[i + 10] = c
      matrices[i + 12] = p.x
      matrices[i + 13] = y
      matrices[i + 14] = p.z
      matrices[i + 15] = 1
    }
  }

  box(body, 0, 0.62, 0, 2.1, 1.18, 1.24, '#64301d', 1.8)
  box(body, 0, 0.13, 0, 2.18, 0.28, 1.29, rubber)
  box(body, 0, 1.24, 0, 2.23, 0.12, 1.32, brass)
  box(lamp, 0, 0.91, 0, 2.15, 0.087, 1.28, gold)
  for (const side of sides) {
    const x = 0.73 * side
    box(body, x, 0.72, 0, 0.17, 1.25, 1.36, steel)
    box(body, x, 1.34, 0, 0.19, 0.04, 1.4, rubber)
    for (const face of sides) {
      box(body, side * 1.03, 0.68, face * 0.61, 0.17, 1.22, 0.16, brass)
      box(body, x, 0.83, face * 0.71, 0.26, 0.38, 0.09, rubber)
      box(body, x, 0.84, face * 0.765, 0.18, 0.26, 0.052, brass)
      box(lamp, x, 0.84, face * 0.805, 0.115, 0.1, 0.036, gold)
      pipe(body, [x, 0.37, 0.68 * face], [x, 0.37, 0.715 * face], 0.051, 0.051, rubber, 6)
    }
    const z = side * 0.67
    pipe(body, [0, 0.64, z], [0, 0.64, z + side * 0.06], 0.34, 0.31, brass, 8)
    pipe(body, [0, 0.64, z + side * 0.06], [0, 0.64, z + side * 0.09], 0.25, 0.25, rubber, 8)
    pipe(lamp, [0, 0.64, z + side * 0.09], [0, 0.64, z + side * 0.1], 0.17, 0.17, gold, 4)
    box(body, side * 0.26, 1.41, 0, 0.085, 0.24, 0.14, steel)
  }
  box(body, 0, 1.51, 0, 0.6, 0.11, 0.14, rubber)
  const chest = batch('Flight case', caches.length + 12)
  for (const side of sides) {
    pipe(body, [side * 0.77, 1.21, 0], [side * 1.08, 1.57, 0], 0.22, 0.15, brass)
    pipe(lamp, [side * 1.08, 1.57, 0], [side * 1.22, 2.08, 0], 0.149, 0.006, '#ffde64')
  }
  const horns = batch('Elite trophy', 12)
  for (const n of [-1, 0, 1]) {
    const x = n * 0.44
    box(lamp, x, 1.31, 0, 0.17, 0.04, 1.24, '#ffdf67')
    for (const side of sides) box(lamp, x, 0.56, side * 0.645, 0.12, 0.58, 0.04, gold)
  }
  const vault = batch('Vault bullion', altars.length)

  pipe(body, [0, -0.055, 0], [0, 1.62, 0], 0.548, 0.548, '#d12111', 16)
  for (const y of [0.07, 0.41, 1.25, 1.6]) {
    pipe(
      body,
      [0, y - 0.06, 0],
      [0, y + 0.06, 0],
      0.59,
      0.59,
      y < 0.1 || y > 1.5 ? rubber : steel,
      16,
    )
  }
  for (const y of [0.51, 1.15])
    pipe(lamp, [0, y - 0.034, 0], [0, y + 0.034, 0], 0.554, 0.554, '#ff5816', 16, false)
  for (let i = 0; i < 4; i++) {
    shop.at(0, 0, 0, (i * Math.PI) / 2)
    box(body, 0, 0.83, 0.536, 0.42, 0.49, 0.055, rubber)
    for (const side of sides)
      pipe(
        lamp,
        [-0.14 * side, 0.666, 0.58],
        [0.14 * side, 0.997, 0.58],
        0.041,
        0.041,
        '#ffad29',
        5,
      )
  }
  shop.at(0, 0, 0)
  pipe(body, [0.27, 1.62, 0], [0.27, 1.71, 0], 0.102, 0.102, brass)
  const drum = batch('Pyro fuel', barrels.length)

  pipe(body, [0, 0, 0], [0, 0.18, 0], 1.53, 1.46, rubber, 16)
  box(body, 0, 0.77, 0, 2.26, 1.26, 1.02, '#282535')
  box(body, 0, 1.46, 0, 2.36, 0.16, 1.11, steel)
  for (const side of sides) {
    box(body, side * 1.12, 0.8, 0, 0.12, 1.33, 1.09, brass)
    for (const col of sides) {
      const x = col * 0.53
      pipe(body, [x, 0.76, side * 0.51], [x, 0.76, side * 0.58], 0.48, 0.46, steel, 16)
      pipe(body, [x, 0.76, side * 0.59], [x, 0.76, side * 0.57], 0.413, 0.18, rubber, 16)
      pipe(body, [x, 0.76, side * 0.59], [x, 0.76, side * 0.68], 0.18, 0.13, '#685854', 12)
      ring(body, x, 0.76, side * 0.59, 0.37, 0.036, '#56505b')
    }
    for (let i = -4; i <= 4; i++)
      pipe(
        body,
        [i * 0.216, 1.42, side * 0.56],
        [i * 0.216, 1.42, side * 0.615],
        0.055,
        0.046,
        rubber,
      )
  }
  const consoleBase = batch('Backline', altars.length)
  for (const side of sides)
    for (const col of sides) {
      ring(lamp, col * 0.53, 0.76, side * 0.614, 0.43, 0.031, electric)
      pipe(
        lamp,
        [col * 0.53, 0.76, side * 0.68],
        [col * 0.53, 0.76, side * 0.7],
        0.115,
        0.115,
        '#c7ffff',
        12,
      )
    }
  ring(lamp, 0, 0.18, 0, 1.44, 0.05, electric, 24, true)
  const ready = batch('Amp driver lights', altars.length)
  const segments = 40
  for (let i = 0; i < segments; i++) {
    shop.at(0, 0, 0, (i * Math.PI * 2) / segments)
    box(lamp, 0, 0.045, 8, 1.08, 0.04, 0.11, '#406fde')
  }
  shop.at(0, 0, 0)
  const radius = batch('Hold perimeter', altars.length)
  box(lamp, 0, 0.083, 8, 1.08, 0.05, 0.22, '#76fcff')
  box(lamp, 0, 0.202, 1.36, 0.166, 0.057, 0.105, '#76fcff')
  const meter = batch('Charge', segments * altars.length)

  pipe(lamp, [0, -0.25, 0], [0, 0.052, 0], 0.001, 0.16, '#00cbff', 5, false)
  pipe(lamp, [0, 0.052, 0], [0, 0.24, 0], 0.16, 0.001, '#93ffff', 5, false)
  const shard = batch('XP crystal', 150)
  box(body, 0, 0, 0, 0.71, 0.54, 0.39, '#bd1122')
  box(body, 0, 0.31, 0, 0.3, 0.09, 0.11, steel)
  for (const side of sides) {
    box(lamp, 0, 0, side * 0.205, 0.115, 0.39, 0.04, '#fff6d8')
    box(lamp, 0, 0, side * 0.205, 0.39, 0.115, 0.04, '#fff6d8')
    box(lamp, side * 0.32, 0, 0, 0.087, 0.56, 0.41, '#ff2533')
  }
  const kit = batch('Repair pack', 16)
  for (let i = -1; i <= 1; i++) {
    const x = 0.197 * i
    pipe(body, [x, -0.3, 0], [x, 0.12, 0], 0.09, 0.09, brass)
    pipe(lamp, [x, 0.12, 0], [x, 0.31, 0], 0.09, 0.022, '#c8fa57')
    pipe(body, [x, -0.3, 0], [x, -0.24, 0], 0.099, 0.099, steel)
  }
  box(body, 0, -0.07, 0, 0.63, 0.14, 0.208, rubber)
  const rounds = batch('Speed strip', 32)
  pipe(body, [0, 0, -0.074], [0, 0, 0.074], 0.32, 0.32, brass, 12)
  ring(lamp, 0, 0, 0, 0.318, 0.04, gold, 12)
  for (const side of sides)
    pipe(lamp, [0, 0, side * 0.074], [0, 0, side * 0.09], 0.2, 0.2, '#ffdd4c', 4)
  const coin = batch('Scrap token', 16)
  for (const side of sides) {
    box(lamp, side * 0.245, 0.02, 0, 0.16, 0.51, 0.18, '#cf64ff')
    box(body, side * 0.245, 0.31, 0, 0.175, 0.19, 0.19, steel)
    pipe(lamp, [side * 0.245, -0.21, 0], [side * 0.12, -0.36, 0], 0.104, 0.104, '#cf64ff')
  }
  box(lamp, 0, -0.36, 0, 0.28, 0.159, 0.18, '#cf64ff')
  const magnet = batch('Grave magnet', 8)
  const pickups = { med: kit, ammo: rounds, gold: coin, magnet }

  return (g: Session) => {
    const { run: r, player } = g
    body.diffuseTexture ??= scene.getMaterialByName('road cases')?.getActiveTextures()[0] ?? null
    for (const b of r.barrels) if (b.lit) drum(b, terrain(b), 0, 1, true)
    for (const b of r.cases) {
      if (b.opened) continue
      const y = terrain(b),
        yaw = b.zone ? -(b.zone - 1) * Math.PI * 0.5 : 0
      chest(b, y, yaw, 1, true)
      if (b.elite) horns(b, y, yaw, 1, true)
      if (b.hidden) vault(b, y, yaw, 1, true)
    }
    for (const a of r.amps) {
      const y = terrain(a),
        yaw = -(a.zone - 1) * Math.PI * 0.5
      consoleBase(a, y, yaw)
      if (a.done) continue
      ready(a, y, yaw)
      if (a.active || (player.x - a.x) ** 2 + (player.z - a.z) ** 2 < 18 ** 2) radius(a, y)
      for (let i = 0; i < Math.floor(a.charge * segments); i++)
        meter(a, y, yaw + (i * Math.PI * 2) / segments)
    }
    for (const item of r.drops) {
      const yaw = item.age * 2.7
      const y = terrain(item) + 0.08 * Math.sin(item.age * 4.4) + (item.pull ? 0.52 : 0)
      if (item.kind === 'xp') shard(item, y + 0.51, yaw, item.value > 4 ? 1.32 : 1)
      else pickups[item.kind](item, y + 1.31, yaw)
    }
    for (const sync of flush) sync()
  }
}
