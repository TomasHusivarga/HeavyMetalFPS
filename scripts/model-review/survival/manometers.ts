import { Matrix, type Scene } from '@babylonjs/core'
import type { Session } from '../house/rules'
import { type Ironworks, ironworks, type Vec } from './castings.ts'
import type { Finishes } from './forges'
import { districts, terrain } from './land.ts'
import { motionPreference } from './motion.ts'
import { buildings, gates } from './venues.ts'

const height = 2.36
const sweep = 0.75 * Math.PI
export const banks = [-6.7, 6.7]
export const pumpCenters = (x: number) => [x - 1.32, x + 1.32]
const centers = banks.flatMap(pumpCenters)
// Clean patches of the pale finish, accounting for its world-space offset.
const enamel = [
  [0.495, 0.49],
  [0.78, 0.226],
  [0.198, 1.68],
  [0.116, 2.755],
]

export function dial(k: Ironworks, s: Finishes, x: number, z: number) {
  const [u0, v0] = enamel[centers.indexOf(x)]
  const uv = (t: number): [number, number] => [
    u0 + 0.28 * Math.sin(t),
    v0 + 0.02 * Math.cos(t) - 0.082 * Math.sin(t),
  ]
  const point = (a: number, radius: number, depth: number): Vec => [
    x + Math.sin(a) * radius,
    height + Math.cos(a) * radius,
    z + depth,
  ]
  const step = Math.PI / 12
  for (let i = 0; i < 24; i++) {
    const a = i * step,
      b = a + step
    const u = i / 12
    const bevel = (
      m: Finishes['steel'],
      r: number,
      d: number,
      end: number,
      front: number,
      tint: string,
    ) =>
      k.quad(
        m,
        point(b, r, d),
        point(a, r, d),
        point(a, end, front),
        point(b, end, front),
        tint,
        1,
        1,
        0.83,
        [
          [u + 1 / 12, r],
          [u, r],
          [u, end],
          [u + 1 / 12, end],
        ],
      )
    bevel(s.chain, 1.06, 0.74, 1.02, 0.85, '#ac9682')
    bevel(s.bronze, 1.02, 0.85, 0.97, 0.89, '#ffefbf')
    bevel(s.bronze, 0.97, 0.89, 0.88, 0.89, '#e8b682')
    bevel(s.coal, 0.88, 0.89, 0.82, 0.81, '#ffffff')
    if (i % 2) continue
    const c = b + step
    k.quad(
      s.pale,
      point(c, 0.82, 0.81),
      point(b, 0.82, 0.81),
      point(a, 0.82, 0.81),
      point(a, 0, 0.81),
      '#ffecb6',
      1,
      1,
      1,
      [uv(c), uv(b), uv(a), [u0, v0]],
    )
  }
  for (let i = 0; i < 5; i++) {
    const b = sweep + 0.05 - i * 0.15
    const a = b - 0.15
    k.quad(
      s.lamp,
      point(b, 0.79, 0.82),
      point(a, 0.79, 0.82),
      point(a, 0.59, 0.82),
      point(b, 0.59, 0.82),
      districts[3].accent,
    )
  }
  for (let i = 0; i <= 30; i++) {
    const a = sweep * (i / 15 - 1)
    const major = i % 3 === 0
    const w = major ? 0.046 : 0.022
    const inner = major ? 0.56 : 0.67
    k.quad(
      s.coal,
      point(a + w, 0.78, 0.83),
      point(a - w, 0.78, 0.83),
      point(a - w, inner, 0.83),
      point(a + w, inner, 0.83),
    )
  }
  k.pipe(s.coal, [x, height, z + 0.81], [x, height, z + 0.88], 0.14, 0.11)
  k.pipe(s.bronze, [x, height, z + 0.87], [x, height, z + 0.9], 0.078, 0.062, '#ffebb6', 6)
}

export function manometers(scene: Scene, s: Finishes) {
  const k = ironworks(scene)
  k.quad(s.coal, [-0.063, 0, 0], [0.063, 0, 0], [0.016, 0.74, 0], [-0.016, 0.74, 0])
  k.quad(s.coal, [-0.1, -0.28, 0], [0.1, -0.28, 0], [0.05, 0, 0], [-0.05, 0, 0])
  const [hands] = k.finish('Pump needles')
  const gate = gates.find((g) => g.zone === 3)
  const hall = buildings.find((b) => b.chapel && b.zone === 3)
  if (!gate || !hall) throw new Error('Missing Pump House')
  const y = terrain(hall) + height
  const reduced = motionPreference()
  const mounts = centers.map((x) => ({ x: gate.x - x, world: Matrix.Identity() }))
  const z = gate.z - 0.85
  hands.thinInstanceSetBuffer('matrix', new Float32Array(16 * centers.length), 16, false)
  function setPressure(charge: number, still: boolean) {
    for (let i = 0; i < centers.length; i++) {
      const pulse = still || !charge || charge === 1 ? 0 : 0.019 * Math.sin(charge * 124 + i * 2)
      const { world, x } = mounts[i]
      Matrix.RotationYawPitchRollToRef(-Math.PI, 0, sweep * 0.9 * (1 - 2 * charge) + pulse, world)
      world.setTranslationFromFloats(x, y, z)
      hands.thinInstanceSetMatrixAt(i, world, false)
    }
    hands.thinInstanceBufferUpdated('matrix')
    hands.thinInstanceRefreshBoundingInfo()
  }
  let last = 0,
    still = reduced()
  setPressure(last, still)
  return ({ run }: Session) => {
    const amp = run.amps.find((a) => a.zone === 3)
    const charge = amp?.done ? 1 : (amp?.charge ?? 0)
    if (last === charge && still === reduced()) return
    last = charge
    still = reduced()
    setPressure(charge, still)
  }
}
