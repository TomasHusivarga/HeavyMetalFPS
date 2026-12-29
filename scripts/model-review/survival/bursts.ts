import type { Scene } from '@babylonjs/core'
import { clear, distance } from '../house/map'
import type { Session } from '../house/rules'
import { halo, splinters } from './burst-parts'
import { altitude, terrain } from './land'
import type { Burst } from './run'
import { bladePoint } from './weapons'

const turn = Math.PI * 2
const gold = 0xffad39,
  hot = 0xffedb5,
  ice = 0x6adbff,
  ember = 0xff4815,
  venom = 0x9dff52

const fragmentStyles = {
  blast: { size: 0.105, tail: 0.17, count: 22 },
  blood: { size: 0.091, tail: 0.38, count: 7 },
  spark: { size: 0.056, tail: 0.38, count: 4 },
  guard: { size: 0.056, tail: 0.38, count: 7 },
}

function debrisTint(f: Burst) {
  return f.kind === 'blood' ? 0x8e090e : 0x432726
}

function pyroBolt(f: Burst) {
  return f.kind === 'bolt' && f.radius > 0.06
}

function fragmentStyle(f: Burst) {
  if (f.kind === 'blast' || f.kind === 'blood') return fragmentStyles[f.kind]
  return f.radius > 0.6 ? fragmentStyles.guard : fragmentStyles.spark
}

function waveColor(kind: Burst['kind']) {
  switch (kind) {
    case 'frost':
      return ice
    case 'pulse':
      return 0xff8623
    case 'blast':
      return ember
    default:
      return 0xffd776
  }
}

