import { type AbstractMesh, Quaternion as Q, type Skeleton, Vector3 as V } from '@babylonjs/core'
import { joint, rotated, rotation } from './joints'

const radius = 8
const tau = 2 * Math.PI
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (t: number) => Math.max(0, Math.min(1, t))
const smooth = (t: number) => t * t * (3 - 2 * t)
function track(distance: number, x = 0, z = 0) {
  const a = distance / radius
  return new V(
    radius + (x - radius) * Math.cos(a) + z * Math.sin(a),
    0,
    (radius - x) * Math.sin(a) + z * Math.cos(a),
  )
}
function limb(rig: Skeleton, front: boolean, left: boolean, parent: V) {
  const side = left ? 1 : -1
  const bone = (part: string) => joint(rig, (front ? 'Front' : 'Rear') + part + (left ? 'L' : 'R'))
  const upper = bone('Upper'),
    lower = bone('Lower'),
    foot = bone('Foot')
  const origin = upper.position.subtract(parent)
  const thigh = lower.position.subtract(upper.position),
    shin = foot.position.subtract(lower.position)
  const a = thigh.length(),
    b = shin.length()
  const pole = new V(side * (front ? 0.39 : 0.24), 0, front ? -1 : 1)
  const contact = foot.position.clone(),
    from = contact.clone()
  const walk = (left ? 0 : 0.5) + (front ? 0.25 : 0)
  const gallop = front ? (left ? 0.59 : 0.48) : left ? 0 : 0.11
  let angle = 0,
    startAngle = 0,
    f = 1,
    duration = 0
  function plan(phase: number, travel: number, stride: number, run: number, moving: number) {
    const stance = mix(0.63, front ? 0.235 : 0.21, run)
    const t = (phase + 2 - mix(walk, gallop, run)) % 1
    const yaw = travel / radius
    const rest = track(travel, foot.position.x, foot.position.z)
    const offset = rotated(contact.subtract(track(travel)), Q.RotationAxis(V.Up(), -yaw))
    const late = offset.z < (front ? -0.69 : -2.77)
    const settle = stride === 0 && Math.hypot(contact.x - rest.x, contact.z - rest.z) > 0.025
    if (f === 1 && ((stride > 0 && (t >= stance || late)) || (settle && t >= stance))) {
      from.copyFrom(contact)
      startAngle = angle
      duration = Math.max(0.075, 1 - t)
      if (late && t < stance) duration = 0.36
      f = 0
    }
    return { stance, yaw, rest, moving, stride, run, travel }
  }
  function step(g: ReturnType<typeof plan>, advance: number) {
    const { stance, yaw, rest, moving, stride, run, travel } = g
    let lift = 0,
      pitch = 0
    if (f < 1) {
      f = clamp(f + advance / duration)
      const w = smooth(f),
        wave = Math.sin(Math.PI * f) ** 2
      const future = travel + ((1 - f) * duration + stance * 0.5) * stride
      const target = track(future, side * (front ? 1.31 : 0.76), front ? 0.51 : -1.7)
      V.LerpToRef(rest, target, moving, target)
      V.LerpToRef(from, target, w, contact)
      angle = mix(startAngle, mix(yaw, future / radius, moving), w)
      lift = wave * (0.22 + 0.12 * moving + run * (front ? 0.59 : 0.45))
      pitch = wave * (0.24 + 0.32 * run) * Math.cos(Math.PI * f)
    }
    const goal = rotated(contact.subtract(track(travel)), Q.RotationAxis(V.Up(), -yaw))
    goal.y = foot.position.y + lift
    return {
      goal,
      flat: Q.RotationYawPitchRoll(angle - yaw, pitch, 0),
      foot: foot.node,
      planted: f === 1,
    }
  }
  function solve(start: V, parentRotation: Q, { goal, flat }: ReturnType<typeof step>) {
    const axis = goal.subtract(start)
    const d = Math.min(a + b - 0.0001, Math.max(Math.abs(a - b) + 0.0001, axis.length()))
    axis.normalize()
    const along = (a * a - b * b + d * d) / (2 * d)
    const bend = pole.subtract(axis.scale(V.Dot(axis, pole))).normalize()
    const knee = axis.scale(along).add(bend.scale(Math.sqrt(Math.max(0, a * a - along * along))))
    const high = rotation(thigh, knee),
      low = rotation(shin, axis.scale(d).subtract(knee))
    upper.pose(high, parentRotation)
    lower.pose(low, high)
    foot.pose(flat, low)
  }
  return { front, origin, step, plan, solve, reach: a + b - 0.015 }
}

