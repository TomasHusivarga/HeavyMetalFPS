import { type TransformNode, Quaternion as Q, Vector3 as V } from '@babylonjs/core'
import type { Foe } from '../house/rules'
import { hinge, tread } from './gait'
import { altitude, terrain } from './land'
import { airborne, cast, levelY, type Species } from './roster'

type Part = ReturnType<typeof joint>
function joint(node: TransformNode) {
  const angle = node.rotationQuaternion?.clone() ?? Q.FromEulerVector(node.rotation)
  node.rotationQuaternion = angle.clone()
  const at = node.position.clone(),
    base = new V()
  const offset = new Q()
  node.computeWorldMatrix(true).getTranslationToRef(base)
  function pose(rx = 0, ry = 0, rz = 0, height = 0) {
    Q.RotationYawPitchRollToRef(ry, rx, rz, offset)
    angle.multiplyToRef(offset, node.rotationQuaternion!)
    node.position.copyFrom(at)
    node.position.y += height
  }
  return { node, at, base, pose }
}
function legs(part: (name: string) => Part, kind: Species) {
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
  for (const i of [0, 1]) {
    const side = i ? 'Right' : 'Left'
    if (kind === 'snare')
      leg(side + ' thigh', side + ' shank', side + ' hock', i * 0.5, side + ' hoof')
    if (kind === 'jaw-heavy') {
      const s = i ? ' -1' : ' 1'
      leg('Femur' + s, 'Hock' + s, 'Talons' + s, i * 0.5)
    }
    if (kind === 'kiln') {
      const mid = i ? ' • R • ' : ' • L • '
      const fore = 'Fore' + mid,
        hind = 'Hind' + mid
      leg(fore + 'Shoulder', fore + 'Ulna', fore + 'Knuckles', i * 0.5)
      leg(hind + 'Femur', hind + 'Hock', hind + 'Foot', i * 0.5 + 0.44)
    }
    if (kind === 'press') {
      const s = i ? 'Starboard ' : 'Port '
      for (const pair of ['fore', 'aft']) {
        const pre = s + pair + ' | '
        leg(
          pre + 'Girdle',
          pre + 'Walking ram',
          pre + 'Cleats',
          i * 0.5 + (pair === 'fore' ? 0 : 0.4),
        )
      }
    }
  }
  return limbs.map(({ hip, knee, ankle, phase, toe }) => {
    const solve = hinge(knee.at, ankle.at)
    const stride = kind === 'press' ? 4.78 : kind === 'snare' ? 1.86 : kind === 'kiln' ? 1.42 : 1.55
    const support = kind === 'press' ? 0.59 : kind === 'snare' ? 0.39 : 0.49
    const rise = kind === 'press' ? 0.77 : kind === 'kiln' ? 0.174 : 0.218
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
    if (!p) throw new Error('Missing ' + kind + ' pivot ' + name)
    return p
  }
  const turn = (name: string, x: number, y = 0, z = 0, up = 0) => part(name).pose(x, y, z, up)
  const feet = legs(part, kind)
  const body =
    kind === 'snare'
      ? 'Pelvis'
      : kind === 'jaw-heavy'
        ? '03 Jawbreaker | Thorax'
        : kind === 'kiln'
          ? 'Kiln • Thorax'
          : kind === 'press'
            ? 'B02 | Carrion lathe'
            : null
  const scale = cast[kind].h / height
  const flight = airborne(kind)
  const baseQ = root.rotationQuaternion?.clone() ?? Q.Identity()
  const spin = new Q()
  root.rotationQuaternion = Q.Identity()
  const reach = kind === 'press' ? 4.78 : kind === 'snare' ? 1.86 : kind === 'kiln' ? 1.42 : 1.55
  return (f: Foe) => {
    const t = f.age * 2.7 + f.id * 2.14
    const hurt = f.hitAt < 0 ? 0 : Math.max(0, 1 - (f.age - f.hitAt) / 0.28) ** 2
    const strength = clamp(f.speed / 3.2)
    const phase = (f.walk / scale / reach) * Math.PI * 2
    const swing = Math.sin(phase) * strength,
      lean = Math.cos(phase) * strength
    const progress = f.charge && f.wind ? 1 - f.charge / f.wind : 0
    const strike = clamp((progress - 0.58) * 3.1)
    const prep = Math.sin(Math.PI * clamp(progress / 0.87))
    const fold = clamp(f.fall * 1.35)
    const fall = fold * fold * (3 - 2 * fold)
    const twitch = 1 - clamp(Math.abs(f.fall - 0.66) * 8.2)
    const drop = Math.max(0, (f.fall - 0.78) / 0.22)
    const down = fall * (flight ? 0.78 : 0.49)
    const y = flight ? levelY(f) - (kind === 'razorwire' ? 0 : cast[kind].h * 0.5) : terrain(f)
    const space = kind === 'press' ? 1.35 : 1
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
    const rotation = flight ? 0.95 : kind === 'press' ? 0.45 : 1.23
    const pitch = -hurt * pull * Math.cos(f.knock) - rotation * fall * Math.cos(f.knock)
    const roll =
      (flight ? 0.104 * Math.sin(t * 1.6) : 0) +
      f.twist * hurt * 0.29 +
      fall * (0.34 * f.twist + Math.sin(f.knock) * 1.07)
    Q.RotationYawPitchRollToRef(f.angle + f.twist * fall * 0.78, pitch, roll, spin)
    spin.multiplyToRef(baseQ, root.rotationQuaternion!)
    if (body) turn(body, 0, 0, 0, -down * height * 0.43)
    for (const leg of feet) leg(f, scale, strength, bob)
    if (kind === 'snare') {
      turn(
        'Rib cage',
        0.19 * strength + 0.34 * strike - 0.24 * prep - 0.32 * hurt,
        0.2 * lean + 0.49 * prep - 0.54 * strike,
        0.088 * swing - 0.82 * fall,
      )
      turn(
        'Trap',
        0.046 * Math.sin(t) - 0.158 * prep + 0.4 * strike - 0.31 * hurt,
        0.14 * Math.cos(t * 0.74),
        0.17 * prep,
      )
      turn('Mandible', 0.083 * Math.sin(t) + 0.52 * prep - 0.28 * strike + 0.22 * hurt)
      turn(
        'Cast shoulder',
        0.32 * swing - 0.79 * prep + 1.26 * strike,
        0,
        0.24 + 0.34 * prep + 0.58 * fall,
      )
      turn('Cast elbow', 0.29 + 0.17 * Math.cos(phase) * strength + 0.16 * prep)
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
          'Cable 0' + j,
          0.058 * wave - 0.086 * swing + 0.18 * prep + 0.095 * strike,
          0.061 * Math.sin(t + j),
          0.065 * Math.cos(t * 0.74 - j * 0.39),
        )
      }
      turn(
        'Reaping hook',
        0.067 * Math.sin(t * 2.7),
        0.26 * Math.sin(t) + 0.84 * strike,
        -0.26 * prep,
      )
    } else if (kind === 'jaw-heavy') {
      for (const i of [-1, 1]) {
        const a = ' ' + i
        turn(
          'Deltoid' + a,
          i * swing * 0.29 + 1.1 * prep + 0.68 * strike - 0.26 * hurt,
          -i * (0.18 + 0.41 * strike),
          i * (0.064 + 0.36 * prep + 0.55 * fall),
        )
        turn('Radius' + a, 0.096 * Math.sin(t) - 0.52 * prep + 0.14 * strike)
        turn('Hammer' + a, 0.12 * lean + 0.08 * i * Math.sin(t), 0, i * strike * 0.43)
      }
      turn('Broken restraint', 0.32 * swing + 0.1 * Math.sin(t * 2.3), 0, 0.22 * Math.sin(t))
    } else if (kind === 'kiln') {
      turn(
        'Breech • Skull',
        -0.08 * Math.cos(t) + 0.08 * swing - 0.38 * prep + 0.19 * strike - 0.52 * hurt,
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
    } else if (kind === 'razorwire') {
      turn('Blind skull', 0.13 * Math.sin(t * 1.5) - 0.28 * prep + 0.38 * strike)
      turn('Hooked spine', 0.25 * Math.cos(t * 2.2), 0.34 * Math.sin(t * 1.4), 0.15 * hurt)
      for (const i of [1, -1])
        turn(
          'Sickle ' + (i === 1 ? 'L' : 'R'),
          0.27 * prep,
          i * (-0.46 * prep - 0.82 * strike),
          i * (0.26 * Math.sin(t * 4.9) + 0.51 * prep - 0.31 * strike - 0.83 * fall),
        )
    } else if (kind === 'reliquary') {
      for (const i of [1, -1]) {
        const s = i === 1 ? 'L' : 'R'
        turn(
          'Door | ' + s,
          0,
          i * (0.1 + 0.055 * Math.sin(t) + 0.88 * prep + 0.54 * strike + 0.58 * fall),
        )
        turn(
          'Suppression chain | ' + s,
          0.22 * Math.cos(t * 1.72 + i) + 0.39 * prep,
          0,
          i * (0.12 * Math.sin(t) + 0.31 * prep),
        )
        turn(
          'Reaping edge | ' + s,
          0.32 * Math.sin(t * 1.34 + i) + 0.96 * strike,
          0.22 * i * Math.sin(t),
        )
        turn(
          'Torn train | ' + s,
          -0.29 * strength - 0.12 * Math.sin(t * 2.23 + i),
          0,
          i * 0.16 * Math.cos(t * 2),
        )
      }
    } else if (kind === 'press') {
      turn(
        'Press frame | Trunnion',
        0.063 * Math.sin(t) + 0.056 * swing - 0.25 * prep + 0.58 * fall,
        0,
        0.05 * lean,
      )
      turn('Drop | Serrated upper die', 0, 0, 0, 0.96 * prep - 0.7 * strike - 0.85 * fall)
      turn('Last second | Master disc', 0, f.age * 2.6)
    }
  }
}
