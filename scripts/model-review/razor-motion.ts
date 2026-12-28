import { type AbstractMesh, Quaternion as Q, type Skeleton, Vector3 as V } from '@babylonjs/core'
import { razorFabric } from './razor-fabric'

const tau = 2 * Math.PI
const radius = 4.25
const speeds = [0, 1.56, 5.25]
const smooth = (t: number) => t * t * (3 - 2 * t)
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (t: number) => Math.max(0, Math.min(1, t))
const rotated = (v: V, q: Q) => v.rotateByQuaternionToRef(q, new V())
const rotation = (a: V, b: V) =>
  Q.FromUnitVectorsToRef(a.normalizeToNew(), b.normalizeToNew(), new Q())
function joint(rig: Skeleton, name: string) {
  const node = rig.bones.find((b) => b.name === name)?.getTransformNode()
  if (!node?.rotationQuaternion) throw new Error(`Missing joint ${name}`)
  node.computeWorldMatrix(true)
  const rest = node.absoluteRotationQuaternion.clone()
  const local = node.rotationQuaternion.clone()
  const parent = rest.multiply(local.conjugate())
  return {
    node,
    position: node.getAbsolutePosition().clone(),
    pose(delta: Q, parentDelta: Q) {
      node.rotationQuaternion = parent
        .conjugate()
        .multiply(parentDelta.conjugate())
        .multiply(delta)
        .multiply(rest)
    },
  }
}
type Joint = ReturnType<typeof joint>
function leg(rig: Skeleton, side: string, hips: Joint) {
  const sign = side === 'L' ? -1 : 1
  const upper = joint(rig, `Thigh${side}`),
    lower = joint(rig, `Shin${side}`),
    foot = joint(rig, `Foot${side}`)
  const origin = upper.position.subtract(hips.position)
  const thigh = lower.position.subtract(upper.position),
    shin = foot.position.subtract(lower.position)
  const a = thigh.length(),
    b = shin.length()
  const pole = new V(sign * 0.52, 0, 1)
  const contact = foot.position.clone()
  const from = contact.clone()
  let swing = false,
    landing = 0,
    departure = 0,
    startAngle = 0,
    angle = 0
  function solve(hip: V, pelvis: Q, goal: V, flat: Q) {
    const start = hip.add(rotated(origin, pelvis))
    const axis = goal.subtract(start)
    const d = Math.min(a + b - 0.0001, Math.max(Math.abs(a - b) + 0.0001, axis.length()))
    axis.normalize()
    const along = (a * a - b * b + d * d) / (2 * d)
    const bend = pole.subtract(axis.scale(V.Dot(axis, pole))).normalize()
    const knee = axis.scale(along).add(bend.scale(Math.sqrt(Math.max(0, a * a - along * along))))
    const high = rotation(thigh, knee)
    const low = rotation(shin, axis.scale(d).subtract(knee))
    upper.pose(high, pelvis)
    lower.pose(low, high)
    foot.pose(flat, low)
  }
  return {
    update(
      phase: number,
      travel: number,
      stride: number,
      run: number,
      hip: V,
      pelvis: Q,
      stance: number,
    ) {
      const t = (phase + (sign > 0 ? 0.5 : 0)) % 1
      const yaw = -travel / radius
      if (!swing && t >= stance && stride > 0) {
        swing = true
        departure = phase
        landing = phase + 1 - t
        from.copyFrom(contact)
        startAngle = angle
      }
      let lift = 0,
        roll = 0
      if (swing) {
        const f = clamp((phase - departure) / (landing - departure))
        const w = smooth(f)
        const ahead = (Math.max(0, landing - phase) + stance * 0.5) * stride
        const future = travel + ahead
        const width = mix(0.37, 0.255, run) + 0.15 * (1 - clamp(stride / 1.54))
        const x = 0.055 + sign * width
        const dest = track(future, x)
        contact.x = mix(from.x, dest.x, w)
        contact.z = mix(from.z, dest.z, w)
        angle = mix(startAngle, -future / radius, w)
        lift =
          Math.sin(Math.PI * f) ** 2 * (0.195 + 0.22 * run) * (1 + 0.25 * Math.cos(Math.PI * f))
        roll = -(Math.sin(Math.PI * f) ** 2) * (0.35 + 0.55 * run) * Math.cos(Math.PI * f)
        if (f === 1) swing = false
      }
      const local = rotated(contact.subtract(track(travel)), Q.RotationAxis(V.Up(), -yaw))
      local.y = foot.position.y + lift
      if (swing) {
        const pivot = hip.add(rotated(origin, pelvis))
        const horizontal = (local.x - pivot.x) ** 2 + (local.z - pivot.z) ** 2
        local.y = Math.min(
          local.y,
          pivot.y - Math.sqrt(Math.max(0, (Math.abs(b - a) + 0.11) ** 2 - horizontal)),
        )
      }
      solve(hip, pelvis, local, Q.RotationYawPitchRoll(angle - yaw, roll, 0))
      return { foot: foot.node, planted: !swing }
    },
  }
}

function track(travel: number, x = 0) {
  const angle = travel / radius
  return new V((radius + x) * Math.cos(angle) - radius, 0, (radius + x) * Math.sin(angle))
}

