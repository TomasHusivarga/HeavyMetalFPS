import { clear, distance, type Point, point, ray } from '../house/map.ts'
import { traceRazor } from '../house/razor-action.ts'
import type { Emit, Foe, Session } from '../house/rules.ts'
import { burst, explode, hit } from './damage.ts'
import { terrain } from './land.ts'
import { airborne, cast, levelY } from './roster.ts'
import { studImpact } from './stud.ts'

type Shot = {
  x: number
  z: number
  slope: number
  limit: number
  melee: boolean
  shotgun: boolean
}
type Target = {
  f?: Foe
  barrel?: Session['run']['barrels'][number]
  range: number
  edge: number
  headshot: boolean
}

function project(origin: Point, p: Point, { x, z }: Shot) {
  const dx = p.x - origin.x,
    dz = p.z - origin.z
  return { range: dx * x + dz * z, edge: x * dz - z * dx }
}

function traceFoe(g: Session, f: Foe, shot: Shot) {
  const { x, z, slope, limit, melee, shotgun } = shot
  if (f.kind === 'razor') {
    const contact = traceRazor(g, f, x, z, slope, limit, melee)
    if (contact) return { f, ...contact }
    return
  }
  const { range, edge } = project(g.player, f, shot)
  const { r: width, h } = cast[f.kind]
  const spread = melee ? 0.62 : shotgun ? 0.15 + 0.068 * range : 0.04
  if (range < 0 || range >= limit || Math.abs(edge) > width + spread) return
  const y = g.y + slope * range - levelY(f)
  if (!melee && Math.abs(y) > 0.5 * h + spread * 0.71) return
  // The center ray only proves visibility where it crosses the body itself.
  const lateral = edge - Math.max(-width, Math.min(width, edge))
  const vertical = y - Math.max(-0.5 * h, Math.min(0.5 * h, y))
  if (lateral || vertical) {
    const contact = point(
      g.player.x + x * range - z * lateral,
      g.player.z + z * range + x * lateral,
    )
    const travel = Math.hypot(range, lateral)
    if (travel && !clear(g.player, contact, true, 0, g.y, (slope * range - vertical) / travel))
      return
  }
  const headshot =
    !melee &&
    Math.abs(edge) < width * 0.62 &&
    Math.abs(y - (airborne(f.kind) ? 0 : h * 0.25)) < Math.max(0.23, h * 0.125)
  return { f, range, edge, headshot }
}

function shotTargets(g: Session, shot: Shot) {
  const targets: Target[] = []
  for (const f of g.foes) {
    if (!f.live || f.hp <= 0 || f.spawn > 0) continue
    const contact = traceFoe(g, f, shot)
    if (contact) targets.push(contact)
  }
  for (const barrel of g.run.barrels) {
    if (!barrel.lit) continue
    const { range, edge } = project(g.player, barrel, shot)
    if (
      range > 0 &&
      range < shot.limit &&
      Math.abs(edge) < 0.59 &&
      Math.abs(g.y + range * shot.slope - terrain(barrel) - 0.81) < 0.9
    )
      targets.push({ barrel, range, edge, headshot: false })
  }
  return targets.sort((a, b) => a.range - b.range)
}

function shotPower({ melee, shotgun }: Shot, { range, edge, headshot }: Target) {
  if (melee) return 62
  if (shotgun) return Math.max(28, 186 - 7 * range - 55 * Math.abs(edge)) + (headshot ? 52 : 0)
  return headshot ? 145 : 69
}

export function stageDive(g: Session, emit: Emit) {
  const origin = g.player
  const reach = 8.5
  g.run.dive = 3
  emit('pulse', origin)
  burst(g, 'dive', origin, terrain(origin) + 0.11, reach, 0.42)
  for (const f of g.foes) {
    if (!f.live || f.spawn || !f.hp || distance(origin, f) > reach || !clear(origin, f, true))
      continue
    hit(g, f, 112, 'bash', emit, origin, false, levelY(f), 14)
    if (g.run.bossDown) break
  }
}

function forkShot(g: Session, from: Foe, shotgun: boolean, emit: Emit) {
  const nearby = g.foes.filter(
    (o) =>
      o !== from && o.live && !o.spawn && o.hp > 0 && distance(from, o) < 9 && clear(from, o, true),
  )
  nearby.sort((a, b) => distance(from, a) - distance(from, b))
  if (nearby.length) emit('arc', from)
  for (const f of nearby.slice(0, 2)) {
    if (!f.hp || g.run.bossDown) continue
    burst(g, 'arc', from, levelY(from), 0.082, 0.27, f, levelY(f))
    hit(g, f, shotgun ? 72 : 46, 'gun', emit, from, false, levelY(f), 5)
  }
}

