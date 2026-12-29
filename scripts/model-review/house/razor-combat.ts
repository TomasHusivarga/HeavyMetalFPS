import { type AbstractMesh, Quaternion as Q, type Skeleton, Vector3 as V } from '@babylonjs/core'
import { joint, rotated, rotation } from '../joints'
import { razorFabric } from '../razor-fabric'
import { razorLeg } from '../razor-motion'
import { elevation } from './map'
import { clamp, ease, strike } from './razor-action'
import type { Foe } from './rules'

function suspension(f: Foe, pin: NonNullable<Foe['pin']>) {
  const t = Math.max(0, pin.age - pin.duration)
  const lift = ease(0, 0.075, pin.age)
  const outward = rotated(new V(-pin.dx, 0, -pin.dz), Q.RotationAxis(V.Up(), -f.angle))
  const swing = (rate: number) => lift * Math.cos(rate * t) * Math.exp(-4.2 * t)
  const rock = Q.RotationAxis(new V(outward.z, 0, -outward.x), 0.36 * swing(13))
  const sag = ease(0, 0.33, t)
  const hip = new V(0, pin.height - elevation(f), 0)
  const pelvis = Q.RotationYawPitchRoll(0, -0.14 * swing(11), 0.11 * f.arm * sag)
  const chest = rock.multiply(Q.RotationYawPitchRoll(-0.43, 0.23 * sag, -0.17 * f.arm * sag))
  const head = chest.multiply(Q.RotationYawPitchRoll(-0.19 * sag, 0.53 * sag + 0.18 * swing(16), 0))
  return { hip, pelvis, chest, head, swing, outward }
}

type Suspension = ReturnType<typeof suspension>

function groundOffset(f: Foe, local: V) {
  const offset = rotated(local, Q.RotationAxis(V.Up(), f.angle))
  return elevation({ x: f.x + offset.x, z: f.z + offset.z }) - elevation(f)
}

function weaponArm(rig: Skeleton, side: string, sign: number) {
  const arm = joint(rig, `Arm${side}`),
    blade = joint(rig, `Blade${side}`)
  const upper = blade.position.subtract(arm.position)
  const steel = sign < 0 ? new V(-0.334, -0.89, 0.38) : new V(0.17, -0.478, 0.466)
  const gesture = (a: V, b: V) => [rotation(upper, a), rotation(steel, b)]
  const load = gesture(new V(sign, 0.74, -0.45), new V(sign * 1.1, 0.98, -0.21))
  const swing = gesture(new V(0.37 * sign, 0.44, 1), new V(0.06 * sign, 0.46, 1))
  const across = gesture(new V(0.075 * sign, -0.22, 1), new V(-sign * 0.95, -0.69, 0.87))
  const guard = gesture(new V(sign, -0.29, 0.34), new V(sign * 0.46, -0.54, 0.48))
  const brace = gesture(new V(sign, -0.23, -0.52), new V(sign * 0.72, -0.63, -0.44))
  const thrown = Q.RotationYawPitchRoll(0.18 * sign, -0.83, sign * 0.91)
  const landing = [
    Q.RotationYawPitchRoll(sign > 0 ? 0.69 : 0.29, sign > 0 ? 1.24 : 0.22, 0.39 * sign),
    Q.RotationYawPitchRoll(0.13 * sign, sign > 0 ? 1.197 : 0.229, 0.46 * sign),
  ]
  function suspend(f: Foe, pin: Suspension) {
    const reach = pin.swing(10 + sign)
    const high = rotation(upper, new V(0.47 * sign, -1, 0.15).add(pin.outward.scale(1.3 * reach)))
    // Let each blade tip swing out over a rising floor.
    const tip = sign < 0 ? new V(-0.74, 0, 1.16) : new V(0.85, 0, 0.63)
    const clearance = pin.hip.y - Math.max(-0.14, groundOffset(f, tip))
    const drop = new V(0.32 * sign, -1, 0.23)
    if (sign < 0) {
      drop.z = 1.25 - 0.7 * ease(0.82, 1.26, clearance)
      drop.y += 0.74 * (1 - ease(0.5, 0.94, clearance))
    } else drop.z += 0.89 * (1 - ease(0.55, 0.84, clearance))
    arm.pose(high, pin.chest)
    blade.pose(rotation(steel, drop.add(pin.outward.scale(1.6 * pin.swing(8 + sign)))), high)
  }
  function animate(
    f: Foe,
    chest: Q,
    action: ReturnType<typeof strike>,
    drive: number,
    flinch: number,
    tip: Q,
    fall: number,
  ) {
    const lead = sign === f.arm
    const arc = drive * sign
    const armSwing = Q.RotationYawPitchRoll(-0.17, arc, sign * (0.09 + 0.18 * Math.abs(arc)))
    const bladeSwing = Q.RotationYawPitchRoll(-0.12, 0.85 * arc - 0.18, 0.14 * sign * Math.abs(arc))
    function pose(start: Q, index: number) {
      let result = start
      if (lead && action.active) {
        const prep = Q.Slerp(
          load[index],
          swing[index],
          clamp(action.strike / (action.draw + action.strike || 1)),
        )
        result = Q.Slerp(
          start,
          Q.Slerp(prep, across[index], action.cut / action.active),
          action.active,
        )
      } else if (action.active) {
        result = Q.Slerp(
          start,
          Q.Slerp(guard[index], brace[index], clamp(action.strike + action.cut)),
          action.active,
        )
      }
      const sideWeight = clamp(0.65 + sign * f.twist * 0.35)
      if (flinch > 0)
        result = Q.RotationYawPitchRoll(
          0.26 * sign * flinch,
          flinch * (0.41 + sideWeight),
          sign * flinch * 0.45,
        ).multiply(result)
      if (fall > 0) {
        const folded = tip.multiply(landing[index])
        result = Q.Slerp(
          result,
          Q.Slerp(thrown, folded, ease(0.16, 0.88, fall)),
          ease(0, 0.35, fall),
        )
      }
      return result
    }
    const high = pose(armSwing, 0)
    arm.pose(high, chest)
    blade.pose(pose(bladeSwing, 1), high)
  }
  return { animate, suspend }
}

