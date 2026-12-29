import { chase, clear, distance, move, point } from '../house/map.ts'
import { cleaver } from '../house/razor-action.ts'
import type { Emit, Foe, Session } from '../house/rules.ts'
import { burst, explode, hit, hurt } from './damage.ts'
import { tell } from './rewards.ts'
import { bombard, pressPhaseRange, shootFan, stomp } from './hazards.ts'
import { local, terrain } from './land.ts'
import { type Attack, cast, enemyName, levelY, tank } from './roster.ts'
import { caches } from './venues.ts'

function wind(g: Session, f: Foe, attack: Attack, duration: number, emit: Emit) {
  f.attack = attack
  f.wind = f.charge = duration
  const v = g.motion.velocity
  const lead =
    attack === 'hook'
      ? 0.18
      : attack === 'shell' || attack === 'salvo'
        ? 1.31
        : attack === 'spit'
          ? Math.min(1.34, duration + distance(f, g.player) / 16)
          : attack === 'charge'
            ? duration * 0.77
            : duration * 0.62
  const mark = point(g.player.x + v.x * lead, g.player.z + v.z * lead)
  f.mark = clear(g.player, mark, true) ? mark : point(g.player.x, g.player.z)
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
function aim(g: Session, f: Foe, d: number, emit: Emit) {
  const k = f.kind
  const ready = clear(f, g.player, true)
  if (!ready || f.recovery > 0) return false
  if (f.variant === 'fuse' && d < 4.2) wind(g, f, 'fuse', 0.74, emit)
  else if (f.variant === 'hook' && d > 5 && d < 14) wind(g, f, 'hook', 0.93, emit)
  else if (f.variant === 'choir' && f.combo % 2 === 0 && d < 26 && wounded(g, f).length)
    wind(g, f, 'heal', 0.87, emit)
  else if (k === 'press') {
    if (d > 34) return false
    const next: Attack =
      d < 7 ? 'smash' : f.combo % 3 === 0 ? 'charge' : f.combo % 3 === 1 ? 'salvo' : 'spit'
    wind(g, f, next, next === 'charge' ? 1.58 : 0.9, emit)
  } else if (k === 'kiln' && d < 26) wind(g, f, 'shell', 0.79, emit)
  else if (k === 'reliquary' && d < 21) wind(g, f, 'spit', 0.73, emit)
  else if (k === 'jaw-heavy' && d < 11) wind(g, f, 'charge', 1.08, emit)
  else if (d < (k === 'snare' ? 4.8 : k === 'razorwire' ? 3.16 : 3.76)) {
    const busy = g.foes.some(
      (o) =>
        o !== f &&
        o.live &&
        o.hp > 0 &&
        o.charge > 0 &&
        o.attack === 'claw' &&
        distance(f, o) < 2.9,
    )
    if (busy) return false
    wind(
      g,
      f,
      'claw',
      k === 'razor' ? cleaver.windup + cleaver.rush : k === 'razorwire' ? 0.51 : 0.71,
      emit,
    )
  } else return false
  return true
}
function hook(g: Session, f: Foe, emit: Emit) {
  const dx = Math.sin(f.angle),
    dz = Math.cos(f.angle)
  const x = g.player.x - f.x,
    z = g.player.z - f.z
  const forward = x * dx + z * dz,
    side = x * dz - z * dx
  const reach = g.run.field.trace(f, dx, dz, 15, 0.054)
  const caught =
    forward > 0 &&
    forward < reach &&
    Math.abs(side) < 0.95 &&
    clear(g.player, f, true) &&
    !g.motion.dash &&
    !g.run.shield
  const end = caught ? g.player : point(f.x + dx * reach, f.z + dz * reach)
  burst(g, 'hook', f, levelY(f), 0.11, 0.38, end, caught ? g.y - 0.65 : terrain(end) + 1.62)
  emit('slash', f)
  if (!caught) return
  hurt(g, f, 12, enemyName(f), emit)
  if (g.run.shield || g.result !== 'playing') return
  g.run.tether = { origin: point(f.x, f.z), time: 0.28 }
}
function act(g: Session, f: Foe, d: number, radius: number, dt: number, emit: Emit) {
  const before = f.charge
  f.charge = Math.max(0, before - dt)
  const attack = f.attack,
    heavy = attack === 'charge',
    boss = f.kind === 'press'
  if (attack === 'claw' || heavy) {
    const rush = heavy ? (boss ? 0.72 : 0.45) : cleaver.rush
    if (f.charge <= rush) {
      if (before > rush) emit('slash', f)
      const length = heavy ? f.lunge : Math.max(0, f.lunge - 1.42)
      const v = Math.min(
        (length * (Math.min(before, rush) - f.charge)) / rush,
        Math.max(0, d - 0.5 - radius),
      )
      const dx = Math.sin(f.angle),
        dz = Math.cos(f.angle)
      move(f, v * dx, v * dz, radius, true)
      const x = g.player.x - f.x,
        z = g.player.z - f.z
      const front = x * dx + z * dz,
        side = x * dz - z * dx
      if (!f.charge || heavy) {
        if (
          front > 0 &&
          front < radius + 1.79 &&
          Math.abs(side) < radius + 0.72 &&
          clear(f, g.player, true)
        ) {
          hurt(
            g,
            f,
            boss ? 35 : heavy ? 26 : f.kind === 'razorwire' ? 10 : f.kind === 'snare' ? 18 : 20,
            enemyName(f),
            emit,
          )
          if (heavy) f.charge = 0
        } else if (!f.charge) emit('miss', f)
      }
    }
  } else if (!f.charge) {
    if (attack === 'hook') hook(g, f, emit)
    else if (attack === 'heal') {
      for (const target of wounded(g, f)) {
        target.hp = Math.min(target.max, target.hp + target.max * 0.36)
        burst(g, 'heal', f, levelY(f), 0.073, 0.63, target, levelY(target))
      }
      emit('windup', f)
    } else if (attack === 'fuse') {
      f.hp = 0
      f.hitAt = f.age
      if (d < 5.4 && clear(g.player, f, true)) hurt(g, f, 22, enemyName(f), emit)
      if (g.hp > 0) explode(g, f, 5.5, 83, 'blast', emit)
    } else if (attack === 'spit') shootFan(g, f, boss ? 9 : f.elite ? 5 : 3, emit)
    else if (attack === 'shell') bombard(g, f, emit)
    else if (attack === 'salvo') {
      bombard(g, f, emit)
      if (f.hp < f.max * 0.5) shootFan(g, f, 5, emit)
    } else if (attack === 'smash') stomp(g, f, emit)
  }
  if (!f.charge) {
    f.recovery = boss
      ? f.hp < f.max * 0.45
        ? 0.51
        : 0.94
      : attack === 'shell'
        ? 3.8
        : attack === 'spit' || attack === 'heal'
          ? 2.31
          : attack === 'hook'
            ? 1.56
            : heavy
              ? 1.31
              : cleaver.recovery
    f.delay = 0
  }
}
function walk(g: Session, f: Foe, radius: number, d: number, dt: number) {
  const kind = f.kind
  const range = kind === 'kiln' || kind === 'reliquary'
  if (f.recovery > 0 && !range && kind !== 'press') return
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
function body(g: Session, f: Foe, radius: number, dt: number, emit: Emit) {
  const d = distance(g.player, f)
  const drive = g.motion.drive
  if (f.hp > 0 && g.motion.dash > 0) {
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
    const blocked = Math.abs(f.x - x - f.push.x * dt) + Math.abs(f.z - z - f.push.z * dt) > 0.00001
    if (blocked && f.rammed && f.hp > 0 && !tank(f.kind) && !f.elite) {
      hit(g, f, f.hp, 'rush', emit)
      emit('slam', f, levelY(f))
    }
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
export function pursuit(g: Session, dt: number, emit: Emit) {
  for (const f of g.foes) {
    if (!f.live) continue
    if (f.spawn > 0) {
      f.spawn = Math.max(0, f.spawn - dt)
      continue
    }
    f.age += dt
    const radius = cast[f.kind].r
    if (f.hp <= 0) {
      const was = f.fall
      f.fall = Math.min(1, f.fall + dt / (f.kind === 'press' ? 1.5 : 0.66))
      if (was < 0.68 && f.fall >= 0.68) emit('fall', f, terrain(f))
      if (f.fall >= 1 && f.age - f.hitAt > 1.3) f.live = false
      else if (f.fall < 0.68) body(g, f, radius, dt, emit)
      continue
    }
    f.speed = 0
    for (const k of ['recovery', 'blade', 'stun', 'chill'] as const) f[k] = Math.max(0, f[k] - dt)
    body(g, f, radius, dt, emit)
    if (f.hp <= 0 || f.stun > 0) continue
    const d = distance(g.player, f)
    if (f.kind === 'press') {
      if (!f.charge && reenter(g, f, d, dt, emit)) continue
      if (
        !f.charge &&
        f.stage < 2 &&
        f.hp <= f.max * (f.stage ? 0.33 : 0.66) &&
        d < pressPhaseRange &&
        clear(f, g.player, true)
      ) {
        f.stage++
        f.recovery = 0
        wind(g, f, f.stage === 1 ? 'salvo' : 'smash', 1.26, emit)
        tell(
          g,
          f.stage === 1 ? 'Pressure surge   /   Keep moving' : 'Shockwave   /   Jump the ring',
          1.45,
        )
        emit('alert', f)
        continue
      }
    } else if (d > 68) {
      f.live = false
      continue
    }
    if (f.charge) act(g, f, d, radius, dt, emit)
    else if (!aim(g, f, d, emit)) walk(g, f, radius, d, dt)
    if (!f.charge && f.hp > 0) separate(g, f, radius, dt)
    if (g.result !== 'playing') return
  }
}
