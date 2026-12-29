import { Quaternion as Q, type TransformNode, Vector3 as V } from '@babylonjs/core'
import type { Foe } from '../house/rules'
import { hinge, tread } from './gait.ts'
import { altitude, terrain } from './land.ts'
import { airborne, cast, levelY, type Species } from './roster.ts'

type Part = ReturnType<typeof joint>
function joint(node: TransformNode) {
  const angle = node.rotationQuaternion?.clone() ?? Q.FromEulerVector(node.rotation)
  const rotation = angle.clone()
  node.rotationQuaternion = rotation
  const at = node.position.clone(),
    base = new V()
  const offset = new Q()
  node.computeWorldMatrix(true).getTranslationToRef(base)
  function pose(rx = 0, ry = 0, rz = 0, height = 0) {
    Q.RotationYawPitchRollToRef(ry, rx, rz, offset)
    angle.multiplyToRef(offset, rotation)
    node.position.copyFrom(at)
    node.position.y += height
  }
  return { node, at, base, pose }
}
const gait = {
  snare: { body: 'Pelvis', stride: 1.86, support: 0.39, rise: 0.218 },
  'jaw-heavy': { body: '03 Jawbreaker | Thorax', stride: 1.55, support: 0.49, rise: 0.218 },
  kiln: { body: 'Kiln • Thorax', stride: 1.42, support: 0.49, rise: 0.174 },
  press: { body: 'B02 | Carrion lathe', stride: 4.78, support: 0.59, rise: 0.77 },
}
function walkingGait(kind: Species) {
  if (kind === 'razor' || kind === 'razorwire' || kind === 'reliquary') return
  return gait[kind]
}
type AddLeg = (hip: string, knee: string, ankle: string, phase: number, toe?: string) => void
function bindLegs(kind: Species, leg: AddLeg) {
  function sideLegs(i: number) {
    const side = i ? 'Right' : 'Left'
    switch (kind) {
      case 'snare':
        leg(`${side} thigh`, `${side} shank`, `${side} hock`, i * 0.5, `${side} hoof`)
        break
      case 'jaw-heavy': {
        const s = i ? ' -1' : ' 1'
        leg(`Femur${s}`, `Hock${s}`, `Talons${s}`, i * 0.5)
        break
      }
      case 'kiln': {
        const mid = i ? ' • R • ' : ' • L • '
        const fore = `Fore${mid}`,
          hind = `Hind${mid}`
        leg(`${fore}Shoulder`, `${fore}Ulna`, `${fore}Knuckles`, i * 0.5)
        leg(`${hind}Femur`, `${hind}Hock`, `${hind}Foot`, i * 0.5 + 0.44)
        break
      }
      case 'press': {
        const s = i ? 'Starboard ' : 'Port '
        for (const pair of ['fore', 'aft']) {
          const pre = `${s}${pair} | `
          leg(
            `${pre}Girdle`,
            `${pre}Walking ram`,
            `${pre}Cleats`,
            i * 0.5 + (pair === 'fore' ? 0 : 0.4),
          )
        }
        break
      }
    }
  }
  sideLegs(0)
  sideLegs(1)
}

