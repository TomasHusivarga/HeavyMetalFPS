import { distance, elevation, move, point } from './map.ts'
import type { Emit, Game, Input } from './rules.ts'

export const suit = {
  height: 3,
  eye: 2.74,
  loweredEye: 1.94,
  radius: 0.54,
  burst: 0.2,
  dashSpeed: 14.8,
  recharge: 1.15,
  slide: 0.44,
  walk: 5.9,
  sprint: 9.1,
  jump: 5,
  gravity: 18,
} as const

export function armorMotion() {
  return {
    side: 0,
    low: 0,
    sprint: 0,
    slide: 0,
    sliding: false,
    dash: 0,
    dashed: false,
    recharge: 0,
    drive: point(0, 0),
    velocity: point(0, 0),
    landing: 0,
    stride: 0.58,
    stepAge: 1,
    gait: 0,
    sway: 0,
    driveLoad: 0,
    brake: 0,
  }
}

export function stepLength(m: Game['motion']) {
  return (2.38 + 0.55 * m.sprint - 0.93 * m.low) * (1 - 0.135 * m.side)
}

function compression(age: number, attack: number, release: number) {
  if (age >= release) return 0
  if (age <= attack) return Math.sin((age / attack) * Math.PI * 0.5)
  return 0.5 + 0.5 * Math.cos((Math.PI * (age - attack)) / (release - attack))
}

export function weight(g: Game) {
  const m = g.motion
  const side = Math.cos(m.stride * Math.PI) * m.gait
  const load = (1 + 0.21 * m.sprint - 0.34 * m.low) * (1 - 0.8 * g.aim)
  const boot = compression(m.stepAge, 0.047, 0.224)
  const brake = m.brake > 0 ? compression(0.24 - m.brake, 0.065, 0.24) : 0
  const dip = boot - 0.18 * compression(m.stepAge, 0.226, 0.312)
  return {
    height: (0.045 * dip + 0.022 * brake) * load,
    roll: (0.026 * side + 0.038 * m.sway) * load,
    across: (0.0085 * side - 0.014 * m.sway) * load,
    drop: (0.012 * compression(m.stepAge, 0.082, 0.256) + 0.008 * m.gait - 0.011 * brake) * load,
    reach: (0.013 * brake - 0.018 * m.driveLoad) * load,
  }
}

function boost(g: Game, i: Input, dir: { x: number; z: number }, dt: number, emit: Emit) {
  const m = g.motion
  m.recharge = Math.max(0, m.recharge - dt * (1 + 0.18 * (g.run?.rank.rush ?? 0)))
  m.landing = Math.max(0, m.landing - dt)
  if (!g.feet && !m.dash && !m.slide && !i.jump) {
    if (i.dodge && !m.recharge && !i.crouch) {
      m.drive = dir.x || dir.z ? dir : point(Math.sin(g.yaw), -Math.cos(g.yaw))
      m.dash = suit.burst
      m.recharge = suit.recharge
      emit('dash', g.player)
    } else if (i.crouch && !m.sliding && m.sprint > 0.74 && i.forward > 0) {
      m.drive = dir
      m.slide = suit.slide
      emit('slide', g.player)
    }
  }
  m.sliding = i.crouch
}

function pullHook(g: Game, dt: number) {
  const tether = g.run?.tether
  if (!tether || tether.time <= 0) return
  const d = distance(tether.origin, g.player)
  if (g.motion.dash || d < 2) {
    tether.time = 0
    return
  }
  const k = Math.min(d - 2, Math.min(dt, tether.time) * 12) / d
  move(
    g.player,
    (tether.origin.x - g.player.x) * k,
    (tether.origin.z - g.player.z) * k,
    suit.radius,
    g.power,
  )
  tether.time = Math.max(0, tether.time - dt)
}

export function travel(g: Game, i: Input, dt: number, emit: Emit) {
  const m = g.motion
  const s = Math.sin(g.yaw),
    c = Math.cos(g.yaw)
  const length = Math.max(1, Math.hypot(i.forward, i.side))
  const dir = point((s * i.forward + c * i.side) / length, (s * i.side - c * i.forward) / length)
  boost(g, i, dir, dt, emit)
  const isLow = !!m.slide || i.crouch
  m.low = Math.min(1, Math.max(0, m.low + (isLow ? 1 : -1) * dt * 6))
  const running = i.sprint && !isLow && !i.aim && (i.forward || i.side)
  m.sprint = Math.max(0, Math.min(1, m.sprint + dt * (running ? 4 : -7)))
  const v = isLow ? 2.6 : suit.walk + (suit.sprint - suit.walk) * m.sprint
  const before = { ...g.player }
  const drive = m.dash || m.slide ? m.drive : dir
  m.dashed = m.dash > 0
  const speed = m.dash ? suit.dashSpeed : m.slide ? 4 + (7 * m.slide) / suit.slide : v
  move(g.player, drive.x * dt * speed, drive.z * dt * speed, suit.radius, g.power)
  pullHook(g, dt)
  m.velocity.x = (g.player.x - before.x) / dt
  m.velocity.z = (g.player.z - before.z) / dt
  const moved = distance(before, g.player)
  m.side = moved > 1e-5 ? Math.abs(((c * m.velocity.x + s * m.velocity.z) * dt) / moved) : 0
  const grounded = !m.dash && !m.slide && !g.feet
  const gait = grounded ? Math.min(1, moved / (dt * suit.walk)) : 0
  const lateral = grounded ? (c * m.velocity.x + s * m.velocity.z) / suit.walk : 0
  const forward = grounded ? (s * m.velocity.x - c * m.velocity.z) / suit.walk : 0
  const inertia = 1 - Math.exp(-14 * dt)
  m.stepAge = Math.min(1, m.stepAge + dt)
  m.brake = Math.max(0, m.brake - dt)
  if (grounded && gait < 0.06 && m.gait > 0.72 && !m.brake) {
    m.brake = 0.24
    emit('brace', g.player)
  }
  m.gait += (gait - m.gait) * inertia
  m.sway += (lateral - m.sway) * inertia
  m.driveLoad += (forward - m.driveLoad) * inertia
  groundContact(g, dt, moved, i.jump && !isLow, emit)
  m.dash = m.dash <= dt + 1e-8 ? 0 : m.dash - dt
  m.slide = Math.max(0, m.slide - dt)
  g.y = elevation(g.player) + g.feet + suit.eye - m.low * (suit.eye - suit.loweredEye)
}

function groundContact(g: Game, dt: number, moved: number, jump: boolean, emit: Emit) {
  const m = g.motion
  if (jump && !g.feet && !m.dash) {
    g.vy = suit.jump
    emit('jump', g.player)
  }
  const airborne = g.feet > 0
  g.vy -= suit.gravity * dt
  g.feet = Math.max(0, g.feet + g.vy * dt)
  if (!g.feet) {
    g.vy = 0
    if (airborne || (m.dash > 0 && m.dash <= dt + 1e-8)) {
      m.landing = 0.25
      emit(airborne ? 'land' : 'plant', g.player)
      m.stride = Math.ceil(m.stride)
      m.stepAge = 1
    }
    if (!m.slide && !m.dash) {
      const foot = Math.floor(m.stride)
      m.stride += moved / stepLength(m)
      if (Math.floor(m.stride) !== foot) {
        m.stepAge = 0
        emit('step', g.player)
      }
    }
  }
}
