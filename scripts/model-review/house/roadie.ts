import {
  type AbstractMesh,
  DirectionalLight,
  ImportMeshAsync,
  Mesh,
  type PBRMaterial,
  Quaternion as Q,
  type Scene,
  type Skeleton,
  TransformNode,
  Vector3 as V,
} from '@babylonjs/core'
import { joint, rotated, rotation } from '../joints'
import { binary } from './assets'
import { groundShade } from './ground-shade'
import { elevation, liftDrop, move, onLift } from './map'
import { stepLength, suit } from './roadie-motion'
import type { Game } from './rules'

const identity = Q.Identity()
const smooth = (t: number) => t * t * (3 - 2 * t)
const sat = (x: number) => Math.max(0, Math.min(1, x))
const heightAt = (x: number, z: number, exit: number) =>
  elevation({ x, z }) - (onLift({ x, z }) ? liftDrop(exit) : 0)

function leg(rig: Skeleton, side: string, waist: V) {
  const thigh = joint(rig, `Thigh${side}`),
    shin = joint(rig, `Shin${side}`),
    foot = joint(rig, `Foot${side}`)
  const socket = thigh.position.subtract(waist)
  const upper = shin.position.subtract(thigh.position),
    lower = foot.position.subtract(shin.position)
  const a = upper.length(),
    b = lower.length()
  const sign = side === 'L' ? 1 : -1
  const pole = new V(sign * 0.58, 0, 1)
  const rest = foot.position
  const tread = [-1, 1].flatMap((side) =>
    [-0.18, 0.12, 0.42].map((z) => new V(side * 0.19, -rest.y, z)),
  )
  const corner = new V()
  const shadow = groundShade(foot.node.getScene(), 0.74, 1.02)
  const stride = new V(),
    shoe = new V(),
    pivot = new V()
  let sole = Q.Identity()
  function advanceShoe(g: Game, dt: number, yaw: number, speed: number) {
    const m = g.motion
    const cycle = (m.stride * 0.5 + (side === 'L' ? 0.5 : 0)) % 1
    const stance = 0.34 - 0.065 * m.sprint - 0.071 * m.side * (1 - m.sprint)
    const swing = sat((cycle - stance) / (1 - stance))
    const lift = Math.sin(swing * Math.PI) ** 1.32
    const arc =
      cycle < stance
        ? stance - 2 * cycle
        : (2 * smooth(swing) - 1) * stance -
          1.6 * (1 - stance) * swing * (1 - swing) * (1 - 2 * swing)
    const s = Math.sin(yaw),
      c = Math.cos(yaw)
    const v = m.velocity
    const gait = sat(speed / 2.5) * (1 - sat(g.feet * 4))
    const reach = (arc * stepLength(m) * gait) / Math.max(1, speed)
    const target = new V(
      (-c * v.x - s * v.z) * reach,
      lift * gait * (0.19 + 0.11 * m.sprint),
      (s * v.x - c * v.z) * reach,
    )
    if (m.slide > 0 || m.dash > 0) target.set(sign * 0.064, 0, sign * 0.385)
    if (g.feet > 0) target.set(sign * 0.048, sign > 0 ? 0.24 : 0.11, sign * 0.23)
    const planted = gait === 1 && !m.slide && !m.dash && !g.feet
    if (!g.time || g.time <= dt) stride.setAll(0)
    const rate = planted
      ? Math.min(1, (dt * 22) / Math.max(0.001, V.Distance(stride, target)))
      : 1 - Math.exp(-dt * 30)
    V.LerpToRef(stride, target, rate, stride)
    const idle = 1 - sat(speed / 1.5)
    rest.addToRef(stride, shoe)
    shoe.z += 0.245 + 0.07 * m.low + idle * (0.059 + sign * 0.095)
    shoe.x += sign * (0.065 + 0.087 * m.low + 0.108 * m.side)
    return 0.14 * lift * gait
  }
  let facing = 0,
    turnTime = 0,
    from = 0,
    to = 0
  function pivotStep(g: Game, dt: number, yaw: number, speed: number) {
    const delta = Math.atan2(Math.sin(yaw - facing), Math.cos(yaw - facing))
    if (
      g.time <= dt ||
      g.feet ||
      speed > 0.01 ||
      g.motion.slide ||
      g.motion.dash ||
      g.exit ||
      Math.abs(delta) > 1.3
    ) {
      facing = yaw
      turnTime = 0
      return 0
    }
    if (!turnTime && Math.abs(delta) > 0.31) {
      from = facing
      to = from + delta
      turnTime = sign * delta > 0 ? 0.267 : 0.156
    }
    if (!turnTime) return 0
    turnTime = Math.max(0, turnTime - dt)
    const t = sat(1 - turnTime / 0.156)
    facing = from + (to - from) * smooth(t)
    return 0.11 * Math.sin(t * Math.PI)
  }
  function plant(
    g: Game,
    root: AbstractMesh,
    hips: V,
    twist: Q,
    dt: number,
    yaw: number,
    offset: number,
  ) {
    const s = Math.sin(yaw),
      c = Math.cos(yaw)
    const speed = Math.hypot(g.motion.velocity.x, g.motion.velocity.z)
    const toe = advanceShoe(g, dt, yaw, speed)
    const raised = pivotStep(g, dt, yaw, speed)
    const fc = Math.cos(facing),
      fs = Math.sin(facing)
    const world = { ...g.player }
    move(
      world,
      -fc * shoe.x + fs * (shoe.z - offset),
      -fs * shoe.x - fc * (shoe.z - offset),
      0.24,
      g.power,
    )
    const { x, z } = world
    shoe.x = -c * (x - root.position.x) - s * (z - root.position.z)
    shoe.z = s * (x - root.position.x) - c * (z - root.position.z)
    const center = elevation({ x, z })
    shadow(
      x + 0.11 * fs,
      heightAt(x + 0.11 * fs, z - 0.11 * fc, g.exit),
      z - 0.11 * fc,
      0.96 - sat(g.feet + stride.y + raised) * 0.66,
      -facing,
    )
    const slope = (elevation({ x, z: z + 0.24 }) - elevation({ x, z: z - 0.24 })) / 0.48
    const normal = new V(s * slope, 1, c * slope).normalize()
    sole = rotation(V.Up(), normal).multiply(
      Q.RotationYawPitchRoll(sign * 0.072 + yaw - facing, toe, 0),
    )
    // A rigid sole can bridge the start and end of a ramp.
    let rise = rest.y * (1 / normal.y - 1)
    for (const pad of tread) {
      pad.rotateByQuaternionToRef(sole, corner)
      const deck = elevation({ x, z: z - s * corner.x - c * corner.z })
      rise = Math.max(rise, deck - center - corner.y - rest.y)
    }
    shoe.y += heightAt(x, z, g.exit) + g.feet - root.position.y + rise + raised
    pivot.copyFrom(rotated(socket, twist))
    const legSpan = (hips.x + pivot.x - shoe.x) ** 2 + (hips.z + pivot.z - shoe.z) ** 2
    return shoe.y - pivot.y + Math.sqrt(Math.max(0, (a + b - 0.002) ** 2 - legSpan))
  }
  function solve(hips: V, twist: Q) {
    const delta = shoe.subtract(hips).subtractInPlace(pivot)
    const d = Math.min(a + b - 0.0001, Math.max(Math.abs(a - b) + 0.01, delta.length()))
    delta.normalize()
    const along = (a * a - b * b + d * d) / (2 * d)
    const bend = pole.subtract(delta.scale(V.Dot(pole, delta))).normalize()
    const knee = delta.scale(along).add(bend.scale(Math.sqrt(Math.max(0, a * a - along * along))))
    const u = rotation(upper, knee),
      l = rotation(lower, delta.scale(d).subtract(knee))
    thigh.pose(u, twist)
    shin.pose(l, u)
    foot.pose(sole, l)
  }
  return {
    plant,
    solve,
    preview(root: AbstractMesh) {
      const p = rotated(rest, root.rotationQuaternion ?? identity).add(root.position)
      shadow(p.x, 0, p.z + 0.094, 1, -0.53)
    },
  }
}

