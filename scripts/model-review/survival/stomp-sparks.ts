import type { Session } from '../house/rules.ts'
import type { splinters } from './burst-parts.ts'
import { altitude, extent } from './land.ts'
import type { Burst } from './run.ts'

type Line = ReturnType<typeof splinters>['line']

export function stompSparks(g: Session, fx: Burst, reduced: boolean, line: Line) {
  const t = fx.time / fx.life
  if (t >= 1) return
  const phase = fx.x * 5.12 + fx.z * 1.73
  const energy = (1 - t) ** 2 * (reduced ? 0.38 : 1)
  const travel = reduced ? 0 : 1 - (1 - t) ** 3
  for (let i = 0; i < 48; i += reduced ? 3 : 1) {
    const angle = phase + i * 2.4
    const dx = Math.cos(angle),
      dz = Math.sin(angle)
    const limit = Math.min(
      fx.radius,
      (extent - Math.sign(dx) * fx.x) / Math.abs(dx),
      (extent - Math.sign(dz) * fx.z) / Math.abs(dz),
    )
    const reach = g.run.field.trace(fx, dx, dz, limit, 0.12) - 0.12
    const scatter = 0.5 + 0.5 * Math.sin(angle * 3.17)
    const start = 2.6 + 2.7 * scatter
    const r = start + travel * (fx.radius - start) * (0.56 + 0.42 * Math.cos(angle * 2.31))
    if (r >= reach) continue
    const fade = energy * Math.min(1, (reach - r) / 0.7)
    const x = fx.x + dx * r,
      z = fx.z + dz * r
    const floor = altitude(x, z)
    if (reduced || i % 2 === 0) {
      const length = 0.65 + 0.86 * scatter
      const a = x - dx * length,
        b = z - dz * length
      const y = altitude(a, b) + 0.13
      const tip = floor + 0.19 + 0.34 * scatter
      line(a, y, b, x, tip, z, 0.085, 0xffcf53, fade)
      if (!reduced) line(a, y, b, x, tip, z, 0.22, 0xff811c, fade * 0.32)
    }
    if (reduced) continue
    const rise = 0.56 + 0.52 * Math.cos(angle * 5.41)
    const arc = 1 - (2 * t - 0.75) ** 2
    const height = 0.16 + rise * arc
    if (height < 0.1) continue
    const tail = (0.19 + 0.32 * scatter) * (1 - t)
    const a = x - dx * tail,
      b = z - dz * tail
    const y = altitude(a, b) + height + (t - 0.375) * rise
    line(a, y, b, x, floor + height, z, 0.065, i % 3 ? 0xffefad : 0xff9f22, fade)
  }
}