function resolveShot(g: Session, shot: Shot, targets: Target[], emit: Emit) {
  const r = g.run,
    origin = g.player
  const { melee, shotgun, slope } = shot
  const force = melee ? 14 : shotgun ? 13 : 8
  const source = melee ? 'bash' : 'gun'
  const falloff = shotgun ? 0.85 : 0.78
  const boost = melee ? 1 : (r.boosted ? 2 : 1) * (1 + r.rank.slugs * 0.32)
  if (!melee) r.boosted = false
  let left = melee ? 2 : shotgun ? 4 + r.rank.slugs : 1 + r.rank.slugs
  let factor = 1
  for (const target of targets) {
    const { f, range, headshot, barrel } = target
    if (barrel) {
      barrel.lit = false
      explode(g, barrel, 8.4, 330, 'blast', emit)
      break
    }
    if (!f?.hp) continue
    hit(
      g,
      f,
      shotPower(shot, target) * boost * factor,
      source,
      emit,
      origin,
      headshot,
      g.y + slope * range,
      force,
      { x: shot.x, z: shot.z, slope, range, edge: target.edge },
    )
    factor *= falloff
    if (!--left) break
  }
}

export function shoot(g: Session, melee: boolean, emit: Emit) {
  const origin = g.player,
    shotgun = g.weapon === 'shotgun' && !melee
  const x = Math.sin(g.yaw),
    z = -Math.cos(g.yaw),
    slope = melee ? Math.min(-0.32, Math.tan(g.pitch)) : Math.tan(g.pitch)
  const wall = ray(origin, x, z, true, 0, g.y, slope)
  const limit = Math.min(wall, melee ? 3.2 : shotgun ? 28 : 60)
  const shot = { x, z, slope, limit, melee, shotgun }
  const targets = shotTargets(g, shot)
  const first = targets[0]?.f
  const r = g.run
  const fork = !melee && r.stages.some((a) => a.id === 'split' && a.claimed)
  const manualBefore = r.manual
  resolveShot(g, shot, targets, emit)
  if (fork && first && !r.bossDown) forkShot(g, first, shotgun, emit)
  if (r.manual > manualBefore) g.kill = true
  if (!targets.length && wall <= limit) {
    const strike = {
      x: origin.x + x * wall,
      z: origin.z + z * wall,
      surfaceShot: melee ? 'bash' : g.weapon,
    }
    emit('steel', strike, g.y + slope * wall)
  }
}

export const bladePoint = (g: Session, i: number, count: number, outer: boolean) => {
  const a = g.run.angle * (outer ? -0.81 : 1) + (Math.PI * 2 * i) / count
  const d = outer ? 5.3 : 3.26
  return point(g.player.x + Math.sin(a) * d, g.player.z + Math.cos(a) * d)
}
function arc(g: Session, enemies: Foe[], rank: number, emit: Emit) {
  let from: Point = g.player,
    y = g.y - 0.32
  const chain = new Set<Foe>()
  for (let i = 0; i < 2 + Math.min(rank, 3) * 2; i++) {
    const max = i === 0 ? 18 : 8.5
    let best = max,
      next: Foe | undefined
    for (const f of enemies) {
      if (!f.hp || chain.has(f)) continue
      const d = distance(f, from)
      if (d < best && clear(from, f, true)) {
        best = d
        next = f
      }
    }
    if (!next) break
    chain.add(next)
    burst(g, 'arc', from, y, 0.048, 0.22, next, levelY(next))
    hit(g, next, [0, 28, 40, 52, 104][rank], 'support', emit, from)
    from = next
    y = levelY(next)
  }
  if (chain.size) emit('arc', g.player)
  return !!chain.size
}
function pyro(g: Session, enemies: Foe[], rank: number, emit: Emit) {
  const target = enemies.filter(
    (f) => f.hp > 0 && distance(f, g.player) < 25 && clear(g.player, f, true),
  )
  if (!target.length) return false
  const score = (a: Foe) => target.reduce((s, b) => s + Number(distance(a, b) < 4.5), 0)
  const p = target.reduce((best, a) => (score(a) > score(best) ? a : best))
  const radius = [0, 3.8, 4.6, 5.3, 6.6][rank]
  burst(g, 'bolt', g.player, g.y - 0.1, 0.095, 0.2, p, terrain(p) + 0.52)
  g.run.dangers.push({
    kind: 'fire',
    x: p.x,
    z: p.z,
    vx: 0,
    vz: 0,
    age: -0.14,
    life: rank === 4 ? 5 : 2.5,
    radius,
    damage: 13 + 8 * rank,
    tick: 0,
    y: terrain(p),
    vy: 0,
    owner: -1,
  })
  emit('bolt', g.player)
  return true
}
function pinBody(g: Session, f: Foe, from: Point, y: number, chest: number) {
  const hit = studImpact(g.run.field, f, from, y, chest)
  if (!hit) return
  const height = levelY(f)
  const travel = distance(f, hit.body)
  const clearance = f.kind === 'snare' ? 1.25 : f.kind === 'razor' ? 0.83 : 0.66
  if (height + travel * hit.slope < terrain(hit.body) + clearance) return
  f.push.x = f.push.z = 0
  f.pin = {
    ...hit,
    height,
    start: point(f.x, f.z),
    age: 0,
    duration: Math.max(0.047, travel / 28),
  }
}

