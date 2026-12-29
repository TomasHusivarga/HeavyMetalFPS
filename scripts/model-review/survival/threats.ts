import type { Scene } from '@babylonjs/core'
import type { Point } from '../house/map'
import type { Foe, Session } from '../house/rules'
import { entrances } from './arrival'
import { railLines, railReach } from './champion-lanes'
import { stageFire } from './fire'
import { altitude, terrain } from './land'
import { halfWidth, laneReach } from './lane'
import { cast, levelY } from './roster'
import type { Danger } from './run'
import { threatGeometry } from './threat-geometry'

const red = 0xff2109,
  orange = 0xff6715,
  core = 0xffe6ae,
  choir = 0x9dff52
const blue = 0x45baff
const tau = Math.PI * 2

export function threats(scene: Scene) {
  const cues = threatGeometry(scene)
  const { begin, end, glow, beam, ring, clip } = cues
  const fire = stageFire(scene, cues)
  function ember(x: number, y: number, z: number, r: number, power = 1) {
    glow(x, y, z, r * 2.7, red, 0.44 * power)
    glow(x, y, z, r * 1.35, orange, power)
    glow(x, y, z, r * 0.72, core, power)
  }
  function warning(g: Session, p: Point, r: number, t: number) {
    clip(p, r, g.run.field)
    ring(p, r, 0.14, red, 0.93)
    ring(p, r, 0.56, red, 0.39, 0, 0)
    ring(p, r, 0.05, red, 0.48 + t * 0.35, 0.21 + t * 0.29, 0)
    ring(p, Math.max(0.09, r * (1 - t)), 0.095, orange, 0.89, 0, 0.68, 4)
    const y = terrain(p)
    glow(p.x, y + 0.12, p.z, 0.63, red, 0.6)
    for (let i = 0; i < 4; i++) {
      const dx = Math.sin((i * tau) / 4),
        dz = Math.cos((i * tau) / 4)
      if (g.run.field.trace(p, dx, dz, r, 0) < r) continue
      const x = p.x + dx * r,
        z = p.z + dz * r
      beam(
        x,
        altitude(x, z) + 0.08,
        z,
        x,
        altitude(x, z) + 0.5 + t * 0.43,
        z,
        0.11,
        0.008,
        orange,
        0.92,
      )
    }
  }
  function mortar(g: Session, d: Danger) {
    const t = d.age / d.life
    warning(g, d, d.radius, t)
    // Shell velocity fields store the launch point. The trajectory ends at detonation.
    const x = d.vx + (d.x - d.vx) * t,
      z = d.vz + (d.z - d.vz) * t
    const rise = terrain(d) + 0.12 - d.y
    const y = d.y + rise * t + 32 * t * (1 - t)
    const trail = Math.min(0.09, t)
    beam(
      x,
      y,
      z,
      x + (d.vx - d.x) * trail,
      y - (rise + 32 * (1 - 2 * t + trail)) * trail,
      z + (d.vz - d.z) * trail,
      0.19,
      0.035,
      orange,
      0.96,
    )
    ember(x, y, z, 0.42)
  }
  function pyro(g: Session, d: Danger) {
    clip(d, d.radius, g.run.field)
    const fade = Math.min(1, (d.life - d.age) * 3)
    ring(d, d.radius, 0.15, blue, 0.54 * fade, 0, 0.28 * fade, 4)
    ring(d, d.radius, 0.53, blue, 0.18 * fade, 0, 0)
    fire.draw(g, d, fade)
  }
  function danger(g: Session, d: Danger) {
    if (d.age < 0) return
    if (d.kind === 'fire') pyro(g, d)
    else if (d.kind === 'shell') mortar(g, d)
    else if (d.kind === 'wave') {
      clip(d, d.radius + 0.65, g.run.field)
      const power = d.tick ? 0.24 : 1
      ring(d, d.radius + 0.65, 1.3, red, 0.44 * power, 0, 0)
      ring(d, d.radius + 0.12, 0.24, orange, power)
      ring(d, d.radius, 0.26, orange, 0.87 * power, 0.36, 0)
      ring(d, d.radius - 0.26, 0.16, red, 0.65 * power, 0.57, 0, 3)
    } else {
      const t = Math.min(0.156, d.age)
      beam(d.x, d.y, d.z, d.x - d.vx * t, d.y - d.vy * t, d.z - d.vz * t, 0.22, 0.02, red, 0.93)
      ember(d.x, d.y, d.z, d.radius)
    }
  }
  const arrival = entrances(cues, fire)
  function laneEdges(f: Foe, t: number, dx: number, dz: number, reach: number) {
    const hook = f.attack === 'hook'
    const width = halfWidth(f)
    const taper = hook ? 0.83 : 1
    const fade = hook ? 0.1 : 0.54
    const n = Math.ceil(reach / 0.75)
    for (let i = 0; i < n; i++) {
      const a = (reach * i) / n,
        b = (reach * (i + 1)) / n
      const bright = Math.max(0, 1 - Math.abs(t - i / n) * 3)
      for (let side = -1; side <= 1; side += 2) {
        const edge = side * width
        const x = f.x + dx * a + dz * edge,
          z = f.z + dz * a - dx * edge
        const end = edge * taper
        const ex = f.x + dx * b + dz * end,
          ez = f.z + dz * b - dx * end
        beam(
          x,
          altitude(x, z) + 0.08,
          z,
          ex,
          altitude(ex, ez) + 0.08,
          ez,
          0.044,
          0.023,
          red,
          0.51 + bright * 0.4,
          fade,
        )
      }
    }
  }
  function chargeMarks(f: Foe, t: number, dx: number, dz: number, reach: number) {
    const radius = cast[f.kind].r
    const width = halfWidth(f)
    for (let side = -1; side <= 1; side += 2) {
      const tipX = f.x + dx * reach
      const tipZ = f.z + dz * reach
      const endX = tipX + dz * side * width
      const endZ = tipZ - dx * side * width
      beam(
        endX,
        altitude(endX, endZ) + 0.08,
        endZ,
        tipX,
        altitude(tipX, tipZ) + 0.08,
        tipZ,
        0.043,
        0.029,
        red,
        0.72,
        0.44,
      )
      for (let travel = reach; travel > radius + 1; travel -= 2.45) {
        const heat = Math.max(0, 1 - Math.abs(t * 1.65 - travel / reach) * 2.3)
        const x = f.x + dx * travel + dz * side * (width - 0.02)
        const z = f.z + dz * travel - dx * side * (width - 0.02)
        const ex = x - dx * 0.82 - dz * side * 0.56
        const ez = z - dz * 0.82 + dx * side * 0.56
        beam(
          x,
          altitude(x, z) + 0.08,
          z,
          ex,
          altitude(ex, ez) + 0.08,
          ez,
          0.05,
          0.024,
          orange,
          0.54 + heat * 0.39,
          0.13,
        )
      }
    }
  }
  function lane(g: Session, f: Foe, t: number) {
    const charge = f.attack === 'charge'
    const radius = cast[f.kind].r
    const dx = Math.sin(f.angle),
      dz = Math.cos(f.angle)
    const reach = laneReach(g, f, dx, dz)
    laneEdges(f, t, dx, dz, reach)
    if (charge) chargeMarks(f, t, dx, dz, reach)
    if (f.attack === 'hook' || charge) {
      const x = f.x + dx * reach,
        z = f.z + dz * reach
      beam(f.x, levelY(f), f.z, x, altitude(x, z) + 0.08, z, 0.037, 0.018, red, 0.65, 0.25)
    }
    const front = radius + 0.24
    ember(
      f.x + dx * front,
      levelY(f),
      f.z + dz * front,
      (0.17 + 0.21 * t) * (charge ? 1.6 : 1),
      0.43 + 0.51 * t,
    )
  }
  function rails(g: Session, f: Foe, t: number) {
    for (const p of railLines(g, f)) {
      const range = g.run.field.trace(p, p.dx, p.dz, railReach, 0, p.y, p.slope)
      const x = p.x + p.dx * range,
        z = p.z + p.dz * range
      const power = 0.38 + 0.49 * t
      glow(p.x, p.y, p.z, 0.22 + 0.52 * t, red, power)
      beam(p.x, p.y, p.z, x, p.y + p.slope * range, z, 0.028, 0.018, orange, power, 0.3)
      for (let j = 0; j < range; j += 1.2) {
        const d = Math.min(j + 0.99, range)
        const a = p.x + p.dx * j,
          b = p.z + p.dz * j
        const c = p.x + p.dx * d,
          e = p.z + p.dz * d
        const flash = Math.max(0, 1 - Math.abs(t * range - j) * 0.29)
        beam(
          a,
          altitude(a, b) + 0.07,
          b,
          c,
          altitude(c, e) + 0.07,
          e,
          0.22,
          0.11,
          red,
          0.64 + 0.32 * flash,
          0.34,
        )
      }
    }
  }
  function spit(f: Foe, t: number, y: number) {
    const r = cast[f.kind].r
    const half = f.attack === 'salvo' ? 2 : f.kind === 'press' ? 4 : f.elite ? 2 : 1
    for (let i = -half; i <= half; i++) {
      const a = f.angle + i * 0.24
      ember(f.x + Math.sin(a) * (r + 0.58), y, f.z + Math.cos(a) * (r + 0.58), 0.11 + 0.26 * t)
    }
  }
  function healing(f: Foe, t: number, y: number) {
    const r = cast[f.kind].r
    for (let i = 0; i < 9; i++) {
      const a = t * tau + (i * tau) / 9
      const x = f.x + Math.sin(a) * r * 1.45,
        z = f.z + Math.cos(a) * r * 1.45
      beam(x, y - 1, z, x, y + 1.1, z, 0.05, 0.024, choir, 0.58)
      glow(x, y - 1 + 2.18 * t, z, 0.31, choir, 0.85)
    }
  }
  function bombardment(f: Foe, t: number, y: number) {
    const top = y + cast[f.kind].h * 0.46
    const count = f.kind === 'press' ? 6 : f.variant === 'cluster' ? 5 : f.elite ? 4 : 2
    const radius = cast[f.kind].r * 0.36
    const spread = 0.94 - 0.57 * t
    for (let i = 0; i < count; i++) {
      const a = (i * tau) / count + 0.28
      const dx = Math.sin(a) * radius,
        dz = Math.cos(a) * radius
      const x = f.x + dx * spread,
        z = f.z + dz * spread
      const high = top + 0.32 + t * (1.12 + 0.29 * Math.sin(i * 7.9))
      beam(f.x + dx, top - 0.24, f.z + dz, x, high, z, 0.063, 0.017, red, 0.86, 0.46)
      glow(x, high, z, 0.18 + t * 0.11, orange, 0.89)
      glow(x, high, z, 0.079 + t * 0.05, core, 0.8)
    }
    ember(f.x, top, f.z, 0.22 + 0.22 * t, 0.76)
    beam(f.x, top, f.z, f.x, top + 2.4 * t, f.z, 0.16, 0.015, orange, 0.76)
  }
  function windup(g: Session, f: Foe) {
    const t = 1 - f.charge / f.wind
    switch (f.attack) {
      case 'claw':
      case 'charge':
      case 'hook':
        return lane(g, f, t)
      case 'split':
        return rails(g, f, t)
      case 'spit':
        return spit(f, t, levelY(f))
      case 'heal':
        return healing(f, t, levelY(f))
      case 'fuse':
        warning(g, f, 5.4, t)
        return ember(f.x, levelY(f) + 0.73, f.z, 0.48 + t * 0.53)
      case 'smash': {
        const r = cast[f.kind].r
        ring(f, r + 0.5 + 3 * (1 - t), 0.24, orange, 0.76, 0, 0.35, 4)
        return ring(f, r + 0.37, 0.12, red, 0.91, 0.23 + t * 0.74, 0)
      }
      case 'salvo':
      case 'shell': {
        const y = levelY(f)
        if (f.attack === 'salvo' && f.hp < f.max * 0.5) spit(f, t, y)
        return bombardment(f, t, y)
      }
    }
  }
  function enemyCues(g: Session) {
    for (const f of g.foes) {
      if (!f.live || f.hp <= 0) continue
      if (f.spawn > 0) arrival(g, f)
      else if (f.charge > 0) windup(g, f)
    }
  }
  function tether(g: Session) {
    const { origin, time } = g.run.tether
    if (time > 0)
      beam(
        origin.x,
        terrain(origin) + cast.snare.y,
        origin.z,
        g.player.x,
        g.y - 0.65,
        g.player.z,
        0.055,
        0.036,
        orange,
        0.84,
        0.69,
      )
  }
  return (g: Session) => {
    begin(g)
    fire.begin()
    if (!g.run.bossDown) {
      for (const d of g.run.dangers) danger(g, d)
      enemyCues(g)
      tether(g)
    }
    for (const fx of g.run.fx) {
      if (fx.kind === 'blast') fire.blast(g, fx)
      if (fx.kind === 'dive') {
        const fade = 1 - fx.time / fx.life
        const range = fx.radius * (1 - 0.92 * fade * fade)
        clip(fx, range, g.run.field)
        ring(fx, range, 0.33, 0xffcf56, fade, 0.45, 0)
        ring(fx, range * 0.87, 0.64, 0xffb028, fade * 0.56, 0, 0, 4)
        ring(fx, range * 0.91, 0.08, core, fade)
      }
    }
    fire.end()
    end()
  }
}
