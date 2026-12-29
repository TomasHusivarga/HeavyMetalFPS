import type { Foe, Session } from '../house/rules'
import { preferences } from '../tour/preferences'
import type { stageFire } from './fire'
import { altitude, terrain } from './land'
import { motionPreference } from './motion'
import { cast, champion } from './roster'
import type { threatGeometry } from './threat-geometry'

const tau = Math.PI * 2
const pack = { life: 0.52, height: 2.1, count: 6, width: 0.33 }
const elite = { life: 1, height: 3.4, count: 9, width: 0.33 }
const sideStage = { life: 1.6, height: 4.7, count: 12, width: 0.32 }
const press = { life: 1.39, height: 5.35, count: 12, width: 0.216 }
const returnVisit = { ...press, life: 1.6 }

function crown(f: Foe) {
  if (f.kind === 'press') return f.age ? returnVisit : press
  if (champion(f)) return sideStage
  return f.elite ? elite : pack
}

export function entrances(
  cues: ReturnType<typeof threatGeometry>,
  fire: ReturnType<typeof stageFire>,
) {
  const { write } = fire
  const still = motionPreference()

  function ash(
    g: Session,
    f: Foe,
    key: number,
    t: number,
    size: number,
    height: number,
    power: number,
  ) {
    const rightX = Math.cos(g.yaw),
      rightZ = Math.sin(g.yaw)
    const count = preferences.simple ? 1 : 3
    for (let i = 0; i < count; i++) {
      const offset = i === 0 ? 0 : i === 1 ? -0.46 : 0.46
      const x = f.x + rightX * offset * size,
        z = f.z + rightZ * offset * size
      const w = size * (i ? 0.84 : 1.26)
      const sx = w * rightX,
        sz = w * rightZ
      const low = altitude(x, z) - 0.35,
        high = low + height * (i ? 0.82 : 1.23)
      const seed = key + i * 0.21
      const fade = power * (i ? 0.67 : 1)
      write(x - sx, low, z - sz, t, seed, 4, fade, -1, -1)
      write(x + sx, low, z + sz, t, seed, 4, fade, 1, -1)
      write(x + sx, high, z + sz, t, seed, 4, fade, 1, 1)
      write(x - sx, high, z - sz, t, seed, 4, fade, -1, 1)
    }
  }

  function tooth(
    f: Foe,
    a: number,
    r: number,
    h: number,
    w: number,
    seed: number,
    t: number,
    power: number,
  ) {
    const dx = Math.sin(a),
      dz = Math.cos(a)
    const x = f.x + dx * r,
      z = f.z + dz * r
    const y = altitude(x, z)
    const bow = r * (0.32 + 0.26 * t)
    function toothEdge(at: number, spread: number, sign: number) {
      const curve =
        bow * at * at * at -
        r * 0.075 * Math.sin(at * Math.PI) -
        (sign === 0 ? w * spread * 0.49 : 0)
      const reach = w * (spread * sign + at * at * 0.73)
      write(
        x - dx * curve + dz * reach,
        y + at * (h + 0.08) - 0.08,
        z - dz * curve - dx * reach,
        t,
        seed,
        3,
        power,
        sign,
        at,
      )
    }
    const parts = preferences.simple ? 2 : 4
    const taper = (v: number) => Math.max(0.012, 1 - v * (0.54 + 0.46 * v))
    for (let i = 0; i < parts; i++) {
      const lo = i / parts,
        hi = (i + 1) / parts
      const base = taper(lo),
        edge = taper(hi)
      for (let side = -1; side <= 0; side++) {
        toothEdge(lo, base, side)
        toothEdge(lo, base, side + 1)
        toothEdge(hi, edge, side + 1)
        toothEdge(hi, edge, side)
      }
    }
    cues.glow(x, y + 0.12, z, w * 1.77, 0xff4116, power * 0.52)
  }

  function sparks(f: Foe, key: number, t: number, r: number, height: number, power: number) {
    const amount = f.kind === 'press' ? 25 : 8
    for (let i = 0; i < amount; i++) {
      const a = i * 2.4 + key
      const life = (i * 0.618 + t * 1.23) % 1
      const rise = height * life * (1.15 + 0.41 * Math.sin(i * 7.8))
      const reach = r * (0.45 + 0.32 * Math.sin(i * 5.2) + 0.32 * life)
      const x = f.x + Math.sin(a) * reach,
        z = f.z + Math.cos(a) * reach
      const y = altitude(x, z) + 0.15 + rise
      const width = 0.016 + 0.01 * r
      const fade = (1 - life ** 3) * power
      cues.beam(
        x,
        y,
        z,
        x + 0.054 * Math.sin(a),
        y - 0.11 - 0.12 * r,
        z + 0.054 * Math.cos(a),
        width,
        0.002,
        0xffcc79,
        fade,
      )
      cues.glow(x, y, z, width * 5.2, 0xff5311, 0.67 * fade)
    }
  }

  return (g: Session, f: Foe) => {
    const { life, height, count, width } = crown(f)
    const t = 1 - Math.min(1, f.spawn / life)
    const size = cast[f.kind].r
    const range = Math.hypot(g.player.x - f.x, g.player.z - f.z)
    const power = Math.min(1, Math.max(0, (range - size) * 0.66))
    const quiet = still()
    const phase = quiet ? 0.38 : t
    const weight = Math.sin(phase * Math.PI)
    const r = size + 0.11 - 0.23 * phase
    const glow = quiet ? 0.72 : 1
    cues.ring(f, r + 0.04, 0.13, 0xff6313, 0.9 * glow, 0, 0.49, 3)
    cues.ring(f, r, 0.32, 0xfa230c, 0.76 * glow, 0.21, 0)
    cues.glow(f.x, terrain(f) + 0.16, f.z, r * 1.68, 0xff390b, 0.21 * glow)
    if (!power) return

    const h = height * (quiet ? 0.45 : 0.31 + 0.74 * weight)
    const seed = f.x * 0.32 + f.z * 0.175 + f.id * 0.03
    const fade = power * (quiet ? 0.64 : Math.min(1, 7 * (1 - t)))
    ash(g, f, seed, phase, size, h, 0.87 * fade)
    for (let i = 0; i < count; i++) {
      const angle = (i * tau) / count + seed + 0.28 * phase
      const rise = h * (0.55 + 0.41 * Math.cos(i * 4.2 + seed) ** 2)
      tooth(f, angle, r * 0.95, rise, r * width, seed + i * 0.07, phase, fade)
    }
    if (!quiet && !preferences.simple) sparks(f, seed, t, r, h, fade)
  }
}