function footwork(rig: Skeleton, side: string, sign: number, hips: ReturnType<typeof joint>) {
  const leg = razorLeg(rig, side, hips)
  const sole = leg.foot.position
  const pos = sole.clone()
  function suspend(f: Foe, pin: Suspension) {
    const kick = pin.swing(12 - sign)
    const ankle = pin.hip.add(new V(sign * 0.38, -0.89, 0.19 + sign * 0.12))
    ankle.addInPlace(pin.outward.scale(0.52 * kick))
    const ground = groundOffset(f, ankle)
    const toe = groundOffset(f, ankle.add(new V(0.12 * sign, 0, 0.26)))
    ankle.y = Math.max(sole.y + Math.max(ground, toe) + 0.04, ankle.y) + 0.24 * Math.abs(kick)
    leg.solve(pin.hip, pin.pelvis, ankle, Q.RotationYawPitchRoll(sign * 0.22, 0.35 * kick, 0))
  }
  function animate(
    f: Foe,
    hip: V,
    pelvis: Q,
    step: number,
    walk: number,
    run: number,
    action: ReturnType<typeof strike>,
    footBlend: number,
    strafe: number,
    turn: Q,
  ) {
    const cycle = (step + (sign > 0 ? 0.5 : 0)) % 1
    const stance = 0.54 - 0.22 * run
    const t = clamp((cycle - stance) / (1 - stance))
    const stride =
      (cycle < stance ? stance / 2 - cycle : (ease(0, 1, t) - 0.5) * stance) *
      (1.54 + run * 1.41) *
      walk
    const lift = Math.sin(t * Math.PI) ** 2 * (0.17 + 0.19 * run) * walk
    const load = (f.arm === sign ? 1 : -1) * action.lean
    const rest = sign > 0 ? -0.22 : 0.125
    const x =
      0.05 + sign * (0.549 - 0.217 * walk - 0.07 * run + 0.04 * action.active) + stride * strafe
    const z = rest * (1 - walk) + stride * (1 - Math.abs(strafe)) + 0.23 * load
    const target = new V(x, sole.y + lift, z)
    const offset = rotated(target, Q.RotationAxis(V.Up(), f.angle))
    const ground = elevation({ x: f.x + offset.x, z: f.z + offset.z })
    target.y += Math.min(0.27, Math.max(-0.27, ground - elevation(f)))
    const falling = ease(0.17, 0.79, f.fall)
    const heel = hip.add(
      rotated(new V(0.42 * sign + 0.07, -0.91 + sign * 0.114, 0.16 + sign * 0.084), turn),
    )
    heel.y = sole.y * 0.647 + 0.36 * Math.sin(Math.PI * falling) * (1 + sign * 0.51)
    V.LerpToRef(target, heel, falling, target)
    V.LerpToRef(pos, target, footBlend, pos)
    const flat = Q.RotationYawPitchRoll(sign * 0.094, -0.72 * lift, 0)
    const pole = V.Lerp(
      new V(sign * 0.52, 0, 1),
      rotated(
        new V(sign * 0.92, 1, 0),
        Q.RotationAxis(V.Up(), Math.atan2(-Math.sin(f.knock), -Math.cos(f.knock))),
      ),
      falling,
    )
    leg.solve(hip, pelvis, pos, Q.Slerp(flat, turn, falling * 0.73), pole)
  }
  return { animate, suspend }
}

