import type { Point } from '../house/map.ts'
import { openStages } from './b-sides.ts'
import { battlefield } from './field.ts'
import { type Choice, loadout, type Reward, type Support } from './gear.ts'
import { stream } from './land.ts'
import type { Shard } from './shrapnel.ts'
import { createTally } from './tally.ts'
import { altars, barrels, caches } from './venues.ts'
export const duration = 480
export const waveSeconds = 40
export const encoreDuration = 3 * waveSeconds
export const waveCount = (r: Run) => (r.endless ? encoreDuration : duration) / waveSeconds
// Subtracting two long-running clocks can leave a completed wave a fraction of a tick short.
const clockTolerance = 1e-8
export const setTime = (r: Run) =>
  r.endless ? r.elapsed - r.setStarted + clockTolerance : r.elapsed
export const remainingSeconds = (r: Run) =>
  Math.max(0, Math.ceil(waveCount(r) * waveSeconds - setTime(r)))
export const formatTime = (time: number) =>
  `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`
export type Difficulty = 'road' | 'loud' | 'brutal'
export const difficulties: Record<
  Difficulty,
  { name: string; damage: number; count: number; reward: number }
> = {
  road: { name: 'Road Crew', damage: 0.62, count: 0.78, reward: 1 },
  loud: { name: 'Loud', damage: 1, count: 1, reward: 1.25 },
  brutal: { name: 'Brutal', damage: 1.48, count: 1.32, reward: 1.65 },
}
export type Scrap = Point & {
  age: number
  value: number
  kind: 'xp' | 'med' | 'ammo' | 'gold' | 'magnet'
  pull: boolean
}
export type Burst = Point & {
  y: number
  to: Point
  end: number
  kind:
    | 'bolt'
    | 'arc'
    | 'blast'
    | 'ring'
    | 'pulse'
    | 'blood'
    | 'spark'
    | 'charge'
    | 'hook'
    | 'heal'
    | 'frost'
    | 'dive'
  time: number
  life: number
  radius: number
}
export type Danger = Point & {
  kind: 'spit' | 'fire' | 'shell' | 'wave'
  rushedClear?: boolean
  attacker?: string
  vx: number
  vz: number
  age: number
  life: number
  radius: number
  damage: number
  tick: number
  y: number
  vy: number
  owner: number
}
export type Offer = { type: Reward; cards: Choice[]; next: boolean }
type FlightCase = (typeof caches)[number] & { opened: boolean; openedAt?: number; elite: boolean }
export type RunOptions = { seed: number; starter: Support; difficulty: Difficulty; rerolls: number }
export const xpCost = (lv: number) => Math.min(560, 5 + lv * 3 + Math.floor(lv * lv * 0.81))
export function createRun(options: Partial<RunOptions> = {}) {
  const { seed = 1, starter = 'driver', difficulty = 'loud', rerolls = 2 } = options
  const run = {
    ...loadout(starter),
    stages: openStages(),
    dive: 0,
    seed,
    starter,
    difficulty,
    random: stream(seed),
    drops: [] as Scrap[],
    barrels: barrels.map((p) => ({ ...p, lit: true })),
    cases: caches.map<FlightCase>((p) => ({ ...p, opened: false, elite: false })),
    amps: altars.map((a) => ({ ...a, active: false, charge: 0, done: false })),
    fx: [] as Burst[],
    shards: [] as Shard[],
    dangers: [] as Danger[],
    circuits: new Set<number>(),
    tether: { origin: { x: 0, z: 0 }, time: 0 },
    feedback: 0,
    freeze: 0,
    cooldown: { driver: 1.18, coil: 0.2, saw: 0, napalm: 0.75, quake: 0.3 },
    angle: 0,
    boltSide: 1,
    kills: 0,
    tally: createTally(),
    manual: 0,
    precision: 0,
    rams: 0,
    peak: 0,
    combo: 0,
    streak: 0,
    redline: 0,
    boost: 0,
    bank: 0,
    chests: 0,
    hidden: 0,
    xp: 0,
    level: 1,
    rerolls,
    offer: null as Offer | null,
    queue: [] as Reward[],
    district: 0,
    visited: 1,
    location: 3,
    flashes: 0,
    heal: 0,
    shield: 0,
    boosted: false,
    revived: false,
    elapsed: 0,
    setStarted: 0,
    wave: 0,
    spawnTimer: 1.72,
    pack: 0,
    nextElite: 37,
    elites: 0,
    relief: 0,
    mercy: 0,
    boss: false,
    finale: 0,
    bossDown: false,
    endless: false,
    loops: 0,
    killingBlow: '',
    mortarHits: 0,
    evadedMortar: false,
    warning: 0,
    direction: 0,
    damageDealt: 0,
    autoDamage: 0,
    magnets: 0,
    banked: false,
    paid: 0,
  }
  return Object.assign(run, { field: battlefield(run) })
}
export type Run = ReturnType<typeof createRun>