function socket(meshes: AbstractMesh[], rig: Skeleton, side: string, edge: DirectionalLight) {
  const wrist = joint(rig, `Hand${side}`).position
  const elbow = joint(rig, `Forearm${side}`).position
  return (owner: TransformNode, position: V, direction: V, scale: number) => {
    const scene = owner.getScene()
    const mount = new TransformNode(`Wrist ${side}`, scene)
    mount.parent = owner
    mount.position.copyFrom(position)
    const y = direction.normalize()
    const x = V.Cross(y, new V(side === 'R' ? -0.9 : 0.9, 0.44, 0)).normalize()
    const z = V.Cross(x, y).normalize()
    const bind = rotation(V.Up(), elbow.subtract(wrist))
    mount.rotationQuaternion = Q.RotationQuaternionFromAxis(x, y, z).multiply(bind.conjugate())
    mount.scaling.setAll(scale)
    for (const part of meshes) {
      if (!part.name.startsWith(`Bracer${side}`)) continue
      const copy = part.clone(`Cuff ${side}`, mount, true)
      if (!copy) throw Error(`Missing bracer ${side}`)
      copy.skeleton = null
      edge.includedOnlyMeshes.push(copy)
      copy.position.copyFrom(wrist).negateInPlace()
      copy.rotationQuaternion = Q.Identity()
      copy.scaling.setAll(1)
      copy.renderingGroupId = 2
      copy.isVisible = true
      copy.alwaysSelectAsActiveMesh = true
    }
    return mount
  }
}

export type Bracer = ReturnType<typeof socket>