function legs(part: (name: string) => Part, kind: Species) {
  const walking = walkingGait(kind)
  if (!walking) return []
  const limbs: { hip: Part; knee: Part; ankle: Part; toe?: Part; phase: number }[] = []
  function leg(hip: string, knee: string, ankle: string, phase: number, toe?: string) {
    limbs.push({
      hip: part(hip),
      knee: part(knee),
      ankle: part(ankle),
      phase,
      toe: toe ? part(toe) : undefined,
    })
  }
  bindLegs(kind, leg)
  const { stride, support, rise } = walking
  return limbs.map(({ hip, knee, ankle, phase, toe }) => {
    const solve = hinge(knee.at, ankle.at)
    const base = (toe ?? ankle).base
    return (f: Foe, scale: number, weight: number, delta: number) => {
      const step = tread(f.walk / scale, stride, support, rise, phase)
      const sn = Math.sin(f.angle),
        cs = Math.cos(f.angle)
      const z = base.z + step.reach * weight
      const ground =
        altitude(f.x + scale * (base.x * cs + z * sn), f.z + scale * (z * cs - base.x * sn)) -
        terrain(f)
      const lift = step.lift * weight + ground / scale - delta
      const { a, b, foot } = solve(lift, step.reach * weight)
      const fold = f.fall
      hip.pose(a - 0.67 * fold)
      knee.pose(b + 1.6 * fold)
      ankle.pose(foot - 0.37 * fold)
      toe?.pose(0.33 * step.lift * weight - 0.21 * fold)
    }
  })
}
const clamp = (x: number) => Math.max(0, Math.min(x, 1))
export function articulation(root: TransformNode, kind: Species, height: number) {
  const joints = new Map<string, Part>()
  for (const n of root.getDescendants(false))
    if ('position' in n) joints.set(n.name, joint(n as TransformNode))
  const part = (name: string) => {
    const p = joints.get(name)
    if (!p) throw new Error(`Missing ${kind} pivot ${name}`)
    return p
  }
  const turn = (name: string, x: number, y = 0, z = 0, up = 0) => part(name).pose(x, y, z, up)
  const feet = legs(part, kind)
  const walking = walkingGait(kind)
  const body = walking?.body
  const scale = cast[kind].h / height
  const flight = airborne(kind)
  const baseQ = root.rotationQuaternion?.clone() ?? Q.Identity()
  const spin = new Q()
  const orientation = Q.Identity()
  root.rotationQuaternion = orientation
  const reach = walking?.stride ?? 1.55
  const animate = poses[kind]
  const motion = initialMotion()
  const space = kind === 'press' ? 1.35 : 1
  const rotation = flight ? 0.95 : kind === 'press' ? 0.45 : 1.23
  const flightOffset = kind === 'razorwire' ? 0 : cast[kind].h * 0.5
  const center = new V(0, kind === 'snare' ? cast.snare.y : 0, 0)
  const offset = new V()
  return (f: Foe) => {
    if (f.pin && (kind === 'snare' || kind === 'razorwire')) {
      const { dx, dz, age, duration, height } = f.pin
      const time = Math.max(0, age - duration)
      const snap = clamp(age / 0.05)
      const kick = snap * Math.exp(-5 * time) * Math.cos(17 * time)
      const sag = 1 - Math.exp(-6 * time) * Math.cos(10 * time)
      const side = dx * Math.cos(f.angle) - dz * Math.sin(f.angle)
      const forward = dx * Math.sin(f.angle) + dz * Math.cos(f.angle)
      const clearance = height - terrain(f)
      const impulse = kick * (flight ? Math.min(0.28, 0.13 + Math.max(0, clearance - 0.66)) : 0.17)
      Q.RotationYawPitchRollToRef(f.angle, forward * impulse, -side * impulse, spin)
      spin.multiplyToRef(baseQ, orientation)
      center.rotateByQuaternionToRef(orientation, offset)
      root.position.set(f.x, height, f.z).subtractInPlace(offset)
      root.scaling.setAll(scale)
      if (kind === 'snare') caughtSnare(turn, time, kick, sag, clearance)
      else caughtWing(turn, time, kick, sag, clearance, snap)
      return
    }
    sampleMotion(motion, f, scale, reach)
    const { t, hurt, strength, phase, prep, fall } = motion
    const twitch = 1 - clamp(Math.abs(f.fall - 0.66) * 8.2)
    const drop = Math.max(0, (f.fall - 0.78) / 0.22)
    const down = fall * (flight ? 0.78 : 0.49)
    const y = flight ? levelY(f) - flightOffset : terrain(f)
    const pull = f.kind === 'press' ? 0.16 : 0.41
    const bob =
      (0.012 * Math.sin(t) + strength * (0.041 * Math.sin(phase * 2) - 0.055) - 0.104 * prep) *
      space
    root.scaling.setAll(scale * (1 - 0.63 * drop))
    root.position.set(
      f.x,
      y - (y - terrain(f)) * down + scale * (bob + 0.08 * twitch) - drop * cast[kind].h * 0.34,
      f.z,
    )
    const tilt = hurt * pull + rotation * fall
    const forward = Math.cos(f.knock)
    const pitch = tilt * forward
    motion.snap = -forward * hurt * (f.precision ? 1.24 : 0.51)
    const roll =
      (flight ? 0.104 * Math.sin(t * 1.6) : 0) +
      f.twist * (hurt * 0.13 + fall * 0.24) -
      tilt * Math.sin(f.knock)
    const yaw = f.angle + f.twist * (hurt * pull * 0.83 + fall * 0.78)
    Q.RotationYawPitchRollToRef(yaw, pitch, roll, spin)
    spin.multiplyToRef(baseQ, orientation)
    if (body) turn(body, 0, 0, 0, -down * height * 0.43)
    for (const leg of feet) leg(f, scale, strength, bob)
    animate?.(turn, motion)
  }
}