export function animateMass(root: AbstractMesh, rig: Skeleton) {
  const base = root.position.clone()
  root.position.setAll(0)
  root.computeWorldMatrix(true)
  const hips = joint(rig, 'Hips'),
    spine = joint(rig, 'Spine'),
    head = joint(rig, 'Skull'),
    jaw = joint(rig, 'Jaw')
  const rest = hips.node.position.clone()
  const back = spine.position.subtract(hips.position)
  const legs = [true, false].flatMap((front) =>
    [true, false].map((left) => limb(rig, front, left, front ? spine.position : hips.position)),
  )
  const arms = ['L', 'R'].map((side) => ({
    arm: joint(rig, `Reaper${side}`),
    blade: joint(rig, `Scythe${side}`),
  }))
  let phase = 0.66,
    travel = 0,
    speed = 0,
    mode = 0,
    time = 0,
    remaining = 0,
    impact = 0
  const contact: ReturnType<(typeof legs)[number]['step']>[] = []
  function tick(dt: number) {
    time += dt
    if (speed === 0 && mode !== 0) phase = 0.66
    const target = [0, 1.65, 7.6][mode]
    speed += Math.min(dt * 8, Math.max(-dt * 9, target - speed))
    const moving = smooth(clamp(speed / 1.65)),
      run = smooth(clamp((speed - 1.65) / 5.95))
    const rate = mix(0.69, 1.28, run),
      advance = dt * rate
    phase += advance
    travel += speed * dt
    root.position.copyFrom(base).addInPlace(track(travel))
    root.rotationQuaternion = Q.RotationAxis(V.Up(), travel / radius)
    const t = phase * tau,
      breath = Math.sin(time * 2.35),
      roll = Math.sin(t - 0.75) * (moving - run)
    const push = Math.cos(t - 0.91),
      catchFront = Math.cos(t - 4.25)
    const pelvis = Q.RotationYawPitchRoll(
      0.095 * roll,
      -0.045 * roll - 0.225 * run * push,
      -0.052 * roll - 0.052 * run,
    )
    const chest = Q.RotationYawPitchRoll(
      -0.079 * roll + 0.016 * Math.sin(time * 1.35),
      0.026 * breath + 0.105 * moving + 0.16 * run * catchFront,
      0.062 * roll - 0.1 * run,
    )
    const offset = new V(
      0.105 * roll + 0.1 * run,
      0.035 * breath - 0.155 * moving - 0.062 * roll * roll - 0.205 * run * push,
      0,
    )
    const mid = hips.position.add(rotated(back, pelvis))
    const sockets = legs.map((l, i) => {
      contact[i] = l.step(l.plan(phase, travel, speed / rate, run, moving), advance)
      const start = (l.front ? mid : hips.position).add(rotated(l.origin, l.front ? chest : pelvis))
      const delta = start.add(offset).subtract(contact[i].goal)
      const height = Math.sqrt(Math.max(0, l.reach ** 2 - delta.x ** 2 - delta.z ** 2))
      offset.y -= Math.max(0, delta.y - height)
      return start
    })
    hips.node.position.copyFrom(rest).addInPlace(offset)
    hips.pose(pelvis, Q.Identity())
    spine.pose(chest, pelvis)
    legs.forEach((l, i) => {
      l.solve(sockets[i].add(offset), l.front ? chest : pelvis, contact[i])
    })
    const look = Q.RotationYawPitchRoll(
      0.11 * Math.sin(time * 1.21) * (1 - moving) + 0.225 * moving,
      0.03 * breath - 0.055 * moving - 0.054 * run * catchFront,
      0.018 * roll - 0.04 * run,
    )
    head.pose(look, chest)
    jaw.pose(
      look.multiply(
        Q.RotationAxis(V.Right(), 0.052 + 0.05 * Math.sin(time * 2.35 - 0.48) + 0.09 * run),
      ),
      look,
    )
    arms.forEach(({ arm, blade }, i) => {
      const s = i === 0 ? 1 : -1
      const beat = s * roll * 0.1 + 0.085 * run * Math.sin(t - 0.42)
      const high = Q.RotationYawPitchRoll(
        s * (0.055 + 0.16 * run),
        -0.085 - 0.15 * moving + beat,
        s * (0.09 + 0.085 * moving),
      )
      arm.pose(high, chest)
      blade.pose(
        Q.RotationYawPitchRoll(
          -s * 0.055,
          -0.065 - 0.15 * moving - 0.085 * run + 0.04 * breath + beat * 0.55,
          s * 0.07,
        ),
        high,
      )
    })
    impact = run * catchFront + 0.25 * roll
  }
  tick(0)
  return {
    root,
    contact,
    get heading() {
      return travel / radius
    },
    get speed() {
      return speed
    },
    get impact() {
      return impact
    },
    setMode(value: number) {
      mode = value
    },
    step(dt: number) {
      remaining += dt
      while (remaining >= 1 / 120 - 1e-9) {
        tick(1 / 120)
        remaining -= 1 / 120
      }
    },
  }
}
