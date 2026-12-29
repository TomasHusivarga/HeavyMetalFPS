import type { Source } from './roster.ts'

export const combatSource = {
  jaw: 'gun',
  shotgun: 'gun',
  bash: 'bash',
  rush: 'rush',
  driver: 'support',
  coil: 'support',
  napalm: 'support',
  saw: 'support',
  quake: 'support',
  dive: 'bash',
  fork: 'gun',
  blast: 'blast',
} as const satisfies Record<string, Source>

export type Track = keyof typeof combatSource
type Tally = Record<Track, { damage: number; kills: number }>

export function createTally() {
  return Object.fromEntries(
    Object.keys(combatSource).map((track) => [track, { damage: 0, kills: 0 }]),
  ) as Tally
}