type Turn = (name: string, x: number, y?: number, z?: number, up?: number) => void
function caughtWing(
  turn: Turn,
  time: number,
  kick: number,
  sag: number,
  clearance: number,
  snap: number,
) {
  const space = clamp((clearance - 0.66) / 0.65)
  const flutter = Math.exp(-5 * time) * Math.sin(24 * time)
  turn('Blind skull', 0.75 * sag - 0.36 * kick)
  turn('Hooked spine', -space * (0.66 * sag + 0.28 * flutter), 1.22 * snap + 0.21 * kick)
  const fold = space * (1.07 * sag - 0.35 * kick + 0.28 * flutter)
  for (const i of [1, -1]) {
    turn(
      i === 1 ? 'Sickle L' : 'Sickle R',
      0.18 * kick,
      -i * (0.4 * sag + 0.27 * kick),
      -i * fold + 0.08 * flutter,
    )
  }
}

function caughtSnare(turn: Turn, time: number, kick: number, sag: number, clearance: number) {
  const low = clamp((cast.snare.y - clearance) / 0.3)
  const swing = Math.exp(-4.5 * time) * Math.sin(15 * time)
  turn('Pelvis', 0)
  turn('Rib cage', 0.29 * sag, 0.12 * swing, -0.11 * sag)
  turn('Trap', 0.45 * sag - 0.41 * kick, -0.15 * swing, 0.16 * sag)
  turn('Mandible', 0.35 * sag + 0.23 * swing)
  turn('Cast shoulder', -0.31 * sag - 0.3 * swing, 0, -0.42 * low - 0.22 * kick)
  turn('Cast elbow', -0.25 * sag + 0.29 * swing)
  turn('Raking shoulder', -0.24 * sag + 0.37 * swing, 0, -0.4 * sag + 0.26 * kick)
  turn('Raking elbow', 0.36 * kick - 0.19 * sag)
  for (let j = 0; j < 7; j++) {
    const delay = Math.max(0, time - 0.027 * j)
    const wave = Math.sin(18 * delay) * Math.exp(-4.2 * delay)
    turn(`Cable 0${j}`, 0.09 * wave, 0, 0.095 * low + 0.07 * wave)
  }
  turn('Reaping hook', 0.54 * swing, 0.44 * sag - 0.31 * kick, 0.18 * sag)
  for (const i of [1, -1]) {
    const side = i === 1 ? 'Left' : 'Right'
    turn(`${side} thigh`, -0.34 * sag + i * 0.25 * swing, 0, i * (0.32 + 0.38 * low))
    turn(`${side} shank`, 0.48 * sag - 0.26 * kick)
    turn(`${side} hock`, -0.34 * sag + i * 0.18 * swing)
    turn(`${side} hoof`, 0.34 * sag, 0, -i * 0.25)
  }
}

