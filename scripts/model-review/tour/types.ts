import type { Scene } from '@babylonjs/core'
import type { Shop } from '../house/steel'
import type { Game } from '../house/rules'

type Spot = { x: number; z: number }
export type Layout = {
  title: string
  intro: string
  ending: string
  mission: string
  exitVerb: string
  terminals: [Spot & { name: string }, Spot & { name: string }]
  lift: Spot
  blocks: (Spot & { w: number; d: number; h: number; kind: 'stack' | 'engine' | 'case' | 'rib' })[]
  gate: Spot & { w: number; d: number; h: number }
  spawns: Spot[]
  supplies: [number, number, 'secret' | 'health' | 'shells'][]
  fog: string
  key: string
  rim: string
  accent: string
}
export type SetDressing = (scene: Scene, shop: Shop) => (game: Pick<Game, 'time' | 'power'>) => void
