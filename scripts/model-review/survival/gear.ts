export const circuits = [
  ['', ''],
  ['White Heat', 'Precision kills throw fire into nearby enemies.'],
  ['Dead Signal', 'Rush slows enemies within 9 m.'],
  ['Blood Pump', 'Every eighth kill repairs 6 HP.'],
  ['Thorn Crown', 'Taking damage triggers a blast of bone shards.'],
] as const
export const supports = ['driver', 'coil', 'saw', 'quake', 'napalm'] as const
export type Support = (typeof supports)[number]
export const upgrades = [
  ...supports,
  'slugs',
  'loader',
  'plate',
  'magnet',
  'rush',
  'leech',
  'tempo',
] as const
export type Upgrade = (typeof upgrades)[number]
export const relics = ['encore', 'chain', 'feed', 'ruin'] as const
export type Relic = (typeof relics)[number]
export type Choice = Upgrade | Relic | 'repair' | 'cache' | 'gain' | 'aegis'
export type Reward = 'level' | 'treasure' | 'vault' | 'amp'
export const rigs = {
  driver: [
    'Stud Driver',
    'Fires spikes at the nearest exposed threat.',
    'Deadbolt',
    'Fires a three-target volley.',
  ],
  coil: [
    'Live Wire',
    'Forks lightning between nearby enemies.',
    'Blackout',
    'Doubles the current in every arc.',
  ],
  saw: [
    'Razor Halo',
    'Spins blades around your suit at close range.',
    'Meat Grinder',
    'A second set of blades cuts a wider circle.',
  ],
  quake: [
    'Bass Quake',
    'A subwoofer staggers the pack around you.',
    'Aftershock',
    'Every rush sends a second shockwave.',
  ],
  napalm: [
    'Stage Pyro',
    'Lobs fire into clusters. The ground keeps burning.',
    'Wildfire',
    'Explosions are wider and burn twice as long.',
  ],
} as const
export const gear: Record<Choice, [string, string]> = {
  driver: [rigs.driver[0], rigs.driver[1]],
  coil: [rigs.coil[0], rigs.coil[1]],
  saw: [rigs.saw[0], rigs.saw[1]],
  quake: [rigs.quake[0], rigs.quake[1]],
  napalm: [rigs.napalm[0], rigs.napalm[1]],
  slugs: ['Grave Rounds', '+32% gun damage. Punch through one more target.'],
  loader: ['Hot Breech', '+28% reload speed. Jawbreaker precision kills return one round.'],
  plate: ['Road Steel', '+25 maximum health. Repair 35 HP now.'],
  magnet: ['Grave Magnet', 'Pull loot from 3 m farther. +12% experience.'],
  rush: ['Burnout', 'Rush recharges 18% faster and hits 50% harder.'],
  leech: ['Blood Money', 'Close gun and suit kills repair 3 extra HP.'],
  tempo: ['Overdrive', 'Automatic weapons fire 15% faster.'],
  encore: ['Second Wind', 'On death, revive with full health and clear the crowd.'],
  chain: ['Chain Reaction', 'Gun kills burst into shrapnel.'],
  feed: ['Belt from Hell', 'Both guns draw from unlimited reserves. +45% reload speed.'],
  ruin: ['Wall of Death', 'Close gun and suit kills double the damage of your next shot.'],
  gain: ['Gain Stage', 'Stacks each time.'],
  aegis: ['Blast Shield', 'Block incoming damage for 10 seconds.'],
  repair: ['Pit Stop', 'Repair 45 HP and refill both weapons.'],
  cache: ['Scrap Heap', 'Bank 25 scrap and pull in all loose pickups.'],
}
export const isRig = (id: Choice): id is Support => supports.some((key) => key === id)
export const isRelic = (id: Choice): id is Relic => relics.some((key) => key === id)
export const capacity = (id: Upgrade) => (isRig(id) ? 4 : 3)
export function loadout(starter: Support) {
  const rank = Object.fromEntries(upgrades.map((id) => [id, 0])) as Record<Upgrade, number>
  rank[starter] = 1
  return { rank, relics: new Set<Relic>() }
}
export const maxHealth = (rank: Record<Upgrade, number>) => 100 + 25 * rank.plate
export const upgradeLabel = (id: Choice, level: number) => {
  if (isRig(id) && level === 4) return rigs[id][2]
  return gear[id][0]
}
const fullGainPicks = 40
export function gainPercent(picks: number) {
  const full = Math.min(picks, fullGainPicks)
  return full * 6 + (picks - full)
}
export function description(id: Choice, level: number, boost: number) {
  if (id === 'gain') {
    const increase = gainPercent(boost + 1) - gainPercent(boost)
    return `+${increase}% to all damage dealt. ${gear[id][1]}`
  }
  if (!isRig(id) || level === 1) return gear[id][1]
  if (level === 4) return rigs[id][3]
  return {
    driver: 'Higher impact and a shorter delay between volleys.',
    coil: 'Hit two more targets, with stronger arcs.',
    saw: 'Add a blade and increase cutting damage.',
    quake: 'Larger radius, shorter delay, heavier hits.',
    napalm: 'Wider burn, faster launch and more damage.',
  }[id]
}