function initialMotion() {
  return {
    t: 0,
    age: 0,
    hurt: 0,
    snap: 0,
    strength: 0,
    phase: 0,
    swing: 0,
    lean: 0,
    strike: 0,
    prep: 0,
    fall: 0,
  }
}
type Motion = ReturnType<typeof initialMotion>
function sampleMotion(motion: Motion, f: Foe, scale: number, reach: number) {
  const progress = f.charge && f.wind ? 1 - f.charge / f.wind : 0
  const fold = clamp(f.fall * 1.35)
  motion.age = f.age
  motion.t = f.age * 2.7 + f.id * 2.14
  motion.hurt = f.hitAt < 0 ? 0 : f.reaction * Math.max(0, 1 - (f.age - f.hitAt) / 0.28) ** 2
  motion.strength = clamp(f.speed / 3.2)
  motion.phase = (f.walk / scale / reach) * Math.PI * 2
  motion.swing = Math.sin(motion.phase) * motion.strength
  motion.lean = Math.cos(motion.phase) * motion.strength
  motion.strike = clamp((progress - 0.58) * 3.1)
  if (!f.charge && f.struckAt >= 0 && f.age - f.struckAt < 0.36 && f.hp) {
    const rest = clamp((f.age - f.struckAt - 0.028) / 0.33)
    motion.strike = 1 - rest * rest * (3 - 2 * rest)
  }
  motion.prep = Math.sin(Math.PI * clamp(progress / 0.87))
  motion.fall = fold * fold * (3 - 2 * fold)
}
const poses: Record<Species, ((turn: Turn, motion: Motion) => void) | undefined> = {
  razor: undefined,
  snare(turn, { t, hurt, snap, strength, phase, swing, lean, strike, prep, fall }) {
    turn(
      'Rib cage',
      0.19 * strength + 0.34 * strike - 0.24 * prep - 0.32 * hurt,
      0.2 * lean - 0.56 * prep + 0.36 * strike,
      0.088 * swing - 0.82 * fall,
    )
    turn(
      'Trap',
      0.046 * Math.sin(t) - 0.158 * prep + 0.4 * strike - 0.31 * snap,
      0.14 * Math.cos(t * 0.74),
      0.17 * prep,
    )
    turn('Mandible', 0.083 * Math.sin(t) + 0.52 * prep - 0.28 * strike + 0.22 * hurt)
    turn(
      'Cast shoulder',
      0.19 * swing + 0.61 * prep - 0.962 * strike,
      0,
      0.036 - 0.45 * prep + 0.14 * strike + 0.78 * fall - 0.16 * strength,
    )
    turn(
      'Cast elbow',
      -0.09 + 0.09 * Math.cos(phase) * strength - 0.3 * strength + 0.19 * prep - 0.415 * strike,
    )
    turn(
      'Raking shoulder',
      -0.51 * swing + 0.46 * prep - 0.31 * strike,
      0.13,
      -0.14 - 0.73 * strike,
    )
    turn('Raking elbow', 0.15 + 0.315 * prep)
    for (let j = 0; j < 7; j++) {
      const wave = Math.sin(t * 1.47 - 0.43 * j)
      turn(
        `Cable 0${j}`,
        0.045 * wave - 0.042 * swing - 0.09 * prep - 0.052 * strike,
        0.061 * Math.sin(t + j),
        0.046 * Math.cos(t * 0.74 - j * 0.39) - 0.035 * strength - 0.019 * strike,
      )
    }
    turn(
      'Reaping hook',
      0.067 * Math.sin(t * 2.7),
      0.26 * Math.sin(t) - 0.54 * strike,
      -0.26 * prep,
    )
  },
  'jaw-heavy'(turn, { t, hurt, swing, lean, strike, prep, fall }) {
    const gape =
      0.016 * Math.sin(t * 1.4) + 0.236 * prep - 0.035 * strike + 0.078 * hurt + 0.14 * fall
    for (const i of [-1, 1]) {
      const a = ` ${i}`
      turn(`Fangs${a}`, 0, i * gape)
      turn(
        `Deltoid${a}`,
        i * swing * 0.29 + 1.1 * prep + 0.68 * strike - 0.26 * hurt,
        -i * (0.18 + 0.41 * strike),
        i * (0.064 + 0.36 * prep + 0.55 * fall),
      )
      turn(`Radius${a}`, 0.096 * Math.sin(t) - 0.52 * prep + 0.14 * strike)
      turn(`Hammer${a}`, 0.12 * lean + 0.08 * i * Math.sin(t), 0, i * strike * 0.43)
    }
    turn('Broken restraint', 0.32 * swing + 0.1 * Math.sin(t * 2.3), 0, 0.22 * Math.sin(t))
  },
  kiln(turn, { t, snap, strength, swing, lean, strike, prep }) {
    turn(
      'Breech • Skull',
      -0.08 * Math.cos(t) + 0.08 * swing - 0.38 * prep + 0.19 * strike - 0.52 * snap,
      0.19 * lean,
    )
    turn('Breech • Lower jaw', 0.14 + 0.095 * Math.sin(t * 1.4) + 0.52 * prep - 0.158 * strike)
    turn(
      'Crucible • Trunnion',
      -0.12 * strength + 0.28 * prep - 0.39 * strike,
      0.18 * swing,
      0,
      0.12 * prep - 0.17 * strike,
    )
  },
  razorwire(turn, { t, hurt, snap, strike, prep, fall }) {
    turn('Blind skull', 0.13 * Math.sin(t * 1.5) - 0.28 * prep + 0.38 * strike - 0.27 * snap)
    turn('Hooked spine', 0.25 * Math.cos(t * 2.2), 0.34 * Math.sin(t * 1.4), 0.15 * hurt)
    for (const i of [1, -1])
      turn(
        `Sickle ${i === 1 ? 'L' : 'R'}`,
        0.27 * prep,
        i * (-0.46 * prep - 0.82 * strike),
        i * (0.26 * Math.sin(t * 4.9) + 0.51 * prep - 0.31 * strike - 0.83 * fall),
      )
  },
  reliquary(turn, { t, strength, strike, prep, fall }) {
    for (const i of [1, -1]) {
      const s = i === 1 ? 'L' : 'R'
      turn(
        `Door | ${s}`,
        0,
        i * (0.1 + 0.055 * Math.sin(t) + 0.88 * prep + 0.54 * strike + 0.58 * fall),
      )
      turn(
        `Suppression chain | ${s}`,
        0.22 * Math.cos(t * 1.72 + i) + 0.39 * prep,
        0,
        i * (0.12 * Math.sin(t) + 0.31 * prep),
      )
      turn(
        `Reaping edge | ${s}`,
        0.32 * Math.sin(t * 1.34 + i) + 0.96 * strike,
        0.22 * i * Math.sin(t),
      )
      turn(
        `Torn train | ${s}`,
        -0.29 * strength - 0.12 * Math.sin(t * 2.23 + i),
        0,
        i * 0.16 * Math.cos(t * 2),
      )
    }
  },
  press(turn, { t, age, swing, lean, strike, prep, fall }) {
    turn(
      'Press frame | Trunnion',
      0.063 * Math.sin(t) + 0.056 * swing - 0.25 * prep + 0.58 * fall,
      0,
      0.05 * lean,
    )
    turn('Drop | Serrated upper die', 0, 0, 0, 0.96 * prep - 0.7 * strike - 0.85 * fall)
    turn('Last second | Master disc', 0, age * 2.6)
  },
}
