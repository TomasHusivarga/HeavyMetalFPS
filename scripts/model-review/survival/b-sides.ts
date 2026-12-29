import type { Session } from '../house/rules.ts'

export const sideStages = [
  {
    id: 'hammer',
    kind: 'snare',
    health: 1720,
    name: 'Drop Hammer',
    prize: 'Stage Dive',
    effect: 'Land a jump to send out a shockwave. Recharges in 3 seconds.',
    accent: '#ffac35',
    x: -101,
    z: -94,
    deck: { x: -100, z: -105 },
    tower: { x: -100, z: -110 },
  },
  {
    id: 'split',
    kind: 'reliquary',
    health: 1620,
    name: 'Split Rail',
    prize: 'Fork Shot',
    effect: 'Your first hit with each shot throws lightning at two nearby enemies.',
    accent: '#53edff',
    x: 130,
    z: 128,
    deck: { x: 118.8, z: 128 },
    tower: { x: 114, z: 128 },
  },
] as const
export const stageReach = 3.2
export const championScrap = 25
export type Champion = (typeof sideStages)[number]['id']
export type SideStage = (typeof sideStages)[number] & {
  slot: number
  claimed: boolean
  prizeUntil: number
}
export function stageUnderfoot(g: Session) {
  const { run: r, player } = g
  if (r.boss || r.stages.some((a) => a.slot >= 0)) return
  return r.stages.find(
    (a) => !a.claimed && (a.x - player.x) ** 2 + (a.z - player.z) ** 2 <= stageReach ** 2,
  )
}
export function openStages() {
  return sideStages.map<SideStage>((stage) => ({
    ...stage,
    slot: -1,
    claimed: false,
    prizeUntil: 0,
  }))
}
