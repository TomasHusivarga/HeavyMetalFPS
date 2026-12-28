import { distance, elevation, move, point } from './map.ts'
import type { Emit, Game, Input } from './rules.ts'

export const suit = {
  height: 3,
  eye: 2.74,
  loweredEye: 1.94,
  radius: 0.54,
  burst: 0.2,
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
    recharge: 0,
    drive: point(0, 0),
    velocity: point(0, 0),
    landing: 0,
    stride: 0,
    boot: 0,
  }
}

export function stepLength(m: Game['motion']) {
  return (1.59 + 0.38 * m.sprint - 0.42 * m.low) * (1 - 0.425 * m.side)
}

function boost(g: Game, i: Input, dir: { x: number; z: number }, dt: number, emit: Emit) {
  const m = g.motion
  m.recharge = Math.max(0, m.recharge - dt)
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
  const speed = m.dash ? 14.8 : m.slide ? 4 + (7 * m.slide) / suit.slide : v
  move(g.player, drive.x * dt * speed, drive.z * dt * speed, suit.radius, g.power)
  m.velocity.x = (g.player.x - before.x) / dt
  m.velocity.z = (g.player.z - before.z) / dt
  const moved = distance(before, g.player)
  m.side = moved > 1e-5 ? Math.abs(((c * m.velocity.x + s * m.velocity.z) * dt) / moved) : 0
  groundContact(g, dt, moved, i.jump && !isLow, emit)
  m.dash = m.dash <= dt + 1e-8 ? 0 : m.dash - dt
  m.slide = Math.max(0, m.slide - dt)
  g.y = elevation(g.player) + g.feet + suit.eye - m.low * (suit.eye - suit.loweredEye)
  g.pace += moved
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
      m.boot = 0
    }
    if (!m.slide && !m.dash) {
      const stride = moved / stepLength(m)
      m.stride += stride
      m.boot += stride
      if (m.boot >= 1) {
        m.boot -= 1
        emit('step', g.player)
      }
    }
  }
}