export function bursts(scene: Scene) {
  const reduced =
    typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const light = splinters(scene, 1024, true),
    debris = splinters(scene, 192, false)
  const blade = halo(scene)
  const saws = Array.from({ length: 6 }, (_, i) => blade.createInstance(`Halo / ${i}`))
  const energy = reduced ? 0.52 : 1

  function orbit(g: Session) {
    const rank = g.run.rank.saw,
      count = Math.min(3, rank)
    for (let i = 0; i < saws.length; i++) {
      const m = saws[i],
        outer = i >= count
      m.isVisible = false
      if (outer && rank !== 4) continue
      drawBlade(g, i, count, outer)
    }
  }

  function drawBlade(g: Session, i: number, count: number, outer: boolean) {
    const m = saws[i]
    const p = bladePoint(g, i, count, outer)
    if (!clear(g.player, p, true)) return
    const y = terrain(p) + (outer ? 1.24 : 0.96)
    const spin = g.run.angle * (outer ? -1 : 1)
    m.isVisible = true
    m.position.set(p.x, y, p.z)
    m.rotation.set(reduced ? 0 : 0.092 * Math.sin(spin + i), spin * (reduced ? 1.1 : 5), 0)
    light.line(p.x, y + 0.12, p.z, p.x, y + 0.24, p.z, 0.18, outer ? ice : gold, energy)
    if (reduced) return
    const dx = p.x - g.player.x,
      dz = p.z - g.player.z
    const trail = outer ? -0.23 : 0.32
    const x = p.x - dz * trail,
      z = p.z + dx * trail
    light.line(x, altitude(x, z) + y - terrain(p), z, p.x, y, p.z, 0.084, outer ? ice : gold, 0.57)
  }

  function healSparks(f: Burst, t: number, alpha: number) {
    for (let i = 0; i < 3; i++) {
      const u = (t + i / 3) % 1
      const x = f.x + (f.to.x - f.x) * u,
        y = f.y + (f.end - f.y) * u,
        z = f.z + (f.to.z - f.z) * u
      light.line(x, y - 0.16, z, x, y + 0.16, z, 0.17, venom, alpha)
    }
  }

  function link(f: Burst, t: number) {
    const range = distance(f, f.to)
    const alpha = energy * (1 - t * t)
    const width = f.radius * (1 - 0.5 * t)
    switch (f.kind) {
      case 'hook': {
        const end = 1 - Math.max(0, (t - 0.25) / 0.75) ** 2
        return strand(f, width, alpha, ember, 0, end, Math.ceil(range / 0.34))
      }
      case 'arc': {
        const bend = Math.min(0.24, range * 0.06) * (reduced ? 0.5 : 1)
        return strand(f, width, alpha, ice, 0, 1, Math.max(4, Math.ceil(range * 1.35)), bend)
      }
      case 'heal':
        strand(f, width, alpha, venom, 0, 1, 1)
        return healSparks(f, t, alpha)
      case 'bolt': {
        if (!pyroBolt(f)) return strand(f, width, alpha, gold, t * t * 0.91, 1, 1)
        // Pyro lands when the fire patch arms. The stud and coil hit on release.
        const end = Math.min(1, f.time / 0.14)
        const start = Math.max(Math.min(0.92, 0.85 / (range || 1)), end - 0.4)
        return strand(f, width, alpha, 0xff731a, start, end, 7, 0, Math.min(6, range * 0.45))
      }
      case 'charge':
        return strand(f, width, alpha, gold, 0, 1, 1)
    }
  }

  function chainLink(
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    c: number,
    width: number,
    alpha: number,
    i: number,
  ) {
    debris.line(x, y, z, a, b, c, width * (i % 2 ? 1.4 : 0.9), 0x6e4433)
    if (i % 2) light.line(x, y, z, a, b, c, width * 1.55, ember, alpha)
  }

  function strand(
    f: Burst,
    width: number,
    alpha: number,
    color: number,
    start: number,
    end: number,
    segments: number,
    deflection = 0,
    lift = 0,
  ) {
    if (end <= start) return
    const dx = f.to.x - f.x,
      dy = f.end - f.y,
      dz = f.to.z - f.z
    const hook = f.kind === 'hook',
      arc = f.kind === 'arc'
    const pyro = pyroBolt(f)
    const phase = f.x * 12.98 + f.z * 5.91
    const innerColor = arc ? 0xdefaff : color
    let x = f.x + dx * start,
      y = f.y + dy * start + lift * start * (1 - start),
      z = f.z + dz * start
    for (let i = 1; i <= segments; i++) {
      const u = start + ((end - start) * i) / segments
      const bend = i < segments ? deflection : 0
      const a = f.x + dx * u + bend * Math.sin(phase + 2.7 * i)
      const b = f.y + dy * u + bend * Math.sin(phase + 4.23 * i) + lift * u * (1 - u)
      const c = f.z + dz * u + bend * Math.cos(phase + 1.79 * i)
      if (hook) {
        chainLink(x, y, z, a, b, c, width, alpha, i)
      } else {
        const power = pyro ? i / segments : 1
        light.line(x, y, z, a, b, c, width * power, innerColor, alpha * power)
        light.line(x, y, z, a, b, c, width * power * 3.1, color, alpha * power * 0.24)
      }
      x = a
      y = b
      z = c
    }
    if (hook || pyro) tip(x, y, z, hook, alpha)
  }

  function tip(x: number, y: number, z: number, hook: boolean, alpha: number) {
    light.line(x, y - 0.16, z, x, y + 0.16, z, 0.28, hook ? ember : hot, alpha)
  }

  function wave(f: Burst, t: number) {
    const frost = f.kind === 'frost',
      pulse = f.kind === 'pulse',
      blast = f.kind === 'blast'
    const color = waveColor(f.kind)
    const radius = f.radius * (1 - 0.94 * (1 - t) ** 3)
    const step = turn / 40
    const fade = (1 - t) * energy
    const y = blast ? 0.18 : f.y - terrain(f)
    for (let i = 0; i < 40; i++) {
      const a = i * step,
        b = a + step * (pulse ? 0.65 : 1)
      const x = f.x + Math.sin(a) * radius,
        z = f.z + Math.cos(a) * radius
      const u = f.x + Math.sin(b) * radius,
        w = f.z + Math.cos(b) * radius
      const floor = altitude(x, z) + y
      light.line(x, floor, z, u, altitude(u, w) + y, w, (blast ? 0.19 : 0.115) * fade, color, fade)
      if (frost && i % 2 === 0)
        light.line(x, floor, z, u, floor + 0.71 * fade, w, 0.13 * fade, ice, fade)
    }
  }

  function fragments(f: Burst, t: number) {
    const blast = f.kind === 'blast',
      blood = f.kind === 'blood'
    const style = fragmentStyle(f)
    const debrisColor = debrisTint(f)
    const phase = f.x * 5.12 + f.z * 1.73
    const fade = 1 - t
    const spread = f.radius * (1 - 0.88 * fade * fade) * (reduced ? 0.68 : 1)
    const count = blast && reduced ? 9 : style.count
    const size = style.size * fade
    const tail = style.tail
    for (let i = 0; i < count; i++) {
      const a = phase + i * 2.4,
        speed = 0.62 + 0.34 * Math.sin(phase + 4.8 * i)
      const dx = Math.cos(a) * spread * speed,
        dz = Math.sin(a) * spread * speed
      const rise = spread * (1.16 - speed) * 0.82
      const x = f.x + dx,
        z = f.z + dz,
        y = f.y + rise - 8 * f.time * f.time
      if (y < altitude(x, z)) continue
      const start = y - (rise - 16 * f.time * f.time) * tail
      if (blood || (blast && i % 4 === 0)) {
        debris.line(x - dx * tail, start, z - dz * tail, x, y, z, size * 1.4, debrisColor)
      } else {
        light.line(
          x - dx * tail,
          start,
          z - dz * tail,
          x,
          y,
          z,
          size,
          i % 3 ? gold : hot,
          energy * fade,
        )
      }
    }
  }

  function blastCore(f: Burst, t: number, range: number) {
    if (range <= 1.3) return
    const fade = 1 - t
    const heat = fade ** 3 * energy * Math.min(1, (range - 1.3) * 0.65)
    const core = Math.min(f.radius * 0.4, 2.1) * (0.51 + Math.sin(t * Math.PI))
    light.line(f.x, f.y - core * 0.3, f.z, f.x, f.y + core, f.z, core, ember, 0.54 * heat)
    light.line(f.x - core, f.y, f.z, f.x + core, f.y, f.z, 0.4 * core, hot, 0.6 * heat)
  }

  return (g: Session) => {
    orbit(g)
    for (const f of g.run.fx) {
      if (f.kind === 'hook' || f.kind === 'heal' || f.kind === 'arc' || f.kind === 'bolt')
        link(f, f.time / f.life)
    }
    for (const f of g.run.fx) {
      const range = distance(g.player, f)
      if (range > 75) continue
      const t = f.time / f.life
      switch (f.kind) {
        case 'charge':
          if (f.x !== f.to.x || f.z !== f.to.z) link(f, t)
          else wave(f, 1 - t)
          break
        case 'ring':
        case 'pulse':
        case 'frost':
          wave(f, t)
          break
        case 'blast':
          wave(f, t)
          fragments(f, t)
          blastCore(f, t, range)
          break
        case 'spark':
        case 'blood':
          fragments(f, t)
      }
    }
    light.sync()
    debris.sync()
  }
}
