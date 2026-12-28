import { clamp, project, razor, room, shotgun } from './rules.ts'

const { sin, cos, hypot } = Math
export type Cue = 'roar' | 'shot' | 'crash' | 'iron'
type Phase = 'ready' | 'playing' | 'paused' | 'dying' | 'won' | 'lost'
type Sound = (name: Cue, start: number, volume: number, speed?: number) => void
type Particle = {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  r: number
  color: string
}

function spawnPlayer() {
  return {
    x: 0,
    z: -5,
    a: 0,
    hp: 100,
    shells: shotgun.capacity as number,
    reload: 0,
    kick: 0,
    walk: 0,
    loading: false,
  }
}
function spawnEnemy(z: number) {
  return { x: 0, z, hp: 100, attack: 0, cool: 0, stun: 0, side: 1, step: 0, aimX: 0, aimZ: 0 }
}

export function createDuel({
  sound = () => {},
  onFinish = () => {},
  random = Math.random,
}: {
  sound?: Sound
  onFinish?: () => void
  random?: () => number
} = {}) {
  const keys = new Set<string>()
  let state: Phase = 'ready'
  let player = spawnPlayer(),
    enemy = spawnEnemy(0.4)
  let time = 0,
    flash = 0,
    blood = 0,
    hit = 0,
    deadTime = 0
  const particles: Particle[] = []

  function start() {
    if (state === 'dying' || state === 'playing') return
    if (state !== 'paused') {
      player = spawnPlayer()
      enemy = spawnEnemy(4.7)
      time = flash = blood = hit = deadTime = 0
      particles.length = 0
      sound('roar', 0.22, 0.55, 1.08)
    }
    state = 'playing'
  }
  function pause() {
    keys.clear()
    if (state === 'playing') state = 'paused'
  }
  function turn(delta: number) {
    if (state === 'playing') player.a += delta
  }

  function reload() {
    if (state !== 'playing') return
    if (player.shells === shotgun.capacity || player.reload > 0 || player.kick > 0.19) return
    player.reload = shotgun.reload
    player.loading = true
    sound('iron', 1.64, 0.58, 1.23)
  }

  function spray(kill: boolean) {
    for (let i = 0; i < (kill ? 95 : 34); i++) {
      particles.push({
        x: enemy.x,
        z: enemy.z,
        y: 1.28,
        vx: random() * 7 - 3.5,
        vz: random() * 6 - 3,
        vy: random() * 7 - 2,
        r: 0.018 + random() * 0.073,
        color: i % 9 === 0 ? '#d9b795' : i % 3 ? '#8f0507' : '#df2415',
      })
    }
  }

  function damage(distance: number, clean: boolean) {
    if (!clean) return 29
    if (distance < 3.6) return 110
    return distance < 8 ? 65 : 45
  }
  function shoot() {
    if (state !== 'playing' || player.kick > 0 || player.reload > 0) return
    if (!player.shells) return reload()
    player.shells--
    player.kick = shotgun.recoil
    flash = 0.08
    sound('shot', 0.061, 0.8)
    const p = project(player, enemy.x, enemy.z)
    const spread = shotgun.spread + p.depth * 0.033
    if (p.depth <= 0 || Math.abs(p.lateral) > spread) return
    const clean = Math.abs(p.lateral) < spread * 0.7
    enemy.hp -= damage(p.distance, clean)
    enemy.stun = 0.26
    enemy.attack = 0
    enemy.cool = 0.28
    hit = 0.17
    const kill = enemy.hp <= 0
    spray(kill)
    sound('crash', 0.04, kill ? 0.7 : 0.35, kill ? 0.83 : 1.35)
    if (kill) state = 'dying'
  }

  function timers(dt: number) {
    time += dt
    for (const key of ['kick', 'reload'] as const) player[key] = Math.max(0, player[key] - dt)
    if (player.reload === 0 && player.loading) {
      player.shells = shotgun.capacity
      player.loading = false
    }
    flash = Math.max(0, flash - dt)
    blood = Math.max(0, blood - dt)
    hit = Math.max(0, hit - dt)
    for (const b of particles) {
      if (b.y <= 0) continue
      b.x += b.vx * dt
      b.z += b.vz * dt
      b.y = Math.max(0, b.y + b.vy * dt)
      b.vy -= 15 * dt
    }
  }

  function update(dt: number) {
    if (state !== 'playing' && state !== 'dying') return
    timers(dt)
    if (state === 'dying') {
      deadTime += dt
      if (deadTime > 0.85) finish('won')
      return
    }
    movePlayer(dt)
    if (keys.has('Space')) shoot()
    if (!active()) return
    if (!player.shells && player.kick === 0) reload()
    updateEnemy(dt)
    for (const who of [enemy, player])
      for (const key of ['x', 'z'] as const) who[key] = clamp(who[key], -room + 0.62, room - 0.62)
  }

  function active() {
    return state === 'playing'
  }

  function movePlayer(dt: number) {
    const axis = (a: string, b: string) => Number(keys.has(a)) - Number(keys.has(b))
    player.a += axis('ArrowRight', 'ArrowLeft') * dt * 2.35
    const strafe = axis('KeyD', 'KeyA'),
      forward = axis('KeyW', 'KeyS')
    const step = (dt * 5) / Math.max(1, hypot(strafe, forward))
    player.x += step * (cos(player.a) * strafe + sin(player.a) * forward)
    player.z += step * (cos(player.a) * forward - sin(player.a) * strafe)
    if (strafe || forward) player.walk += dt * 12
  }

  function swing(dt: number, nx: number, nz: number, distance: number) {
    const before = enemy.attack
    enemy.attack += dt
    if (before < razor.windup && enemy.attack >= razor.windup) {
      sound('iron', 2.32, 0.68, 0.84)
      const arc = nx * enemy.aimX + nz * enemy.aimZ
      if (distance < razor.reach && arc > 0.7) {
        player.hp -= razor.damage
        blood = 0.48
        player.x += nx * 0.4
        player.z += nz * 0.4
        sound('crash', 0.04, 0.5, 0.75)
        if (player.hp <= 0) finish('lost')
      }
    }
    if (enemy.attack > razor.recovery) {
      enemy.attack = 0
      enemy.cool = 0.43
      enemy.side *= -1
    }
  }

  function updateEnemy(dt: number) {
    const dx = player.x - enemy.x,
      dz = player.z - enemy.z
    const distance = Math.max(0.001, hypot(dx, dz)),
      nx = dx / distance,
      nz = dz / distance
    const move = (s: number) => {
      enemy.x += nx * s
      enemy.z += nz * s
    }
    enemy.cool = Math.max(0, enemy.cool - dt)
    if (enemy.stun > 0) {
      enemy.stun -= dt
      move(-dt * enemy.stun * 23)
    } else if (enemy.attack > 0) {
      swing(dt, nx, nz, distance)
    } else if (distance > 2.12) {
      enemy.step += dt * 20
      move(dt * razor.speed)
    } else if (!enemy.cool) {
      enemy.attack = 0.001
      enemy.aimX = nx
      enemy.aimZ = nz
      sound('roar', 1.41, 0.4, 1.32)
    }
    if (distance < 1.6) move(distance - 1.6)
  }

  function finish(result: 'won' | 'lost') {
    state = result
    keys.clear()
    onFinish()
  }

  function advance(seconds: number) {
    for (let left = Math.min(0.09, seconds); left > 0; left -= 1 / 120)
      update(Math.min(left, 1 / 120))
  }
  function snapshot(): Snapshot {
    return { state, player, enemy, time, flash, blood, hit, deadTime, particles } as const
  }
  return {
    start,
    pause,
    turn,
    shoot,
    reload,
    advance,
    snapshot,
    get phase(): Phase {
      return state
    },
    press(code: string) {
      if (active()) keys.add(code)
    },
    release(code: string) {
      keys.delete(code)
    },
  }
}
export type Snapshot = Readonly<{
  state: Phase
  player: Readonly<ReturnType<typeof spawnPlayer>>
  enemy: Readonly<ReturnType<typeof spawnEnemy>>
  particles: readonly Readonly<Particle>[]
  time: number
  flash: number
  hit: number
  blood: number
  deadTime: number
}>
