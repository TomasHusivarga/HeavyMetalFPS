import { chase, clear, distance, move, point } from '../house/map.ts'
import { cleaver } from '../house/razor-action.ts'
import type { Emit, Foe, Session } from '../house/rules.ts'
import { hammerRecovery, railRecovery } from './champion-lanes.ts'
import { burst, type Contact, explode, hit, hurt } from './damage.ts'
import { bombard, pressPhaseRange, shootFan, shootRails, stomp } from './hazards.ts'
import { local, terrain } from './land.ts'
import { halfWidth, laneReach, reach, rushDuration, rushLength } from './lane.ts'
import { tell } from './rewards.ts'
import {
  type Attack,
  cast,
  champion,
  enemyName,
  groundContact,
  levelY,
  pressFall,
  tank,
} from './roster.ts'
import { caches } from './venues.ts'

const jumpTaught = new WeakSet<Session>()

function leadTime(g: Session, f: Foe, attack: Attack, duration: number) {
  if (attack === 'split') return 0
  if (attack === 'hook') return 0.18
  if (attack === 'shell' || attack === 'salvo') return 1.31
  if (attack === 'spit') return Math.min(1.34, duration + distance(f, g.player) / 16)
  return duration * (attack === 'charge' ? 0.77 : 0.62)
}

function wind(g: Session, f: Foe, attack: Attack, duration: number, emit: Emit) {
  f.attack = attack
  f.wind = f.charge = duration
  if (attack === 'split') tell(g, 'Split Rail   /   Stay between the lines', 1.45)
  if (attack === 'smash' && !jumpTaught.has(g)) {
    jumpTaught.add(g)
    tell(g, 'Shockwave   /   Jump the ring', 1.45)
  }
  const v = g.motion.velocity
  const lead = leadTime(g, f, attack, duration)
  const mark = point(g.player.x + v.x * lead, g.player.z + v.z * lead)
  const forward = (mark.x - f.x) * (g.player.x - f.x) + (mark.z - f.z) * (g.player.z - f.z)
  const overshot = attack === 'spit' && forward <= 0
  f.mark = !overshot && clear(g.player, mark, true) ? mark : point(g.player.x, g.player.z)
  f.angle = Math.atan2(f.mark.x - f.x, f.mark.z - f.z)
  f.arm *= -1
  f.speed = 0
  f.combo++
  f.lunge = Math.min(distance(f, f.mark), f.kind === 'press' ? 21 : attack === 'claw' ? 4.7 : 11)
  if (f.kind !== 'razorwire' || distance(f, g.player) < 5)
    emit(attack === 'charge' ? 'alert' : 'windup', f)
}
function wounded(g: Session, f: Foe) {
  return g.foes.filter(
    (o) =>
      o !== f &&
      o.live &&
      !o.spawn &&
      o.kind !== 'press' &&
      o.hp > 0 &&
      o.hp < o.max &&
      distance(o, f) < 12 &&
      clear(o, f, true),
  )
}
function clawAvailable(g: Session, f: Foe, d: number) {
  const reach = f.kind === 'snare' ? 4.8 : f.kind === 'razorwire' ? 3.16 : 3.76
  if (d >= reach) return false
  return !g.foes.some(
    (o) =>
      o !== f && o.live && o.hp > 0 && o.charge > 0 && o.attack === 'claw' && distance(f, o) < 2.9,
  )
}

function pressAttack(f: Foe, d: number): Attack | undefined {
  if (d > 34) return
  if (d < 7) return 'smash'
  if (f.combo % 3 === 0) return 'charge'
  return f.combo % 3 === 1 ? 'salvo' : 'spit'
}

function sideAttack(g: Session, f: Foe, d: number): Attack | undefined {
  if (f.variant === 'hammer') {
    if (d >= 13) return
    if (f.combo % 2 === 0) return 'smash'
    if (clawAvailable(g, f, d)) return 'claw'
    return
  }
  if (d < 24) return f.combo % 2 ? 'spit' : 'split'
}
function chooseAttack(g: Session, f: Foe, d: number): Attack | undefined {
  if (!clear(f, g.player, true) || f.recovery > 0) return
  if (champion(f)) return sideAttack(g, f, d)
  if (f.variant === 'fuse' && d < 4.2) return 'fuse'
  if (f.variant === 'hook' && d > 5 && d < 14) return 'hook'
  if (f.variant === 'choir' && f.combo % 2 === 0 && d < 26 && wounded(g, f).length) return 'heal'
  if (f.kind === 'press') return pressAttack(f, d)
  if (f.kind === 'kiln' && d < 26) return 'shell'
  if (f.kind === 'reliquary' && d < 21) return 'spit'
  if (f.kind === 'jaw-heavy' && d < 11) return 'charge'
  if (clawAvailable(g, f, d)) return 'claw'
}

