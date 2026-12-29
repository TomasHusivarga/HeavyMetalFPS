import type { Session } from '../house/rules.ts'
import type { splinters } from './burst-parts.ts'
import { altitude } from './land.ts'
import { groundContact, pressFall } from './roster.ts'

const contact = groundContact / pressFall.rate
const showers = [
  { start: 0.34, side: -1, reach: 2.67, forward: 1.15, height: 2.82, count: 12 },
  { start: 0.55, side: 1, reach: 2.67, forward: 1.15, height: 2.45, count: 12 },
  { start: contact, side: -1, reach: 1.1, forward: 2.2, height: 0, count: 16 },
  { start: contact, side: 1, reach: 1.1, forward: 2.2, height: 0, count: 16 },
  { start: 1.17, side: -1, reach: 0.46, forward: 1.4, height: 0, count: 7 },
  { start: 1.21, side: 1, reach: 0.46, forward: 1.4, height: 0, count: 7 },
]

function lift(height: number, rise: number, t: number) {
  const y = height + rise * t - 13 * t * t
  if (y >= 0) return y
  const speed = Math.sqrt(rise * rise + 52 * height)
  const bounce = t - (rise + speed) / 26
  return Math.max(0, bounce * (0.32 * speed - 13 * bounce))
}

type Line = ReturnType<typeof splinters>['line']

export function pressSparks(g: Session, reduced: boolean, line: Line) {
  const { bossDown, finale } = g.run
  if (!bossDown || finale <= 0) return
  const press = g.foes[g.foes.length - 1]
  const time = pressFall.duration - finale
  for (const shower of showers) {
    const { start, side, reach, forward } = shower
    const age = time - start
    if (age <= 0 || age > 0.7) continue
    // Sample the falling chassis at release so airborne sparks don't turn with it.
    const fold = Math.min(1, start * pressFall.rate * 1.35)
    const yaw = press.angle + press.twist * 0.78 * fold * fold * (3 - 2 * fold)
    const cos = Math.cos(yaw),
      sin = Math.sin(yaw)
    const x = press.x + side * reach * cos + forward * sin
    const z = press.z - side * reach * sin + forward * cos
    spray(shower, x, z, yaw, age, finale, reduced, line)
  }
}

function spray(
  { side, start, count, height }: (typeof showers)[number],
  x: number,
  z: number,
  yaw: number,
  age: number,
  finale: number,
  reduced: boolean,
  line: Line,
) {
  const travel = reduced ? 0.55 : 1
  const energy = reduced ? 0.48 : 1
  const lifetime = height ? 0.53 : 0.4
  const liftSpeed = height ? 1 : 2.4
  for (let i = 0; i < count; i += reduced ? 3 : 1) {
    const phase = i * 2.4 + side + start * 9
    const t = age - i * 0.007
    const life = lifetime + 0.06 * Math.sin(phase)
    if (t <= 0 || t >= life) continue
    const angle = yaw + side * (1.14 + 0.68 * Math.sin(phase))
    const speed = (8 + 3.6 * Math.cos(phase * 2.7)) * travel
    const rise = liftSpeed + 1.9 * Math.sin(phase * 3.1)
    const tail = Math.max(0, t - (i % 4 ? 0.055 : 0.023))
    const dx = Math.sin(angle) * speed,
      dz = Math.cos(angle) * speed
    const a = x + dx * tail,
      b = z + dz * tail,
      u = x + dx * t,
      v = z + dz * t
    const fade = Math.min(1 - (t / life) ** 2, finale * 8)
    line(
      a,
      altitude(a, b) + 0.055 + lift(height, rise, tail),
      b,
      u,
      altitude(u, v) + 0.055 + lift(height, rise, t),
      v,
      (i % 4 ? 0.064 : 0.12) * (0.55 + 0.45 * fade),
      t > life * 0.62 ? 0xff5418 : i % 3 ? 0xffaa32 : 0xfff2c4,
      fade * energy,
    )
  }
}