export async function roadie(scene: Scene, data: string) {
  const asset = await ImportMeshAsync(await binary(data), scene, { pluginExtension: '.glb' })
  const rig = asset.skeletons[0]
  const root = asset.meshes[0]
  const parts = asset.meshes.filter((m) => m instanceof Mesh && m.getTotalVertices())
  const edge = new DirectionalLight('Welder rim', new V(0.7, -0.5, -0.36), scene)
  edge.diffuse.set(1, 0.84, 0.65)
  edge.intensity = 4.8
  edge.renderPriority = 10
  edge.includedOnlyMeshes.push(...parts)
  for (const p of parts) {
    p.isPickable = false
    const mat = p.material as PBRMaterial
    mat.maxSimultaneousLights = 9
    mat.enableSpecularAntiAliasing = true
    mat.metallicF0Factor = 0.68
    if (mat.name === 'Arc') mat.emissiveColor.set(2.8, 0.018, 0.002)
    p.alwaysSelectAsActiveMesh = true
  }
  const waist = joint(rig, 'Waist'),
    chest = joint(rig, 'Chest'),
    rag = joint(rig, 'Rag')
  const intro = asset.animationGroups[0]
  intro.stop()
  const grip = joint(rig, 'UpperL'),
    free = joint(rig, 'ForearmL')
  const legs = ['R', 'L'].map((side) => leg(rig, side, waist.position))
  const lower = parts.filter((p) => /^(Sabatons|Struts|Belt|Tour shirt|Breastplate)/.test(p.name))
  const freeArm = parts.filter((p) => /^(ActuatorsL|BracerL|FistL)/.test(p.name))
  const right = socket(parts, rig, 'R', edge),
    left = socket(parts, rig, 'L', edge)
  let menu: boolean | undefined
  function showBody(preview: boolean) {
    if (preview) intro.start(false).pause()
    else intro.stop()
    menu = preview
    for (const p of parts) {
      p.isVisible = preview || lower.includes(p)
      p.renderingGroupId = preview ? 0 : 1
    }
  }
  return {
    right,
    left,
    pose(g: Game, dt: number, preview: boolean, yaw: number, clock = 0) {
      if (preview !== menu) showBody(preview)
      if (preview) {
        const fps = intro.targetedAnimations[0].animation.framePerSecond
        intro.goToFrame(Math.min(intro.to, intro.from + clock * fps))
        const aspect = scene.activeCamera ? scene.getEngine().getAspectRatio(scene.activeCamera) : 1
        root.position.set(Math.max(0.84, Math.min(1.84, 0.85 * aspect)), 0, 25.44)
        root.rotationQuaternion = Q.RotationAxis(V.Up(), -0.53)
        for (const foot of legs) foot.preview(root)
        return
      }
      const m = g.motion
      const fall = liftDrop(g.exit)
      const c = Math.cos(yaw),
        s = Math.sin(yaw)
      const crouch = smooth(m.low)
      const rush = Math.sin((Math.PI * m.dash) / suit.burst)
      const compress = Math.sin((Math.PI * m.landing) / 0.25)
      const moving = m.gait
      const stride = Math.sin(m.stride * Math.PI) * moving
      const offset = 0.432 + 0.15 * crouch
      root.position.set(
        g.player.x - s * offset,
        elevation(g.player) + g.feet - fall,
        g.player.z + c * offset,
      )
      root.rotationQuaternion = Q.RotationAxis(V.Up(), Math.PI - yaw)
      const hips = waist.node.position
      hips.copyFrom(waist.position)
      hips.y -=
        0.028 + 0.5 * crouch + 0.102 * compress + 0.122 * rush + 0.13 * moving + 0.04 * stride ** 2
      const twist = Q.RotationYawPitchRoll(0.085 * stride, 0, 0.022 * stride)
      waist.pose(twist, identity)
      chest.node.position.z = -0.145
      chest.node.scaling.z = 0.83
      chest.node.scaling.y = 1 - 0.225 * crouch
      const breath = Math.sin(g.time * 2.35)
      const lean = Q.RotationYawPitchRoll(
        -0.055 * stride,
        -0.285 - 0.076 * crouch + 0.008 * breath,
        0,
      )
      chest.pose(lean, twist)
      for (const p of freeArm) p.isVisible = g.weapon === 'jaw' && !g.reload && !g.draw
      const raised = Q.RotationYawPitchRoll(0.072, -0.35 + 0.065 * stride - 0.12 * rush, 0.092)
      grip.pose(raised, lean)
      free.pose(
        Q.RotationYawPitchRoll(
          -0.134,
          -0.824 + 0.104 * stride - 0.16 * crouch + 0.018 * breath,
          -0.1,
        ),
        raised,
      )
      rag.pose(
        Q.RotationYawPitchRoll(
          -stride * 0.14,
          0.028 - 0.17 * crouch - 0.084 * moving - 0.11 * stride,
          0.06 * stride,
        ),
        twist,
      )
      for (const foot of legs)
        hips.y = Math.min(hips.y, foot.plant(g, root, hips, twist, dt, yaw, offset))
      for (const foot of legs) foot.solve(hips, twist)
    },
  }
}