function attackDuration(f: Foe, attack: Attack) {
  switch (attack) {
    case 'split':
      return 1.2
    case 'fuse':
      return 0.74
    case 'hook':
      return 0.93
    case 'heal':
      return 0.87
    case 'shell':
      return 0.79
    case 'spit':
      return f.kind === 'press' ? 0.9 : 0.73
    case 'charge':
      return f.kind === 'press' ? 1.58 : 1.08
    case 'salvo':
    case 'smash':
      return f.variant === 'hammer' ? 1.05 : 0.9
    case 'claw':
      if (f.kind === 'razor') return cleaver.windup + cleaver.rush
      return f.kind === 'razorwire' ? 0.51 : 0.71
  }
}
function hook(g: Session, f: Foe, emit: Emit) {
  const dx = Math.sin(f.angle),
    dz = Math.cos(f.angle)
  const x = g.player.x - f.x,
    z = g.player.z - f.z
  const forward = x * dx + z * dz,
    side = x * dz - z * dx
  const reach = laneReach(g, f, dx, dz)
  const caught =
    forward > 0 &&
    forward < reach &&
    Math.abs(side) < halfWidth(f) &&
    clear(g.player, f, true) &&
    !g.motion.dash &&
    !g.run.shield
  const end = caught ? g.player : point(f.x + dx * reach, f.z + dz * reach)
  burst(g, 'hook', f, levelY(f), 0.11, 0.38, end, caught ? g.y - 0.65 : terrain(end) + 1.62)
  emit('slash', f)
  if (!caught) return
  hurt(g, f, 12, enemyName(f), emit)
  if (g.run.shield || g.run.bossDown || g.result !== 'playing') return
  g.run.tether = { origin: point(f.x, f.z), time: 0.28 }
}
function meleeDamage(f: Foe, heavy: boolean) {
  if (f.kind === 'press') return 35
  if (heavy) return 26
  if (f.kind === 'razorwire') return 10
  return f.kind === 'snare' ? 18 : 20
}

function rush(g: Session, f: Foe, d: number, radius: number, before: number, emit: Emit) {
  const heavy = f.attack === 'charge'
  const duration = rushDuration(f)
  if (f.charge > duration) return
  if (before > duration) emit('slash', f)
  const length = rushLength(f)
  const travel = Math.min(
    (length * (Math.min(before, duration) - f.charge)) / duration,
    Math.max(0, d - 0.5 - radius),
  )
  const dx = Math.sin(f.angle),
    dz = Math.cos(f.angle)
  // A committed strike must stay within the lane shown during windup.
  const advance = g.run.field.trace(f, dx, dz, travel, radius)
  f.x += advance * dx
  f.z += advance * dz
  if (f.charge && !heavy) return
  const x = g.player.x - f.x,
    z = g.player.z - f.z
  const front = x * dx + z * dz,
    side = x * dz - z * dx
  if (front > 0 && front < reach(f) && Math.abs(side) < halfWidth(f) && clear(f, g.player, true)) {
    hurt(g, f, meleeDamage(f, heavy), enemyName(f), emit)
    if (heavy) f.charge = 0
  } else if (!f.charge) emit('miss', f)
}

function release(g: Session, f: Foe, d: number, emit: Emit) {
  switch (f.attack) {
    case 'split':
      shootRails(g, f, emit)
      break
    case 'hook':
      hook(g, f, emit)
      break
    case 'heal':
      for (const target of wounded(g, f)) {
        target.hp = Math.min(target.max, target.hp + target.max * 0.36)
        burst(g, 'heal', f, levelY(f), 0.073, 0.63, target, levelY(target))
      }
      emit('windup', f)
      break
    case 'fuse':
      f.hp = 0
      f.hitAt = f.age
      if (d < 5.4 && clear(g.player, f, true)) hurt(g, f, 22, enemyName(f), emit)
      if (g.hp > 0) explode(g, f, 5.5, 83, 'blast', emit)
      break
    case 'spit':
      shootFan(g, f, f.kind === 'press' ? 9 : f.elite ? 5 : 3, emit)
      break
    case 'shell':
      bombard(g, f, emit)
      break
    case 'salvo':
      bombard(g, f, emit)
      if (f.hp < f.max * 0.5) shootFan(g, f, 5, emit)
      break
    case 'smash':
      stomp(g, f, emit)
      break
  }
}

