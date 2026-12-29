import { clear, distance, type Point } from '../house/map.ts'
import { suit } from '../house/roadie-motion.ts'
import type { Emit, Session } from '../house/rules.ts'
import {
  capacity,
  type Choice,
  gear,
  isRelic,
  isRig,
  maxHealth,
  relics,
  type Reward,
  supports,
  upgrades,
  upgradeLabel,
} from './gear.ts'
import { districtAt, districts, terrain } from './land.ts'
import { type Run, xpCost } from './run.ts'
import { gates } from './venues.ts'

const contactTolerance = 1e-8

export function tell(g: Session, message: string, time = 1.6) {
  g.notice = message
  g.message = time
}

function choices(r: Run, type: Reward, omit: Choice[] = []) {
  const owned = supports.filter((k) => r.rank[k] > 0)
  const pool: Choice[] = upgrades.filter((k) => {
    if (isRig(k)) {
      if (!r.rank[k] && owned.length >= 3) return false
      if (r.rank[k] === 3 && type === 'level') return false
    } else if (!r.rank[k] && upgrades.filter((key) => !isRig(key) && r.rank[key]).length >= 5)
      return false
    return r.rank[k] < capacity(k)
  })
  const gold = type !== 'level'
  if (gold) pool.push(...relics.filter((k) => !r.relics.has(k)))
  const selected: Choice[] = []
  function draw(options: Choice[]) {
    if (selected.length >= 3) return
    const legal = options.filter((k) => pool.includes(k) && !selected.includes(k))
    const fresh = legal.filter((k) => !omit.includes(k))
    const set = fresh.length ? fresh : legal
    if (set.length) selected.push(set[Math.floor(r.random() * set.length)])
  }
  if (gold) {
    draw(owned.filter((k) => r.rank[k] === 3))
    draw([...relics])
    if (type === 'amp' || type === 'vault') draw([...relics])
  }
  draw(supports.filter((k) => !r.rank[k]))
  draw(owned)
  for (let i = 0; i < 3; i++) draw(pool)
  if (selected.length < 3) {
    pool.push('gain', 'repair', 'cache', 'aegis')
    draw(['gain'])
    draw(['aegis', 'repair', 'cache'])
    draw(pool)
  }
  return selected
}
export function draft(r: Run) {
  const type = r.queue.shift()
  if (type) r.offer = { type, cards: choices(r, type), next: r.queue.length > 0 }
}
function present(g: Session, emit?: Emit) {
  draft(g.run)
  if (g.run.offer?.type === 'level') emit?.('rank', g.player)
}
export function reroll(r: Run) {
  if (!r.offer || r.rerolls < 1) return false
  const cards = choices(r, r.offer.type, r.offer.cards)
  if (cards.every((k) => r.offer?.cards.includes(k))) return false
  r.offer = { ...r.offer, cards }
  r.rerolls--
  return true
}
function ammo(g: Session, rounds: number) {
  g.reserve = Math.min(
    g.weapon === 'jaw' ? 96 : 36,
    g.reserve + (g.weapon === 'jaw' ? 2 : 1) * rounds,
  )
  g.spare.reserve = Math.min(
    g.weapon === 'jaw' ? 36 : 96,
    g.spare.reserve + (g.weapon === 'jaw' ? 1 : 2) * rounds,
  )
}
export function heal(g: Session, amount: number) {
  if (g.hp >= maxHealth(g.run.rank)) return
  g.hp = Math.min(maxHealth(g.run.rank), g.hp + amount)
  g.run.heal = 0.28
}
export function pick(g: Session, index: number, emit?: Emit) {
  const r = g.run
  const key = r.offer?.cards[index]
  if (!key) return false
  r.offer = null
  if (isRelic(key)) {
    r.relics.add(key)
    if (key === 'feed') ammo(g, 48)
  } else if (key === 'gain') {
    r.boost++
  } else if (key === 'aegis') {
    r.shield = 10
  } else if (key === 'repair') {
    heal(g, 45)
    ammo(g, 12)
    g.loaded = g.weapon === 'jaw' ? 6 : 2
    g.spare.loaded = g.weapon === 'jaw' ? 2 : 6
    g.reload = 0
  } else if (key === 'cache') {
    r.bank += 25
    r.magnets = 1
  } else {
    r.rank[key]++
    if (key === 'plate') heal(g, 35)
    if (isRig(key)) r.cooldown[key] = 0
  }
  const title = !isRig(key) ? gear[key][0] : upgradeLabel(key, r.rank[key])
  tell(g, title + '   /   Equipped', 1.25)
  r.shield = Math.max(0.46, r.shield)
  present(g, emit)
  return true
}
export function addXP(r: Run, points: number) {
  r.xp += points * (1 + r.rank.magnet * 0.12)
  while (r.xp >= xpCost(r.level)) {
    r.xp -= xpCost(r.level++)
    r.queue.push('level')
  }
}
export function drop(r: Run, p: Point, kind: Run['drops'][number]['kind'], value: number) {
  if (r.drops.length >= 150) {
    const old = r.drops.findIndex((d) => d.kind === 'xp')
    if (old !== -1) addXP(r, r.drops.splice(old, 1)[0].value)
    else r.drops.shift()
  }
  r.drops.push({ x: p.x, z: p.z, kind, value, age: 0, pull: false })
}
export function hint(g: Session) {
  const r = g.run
  for (const gate of gates)
    if (r.field.solid(gate) && distance(g.player, gate) < 5) return '[ Q ]   Rush the cracked steel'
  for (const amp of r.amps)
    if (!amp.done && distance(g.player, amp) < 8) {
      return amp.active
        ? 'Hold the amp   /   ' + Math.floor(amp.charge * 100) + '%'
        : '[ E ]   Crank the amp'
    }
  return ''
}
function treasures(g: Session, dt: number, emit: Emit) {
  const r = g.run
  for (const box of r.cases) {
    if (box.opened || distance(g.player, box) > 2.35 || !clear(g.player, box, true)) continue
    box.opened = true
    r.chests++
    r.bank += box.hidden ? 24 : 12
    if (box.hidden) r.hidden++
    r.queue.push(box.hidden ? 'vault' : 'treasure')
    r.magnets = 1
    heal(g, 18)
    emit('reward', box)
  }
  for (let i = r.drops.length - 1; i >= 0; i--) {
    const item = r.drops[i]
    item.age += dt
    const d = distance(g.player, item)
    if (!item.pull) {
      const range = 6 + 3 * r.rank.magnet + (r.redline > 0 ? 6 : 0)
      if (!r.magnets && (d > range || !clear(item, g.player, true))) continue
      item.pull = true
    }
    if (d > 1.3) {
      const v = Math.min(1, (dt * (24 + d * 3)) / d)
      item.x += (g.player.x - item.x) * v
      item.z += (g.player.z - item.z) * v
      continue
    }
    r.drops.splice(i, 1)
    if (item.kind === 'xp') {
      addXP(r, item.value)
      if (!r.flashes) emit('xp', g.player)
      r.flashes = 0.077
      continue
    }
    if (item.kind === 'ammo') ammo(g, 4)
    else if (item.kind === 'med') heal(g, 15)
    else if (item.kind === 'magnet') {
      r.magnets = 1
      tell(g, 'Magnet   /   All loot pulled in')
    } else r.bank += item.value
    emit('pickup', item)
  }
}
export function collect(g: Session, use: boolean, dt: number, emit: Emit) {
  const r = g.run
  const zone = districtAt(g.player)
  if (zone !== r.district) {
    if (!(r.visited & (1 << zone))) {
      r.location = 2.8
      r.bank += 5
    }
    r.district = zone
    r.visited |= 1 << zone
  }
  if (g.motion.dashed) {
    for (const gate of gates) {
      const normal = gate.w < gate.d ? 'x' : 'z'
      const across = normal === 'x' ? 'z' : 'x'
      const depth = gate[normal] - g.player[normal]
      const contact = Math.min(gate.w, gate.d) / 2 + suit.radius
      if (
        Math.abs(Math.abs(depth) - contact) > contactTolerance ||
        depth * g.motion.drive[normal] <= contactTolerance
      )
        continue
      if (Math.abs(gate[across] - g.player[across]) > Math.max(gate.w, gate.d) / 2) continue
      if (!r.field.breach(gate.secret ?? -1)) continue
      emit('slam', gate, terrain(gate) + 1.4)
      tell(g, 'Secret   /   ' + districts[gate.zone].relic)
    }
  }
  for (const amp of r.amps) {
    if (amp.done || distance(g.player, amp) > 8) continue
    if (use && !amp.active) {
      amp.active = true
      emit('amp', amp)
    }
    if (!amp.active) continue
    amp.charge = Math.min(1, amp.charge + dt / 10)
    if (amp.charge >= 1 - 1e-6) {
      amp.done = true
      r.circuits.add(amp.zone)
      r.queue.push('amp')
      r.bank += 30
      r.magnets = 1
      heal(g, 30)
      emit('reward', amp)
    }
  }
  treasures(g, dt, emit)
  if (r.queue.length && !r.offer) present(g, emit)
}
