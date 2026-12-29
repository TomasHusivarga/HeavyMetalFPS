import { clear, distance, type Point, point } from '../house/map.ts'
import type { Emit, Foe, Session } from '../house/rules.ts'
import { championScrap } from './b-sides.ts'
import { gainPercent } from './gear.ts'
import { terrain } from './land.ts'
import { drop, heal, tell } from './rewards.ts'
import { cast, champion, levelY, pressFall, type Source, tank } from './roster.ts'
import { type Burst, difficulties } from './run.ts'
import { shardLimit, spawnShrapnel } from './shrapnel.ts'
import { combatSource, type Track } from './tally.ts'

const closeRange = 6.5

export function burst(
  g: Session,
  kind: Burst['kind'],
  p: Point,
  y: number,
  radius: number,
  life: number,
  to = p,
  end = y,
) {
  const fx = g.run.fx
  if (fx.length === 100) fx.shift()
  fx.push({ kind, x: p.x, z: p.z, y, radius, life, time: 0, to: point(to.x, to.z), end })
}
export function hurt(g: Session, from: Point, value: number, attacker: string, emit: Emit) {
  const r = g.run
  if (!g.hp || g.hurt > 0.14 || r.shield > 0 || g.motion.dash || r.bossDown) return
  const dmg = Math.ceil(value * difficulties[r.difficulty].damage)
  g.hp = Math.max(0, g.hp - dmg)
  g.hurt = 0.61
  const dx = from.x - g.player.x
  const dz = g.player.z - from.z
  r.warning = dx || dz ? 0.85 : 0
  if (r.warning) r.direction = Math.atan2(dx, dz)
  r.streak = 0
  r.combo = 0
  if (g.hp < 30 && !r.mercy) {
    r.mercy = 18
    r.relief = Math.max(3, r.relief)
  }
  emit('hurt', from)
  if (g.hp && r.circuits.has(4) && !r.feedback) {
    r.feedback = 1.3
    explode(g, g.player, 7.5, 145, 'blast', emit)
  }
  if (g.hp) return
  if (r.relics.has('encore') && !r.revived) {
    r.revived = true
    heal(g, 999)
    r.shield = 3
    explode(g, g.player, 10, 360, 'blast', emit)
    tell(g, 'Second Wind   /   Back from the dead', 2.2)
  } else {
    r.killingBlow = attacker
    g.result = 'dead'
  }
}
function isDirect(source: Source) {
  return source === 'gun' || source === 'bash' || source === 'rush'
}

function tallyKill(g: Session, f: Foe, emit: Emit) {
  const r = g.run
  const close = distance(g.player, f) < closeRange
  const manual = isDirect(f.killer)
  r.kills++
  if (manual) r.manual++
  if (f.precision) r.precision++
  if (f.killer === 'rush') r.rams++
  if (r.kills % 4 === 0) r.bank++
  if (r.circuits.has(3) && r.kills % 8 === 0) heal(g, 6)
  r.combo++
  r.streak = 3.1
  r.peak = Math.max(r.peak, r.combo)
  if (r.combo % 15 === 0) {
    r.redline = 5
    burst(g, 'pulse', g.player, terrain(g.player) + 0.2, 6, 0.45)
    emit('amp', g.player)
    tell(g, `Redline   /   ${r.combo} kills`, 1.25)
  }
  if (close && manual) {
    heal(g, 3 + r.rank.leech * 3)
    if (r.relics.has('ruin')) r.boosted = true
  }
  if (f.precision && r.rank.loader && g.weapon === 'jaw' && g.loaded < 6) {
    g.loaded++
    g.jawSpent = Math.max(0, g.jawSpent - 1)
  }
}

function dropLoot(g: Session, f: Foe, emit: Emit) {
  const r = g.run
  const xp = f.kind === 'razorwire' ? 2 : tank(f.kind) ? 9 : 4
  drop(r, f, 'xp', xp)
  const stage = f.elite && r.stages.find((a) => a.slot === f.id)
  if (stage) {
    stage.slot = -1
    stage.claimed = true
    stage.prizeUntil = r.elapsed + 3
    r.bank += championScrap
    r.elites++
    emit('reward', f)
    tell(
      g,
      stage.id === 'hammer' ? 'Land a jump to send a shockwave' : 'Gun hits now throw lightning',
      3,
    )
    return
  }
  const chance = r.random()
  if (f.elite) {
    r.cases.push({ x: f.x, z: f.z, zone: r.district, hidden: false, opened: false, elite: true })
    tell(g, 'Elite down   /   Gold case dropped')
    r.elites++
    r.bank += 10
  } else if (chance < 0.022) drop(r, f, 'magnet', 1)
  else if (chance < 0.16 && g.hp < 75) drop(r, f, 'med', 1)
  else if (chance < 0.31 || r.kills % 5 === 0) drop(r, f, 'ammo', 1)
  else if (chance < 0.38) drop(r, f, 'gold', 5)
}