function recoveryTime(f: Foe, attack: Attack) {
  if (f.kind === 'press') return f.hp < f.max * 0.45 ? 0.51 : 0.94
  if (attack === 'split') return railRecovery
  if (attack === 'smash') return hammerRecovery
  if (attack === 'shell') return 3.8
  if (attack === 'spit' || attack === 'heal') return 2.31
  if (attack === 'hook') return 1.56
  if (attack === 'charge') return 1.31
  return cleaver.recovery
}

function advanceAttack(g: Session, f: Foe, d: number, radius: number, dt: number, emit: Emit) {
  const before = f.charge
  f.charge = Math.max(0, before - dt)
  const attack = f.attack
  if (attack === 'claw' || attack === 'charge') rush(g, f, d, radius, before, emit)
  else if (!f.charge) release(g, f, d, emit)
  if (!f.charge) {
    f.braced = false
    if (f.kind === 'snare') f.struckAt = f.age
    f.recovery = recoveryTime(f, attack)
    f.delay = 0
  }
}
function planted(f: Foe, range: boolean) {
  if (!f.recovery) return false
  if (f.variant === 'split') return !f.combo || f.recovery > railRecovery - 0.28
  return !range && f.kind !== 'press'
}
function walk(g: Session, f: Foe, radius: number, d: number, dt: number) {
  const kind = f.kind
  const range = kind === 'kiln' || kind === 'reliquary'
  if (planted(f, range)) return
  const sidestep = range && d < 16 && clear(f, g.player, true)
  f.delay -= dt
  if (f.delay <= 0) {
    const goal = chase(f, g.player, true)
    f.goal = point(goal.x, goal.z)
    f.delay = 0.15 + (f.id % 4) * 0.013
  }
  let a = Math.atan2(f.goal.x - f.x, f.goal.z - f.z)
  if (!range && d > 4.5 && f.id % 4 !== 0) {
    const t = Math.min(1.7, d * 0.12)
    const intercept = point(
      g.player.x + g.motion.velocity.x * t,
      g.player.z + g.motion.velocity.z * t,
    )
    if (clear(f, intercept, true, radius)) a = Math.atan2(intercept.x - f.x, intercept.z - f.z)
  }
  f.angle = a
  const heading = a + (sidestep ? f.arm * (d < 8 ? 2.54 : 1.4) : 0)
  f.speed =
    cast[kind].speed *
    (f.elite ? 1.18 : 1) *
    (f.chill > 0 ? 0.34 : 1) *
    (f.variant === 'fuse' ? 1.12 : 1) *
    (1 + Math.min(0.4, g.run.loops * 0.08)) *
    (sidestep ? 0.55 : 1) *
    (1 + Math.min(0.18, g.run.wave * 0.015))
  if (kind === 'press' && d > 24) f.speed = 10.4
  const x = f.x,
    z = f.z
  move(f, f.speed * dt * Math.sin(heading), f.speed * dt * Math.cos(heading), radius, true)
  const actual = distance(f, { x, z })
  f.walk += actual
  f.speed = actual / dt
  if (f.speed < 0.24 && sidestep && f.delay >= 0.15) f.arm *= -1
}
const slamSpeed = 8
function wallStrike(g: Session, f: Foe, acrossX: boolean, emit: Emit) {
  if (f.hp > 0) {
    if (!f.rammed || tank(f.kind) || f.elite) return
    hit(g, f, f.hp, 'rush', emit)
    emit('slam', f, levelY(f))
    return
  }
  const speed = acrossX ? f.push.x : f.push.z
  if (Math.abs(speed) < slamSpeed || f.killer === 'support' || f.killer === 'blast') return
  const dx = acrossX ? Math.sign(speed) : 0
  const dz = acrossX ? 0 : Math.sign(speed)
  const y = levelY(f)
  // The movement hull also stops at low cover and outside corners.
  const reach = cast[f.kind].r + 0.01
  const dist = g.run.field.trace(f, dx, dz, reach, 0, y)
  if (dist >= reach) return
  const p: Contact = { x: f.x + dx * dist, z: f.z + dz * dist, dx, dz, slope: 0, side: 0 }
  emit('slam', p, y)
}

