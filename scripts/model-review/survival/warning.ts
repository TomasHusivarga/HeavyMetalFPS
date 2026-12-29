import { distance } from '../house/map.ts'
import type { Game } from '../house/rules.ts'

// Walking from the centre of a 3.8 m blast takes 0.64 s before reaction time.
export const warningSeconds = 1

export function mortarTime(g: Game) {
  const r = g.run
  if (!r || r.bossDown || g.result !== 'playing') return 0
  const protectedFor = Math.max(r.shield, g.motion.dash, g.hurt - 0.14)
  let earliest = 0
  for (const d of r.dangers) {
    if (d.kind !== 'shell' || d.age < 0) continue
    const remaining = d.life - d.age
    if (remaining <= 0 || remaining > warningSeconds || remaining < protectedFor) continue
    if (earliest && remaining >= earliest) continue
    if (distance(d, g.player) < d.radius && r.field.sight(d, g.player)) earliest = remaining
  }
  return earliest
}

export function rushPrompt() {
  const prompts = new WeakMap<Game, boolean>()
  return (g: Game, danger: boolean) => {
    const m = g.motion
    if (!danger || g.feet || m.recharge || m.dash || m.slide || m.sliding) {
      if (prompts.get(g)) prompts.set(g, false)
      return false
    }
    if (!prompts.has(g)) prompts.set(g, true)
    return prompts.get(g) === true
  }
}
