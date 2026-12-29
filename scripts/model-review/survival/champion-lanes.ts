import { distance } from '../house/map.ts'
import type { Foe, Session } from '../house/rules.ts'
import { terrain } from './land.ts'
import { levelY } from './roster.ts'

export const railOffset = 1.85
export const railMuzzle = 1.45
export const railRecovery = 2.1
export const hammerRecovery = 1.55
export const railReach = 28

export function railLines(g: Session, f: Foe) {
  const dx = Math.sin(f.angle),
    dz = Math.cos(f.angle)
  const y = levelY(f)
  const slope = (terrain(f.mark) + 2 - y) / Math.max(3, distance(f, f.mark) - railMuzzle)
  return [-railOffset, railOffset]
    .map((side) => ({
      x: f.x + dx * railMuzzle + dz * side,
      z: f.z + dz * railMuzzle - dx * side,
      y,
      dx,
      dz,
      slope,
    }))
    .filter((p) => g.run.field.sight(f, p, 0, y))
}