function driver(g: Session, enemies: Foe[], rank: number, emit: Emit) {
  const r = g.run
  const targets = enemies
    .filter((f) => distance(f, g.player) < 27 && clear(g.player, f, true))
    .sort((a, b) => distance(a, g.player) - distance(b, g.player))
  if (!targets.length) return false
  const cos = Math.cos(g.yaw),
    sin = Math.sin(g.yaw)
  for (let i = 0; i < (rank === 4 ? 3 : 1); i++) {
    const to = targets[i % targets.length]
    if (!to.hp) continue
    const x = 0.81 * r.boltSide
    const from = point(g.player.x + x * cos + 0.36 * sin, g.player.z + x * sin - 0.36 * cos)
    const chest = levelY(to) + (to.kind === 'snare' ? 0.37 : to.kind === 'razor' ? 0.19 : 0)
    burst(g, 'bolt', from, g.y - 0.36, 0.034, 0.14, to, chest)
    hit(g, to, [0, 39, 55, 76, 76][rank], 'support', emit, g.player, false, chest, i ? 2 : 5)
    if (!to.hp) pinBody(g, to, from, g.y - 0.36, chest)
    r.boltSide *= -1
  }
  emit('bolt', g.player)
  return true
}
export function quake(g: Session, rank: number, emit: Emit) {
  const radius = 4.8 + 0.96 * rank
  let struck = false
  for (const f of g.foes) {
    if (
      !f.live ||
      f.hp <= 0 ||
      f.spawn ||
      distance(g.player, f) > radius ||
      !clear(g.player, f, true)
    )
      continue
    hit(g, f, 31 + 24 * rank, 'support', emit, g.player, false, levelY(f), 11)
    struck = true
  }
  if (struck) {
    burst(g, 'ring', g.player, terrain(g.player) + 0.24, radius, 0.4)
    emit('pulse', g.player)
  }
  return struck
}

function saw(g: Session, enemies: Foe[], rank: number, emit: Emit) {
  const count = Math.min(3, rank)
  for (let i = 0; i < (rank === 4 ? 6 : count); i++) {
    const p = bladePoint(g, i, count, i >= count)
    if (!clear(g.player, p, true)) continue
    for (const f of enemies)
      if (
        f.hp > 0 &&
        !f.blade &&
        distance(f, p) < 1.02 + cast[f.kind].r &&
        clear(g.player, f, true)
      ) {
        hit(g, f, 32 + rank * 18, 'support', emit)
        f.blade = 0.28
        emit('saw', p)
      }
  }
}

export function support(g: Session, dt: number, emit: Emit) {
  const r = g.run,
    gear = r.rank,
    c = r.cooldown
  const tick = dt * (1 + 0.15 * gear.tempo + (r.redline > 0 ? 0.6 : 0))
  // The outer ring completes only .81 turns per inner revolution.
  r.angle += tick * 3.6
  c.saw -= dt
  c.driver -= tick
  c.napalm -= tick
  c.coil -= tick
  c.quake -= tick
  if (
    (!gear.driver || c.driver > 0) &&
    (!gear.saw || c.saw > 0) &&
    (!gear.quake || c.quake > 0) &&
    (!gear.napalm || c.napalm > 0) &&
    (!gear.coil || c.coil > 0)
  )
    return
  fireSupport(g, emit)
}

function fireSupport(g: Session, emit: Emit) {
  const r = g.run,
    gear = r.rank,
    c = r.cooldown
  const enemies = g.foes.filter((f) => f.live && f.hp > 0 && !f.spawn)
  if (gear.driver && c.driver <= 0)
    c.driver = driver(g, enemies, gear.driver, emit)
      ? [0, 1.14, 0.86, 0.63, 0.63][gear.driver]
      : 0.12
  if (r.bossDown) return
  if (gear.coil && c.coil <= 0)
    c.coil = arc(g, enemies, gear.coil, emit) ? 2.4 - gear.coil * 0.24 : 0.12
  if (r.bossDown) return
  if (gear.napalm && c.napalm <= 0)
    c.napalm = pyro(g, enemies, gear.napalm, emit) ? 3.1 - gear.napalm * 0.34 : 0.15
  if (gear.quake && c.quake <= 0)
    c.quake = quake(g, gear.quake, emit) ? 3.6 - gear.quake * 0.46 : 0.09
  if (gear.saw && c.saw <= 0) {
    c.saw = 0.04
    saw(g, enemies, gear.saw, emit)
  }
}
