import { fight, shoot, survivalHint } from '../survival/combat.ts'
import { maxHealth } from '../survival/gear.ts'
import { enemySlot, pool } from '../survival/roster.ts'
import { formatTime, type Run, remainingSeconds } from '../survival/run.ts'
import {
  breaker,
  chapter,
  chase,
  clear,
  distance,
  elevation,
  lift,
  move,
  onLift,
  type Point,
  point,
  ray,
  spawns,
  supplies,
  useField,
} from './map.ts'
import { cleaver, traceRazor } from './razor-action.ts'
import { armorMotion, suit, travel } from './roadie-motion.ts'
export type Weapon = 'jaw' | 'shotgun'
export const jawCycle = 60 / 140
export const jawReload = 1.48
export const jawEject = jawReload - 0.41
export const jawSeat = 0.32
export const doubleReload = 1.12
export const hullEject = 0.82
export const shellSeats = [0.42, 0.32] as const
export type Input = {
  equip?: Weapon
  aim?: boolean
  forward: number
  side: number
  sprint: boolean
  crouch: boolean
  dodge?: boolean
  jump: boolean
  fire: boolean
  melee: boolean
  use: boolean
  reload: boolean
}
export const neutral: Input = {
  forward: 0,
  side: 0,
  sprint: false,
  crouch: false,
  jump: false,
  fire: false,
  melee: false,
  use: false,
  reload: false,
}
export function newGame(weapon: Weapon = 'shotgun', run?: Run) {
  useField(run?.field)
  const jaw = weapon === 'jaw'
  return {
    run,
    player: point(0, 27),
    yaw: 0,
    pitch: -0.121,
    y: Number(suit.eye),
    motion: armorMotion(),
    feet: 0,
    vy: 0,
    hp: run ? maxHealth(run.rank) : 100,
    weapon,
    loaded: jaw ? 6 : 2,
    reserve: jaw ? 24 : 8,
    spare: { loaded: jaw ? 2 : 6, reserve: jaw ? 8 : 24 },
    draw: 0,
    aim: 0,
    shots: 0,
    lastJaw: -jawCycle,
    jawSpent: 0,
    spent: 0,
    power: !!run,
    throws: [false, false],
    time: 0,
    exit: 0,
    result: 'playing' as 'playing' | 'dead' | 'won',
    notice: '',
    message: 0,
    hurt: 0,
    kick: 0,
    hit: 0,
    kill: false,
    cool: 0,
    reload: 0,
    bash: 0,
    secret: false,
    items: run ? [] : supplies.map(([x, z, kind]) => ({ x, z, kind, taken: false })),
    foes: run
      ? pool.map((kind, id) => ({ ...enemySlot(point(0, 0), id, kind), live: false, hp: 0 }))
      : spawns.map((p, id) => enemySlot(p, id)),
  }
}
export type Game = ReturnType<typeof newGame>
export type Session = Game & { run: Run }
export const survival = (g: Game): g is Session => !!g.run
export type Foe = Game['foes'][number]
export type EventName =
  | 'step'
  | 'plant'
  | 'brace'
  | 'jump'
  | 'land'
  | 'dash'
  | 'slide'
  | 'slash'
  | 'miss'
  | 'ram'
  | 'slam'
  | 'fall'
  | 'shot'
  | 'strike'
  | 'eject'
  | 'load'
  | 'snap'
  | 'open'
  | 'growl'
  | 'windup'
  | 'hurt'
  | 'blood'
  | 'gib'
  | 'steel'
  | 'clatter'
  | 'power'
  | 'lift'
  | 'pickup'
  | 'bolt'
  | 'arc'
  | 'rails'
  | 'blast'
  | 'alert'
  | 'reward'
  | 'rank'
  | 'xp'
  | 'pulse'
  | 'saw'
  | 'amp'
  | 'dry'
