import {
  breaker,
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
} from './map.ts'
export type Weapon = 'jaw' | 'shotgun'
export const jawCycle = 60 / 140
export const jawReload = 1.48
export type Input = {
  equip?: Weapon
  aim?: boolean
  forward: number
  side: number
  sprint: boolean
  crouch: boolean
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
export function newGame(weapon: Weapon = 'shotgun') {
  const jaw = weapon === 'jaw'
  return {
    player: point(0, 27),
    yaw: 0,
    pitch: 0.026,
    y: 1.64,
    feet: 0,
    vy: 0,
    pace: 0,
    hp: 100,
    weapon,
    loaded: jaw ? 6 : 2,
    reserve: jaw ? 24 : 8,
    spare: { loaded: jaw ? 2 : 6, reserve: jaw ? 8 : 24 },
    draw: 0,
    aim: 0,
    shots: 0,
    power: false,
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
    items: supplies.map(([x, z, kind]) => ({ x, z, kind, taken: false })),
    foes: spawns.map((p, id) => ({
      ...p,
      id,
      angle: 0,
      awake: false,
      live: id < 5,
      hp: 100,
      age: 0,
      charge: 0,
      recovery: 0,
      stun: 0,
      speed: 0,
      delay: 0,
      goal: { ...p },
      push: point(0, 0),
    })),
  }
}
export type Game = ReturnType<typeof newGame>
type Foe = Game['foes'][number]
export type EventName =
  | 'shot'
  | 'strike'
  | 'load'
  | 'snap'
  | 'open'
  | 'growl'
  | 'windup'
  | 'hurt'
  | 'blood'
  | 'gib'
  | 'steel'
  | 'power'
  | 'lift'
  | 'pickup'
  | 'dry'
export type Emit = (name: EventName, p: Point, y?: number) => void
export const guards = (g: Game) => g.foes.filter((f) => f.id >= 3 && f.hp > 0).length
export const objective = (g: Game) =>
  !g.power
    ? 'Restore power at the breaker'
    : guards(g)
      ? `Kill the stage guard  /  ${guards(g)}`
      : 'Ride the stage lift'
export function prompt(g: Game) {
  if (!g.power && distance(g.player, breaker) < 2.9) return '[ E ]   Throw the breaker'
  if (!g.feet && onLift(g.player, 0.4))
    return !g.power
      ? 'Lift offline'
      : guards(g)
        ? 'Lift sealed  /  Clear the guard'
        : '[ E ]   Descend'
  return ''
}
function tell(g: Game, text: string) {
  g.notice = text
  g.message = 1.6
}
function use(g: Game, emit: Emit) {
  if (!g.power && distance(g.player, breaker) < 2.9) {
    g.power = true
    for (const f of g.foes)
      if (f.id >= 3) {
        f.live = true
        f.awake = true
      }
    tell(g, 'Power on   /   Barricade open')
    emit('power', breaker)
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
function tolerance(g: Game, melee: boolean, d: number) {
  if (melee) return 1
  return g.weapon === 'jaw' ? 0.56 : 0.64 + d * 0.044
}
function target(g: Game, melee: boolean, emit: Emit) {
  const dx = Math.sin(g.yaw),
    dz = -Math.cos(g.yaw),
    slope = Math.tan(g.pitch)
  const wall = Math.min(
    ray(g.player, dx, dz, g.power, 0, g.y, slope),
    slope < 0 ? -g.y / slope : 50,
  )
  let range = Math.min(wall, melee ? 2.75 : 28),
    victim: Foe | undefined,
    edge = 0
  for (const f of g.foes) {
    if (!f.live || f.hp <= 0) continue
    const x = f.x - g.player.x,
      z = f.z - g.player.z,
      d = x * dx + z * dz
    const miss = Math.abs(x * dz - z * dx),
      height = g.y + slope * d - elevation(f)
    if (
      d <= 0 ||
      d >= range ||
      miss > tolerance(g, melee, d) ||
      height < 0 ||
      height > 2.32 ||
      !(melee ? clear(g.player, f, g.power) : clear(g.player, f, g.power, 0, g.y, slope))
    )
      continue
    victim = f
    range = d
    edge = miss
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
  strike(g, victim, range, edge, g.y + range * slope, melee, emit)
}
function strike(
  g: Game,
  f: Foe,
  range: number,
  edge: number,
  height: number,
  melee: boolean,
  emit: Emit,
) {
  const damage = melee
    ? 45
    : g.weapon === 'jaw'
      ? height - elevation(f) > 1.78 && edge < 0.36
        ? 128
        : 60
      : Math.max(28, 153 - 8 * range - 55 * edge) + (height - elevation(f) > 1.78 ? 32 : 0)
  f.hp -= damage
  f.awake = true
  f.stun = melee ? 0.23 : 0.39
  f.charge = 0
  const force = f.hp <= 0 ? 13 : melee ? 6 : 8
  f.push = point(Math.sin(g.yaw) * force, -Math.cos(g.yaw) * force)
  g.hit = 0.19
  g.kill = f.hp <= 0
  emit(g.kill ? 'gib' : 'blood', f, height)
}
function weapon(g: Game, i: Input, dt: number, emit: Emit) {
  const jaw = g.weapon === 'jaw'
  const capacity = jaw ? 6 : 2
  const aiming = jaw && i.aim && !g.reload && !g.draw && !g.bash
  g.aim = Math.min(1, Math.max(0, g.aim + (aiming ? 1 : -1) * dt * 7))
  if (g.reload > 0) {
    reload(g, capacity, dt, emit)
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
function reload(g: Game, capacity: number, dt: number, emit: Emit) {
  if (g.reload > 0) {
    const old = g.reload
    g.reload = Math.max(0, old - dt)
    if (old > 0.32 && g.reload <= 0.32) {
      const n = Math.min(capacity - g.loaded, g.reserve)
      g.loaded += n
      g.reserve -= n
      emit('load', g.player)
    }
    if (!g.reload) emit('snap', g.player)
  }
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
    g.reload = g.weapon === 'jaw' ? jawReload : 1.12
    emit('open', g.player)
    return
  }
  if (!i.fire) return
  if (!g.loaded) {
    g.cool = 0.4
    emit('dry', g.player)
    tell(g, 'Empty   /   F to bash')
    return
  }
  g.loaded--
  if (g.weapon === 'jaw') g.shots++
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
  f.charge = Math.max(0, f.charge - dt)
  if (!f.charge) {
    f.recovery = 0.88
    const facing = (g.player.x - f.x) * Math.sin(f.angle) + (g.player.z - f.z) * Math.cos(f.angle)
    if (d < 2.68 && facing > d * 0.38 && clear(f, g.player, g.power) && g.hurt < 0.22) {
      g.hp = Math.max(0, g.hp - 22)
      g.hurt = 0.56
      emit('hurt', f)
    }
  }
}
function follow(g: Game, f: Foe, d: number, dt: number, emit: Emit) {
  if (d < 2.12 && clear(f, g.player, g.power)) {
    f.angle = Math.atan2(g.player.x - f.x, g.player.z - f.z)
    f.charge = 0.54
    emit('windup', f)
    return
  }
  f.delay -= dt
  if (f.delay <= 0 || distance(f, f.goal) < 0.32) {
    f.goal = { ...chase(f, g.player, g.power) }
    f.delay = 0.14
  }
  f.angle = Math.atan2(f.goal.x - f.x, f.goal.z - f.z)
  f.speed = f.id === 0 && d > 4 ? 1.56 : 5.25
  move(f, dt * f.speed * Math.sin(f.angle), dt * f.speed * Math.cos(f.angle), 0.5, g.power)
}
function repel(g: Game, f: Foe, b: Point, r: number, dt: number) {
  const d = distance(f, b)
  if (d >= r || !d) return
  const w = Math.min(r - d, dt * 6) / d
  move(f, (f.x - b.x) * w, (f.z - b.z) * w, 0.5, g.power)
}
function enemy(g: Game, f: Foe, dt: number, emit: Emit) {
  if (!f.live) return
  f.age += dt
  f.stun = Math.max(0, f.stun - dt)
  f.recovery = Math.max(0, f.recovery - dt)
  move(f, f.push.x * dt, f.push.z * dt, 0.5, g.power)
  f.push.x *= Math.exp(-5 * dt)
  f.push.z *= Math.exp(-5 * dt)
  if (f.hp <= 0) return
  pursue(g, f, dt, emit)
  repel(g, f, g.player, 1.28, dt)
  for (const other of g.foes)
    if (other !== f && other.live && other.hp > 0) repel(g, f, other, 1.45, dt)
}
function travel(g: Game, i: Input, dt: number) {
  const v = (i.crouch ? 2.6 : i.sprint ? 8.7 : 5.9) / Math.max(1, Math.hypot(i.forward, i.side))
  const s = Math.sin(g.yaw),
    c = Math.cos(g.yaw)
  move(
    g.player,
    (s * i.forward + c * i.side) * dt * v,
    (s * i.side - c * i.forward) * dt * v,
    0.4,
    g.power,
  )
  if (i.jump && !g.feet && !i.crouch) g.vy = 5
  g.vy -= 18 * dt
  g.feet = Math.max(0, g.feet + g.vy * dt)
  g.y = elevation(g.player) + g.feet + (i.crouch ? 1.08 : 1.64)
  g.pace += dt * v * Math.min(1, Math.abs(i.forward) + Math.abs(i.side))
}
export function step(g: Game, i: Input, dt: number, emit: Emit) {
  if (g.result !== 'playing') return
  if (g.exit) {
    g.exit += dt
    if (g.exit >= 2.6) g.result = 'won'
    return
  }
  g.time += dt
  for (const k of ['message', 'kick', 'hit', 'cool', 'draw', 'hurt', 'bash'] as const)
    g[k] = Math.max(0, g[k] - dt)
  travel(g, i, dt)
  pickups(g, emit)
  if (i.use) use(g, emit)
  if (g.exit) return
  weapon(g, i, dt, emit)
  for (const f of g.foes) enemy(g, f, dt, emit)
  if (!g.hp) g.result = 'dead'
}