function body(g: Session, f: Foe, radius: number, dt: number, emit: Emit) {
  const d = distance(g.player, f)
  const drive = g.motion.drive
  if (f.hp > 0 && (g.motion.dashed || g.motion.dash > 0)) {
    if (
      !f.rammed &&
      d < radius + 1.18 &&
      (f.x - g.player.x) * drive.x + (f.z - g.player.z) * drive.z > 0 &&
      clear(g.player, f, true)
    ) {
      f.rammed = true
      hit(g, f, 80 + 40 * g.run.rank.rush, 'rush', emit, g.player, false, levelY(f), 18)
      emit('ram', f)
    }
  } else if (Math.hypot(f.push.x, f.push.z) < 5) f.rammed = false
  if (f.push.x || f.push.z) {
    const x = f.x,
      z = f.z
    move(f, f.push.x * dt, f.push.z * dt, radius, true)
    const clippedX = Math.abs(f.x - x - f.push.x * dt)
    const clippedZ = Math.abs(f.z - z - f.push.z * dt)
    const blocked = clippedX + clippedZ > 0.00001
    if (blocked) wallStrike(g, f, clippedX > clippedZ, emit)
    const fade = blocked || Math.hypot(f.push.x, f.push.z) < 0.1 ? 0 : Math.exp(-5 * dt)
    f.push.x *= fade
    f.push.z *= fade
  }
  if (f.hp > 0 && d < radius + 0.75 && d > 0) {
    const factor = Math.min(radius + 0.75 - d, dt * 8) / d
    move(f, (f.x - g.player.x) * factor, (f.z - g.player.z) * factor, radius, true)
  }
}
function separate(g: Session, f: Foe, radius: number, dt: number) {
  for (const other of g.foes) {
    if (other === f || !other.live || other.hp <= 0 || other.spawn) continue
    const gap = radius + cast[other.kind].r + 0.15,
      dx = f.x - other.x,
      dz = f.z - other.z
    const sq = dx * dx + dz * dz
    if (sq >= gap * gap || sq === 0) continue
    const d = Math.sqrt(sq)
    const factor = Math.min(gap - d, dt * 4.8) / d
    move(f, dx * factor, dz * factor, radius, true)
  }
}
function* arrivalSites(g: Session) {
  for (const range of [20, 15, 10, 7.4]) {
    for (let i = 0; i < 48; i++) {
      const a = g.yaw + (Math.ceil(i * 0.5) * (i % 2 === 1 ? 1 : -1) * Math.PI) / 24
      yield point(g.player.x + Math.sin(a) * range, g.player.z - Math.cos(a) * range)
    }
  }
  // The Press fits along a vault's centreline but cannot pass through its door.
  for (const c of caches) {
    if (!c.hidden || distance(c, g.player) > 20) continue
    for (const cross of [0, -8, 8]) {
      const shift = local(c.zone, cross, 0)
      const site = point(c.x + shift.x, c.z + shift.z)
      const d = distance(site, g.player)
      if (d >= 7.4 && d <= 20) yield site
    }
  }
}
function reenter(g: Session, f: Foe, d: number, dt: number, emit: Emit) {
  if (d < 34 && clear(f, g.player, true)) {
    f.separated = 0
    return false
  }
  f.separated += dt
  if (f.separated < (d > 46 ? 2.45 : 5)) return false
  f.separated = 1.65
  const r = g.run
  const radius = cast.press.r
  for (const site of arrivalSites(g)) {
    if (!r.field.open(site, radius + 0.12) || !clear(site, g.player, true)) continue
    if (
      g.foes.some(
        (o) => o !== f && o.live && o.hp > 0 && distance(o, site) < radius + cast[o.kind].r,
      )
    )
      continue
    burst(g, 'blast', f, terrain(f) + 0.15, 4, 0.5)
    f.x = site.x
    f.z = site.z
    f.angle = Math.atan2(g.player.x - f.x, g.player.z - f.z)
    f.charge = f.delay = f.separated = f.speed = 0
    f.recovery = 0.42
    f.spawn = 1.6
    emit('alert', f)
    tell(g, 'The Last Press   /   Incoming', 1.45)
    return true
  }
  return false
}
function pressTransition(g: Session, f: Foe, d: number, dt: number, emit: Emit) {
  if (f.charge) return false
  if (reenter(g, f, d, dt, emit)) return true
  if (
    f.stage >= 2 ||
    f.hp > f.max * (f.stage ? 0.33 : 0.66) ||
    d >= pressPhaseRange ||
    !clear(f, g.player, true)
  )
    return false
  f.stage++
  f.recovery = 0
  wind(g, f, f.stage === 1 ? 'salvo' : 'smash', 1.26, emit)
  if (f.stage === 1) tell(g, 'Pressure surge   /   Keep moving', 1.45)
  emit('alert', f)
  return true
}