export function combatPose(rig: Skeleton, meshes: AbstractMesh[]) {
  const cloth = razorFabric(meshes, rig)
  const hips = joint(rig, 'Hips'),
    spine = joint(rig, 'Spine'),
    skull = joint(rig, 'Skull'),
    jaw = joint(rig, 'Jaw')
  const mane = joint(rig, 'Mane'),
    hide = joint(rig, 'Hide')
  const feet = [footwork(rig, 'L', -1, hips), footwork(rig, 'R', 1, hips)]
  const arms = [weaponArm(rig, 'L', -1), weaponArm(rig, 'R', 1)]
  let previous: Foe | undefined,
    oldX = 0,
    oldZ = 0,
    phase = 0,
    walk = 0,
    run = 0,
    remaining = 0,
    hit = -1
  const identity = Q.Identity()
  let dirty = false
  function rebind(f: Foe) {
    if (previous) cloth.reset()
    dirty = true
    previous = f
    oldX = f.x
    oldZ = f.z
    phase = 0.32 + 0.27 * f.id
    walk = run = remaining = 0
    hit = -1
  }
  function advanceCloth(f: Foe, dt: number) {
    remaining += dt
    while (remaining >= 1 / 120 - 1e-8) {
      cloth.tick(f.speed, f.angle, f.age - remaining)
      dirty = true
      remaining -= 1 / 120
    }
  }
  function advanceStride(f: Foe, dt: number) {
    const rebound = previous !== f
    if (rebound) rebind(f)
    const dx = f.x - oldX,
      dz = f.z - oldZ
    const distance = Math.hypot(dx, dz)
    const side =
      distance > 1e-5
        ? Math.max(-1, Math.min(1, (dx * Math.cos(f.angle) - dz * Math.sin(f.angle)) / distance))
        : 0
    oldX = f.x
    oldZ = f.z
    const moving = f.speed > 0 && f.hp > 0
    const blend = 1 - Math.exp(-dt * 15)
    walk += (Number(moving) - walk) * blend
    run += (Number(moving && f.speed > 3) - run) * blend
    if (moving) phase += Math.min(0.48, distance) / (1.54 + 1.41 * run)
    return { side, rebound }
  }
  function update(f: Foe, dt: number) {
    const { side, rebound } = advanceStride(f, dt)
    const breath = Math.sin(3.2 * f.age + f.id)
    const swing = Math.sin(phase * Math.PI * 2)
    const attack = strike(f)
    const since = f.age - f.hitAt
    if (hit !== f.hitAt) {
      cloth.gust()
      hit = f.hitAt
    }
    if (f.pin) {
      const pin = suspension(f, f.pin)
      const { hip, pelvis, chest, head } = pin
      hips.node.position.copyFrom(hip)
      hips.pose(pelvis, identity)
      spine.pose(chest, pelvis)
      skull.pose(head, chest)
      jaw.pose(head.multiply(Q.RotationAxis(V.Right(), 0.21)), head)
      mane.pose(head, head)
      hide.pose(pelvis, pelvis)
      for (const arm of arms) arm.suspend(f, pin)
      for (const foot of feet) foot.suspend(f, pin)
      advanceCloth(f, dt)
      return
    }
    const recoil = ease(0, 0.044, since) * (1 - ease(0.067, f.rammed ? 0.55 : 0.35, since))
    const high = ease(1.35, 1.88, f.wound)
    const fall = f.fall
    const down = ease(0.073, 0.696, fall)
    const bounce = Math.sin(Math.PI * clamp((fall - 0.696) / 0.225))
    const axis = new V(Math.cos(f.knock), 0, -Math.sin(f.knock))
    const fallYaw = Math.atan2(-Math.sin(f.knock), -Math.cos(f.knock))
    const tip = Q.RotationYawPitchRoll(
      fallYaw * down,
      -1.47 * down + 0.105 * bounce,
      0.018 * f.twist * down,
    )
    const hip = hips.position.clone()
    hip.x -= 0.05 + 0.054 * walk * swing - 0.064 * attack.lean * f.arm
    hip.z += 0.105 * (attack.strike + attack.cut) - 0.094 * attack.draw
    hip.y +=
      0.014 * breath +
      walk * (-0.102 - 0.045 * Math.cos(4 * Math.PI * phase)) -
      0.19 * attack.draw -
      0.17 * attack.cut -
      0.08 * recoil
    hip.y +=
      (0.369 - hip.y) * down + 0.104 * bounce + 0.118 * Math.sin(Math.PI * clamp(fall / 0.62))
    const pelvis = tip.multiply(
      Q.RotationYawPitchRoll(
        0.17 * walk * swing + 0.21 * f.arm * attack.lean,
        -0.28 * down,
        0.052 * swing * walk,
      ),
    )
    const twist =
      -0.435 - 0.21 * walk * swing + 0.62 * f.arm * attack.lean + 0.42 * f.twist * recoil
    const lean = -0.075 + 0.13 * run + 0.038 * breath + 0.241 * attack.draw + 0.236 * attack.cut
    const thrown = Q.RotationAxis(axis, recoil * (0.26 + 0.26 * high))
    const chest = tip
      .multiply(thrown)
      .multiply(
        Q.Slerp(
          Q.RotationYawPitchRoll(twist, lean, 0.088 * walk * swing + 0.18 * recoil * f.twist),
          Q.RotationAxis(V.Right(), -0.548 + 0.055 * bounce).multiply(
            Q.RotationAxis(V.Up(), -0.47),
          ),
          down,
        ),
      )
    const head = tip
      .multiply(Q.RotationAxis(axis, recoil * (0.35 + 0.46 * high)))
      .multiply(
        Q.Slerp(
          Q.RotationYawPitchRoll(
            -0.215 + 0.04 * breath - 0.09 * attack.lean * f.arm,
            -0.127 + 0.024 * breath - 0.105 * attack.active,
            0.07 * swing * walk + 0.26 * recoil * f.twist,
          ),
          Q.RotationYawPitchRoll(0.931, 0.161 + 0.16 * bounce, 0.03),
          down,
        ),
      )
    hips.node.position.copyFrom(hip)
    hips.pose(pelvis, identity)
    spine.pose(chest, pelvis)
    skull.pose(head, chest)
    jaw.pose(
      head.multiply(
        Q.RotationAxis(
          V.Right(),
          0.04 + 0.037 * breath + 0.22 * attack.active + 0.19 * recoil + 0.095 * fall,
        ),
      ),
      head,
    )
    mane.pose(head.multiply(Q.RotationAxis(V.Right(), 0.138 * down)), head)
    hide.pose(pelvis.multiply(Q.RotationAxis(V.Right(), 1.18 * down)), pelvis)
    for (const arm of arms)
      arm.animate(f, chest, attack, 0.047 * breath + 0.565 * walk * swing, recoil, tip, fall)
    const footBlend = rebound || f.age < 0.03 ? 1 : 1 - Math.exp(-dt * 38)
    for (const foot of feet)
      foot.animate(f, hip, pelvis, phase, walk, run, attack, footBlend, side, tip)
    advanceCloth(f, dt)
  }
  return {
    update,
    upload() {
      if (!dirty) return
      cloth.upload()
      dirty = false
    },
  }
}
