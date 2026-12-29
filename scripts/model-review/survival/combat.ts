import { distance } from '../house/map.ts'
import type { Emit, Input, Session } from '../house/rules.ts'
import { burst } from './damage.ts'
import { direct } from './director.ts'
import { hazards } from './hazards.ts'
import { terrain } from './land.ts'
import { pursuit } from './pursuit.ts'
import { collect } from './rewards.ts'
import { stepShrapnel } from './shrapnel.ts'
import { quake, support } from './weapons.ts'

export { hint as survivalHint } from './rewards.ts'
export { shoot } from './weapons.ts'

function dashEffects(g: Session, emit: Emit) {
  const r = g.run
  if (r.rank.quake === 4) quake(g, 4, emit)
  if (!r.circuits.has(2) || r.freeze) return
  r.freeze = 1
  burst(g, 'frost', g.player, terrain(g.player) + 0.2, 9, 0.56)
  for (const f of g.foes)
    if (f.live && f.hp > 0 && f.kind !== 'press' && distance(g.player, f) < 9) f.chill = 2.2
}

export function fight(g: Session, i: Input, startedRush: boolean, dt: number, emit: Emit) {
  const r = g.run
  for (const key of [
    'feedback',
    'freeze',
    'streak',
    'redline',
    'relief',
    'mercy',
    'location',
    'flashes',
    'heal',
    'magnets',
    'shield',
    'warning',
  ] as const)
    r[key] = Math.max(0, r[key] - dt)
  if (!r.streak) r.combo = 0
  if (r.shards.length) stepShrapnel(r.shards, r.field, dt, (p) => emit('clatter', p, p.y))
  for (let j = r.fx.length - 1; j >= 0; j--) {
    const fx = r.fx[j]
    fx.time += dt
    if (fx.time >= fx.life) r.fx.splice(j, 1)
  }
  if (r.bossDown) {
    r.finale -= dt
    const press = g.foes[g.foes.length - 1]
    press.fall = Math.min(1, press.fall + dt * 0.75)
    if (r.finale <= 0) g.result = 'won'
    return
  }
  direct(g, dt, emit)
  if (startedRush) dashEffects(g, emit)
  support(g, dt, emit)
  if (r.bossDown) return
  pursuit(g, dt, emit)
  if (g.result !== 'playing' || r.bossDown) return
  hazards(g, dt, emit)
  if (g.result !== 'playing' || r.bossDown) return
  collect(g, i.use, dt, emit)
}
