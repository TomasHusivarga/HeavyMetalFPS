import { type DirectionalLight, Matrix, type Scene, TransformNode } from '@babylonjs/core'
import type { Foe } from '../house/rules'
import { workshop } from '../house/steel'
import { ironworks, type Vec } from './castings'
import { hammerGear } from './hammer-gear'
import { railGear } from './rail-gear'
import { cast, champion, pool, type Species } from './roster'
import { forgeFinish } from './trim'

const iron = '#393a42',
  edge = '#898986',
  brass = '#986038',
  soot = '#17141a',
  red = '#751d14'
const sides = [-1, 1]

export function equipment(scene: Scene, lights: DirectionalLight[]) {
  const { mat } = workshop(scene)
  const metal = mat('Forged fittings', '#ffffff')
  const { grain, dents } = forgeFinish(scene)
  metal.diffuseTexture = metal.specularTexture = grain
  metal.bumpTexture = dents
  metal.specularColor.set(0.81, 0.8, 0.78)
  metal.specularPower = 72
  metal.maxSimultaneousLights = 7
  const hot = mat('Inlaid coals', '#ffffff', 1)
  const shop = ironworks(scene)
  const { quad, pipe, cable, finish } = shop
  const updates: (() => void)[] = []
  function batch(label: string, capacity: number) {
    const meshes = finish(label)
    const data = new Float32Array(16 * capacity)
    let count = 0
    for (const mesh of meshes) {
      mesh.alwaysSelectAsActiveMesh = true
      mesh.thinInstanceSetBuffer('matrix', data, 16, false)
      mesh.setEnabled(false)
      if (mesh.material === metal) for (const l of lights) l.includedOnlyMeshes.push(mesh)
      for (const l of scene.lights) if (l.name === 'Stage') l.excludedMeshes.push(mesh)
    }
    updates.push(() => {
      for (const m of meshes) {
        if (m.isEnabled() !== !!count) m.setEnabled(count > 0)
        if (!count) continue
        m.thinInstanceCount = count
        m.thinInstanceBufferUpdated('matrix')
      }
      count = 0
    })
    return (world: Matrix) => world.copyToArray(data, 16 * count++)
  }

  function barrel(a: Vec, b: Vec, n = 10) {
    const at = (t: number): Vec => [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t,
    ]
    return (
      from: number,
      to: number,
      r: number,
      end: number,
      color: string,
      lit = false,
      cap = false,
    ) => pipe(lit ? hot : metal, at(from), at(to), r, end, color, n, cap)
  }
  function blade(path: Vec[], color: string) {
    const sections = path.map(([x, y, r], j) => {
      const a = path[Math.max(0, j - 1)],
        b = path[Math.min(path.length - 1, j + 1)]
      const dx = b[0] - a[0],
        dy = b[1] - a[1],
        s = r / Math.hypot(dx, dy)
      return [
        [x - dy * s, y + dx * s, 0],
        [x, y, r * 0.63],
        [x + dy * s, y - dx * s, 0],
        [x, y, -r * 0.63],
      ] as Vec[]
    })
    for (let j = 1; j < sections.length; j++) {
      const a = sections[j - 1],
        b = sections[j]
      for (let k = 0; k < 4; k++) {
        const next = (k + 1) % 4
        quad(
          metal,
          a[k],
          a[next],
          b[next],
          b[k],
          k === 1 || k === 2 ? color : edge,
          0.04,
          0.08,
          0.71,
        )
      }
    }
  }
  function goldTrident() {
    pipe(metal, [-0.32, 0, 0], [0.32, 0, 0], 0.116, 0.116, soot)
    for (const i of sides) {
      blade(
        [
          [i * 0.08, 0, 0.11],
          [i * 0.31, 0.1, 0.109],
          [i * 0.48, 0.31, 0.069],
          [i * 0.54, 0.55, 0.002],
        ],
        '#bc7929',
      )
      pipe(metal, [i * 0.26, 0.08, -0.103], [i * 0.26, 0.08, 0.103], 0.094, 0.083, brass, 6)
      pipe(hot, [i * 0.26, 0.08, -0.112], [i * 0.26, 0.08, 0.112], 0.044, 0.044, '#ffb11a', 6)
      pipe(hot, [i * 0.29, 0.12, 0.07], [i * 0.499, 0.36, 0.033], 0.027, 0.007, '#ffbd35', 5)
    }
    blade(
      [
        [0, 0, 0.132],
        [0, 0.21, 0.067],
        [0, 0.32, 0.116],
        [0, 0.624, 0.002],
      ],
      '#bc7929',
    )
    pipe(hot, [0, 0.09, 0.075], [0, 0.34, 0.075], 0.022, 0.052, '#ffbd35', 6)
    pipe(hot, [0, 0.34, 0.075], [0, 0.53, 0.024], 0.052, 0.004, '#ffdb54', 6)
    return batch('Gold trident', pool.length)
  }

  function powderCharges() {
    for (const i of sides) {
      const x = i * 0.32
      pipe(metal, [0, 0.09, 0.04], [x, 0.22, 0.02], 0.121, 0.105, iron)
      const can = barrel([x, 0.14, -0.27], [x, 0.26, 0.38], 8)
      can(0, 0.87, 0.146, 0.15, red, false, true)
      for (const t of [0.05, 0.69]) {
        can(t, t + 0.115, 0.169, 0.169, soot, false, true)
        can(t + 0.03, t + 0.065, 0.174, 0.174, brass)
      }
      can(0.87, 0.95, 0.15, 0.111, iron)
      can(0.95, 1, 0.111, 0.075, brass)
      can(0.98, 1.01, 0.081, 0.072, '#ff4911', true, true)
      can(1.005, 1.03, 0.04, 0.034, '#ffcb41', true, true)
      cable(metal, [x, 0.31, -0.15], [i * 0.455, 0.493, -0.217], -0.052, 0.029, soot, 4)
      pipe(hot, [i * 0.455, 0.484, -0.217], [i * 0.47, 0.566, -0.24], 0.045, 0.009, '#ff880b', 6)
      pipe(hot, [x, 0.335, -0.05], [x, 0.378, 0.177], 0.024, 0.023, '#ff3911', 5)
    }
    return batch('Fusewing / powder charges', cast.razorwire.count)
  }

  function barbedWinch() {
    const axle = -0.22
    pipe(metal, [axle, 0.02, -0.25], [axle, 0.02, 0.29], 0.231, 0.231, soot, 12)
    for (const i of sides) {
      const flange = barrel([axle, 0.02, 0.02], [axle, 0.02, 0.02 + i * 0.36], 12)
      flange(0.48, 0.74, 0.297, 0.297, iron, false, true)
      flange(0.74, 0.805, 0.297, 0.265, edge)
      flange(0.805, 0.82, 0.265, 0.196, iron)
      flange(0.82, 0.83, 0.196, 0.163, '#ff4512', true)
      flange(0.83, 0.91, 0.163, 0.104, soot)
      pipe(
        metal,
        [axle, 0.02, 0.02 + i * 0.29],
        [axle, 0.02, 0.02 + i * 0.372],
        0.123,
        0.091,
        brass,
        6,
      )
      for (let j = 0; j < 6; j++) {
        const x = axle + 0.23 * Math.cos((j * Math.PI) / 3),
          y = 0.02 + 0.23 * Math.sin((j * Math.PI) / 3)
        pipe(metal, [x, y, 0.02 + i * 0.283], [x, y, 0.02 + i * 0.316], 0.032, 0.024, brass, 6)
      }
    }
    for (let j = -2; j <= 2; j++) {
      const z = j * 0.061
      pipe(
        metal,
        [axle, 0.02, z - 0.025],
        [axle, 0.02, z + 0.025],
        0.254,
        0.243,
        j === 2 ? red : iron,
        12,
        false,
      )
    }
    blade(
      [
        [-0.31, 0.1, 0.086],
        [-0.523, 0.295, 0.116],
        [-0.606, 0.466, 0.103],
        [-0.58, 0.621, 0.097],
        [-0.466, 0.729, 0.079],
        [-0.324, 0.733, 0.072],
        [-0.228, 0.664, 0.058],
        [-0.202, 0.559, 0.031],
        [-0.24, 0.43, 0.002],
      ],
      iron,
    )
    blade(
      [
        [-0.54, 0.42, 0.054],
        [-0.451, 0.45, 0.04],
        [-0.36, 0.407, 0.003],
      ],
      red,
    )
    cable(metal, [-0.515, 0.3, 0.04], [-0.08, -0.12, 0.06], 0.29, 0.032, soot, 7)
    return batch('Meathook / barbed winch', cast.snare.count)
  }

  function armorPanel(i: number, j: number) {
    const center = i * (0.174 + 0.34 * j)
    function plate(u: number, v: number, d = 0): Vec {
      const x = center + u * 0.166
      const y = -0.49 + Math.abs(x) * 0.52 + v * (1.304 - 0.435 * Math.abs(x))
      return [x * (0.79 + 0.21 * v), y, 1.04 - 0.37 * x * x + 0.105 * Math.sin(Math.PI * v) + d]
    }
    const seam = [-1, -0.82, 0, 0.82, 1],
      depth = [0, 0.042, 0.076, 0.042, 0]
    const bands = [0, 0.054, 0.21, 0.65, 0.926, 1]
    function tint(row: number, column: number) {
      if (row === 1) return brass
      if (row === 5 || column === 1 || column === 4) return edge
      return j === 1 ? '#493435' : iron
    }
    function front(row: number, low: number, high: number) {
      for (let k = 1; k < seam.length; k++) {
        const l = seam[k - 1],
          r = seam[k]
        quad(
          metal,
          plate(l, low, depth[k - 1]),
          plate(r, low, depth[k]),
          plate(r, high, depth[k]),
          plate(l, high, depth[k - 1]),
          tint(row, k),
          0.055,
          (high - low) * 0.45,
          0.65,
        )
      }
    }
    function sidesAndBack(low: number, high: number) {
      quad(
        metal,
        plate(1, low, -0.1),
        plate(-1, low, -0.1),
        plate(-1, high, -0.1),
        plate(1, high, -0.1),
        soot,
        0.112,
        0.13,
      )
      for (const s of sides) {
        const outside = s === 1 ? 0 : -0.1
        const inside = s === 1 ? -0.1 : 0
        quad(
          metal,
          plate(s, low, outside),
          plate(s, low, inside),
          plate(s, high, inside),
          plate(s, high, outside),
          iron,
          0.035,
          0.13,
        )
      }
    }
    function ends() {
      for (const v of [0, 1]) {
        const dir = v ? 1 : -1
        for (let k = 1; k < seam.length; k++) {
          const l = dir * seam[k - 1],
            r = dir * seam[k]
          quad(
            metal,
            plate(l, v, depth[k - 1]),
            plate(r, v, depth[k]),
            plate(r, v, -0.1),
            plate(l, v, -0.1),
            iron,
            0.055,
            0.05,
          )
        }
      }
    }
    function fittings() {
      for (const v of [0.155, 0.848]) {
        pipe(metal, plate(0, v, 0.025), plate(0, v, 0.101), 0.063, 0.052, soot, 8)
        pipe(metal, plate(0, v, 0.1), plate(0, v, 0.126), 0.047, 0.034, brass, 6)
      }
      for (const v of [0.355, 0.492, 0.629]) {
        for (const s of sides) {
          const l = Math.min(0, s),
            r = Math.max(0, s)
          const slot = (t: number, h: number): Vec =>
            plate(0.69 * t, v + 0.041 * t * i + h, 0.093 - 0.026 * Math.abs(t))
          quad(
            metal,
            slot(l, -0.039),
            slot(r, -0.039),
            slot(r, 0.039),
            slot(l, 0.039),
            soot,
            0.05,
            0.03,
          )
          const vent = (t: number, h: number): Vec =>
            plate(0.59 * t, v + 0.035 * t * i + h, 0.101 - 0.024 * Math.abs(t))
          quad(hot, vent(l, -0.014), vent(r, -0.014), vent(r, 0.014), vent(l, 0.014), '#ff5b17')
        }
      }
    }
    for (let row = 1; row < bands.length; row++) {
      front(row, bands[row - 1], bands[row])
      sidesAndBack(bands[row - 1], bands[row])
    }
    ends()
    fittings()
  }

  function slidingCuirass() {
    for (const i of sides) {
      pipe(metal, [i * 0.88, 0.79, 0.24], [i * 0.58, 0.64, 0.92], 0.148, 0.13, iron)
      cable(metal, [i * 0.92, 0.66, 0.26], [i * 0.84, 0.24, 0.89], 0.21, 0.04, soot, 7)
      for (let j = 0; j < 3; j++) {
        armorPanel(i, j)
      }
    }
    return batch('Iron Curtain / sliding cuirass', cast['jaw-heavy'].count)
  }

  function organPipes() {
    for (const i of sides) {
      pipe(metal, [i * 0.27, 0.54, -0.22], [i * 0.85, 1.03, -0.27], 0.108, 0.066, iron)
      cable(metal, [i * 0.34, 0.68, -0.2], [i * 0.916, 1.14, -0.27], 0.254, 0.034, red, 8)
      for (let j = 0; j < 3; j++) {
        const x = i * (0.43 + 0.195 * j),
          y = 1.72 - 0.19 * j
        const tip = x + i * (0.07 + j * 0.048)
        const stem = barrel([x, 0.61 + j * 0.14, -0.26], [tip, y - 0.098, -0.26], 8)
        stem(0, 0.84, 0.092, 0.057, brass, false, true)
        stem(0.16, 0.29, 0.097, 0.097, iron, false, true)
        stem(0.84, 1, 0.057, 0.086, iron)
        stem(0.78, 0.85, 0.071, 0.071, '#8bd832', true, true)
        const bell = barrel([tip, y - 0.102, -0.26], [tip + i * 0.032, y + 0.095, -0.126], 10)
        bell(0, 0.51, 0.079, 0.087, iron)
        bell(0.51, 0.91, 0.087, 0.139, brass)
        bell(0.91, 1, 0.139, 0.135, edge)
        bell(1, 0.972, 0.135, 0.122, brass)
        bell(0.972, 0.936, 0.122, 0.103, '#91e844', true)
        bell(0.936, 0.56, 0.103, 0.064, soot)
        bell(0.57, 0.61, 0.067, 0.067, '#afff51', true, true)
      }
    }
    return batch('Choirmaster / organ pipes', cast.reliquary.count)
  }

  function mortarFan() {
    for (let i = -2; i <= 2; i++) {
      const a: Vec = [i * 0.211, 0.21, -0.03],
        b: Vec = [i * 0.364, 1.24 - 0.17 * Math.abs(i), 0.48]
      const tube = barrel(a, b, 12)
      tube(0, 0.61, 0.111, 0.117, soot)
      tube(0.41, 0.44, 0.118, 0.145, edge)
      tube(0.44, 0.55, 0.145, 0.145, i % 2 ? red : iron)
      tube(0.55, 0.57, 0.145, 0.117, brass)
      tube(0.61, 0.74, 0.117, 0.127, iron)
      tube(0.74, 0.783, 0.127, 0.13, '#ff5314', true)
      tube(0.783, 0.812, 0.13, 0.166, brass)
      tube(0.812, 0.948, 0.166, 0.166, iron)
      tube(0.948, 1, 0.166, 0.148, edge)
      tube(1, 0.978, 0.148, 0.115, iron)
      tube(0.978, 0.816, 0.115, 0.106, soot)
      tube(0.83, 0.845, 0.108, 0.107, '#ff741a', true, true)
      for (const s of sides) {
        pipe(
          metal,
          [a[0] + s * 0.08, 0.37, 0.09],
          [b[0] + s * 0.089, b[1] - 0.16, 0.44],
          0.026,
          0.03,
          brass,
          5,
        )
      }
      cable(metal, [a[0], 0.37, -0.081], [b[0], b[1] - 0.125, 0.262], 0.157, 0.034, red, 6)
    }
    return batch('Scatterback / mortar fan', cast.kiln.count)
  }

  const elite = goldTrident()
  const fuse = powderCharges()
  const hook = barbedWinch()
  const guard = slidingCuirass()
  const choir = organPipes()
  const cluster = mortarFan()
  const hammer = hammerGear(shop, metal, hot, batch)
  const split = railGear(shop, metal, hot, batch)

  function mount(root: TransformNode, id: Species) {
    if (id === 'press' || id === 'razor') return
    function pivot(name: string) {
      const node = root.getDescendants().find((n) => n.name === name)
      if (!(node instanceof TransformNode)) throw new Error(`Missing equipment pivot ${name}`)
      return node
    }
    const [rack, put, crown, x, y, z, size] = (
      {
        razorwire: ['Blind skull', fuse, 'Blind skull', 0, 0.33, 0, 0.63],
        snare: ['Cast shoulder', hook, 'Trap', 0, 0.23, 0.22, 0.86],
        'jaw-heavy': [
          '03 Jawbreaker | Thorax',
          guard,
          '03 Jawbreaker | Thorax',
          0,
          1.92,
          0.1,
          1.42,
        ],
        reliquary: [
          '04 | Warden of the Groove',
          choir,
          '04 | Warden of the Groove',
          0,
          1.16,
          -0.21,
          1.15,
        ],
        kiln: ['Crucible • Trunnion', cluster, 'Breech • Skull', 0, 0.33, 0.23, 1.08],
      } as const
    )[id]
    const gear = id === 'snare' ? hammer(root) : id === 'reliquary' ? split(root) : undefined
    const socket = pivot(rack),
      head = rack === crown ? socket : pivot(crown)
    const offset = Matrix.Scaling(size, size, size).setTranslationFromFloats(x, y, z)
    const lowered = Matrix.Translation(0, -0.63, 0),
      world = Matrix.Identity()
    return (f: Foe) => {
      if (champion(f)) {
        gear?.(f)
        return
      } else if (f.variant !== 'base') {
        const pose = socket.computeWorldMatrix(true)
        if (f.variant === 'guard' && (f.stun || f.recovery)) {
          lowered.multiplyToRef(pose, world)
          put(world)
        } else put(pose)
      }
      if (f.elite) {
        offset.multiplyToRef(head.computeWorldMatrix(true), world)
        elite(world)
      }
    }
  }
  return {
    mount,
    sync() {
      for (const flush of updates) flush()
    },
  }
}