export function animateRazor(root: AbstractMesh, rig: Skeleton, meshes: AbstractMesh[]) {
  const fabric = razorFabric(meshes, rig)
  const base = root.position.clone()
  root.position.setAll(0)
  root.computeWorldMatrix(true)
  const hips = joint(rig, 'Hips'),
    spine = joint(rig, 'Spine'),
    head = joint(rig, 'Skull')
  const jaw = joint(rig, 'Jaw'),
    hair = joint(rig, 'Mane'),
    hide = joint(rig, 'Hide')
  const legs = [leg(rig, 'L', hips), leg(rig, 'R', hips)]
  const arms = ['L', 'R'].map((side) => ({
    arm: joint(rig, `Arm${side}`),
    blade: joint(rig, `Blade${side}`),
  }))
  const rest = hips.node.position.clone()
  let phase = 0.38,
    travel = 0,
    time = 0,
    speed = 0,
    mode = 0,
    remaining = 0,
    stopping = false
  const contact: ReturnType<(typeof legs)[number]['update']>[] = []
  function tick(dt: number) {
    time += dt
    const target = speeds[mode]
    speed += Math.min(dt * 7, Math.max(-dt * 9, target - speed))
    const run = smooth(clamp((speed - speeds[1]) / (speeds[2] - speeds[1])))
    const moving = smooth(clamp(speed / speeds[1]))
    const stride = mix(1.54, 2.95, run)
    const stance = mix(0.59, 0.32, run)
    if (speed > 0) {
      phase += (dt * Math.max(speed, 1.56)) / stride
      travel += dt * speed
      stopping = true
    } else if (stopping) {
      phase += dt * 1.35
      if (phase % 0.5 < 0.045 && phase % 0.5 > 0.015 && contact.every((c) => c.planted))
        stopping = false
    }
    const theta = tau * phase
    const breath = Math.sin(time * 2.85) + 0.22 * Math.sin(time * 5.7 - 0.85)
    const drive = Math.cos(theta - stance * Math.PI)
    const swing = Math.sin(theta - stance * Math.PI)
    const dip = Math.cos(2 * (theta - stance * Math.PI))
    const offset = new V(
      -moving * drive * mix(0.075, 0.035, run),
      0.013 * breath + moving * (-0.094 + 0.017 * run + dip * mix(0.036, -0.059, run)),
      0,
    )
    const pelvis = Q.RotationYawPitchRoll(
      -swing * moving * (0.105 + 0.09 * run),
      0,
      drive * moving * 0.048,
    )
    hips.node.position.copyFrom(rest).addInPlace(offset)
    hips.pose(pelvis, Q.Identity())
    const lean = 0.028 * breath + moving * (0.075 + 0.27 * run + 0.037 * Math.sin(theta * 2))
    const twist =
      0.043 * Math.sin(time * 1.7) +
      moving * (0.17 + 0.16 * run) * Math.sin(theta - stance * Math.PI - 0.38)
    const chest = Q.RotationYawPitchRoll(twist, lean, moving * (0.075 + drive * 0.048))
    spine.pose(chest, pelvis)
    const skull = Q.RotationYawPitchRoll(
      -0.13 - 0.08 * moving + 0.09 * Math.sin(time * 1.46) + twist * 0.17,
      0.026 * Math.sin(time * 2.85 - 0.44) + lean * 0.23,
      drive * 0.025 * moving,
    )
    head.pose(skull, chest)
    jaw.pose(skull.multiply(Q.RotationAxis(V.Right(), 0.045 + 0.045 * breath + 0.08 * run)), skull)
    hair.pose(skull, skull)
    hide.pose(pelvis, pelvis)
    for (const [i, { arm, blade }] of arms.entries()) {
      const sign = i === 0 ? -1 : 1
      const arc = sign * moving * (0.35 + 0.31 * run) * Math.sin(theta - stance * Math.PI - 0.12)
      const high = Q.RotationYawPitchRoll(
        twist * 0.68,
        arc + 0.04 * breath,
        sign * (0.05 + 0.21 * moving),
      )
      arm.pose(high, chest)
      blade.pose(
        Q.RotationYawPitchRoll(
          twist * 0.55,
          arc * 0.83 - 0.15 * run + 0.04 * Math.sin(time * 2.85 - 0.6),
          sign * 0.17 * moving,
        ),
        high,
      )
    }
    root.position.copyFrom(base).addInPlace(track(travel))
    root.rotationQuaternion = Q.RotationAxis(V.Up(), -travel / radius)
    for (const [i, l] of legs.entries())
      contact[i] = l.update(
        phase,
        travel,
        stride * clamp(speed / 1.56),
        run,
        hips.position.add(offset),
        pelvis,
        stance,
      )
  }
  tick(0)
  return {
    root,
    contact,
    gust: fabric.gust,
    get speed() {
      return speed
    },
    get heading() {
      return -travel / radius
    },
    setMode(value: number) {
      mode = value
    },
    step(dt: number) {
      remaining += dt
      while (remaining >= 1 / 120 - 1e-9) {
        tick(1 / 120)
        fabric.tick(speed, -travel / radius, time)
        remaining -= 1 / 120
      }
      fabric.upload()
    },
  }
}