function silence(g: Session, press: Foe) {
  const r = g.run
  r.dangers.length = 0
  r.tether.time = 0
  for (const a of r.stages) a.slot = -1
  r.fx = r.fx.filter((fx) => fx.kind !== 'hook')
  for (const f of g.foes) {
    if (!f.live) continue
    f.charge = f.speed = 0
    if (f.spawn) f.live = false
    else if (f.hp > 0) {
      // The escorts go down with the Press, without scoring kills or rolling drops.
      f.hp = 0
      f.hitAt = f.age
      f.knock = Math.atan2(f.x - press.x, f.z - press.z) - f.angle
    }
  }
}

function down(g: Session, f: Foe, emit: Emit) {
  const r = g.run
  tallyKill(g, f, emit)
  if (f.kind === 'press') {
    r.bossDown = true
    r.finale = pressFall.duration
    r.bank += 150
    silence(g, f)
    burst(g, 'blast', f, levelY(f), 12, 1.3)
    emit('blast', f)
    return
  }
  dropLoot(g, f, emit)
  const charges: Charge[] = []
  if (f.variant === 'fuse') charges.push({ radius: 5.5, power: 156 })
  if (f.precision && r.circuits.has(1)) charges.push({ radius: 5.3, power: 136 })
  if (f.killer === 'gun' && r.relics.has('chain')) charges.push({ radius: 4.7, power: 66 })
  if (charges.length) detonate(g, f, charges, 'blast', emit)
}

function guarded(f: Foe, from: Point, source: Source, precision: boolean) {
  const guard =
    f.variant === 'guard' &&
    !f.recovery &&
    !f.stun &&
    !precision &&
    (source === 'gun' || source === 'support')
  return (
    guard &&
    (from.x - f.x) * Math.sin(f.angle) + (from.z - f.z) * Math.cos(f.angle) >
      distance(f, from) * 0.46
  )
}

type Trajectory = Point & { range: number; edge: number; slope: number }
export type Contact = Point & {
  dx: number
  dz: number
  slope: number
  side: number
  shotgun?: boolean
  shattered?: boolean
}

function breakArmor(g: Session, f: Foe, p: Contact, height: number, offset: number) {
  if (f.killer !== 'gun' || g.weapon !== 'shotgun') return
  p.shotgun = true
  if (
    f.hp ||
    f.elite ||
    tank(f.kind) ||
    distance(f, g.player) >= closeRange ||
    Math.abs(p.side) > 0.62 ||
    Math.abs(offset) > cast[f.kind].h * 0.39
  )
    return
  p.shattered = f.shattered = true
  const pieces = g.run.shards
  pieces.push(...spawnShrapnel(p, height))
  if (pieces.length > shardLimit) pieces.splice(0, pieces.length - shardLimit)
}

function contact(f: Foe, from: Point, y: number, precision: boolean, shot?: Trajectory) {
  const { r, h } = cast[f.kind]
  const radius = precision && f.kind === 'razor' ? 0.318 : r
  const range = shot?.range ?? distance(f, from)
  const dx = shot?.x ?? (range ? (f.x - from.x) / range : -Math.sin(f.angle))
  const dz = shot?.z ?? (range ? (f.z - from.z) / range : -Math.cos(f.angle))
  const edge = shot?.edge ?? 0
  const side = Math.max(-1, Math.min(1, -edge / radius))
  const depth = Math.min(range, radius * Math.sqrt(1 - side * side))
  const slope = shot?.slope ?? 0
  const center = levelY(f)
  const height = Math.max(center - h * 0.48, Math.min(center + h * 0.48, y - depth * slope))
  // Razor head depth and lateral offset are measured from its moving skull.
  const lateral = edge + side * radius
  const p: Contact = {
    x: from.x + dx * (range - depth) - dz * lateral,
    z: from.z + dz * (range - depth) + dx * lateral,
    dx,
    dz,
    slope,
    side,
  }
  return { p, height, center }
}