const bodyLifetime = 1.3
function pinned(g: Session, f: Foe, dt: number, emit: Emit) {
  const pin = f.pin
  if (!pin) return false
  if (!g.run.field.solid(pin.wall)) {
    f.pin = undefined
    f.fall = 0
    return false
  }
  const inFlight = pin.age < pin.duration
  pin.age += dt
  if (inFlight) {
    const t = Math.min(1, pin.age / pin.duration)
    const previous = distance(pin, f)
    f.x = pin.body.x + (pin.start.x - pin.body.x) * (1 - t)
    f.z = pin.body.z + (pin.start.z - pin.body.z) * (1 - t)
    pin.height += (previous - distance(pin, f)) * pin.slope
    if (t === 1) emit('steel', pin, pin.y)
  }
  f.fall = Math.min(1, pin.age / bodyLifetime)
  if (pin.age > bodyLifetime) f.live = false
  return true
}

function fall(g: Session, f: Foe, radius: number, dt: number, emit: Emit) {
  if (f.pin && pinned(g, f, dt, emit)) return
  const was = f.fall
  f.fall = Math.min(1, f.fall + dt / (f.kind === 'press' ? 1.5 : 0.66))
  if (was < groundContact && f.fall >= groundContact) emit('fall', f, terrain(f))
  if (f.fall >= 1 && f.age - f.hitAt > bodyLifetime) f.live = false
  else if (f.fall < groundContact) body(g, f, radius, dt, emit)
}

const quiet = () => {}
export function collapse(g: Session, dt: number, emit: Emit) {
  for (const f of g.foes) {
    if (!f.live) continue
    if (f.kind === 'press' && f.fall >= pressFall.rest) continue
    f.age += dt
    if (f.kind !== 'press') {
      fall(g, f, cast[f.kind].r, dt, quiet)
      continue
    }
    const previous = f.fall
    f.fall = Math.min(pressFall.rest, previous + dt * pressFall.rate)
    if (previous < groundContact && f.fall >= groundContact) {
      const floor = terrain(f)
      emit('fall', f, floor)
      burst(g, 'spark', f, floor + 0.12, 4.5, 0.34)
    }
  }
}

function prepare(g: Session, f: Foe, radius: number, dt: number, emit: Emit) {
  if (f.spawn > 0) {
    f.spawn = Math.max(0, f.spawn - dt)
    return false
  }
  f.age += dt
  if (f.hp <= 0) {
    fall(g, f, radius, dt, emit)
    return false
  }
  f.speed = 0
  for (const k of ['recovery', 'blade', 'stun', 'chill'] as const) f[k] = Math.max(0, f[k] - dt)
  body(g, f, radius, dt, emit)
  return f.hp > 0 && !f.stun
}

function engage(g: Session, f: Foe, d: number, radius: number, dt: number, emit: Emit) {
  if (f.charge) advanceAttack(g, f, d, radius, dt, emit)
  else {
    const attack = chooseAttack(g, f, d)
    if (attack) wind(g, f, attack, attackDuration(f, attack), emit)
    else walk(g, f, radius, d, dt)
  }
  if (!f.charge && f.hp > 0) separate(g, f, radius, dt)
}

export function pursuit(g: Session, dt: number, emit: Emit) {
  for (const f of g.foes) {
    if (g.run.bossDown) return
    if (!f.live) continue
    const radius = cast[f.kind].r
    if (!prepare(g, f, radius, dt, emit)) continue
    const d = distance(g.player, f)
    if (f.kind === 'press') {
      if (pressTransition(g, f, d, dt, emit)) continue
    } else if (d > 68) {
      const stage = g.run.stages.find((a) => a.slot === f.id)
      if (stage) stage.slot = -1
      f.live = false
      continue
    }
    engage(g, f, d, radius, dt, emit)
    if (g.result !== 'playing') return
  }
}
