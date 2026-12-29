import type { Point } from '../house/map.ts'
import { type Champion, sideStages } from './b-sides.ts'
import { terrain } from './land.ts'
import type { StudImpact } from './stud.ts'

export const cast = {
  razor: { name: 'Pit Razor', health: 100, speed: 5.25, r: 0.55, y: 1.04, h: 2.08, count: 5 },
  razorwire: { name: 'Razorwing', health: 38, speed: 7.15, r: 0.55, y: 2.15, h: 1.02, count: 38 },
  snare: { name: 'The Snare', health: 93, speed: 5.9, r: 0.62, y: 1.36, h: 2.72, count: 12 },
  'jaw-heavy': { name: 'Jawbreaker', health: 256, speed: 3.75, r: 1.15, y: 1.65, h: 3.3, count: 6 },
  reliquary: { name: 'The Warden', health: 125, speed: 4.7, r: 0.92, y: 2.28, h: 2.84, count: 8 },
  kiln: { name: 'Kilnback', health: 350, speed: 3.16, r: 1.28, y: 1.3, h: 2.6, count: 4 },
  press: {
    name: 'The Last Press',
    health: 11400,
    speed: 4.75,
    r: 2.74,
    y: 2.78,
    h: 5.56,
    count: 1,
  },
} as const
export type Species = keyof typeof cast
export const groundContact = 0.68
export const pressFall = { rate: 0.75, rest: 0.76, duration: 1.6 } as const
export type Variant = Champion | 'base' | 'hook' | 'fuse' | 'guard' | 'choir' | 'cluster'
export const alternatives: Partial<Record<Species, [Variant, string, number]>> = {
  razorwire: ['fuse', 'Fusewing', 1],
  'jaw-heavy': ['guard', 'Iron Curtain', 2],
  reliquary: ['choir', 'Choirmaster', 3],
  kiln: ['cluster', 'Scatterback', 5],
  snare: ['hook', 'Meathook', 4],
}
export const champion = (f: Actor) => f.variant === 'hammer' || f.variant === 'split'
export function enemyName(f: Actor) {
  if (f.variant === 'base') return cast[f.kind].name
  return (
    sideStages.find((a) => a.id === f.variant)?.name ??
    alternatives[f.kind]?.[1] ??
    cast[f.kind].name
  )
}
export type Attack =
  'split' | 'hook' | 'fuse' | 'heal' | 'claw' | 'spit' | 'charge' | 'shell' | 'smash' | 'salvo'
export type Source = 'gun' | 'support' | 'rush' | 'bash' | 'blast'
export type Pin = StudImpact & { age: number; duration: number; start: Point; height: number }
export const kinds = Object.keys(cast) as Species[]
export const pool = kinds.flatMap((k) => Array.from({ length: cast[k].count }, () => k))
export const airborne = (kind: Species) => kind === 'razorwire' || kind === 'reliquary'
export const tank = (kind: Species) => kind === 'press' || kind === 'jaw-heavy' || kind === 'kiln'
export function enemySlot(p: Point, id: number, kind: Species = 'razor') {
  return {
    x: p.x,
    z: p.z,
    id,
    kind,
    variant: 'base' as Variant,
    braced: false,
    angle: 0,
    awake: false,
    live: id < 5,
    hp: 100,
    age: 0,
    charge: 0,
    arm: id % 2 ? 1 : -1,
    lunge: 0,
    rammed: false,
    hitAt: -1,
    struckAt: -1,
    fall: 0,
    pin: undefined as Pin | undefined,
    shattered: false,
    wound: 1.4,
    reaction: 1,
    twist: 0,
    knock: 0,
    recovery: 0,
    stun: 0,
    speed: 0,
    delay: 0,
    goal: { x: p.x, z: p.z },
    push: { x: 0, z: 0 },
    max: 100,
    elite: false,
    spawn: 0,
    attack: 'claw' as Attack,
    wind: 0,
    mark: { x: 0, z: 0 },
    combo: 0,
    separated: 0,
    stage: 0,
    killer: 'gun' as Source,
    precision: false,
    chill: 0,
    blade: 0,
    walk: 0,
  }
}
export type Actor = ReturnType<typeof enemySlot>
export function levelY(f: Actor) {
  const hover = airborne(f.kind) ? 0.22 * Math.sin(3.2 * f.age + f.id) : 0
  return terrain(f) + cast[f.kind].y + hover
}