export type Emit = (name: EventName, p: Point, y?: number) => void
export const guards = (g: Game) => g.foes.filter((f) => f.id >= 3 && f.hp > 0).length
export function objective(g: Game) {
  if (g.run)
    return g.run.boss
      ? 'Break the Last Press'
      : (g.run.endless ? 'Encore  /  ' : 'Survive   /   ') + formatTime(remainingSeconds(g.run))
  if (!g.power)
    return chapter
      ? `${chapter.mission}   /   ${g.throws.filter(Boolean).length} of 2`
      : 'Restore power at the breaker'
  if (guards(g)) return `${chapter ? 'Clear the guard' : 'Kill the stage guard'}  /  ${guards(g)}`
  return chapter?.exitVerb ?? 'Ride the stage lift'
}
function nearby(g: Game) {
  if (g.power) return -1
  if (!chapter) return distance(g.player, breaker) < 2.9 ? 0 : -1
  return chapter.terminals.findIndex((t, i) => !g.throws[i] && distance(g.player, t) < 2.9)
}
export function prompt(g: Game, use = 'E', rush = 'Q') {
  if (survival(g)) return survivalHint(g, use, rush)
  const index = nearby(g)
  if (index >= 0)
    return `[ ${use} ]   ${chapter ? chapter.terminals[index].name : 'Throw the breaker'}`
  if (!g.feet && onLift(g.player, 0.4))
    return !g.power
      ? 'Lift offline'
      : guards(g)
        ? 'Lift sealed  /  Clear the guard'
        : `[ ${use} ]   ${chapter?.exitVerb ?? 'Descend'}`
  return ''
}
function tell(g: Game, text: string) {
  g.notice = text
  g.message = 1.6
}
function use(g: Game, emit: Emit) {
  const index = nearby(g)
  if (index >= 0) {
    g.throws[index] = true
    emit('power', chapter?.terminals[index] ?? breaker)
    if (chapter && !g.throws.every(Boolean)) {
      tell(g, `${chapter.terminals[index].name}  /  1 of 2`)
      return
    }
    g.power = true
    for (const f of g.foes)
      if (f.id >= 3) {
        f.live = true
        f.awake = true
      }
    tell(g, chapter ? 'Gate open   /   Clear the guard' : 'Power on   /   Barricade open')
  } else if (g.power && !guards(g) && !g.feet && onLift(g.player, 0.4)) {
    g.exit = 0.001
    emit('lift', lift)
  } else tell(g, prompt(g) || objective(g))
}
function addAmmo(g: Game, shells: number) {
  g.reserve += g.weapon === 'jaw' ? shells * 2 : shells
  g.spare.reserve += g.weapon === 'jaw' ? shells : shells * 2
}
function pickups(g: Game, emit: Emit) {
  for (const i of g.items) {
    if (i.taken || distance(i, g.player) > 1.45) continue
    if (i.kind === 'health' && g.hp >= 100) continue
    if (i.kind === 'secret') {
      g.secret = true
      g.hp = 150
      addAmmo(g, 8)
      tell(g, 'Secret   /   Backstage pass')
    } else if (i.kind === 'health') {
      g.hp = Math.min(100, g.hp + 40)
      tell(g, 'Trauma kit   +40')
    } else {
      addAmmo(g, 6)
      tell(g, 'Rounds +12   /   Shells +6')
    }
    i.taken = true
    emit('pickup', i)
  }
}
function target(g: Game, melee: boolean, emit: Emit) {
  if (survival(g)) return shoot(g, melee, emit)
  const dx = Math.sin(g.yaw),
    dz = -Math.cos(g.yaw),
    slope = melee ? Math.min(-0.4, Math.tan(g.pitch)) : Math.tan(g.pitch)
  const wall = Math.min(
    ray(g.player, dx, dz, g.power, 0, g.y, slope),
    slope < 0 ? -g.y / slope : 50,
  )
  let range = Math.min(wall, melee ? 2.75 : 28),
    victim: Foe | undefined,
    edge = 0,
    headshot = false
  for (const f of g.foes) {
    if (!f.live || f.hp <= 0) continue
    const contact = traceRazor(g, f, dx, dz, slope, range, melee)
    if (!contact) continue
    victim = f
    range = contact.range
    edge = contact.edge
    headshot = contact.headshot
  }
  if (!victim) {
    if (wall <= (melee ? 2.75 : 28))
      emit(
        'steel',
        point(g.player.x + dx * (wall - 0.04), g.player.z + dz * (wall - 0.04)),
        Math.max(0.05, g.y + slope * wall),
      )
    return
  }
  strike(g, victim, range, edge, g.y + range * slope, melee, headshot, emit)
}
function strike(
  g: Game,
  f: Foe,
  range: number,
  edge: number,
  height: number,
  melee: boolean,
  headshot: boolean,
  emit: Emit,
) {
  const offset = edge
  edge = Math.abs(edge)
  const damage = melee
    ? 45
    : g.weapon === 'jaw'
      ? headshot
        ? 128
        : 60
      : Math.max(28, 153 - 8 * range - 55 * edge) + (headshot ? 32 : 0)
  const dx = Math.sin(g.yaw),
    dz = -Math.cos(g.yaw)
  const pointOfHit = point(g.player.x + dx * range, g.player.z + dz * range)
  impact(g, f, damage, height, offset, dx, dz, melee ? 8 : 9, emit, pointOfHit)
}
function impact(
  g: Game,
  f: Foe,
  damage: number,
  height: number,
  offset: number,
  x: number,
  z: number,
  force: number,
  emit: Emit,
  contact: Point = f,
) {
  f.hp -= damage
  f.rammed = force >= 15
  f.hitAt = f.age
  f.awake = true
  f.wound = height - elevation(f)
  f.twist = Math.max(-1, Math.min(1, -offset * 2.7))
  f.knock = Math.atan2(x, z) - f.angle
  f.stun = force >= 15 ? 0.65 : 0.36
  f.charge = 0
  f.recovery = 0
  f.speed = 0
  f.delay = 0
  const impulse = f.hp <= 0 ? Math.max(13, force) : force
  f.push = point(x * impulse, z * impulse)
  g.hit = 0.19
  g.kill = f.hp <= 0
  emit(g.kill ? 'gib' : 'blood', contact, height)
}
function weapon(g: Game, i: Input, dt: number, emit: Emit) {
  const jaw = g.weapon === 'jaw'
  const capacity = jaw ? 6 : 2
  const aiming = jaw && i.aim && !g.reload && !g.draw && !g.bash
  g.aim = Math.min(1, Math.max(0, g.aim + (aiming ? 1 : -1) * dt * 7))
  if (g.reload > 0) {
    reload(
      g,
      capacity,
      dt * (g.run ? 1 + 0.28 * g.run.rank.loader + (g.run.relics.has('feed') ? 0.45 : 0) : 1),
      emit,
    )
    return
  }
  if (g.cool > 0) return
  if (i.equip && i.equip !== g.weapon) {
    const { loaded, reserve } = g.spare
    g.spare = { loaded: g.loaded, reserve: g.reserve }
    g.loaded = loaded
    g.reserve = reserve
    g.weapon = i.equip
    g.draw = g.cool = 0.26
    g.aim = 0
    emit('snap', g.player)
    return
  }
  attack(g, i, capacity, emit)
}
function fillCylinder(g: Game, capacity: number, emit: Emit) {
  g.jawSpent = 0
  const count = Math.min(capacity - g.loaded, g.reserve)
  g.loaded += count
  if (!g.run?.relics.has('feed')) g.reserve -= count
  emit('load', g.player)
}
function reload(g: Game, capacity: number, dt: number, emit: Emit) {
  const old = g.reload
  g.reload = Math.max(0, old - dt)
  const crossed = (at: number) => old > at && g.reload <= at
  const jaw = g.weapon === 'jaw'
  const spent = jaw ? g.jawSpent : g.spent
  if (spent && crossed(jaw ? jawEject : hullEject)) emit('eject', g.player)
  if (jaw) {
    if (crossed(jawSeat)) fillCylinder(g, capacity, emit)
  } else {
    const feed = g.run?.relics.has('feed')
    for (const [i, at] of shellSeats.entries()) {
      if (!crossed(at) || i !== g.loaded || !g.reserve) continue
      g.spent = 0
      g.loaded++
      if (!feed) g.reserve--
      emit('load', g.player)
    }
  }
  if (!g.reload) emit('snap', g.player)
}
function attack(g: Game, i: Input, capacity: number, emit: Emit) {
  if (i.melee) {
    g.bash = 0.44
    g.cool = 0.52
    emit('strike', g.player)
    target(g, true, emit)
    return
  }
  if ((i.reload || !g.loaded) && g.reserve && g.loaded < capacity) {
    g.reload = g.weapon === 'jaw' ? jawReload : doubleReload
    emit('open', g.player)
    return
  }
  if (!i.fire) return
  if (!g.loaded) {
    g.cool = 0.4
    emit('dry', g.player)
    tell(g, 'Empty')
    return
  }
  g.loaded--
  if (g.weapon === 'jaw') {
    g.shots++
    g.jawSpent++
    g.lastJaw = g.time
  } else g.spent++
  g.cool = g.weapon === 'jaw' ? jawCycle : 0.32
  g.kick = 0.31
  emit('shot', g.player)
  target(g, false, emit)
}
function pursue(g: Game, f: Foe, dt: number, emit: Emit) {
  const d = distance(f, g.player)
  f.speed = 0
  if (!f.awake) {
    if (d > (f.id === 0 ? 9 : 10) || !clear(f, g.player, g.power)) return
    f.awake = true
    emit('growl', f)
  }
  if (f.stun > 0) return
  if (f.charge > 0) {
    swing(g, f, d, dt, emit)
    return
  }
  if (f.recovery > 0) return
  follow(g, f, d, dt, emit)
}
function swing(g: Game, f: Foe, d: number, dt: number, emit: Emit) {
  const before = f.charge
  f.charge = Math.max(0, before - dt)
  const { rush, recovery } = cleaver
  const dx = Math.sin(f.angle),
    dz = Math.cos(f.angle)
  if (f.charge < rush) {
    if (before >= rush) emit('slash', f)
    const advance = Math.min(
      (f.lunge * (Math.min(before, rush) - f.charge)) / rush,
      Math.max(0, d - 1.24),
    )
    move(f, dx * advance, dz * advance, 0.5, g.power)
  }
  if (f.charge > 0) return
  f.recovery = recovery
  const x = g.player.x - f.x,
    z = g.player.z - f.z
  const front = x * dx + z * dz,
    side = x * dz - z * dx
  const reach = Math.abs(elevation(g.player) + g.feet - elevation(f))
  if (
    front > 0 &&
    front < 2.28 &&
    Math.abs(side) < 1.17 &&
    reach < 1.26 &&
    clear(f, g.player, g.power) &&
    g.hurt < 0.22
  ) {
    g.hp = Math.max(0, g.hp - 22)
    g.hurt = 0.56
    emit('hurt', f)
  } else emit('miss', f)
}
function follow(g: Game, f: Foe, d: number, dt: number, emit: Emit) {
  const near =
    d < 3.76 && clear(f, g.player, g.power) && Math.abs(elevation(g.player) - elevation(f)) < 1.26
  const waiting =
    near && g.foes.some((other) => other !== f && other.charge > 0 && distance(f, other) < 5)
  if (near && !waiting) {
    f.angle = Math.atan2(g.player.x - f.x, g.player.z - f.z)
    f.charge = cleaver.windup + cleaver.rush
    f.lunge = Math.min(1.95, Math.max(0, d - 1.54))
    f.arm *= -1
    f.delay = 0
    emit('windup', f)
    return
  }
  f.delay -= dt
  if (f.delay <= 0 || distance(f, f.goal) < 0.32) {
    f.goal = { ...chase(f, g.player, g.power) }
    f.delay = 0.12
  }
  const heading = Math.atan2(f.goal.x - f.x, f.goal.z - f.z)
  f.angle = heading
  f.speed = waiting || (f.id === 0 && d > 6.7) ? 1.56 : 5.25
  const course = heading + (waiting ? (f.id % 2 ? 1 : -1) * 1.62 : 0)
  move(f, dt * f.speed * Math.sin(course), dt * f.speed * Math.cos(course), 0.5, g.power)
}
function repel(g: Game, f: Foe, b: Point, r: number, dt: number) {
  const d = distance(f, b)
  if (d >= r || !d) return
  const w = Math.min(r - d, dt * 6) / d
  move(f, (f.x - b.x) * w, (f.z - b.z) * w, 0.5, g.power)
}
function shoulderCheck(g: Game, f: Foe, emit: Emit) {
  if (
    f.hp > 0 &&
    g.motion.dash > 0 &&
    distance(g.player, f) < 1.53 &&
    clear(g.player, f, g.power)
  ) {
    const { x, z } = g.motion.drive
    const front = (f.x - g.player.x) * x + (f.z - g.player.z) * z
    if (front > 0 && !f.rammed) {
      impact(g, f, 45, elevation(f) + 1.4, 0, x, z, 15, emit)
      emit('ram', f)
    }
  } else if (!g.motion.dash && Math.hypot(f.push.x, f.push.z) < 5) f.rammed = false
}
function knockback(g: Game, f: Foe, dt: number, emit: Emit) {
  const { x, z } = f
  move(f, f.push.x * dt, f.push.z * dt, 0.5, g.power)
  const blockedX = Math.abs(f.x - x - f.push.x * dt) > 1e-6
  const blockedZ = Math.abs(f.z - z - f.push.z * dt) > 1e-6
  const hardHit = (blockedX && Math.abs(f.push.x) > 5) || (blockedZ && Math.abs(f.push.z) > 5)
  if (hardHit) {
    emit('slam', f, elevation(f) + 1.24)
    if (f.rammed || f.hp <= 0) {
      f.knock = Math.atan2(blockedX ? -f.push.x : 0, blockedZ ? -f.push.z : 0) - f.angle
    }
    if (f.rammed && f.hp > 0) {
      f.hp = 0
      f.hitAt = f.age
      g.kill = true
      g.hit = 0.19
      emit('gib', f, elevation(f) + 1.24)
    }
  }
  const damping = Math.exp(-5 * dt)
  f.push.x = blockedX ? 0 : f.push.x * damping
  f.push.z = blockedZ ? 0 : f.push.z * damping
}
function enemy(g: Game, f: Foe, dt: number, emit: Emit) {
  if (!f.live) return
  f.age += dt
  f.stun = Math.max(0, f.stun - dt)
  f.recovery = Math.max(0, f.recovery - dt)
  shoulderCheck(g, f, emit)
  knockback(g, f, dt, emit)
  if (f.hp <= 0) {
    const prev = f.fall
    f.fall = Math.min(1, f.fall + dt / 0.64)
    if (prev < 0.7 && f.fall >= 0.7) emit('fall', f, elevation(f))
    return
  }
  pursue(g, f, dt, emit)
  repel(g, f, g.player, 1.28, dt)
  if (!f.charge)
    for (const other of g.foes)
      if (other !== f && other.live && other.hp > 0) repel(g, f, other, 1.45, dt)
}
export function step(g: Game, i: Input, dt: number, emit: Emit) {
  if (g.result !== 'playing' || g.run?.offer) return
  if (g.exit) {
    g.exit += dt
    if (g.exit >= 2.6) g.result = 'won'
    return
  }
  g.time += dt
  for (const k of ['message', 'kick', 'hit', 'cool', 'draw', 'hurt', 'bash'] as const)
    g[k] = Math.max(0, g[k] - dt)
  const airborne = g.feet > 0
  const wasRushing = g.motion.dash > 0
  travel(g, i, dt, emit)
  if (survival(g)) {
    const manual = g.run.manual
    weapon(g, i, dt, emit)
    fight(g, i, !wasRushing && g.motion.dashed, dt, emit, airborne && !g.feet)
    if (g.run.manual > manual) g.kill = true
    return
  }
  pickups(g, emit)
  if (i.use) use(g, emit)
  if (g.exit) return
  weapon(g, i, dt, emit)
  for (const f of g.foes) enemy(g, f, dt, emit)
  if (!g.hp) g.result = 'dead'
}