function interruptChampion(g: Session, f: Foe) {
  if (f.killer !== 'rush' && (f.killer !== 'bash' || f.braced)) return false
  f.braced = f.killer === 'bash'
  if (f.braced) tell(g, 'Counterattack next   /   Rush to interrupt', 1.8)
  f.charge = f.speed = f.delay = 0
  f.attack = 'claw'
  f.stun = 0.56
  f.recovery = 1.28
  return true
}

function recoil(g: Session, f: Foe, from: Point, direct: boolean, force: number, p: Contact) {
  f.knock = Math.atan2(p.dx, p.dz) - f.angle
  f.twist = p.side
  if (f.hp && f.charge && champion(f) && !interruptChampion(g, f)) return
  if (!tank(f.kind) && !f.elite && (direct || force >= 8 || !f.hp)) {
    f.stun = Math.max(f.stun, f.killer === 'rush' ? 0.62 : direct ? 0.26 : 0.15)
    f.charge = f.recovery = f.delay = f.speed = 0
  }
  const shove =
    (f.hp <= 0 ? 13 : force) * (f.kind === 'press' ? 0 : tank(f.kind) || f.elite ? 0.18 : 1)
  if (shove > 0 && (!f.hp || shove * shove >= f.push.x ** 2 + f.push.z ** 2)) {
    const d = distance(f, from) || 1
    f.push = point(((f.x - from.x) / d) * shove, ((f.z - from.z) / d) * shove)
  }
}

function hitTrack(g: Session, cause: Track | Source): Track {
  if (cause === 'gun') return g.weapon
  if (cause === 'support') return g.run.starter
  return cause
}

export function hit(
  g: Session,
  f: Foe,
  amount: number,
  cause: Track | Source,
  emit: Emit,
  from: Point = g.player,
  precision = false,
  y = levelY(f),
  force = 4,
  shot?: Trajectory,
) {
  if (f.hp <= 0 || !f.live || f.spawn > 0 || g.run.bossDown) return
  const r = g.run
  const track = hitTrack(g, cause)
  const source = combatSource[track]
  const armor = guarded(f, from, source, precision)
  const dmg = Math.min(f.hp, amount * (armor ? 0.25 : 1) * (1 + gainPercent(r.boost) / 100))
  f.hp -= dmg
  const direct = isDirect(source)
  r.damageDealt += dmg
  r.tally[track].damage += dmg
  if (source === 'support') r.autoDamage += dmg
  f.hitAt = f.age
  f.awake = true
  const { p, height, center } = contact(f, from, y, precision, shot)
  f.wound = height - terrain(f)
  f.reaction = armor && f.hp ? 0.32 : precision ? 1.22 : 0.8 + (height - center) / cast[f.kind].h
  f.killer = source
  f.precision = precision
  if (shot) breakArmor(g, f, p, height, y - center)
  recoil(g, f, from, direct, force, p)
  if (direct) {
    g.hit = 0.19
    g.kill = f.hp === 0
  }
  if (armor && f.hp > 0) {
    burst(g, 'spark', p, height, 0.85, 0.23)
    if (direct) emit('steel', p, height)
  } else if (direct || !f.hp) emit(f.hp ? 'blood' : 'gib', p, height)
  else burst(g, 'spark', p, height, 0.34, 0.12)
  if (!f.hp) {
    r.tally[track].kills++
    down(g, f, emit)
  }
}
export function explode(
  g: Session,
  p: Point,
  radius: number,
  power: number,
  cause: Track | Source,
  emit: Emit,
) {
  detonate(g, p, [{ radius, power }], cause, emit)
}

type Charge = { radius: number; power: number }

function detonate(g: Session, p: Point, charges: Charge[], cause: Track | Source, emit: Emit) {
  // A single kill can trigger several charges. Share one flash and one hit per target.
  let radius = 0
  for (const charge of charges) radius = Math.max(radius, charge.radius)
  burst(g, 'blast', p, terrain(p) + 0.68, radius, 0.41)
  emit('blast', p)
  for (const target of g.foes) {
    if (!target.live || target.hp <= 0 || target.spawn > 0) continue
    const d = distance(p, target)
    if (d >= radius || !clear(p, target, true)) continue
    let amount = 0
    for (const charge of charges)
      if (d < charge.radius) amount += charge.power * (1 - (0.46 * d) / charge.radius)
    hit(g, target, amount, cause, emit, p, false, levelY(target), 10)
  }
}
