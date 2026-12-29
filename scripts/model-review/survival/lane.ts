import { cleaver } from '../house/razor-action.ts'
import type { Foe, Session } from '../house/rules.ts'
import { cast } from './roster.ts'

export const reach = (f: Foe) => cast[f.kind].r + 1.79
export const halfWidth = (f: Foe) => (f.attack === 'hook' ? 0.95 : cast[f.kind].r + 0.72)
export const rushLength = (f: Foe) =>
  f.attack === 'charge' ? f.lunge : Math.max(0, f.lunge - 1.42)

export function rushDuration(f: Foe) {
  if (f.attack !== 'charge') return cleaver.rush
  return f.kind === 'press' ? 0.72 : 0.45
}

export function laneReach(g: Session, f: Foe, dx: number, dz: number) {
  const { field } = g.run
  if (f.attack === 'hook') return field.trace(f, dx, dz, 15, 0.054)
  const travel = rushLength(f) * Math.min(1, f.charge / rushDuration(f))
  const blocked = field.trace(f, dx, dz, travel, cast[f.kind].r)
  return field.trace(f, dx, dz, blocked + reach(f), 0)
}
