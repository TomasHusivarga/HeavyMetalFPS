import type { Scene } from '@babylonjs/core'
import type { Session } from '../house/rules'
import { preferences } from '../tour/preferences'
import { altitude, regions, stream } from './land'
import { quadBatch } from './threat-geometry'
import { buildings } from './venues'

const fragmentSource = `
precision highp float;
varying vec4 tint;
varying vec2 radial;
void main(){
 float edge=dot(radial,radial);
 gl_FragColor=vec4(tint.rgb,tint.a*(1.-smoothstep(.08,1.,edge)));
}`

const radius = 19
const wrap = (n: number) => n - 2 * radius * Math.round(n / (2 * radius))

function exposure(x: number, z: number) {
  let gap = 2
  for (let i = 0; i < buildings.length; i++) {
    const h = buildings[i]
    gap = Math.min(gap, Math.max(Math.abs(x - h.x) - h.w * 0.5, Math.abs(z - h.z) - h.d * 0.5))
  }
  // The fascia projects 0.475 m past the footprint. Allow for the billboard corners too.
  return Math.max(0, (gap - 0.7) / 1.3)
}

export function weather(scene: Scene) {
  const reduced =
    typeof matchMedia === 'undefined' ? null : matchMedia('(prefers-reduced-motion: reduce)')
  const { begin, end, write } = quadBatch(scene, 'Festival air', fragmentSource, false)
  const seed = stream(4927)
  function layer(
    count: number,
    color: number,
    size: number,
    wind: number,
    rise: number,
    height: number,
    stretch: number,
    crosswind = 0,
  ) {
    const grains = Array.from({ length: count }, () => ({
      x: seed() * 2 * radius,
      z: seed() * 2 * radius,
      start: seed(),
      phase: seed() * Math.PI * 2,
      rate: 0.7 + 0.65 * seed(),
      width: size * (0.52 + 0.62 * seed()),
    }))
    return {
      grains,
      r: ((color >> 16) & 255) / 255,
      green: ((color >> 8) & 255) / 255,
      b: (color & 255) / 255,
      wind,
      rise,
      height,
      stretch,
      crosswind,
    }
  }
  const ash = layer(175, 0xe8c5a7, 0.042, 0.57, -0.49, 10, 0.92)
  const embers = layer(65, 0xff983f, 0.031, 0.41, 1.08, 7, 1.88)
  const sleet = layer(225, 0xc3e6ff, 0.041, 0.57, -1.67, 11, 1.38, 1.36)
  const flakes = layer(125, 0xf5fcff, 0.067, 0.39, -0.88, 8, 0.94, 0.92)
  const spores = layer(108, 0xd7eb94, 0.043, 0.16, 0.18, 4, 1)
  const petals = layer(135, 0xf5a4a9, 0.063, 0.69, -0.74, 9, 0.61, 0.49)

  function draw(g: Session, particles: ReturnType<typeof layer>, density: number) {
    if (!density) return
    const p = g.player
    const rx = Math.cos(g.yaw),
      rz = Math.sin(g.yaw),
      sp = Math.sin(g.pitch),
      cp = Math.cos(g.pitch)
    const gust = 1.25 * Math.sin(g.time * 0.67)
    const { grains, r, green, b, wind, rise, height, stretch, crosswind } = particles
    const count = preferences.simple ? Math.ceil(grains.length / 3) : grains.length
    for (let j = 0; j < count; j++) {
      const grain = grains[j]
      const time = g.time * grain.rate,
        phase = grain.phase + time
      const dx = wrap(grain.x + wind * time + 0.54 * Math.sin(phase) - p.x)
      const dz = wrap(grain.z + crosswind * (time + gust) + 0.41 * Math.cos(0.83 * phase) - p.z)
      const dist = Math.sqrt(dx * dx + dz * dz)
      if (dist < 2.8 || dist >= radius) continue
      const x = p.x + dx,
        z = p.z + dz
      const cycle = grain.start + (time * rise) / height,
        age = cycle - Math.floor(cycle)
      const y = altitude(x, z) + 0.24 + height * age
      const depth = (rz * dx - rx * dz) * cp + (y - g.y) * sp
      if (depth <= 0) continue
      const offAxis = Math.sqrt(Math.max(0, dist * dist + (y - g.y) ** 2 - depth * depth))
      const fade = Math.min(
        1,
        (dist - 2.8) / 3,
        (radius - dist) / 5,
        age * 8,
        (1 - age) * 6,
        (offAxis * 3) / depth,
      )
      const alpha = density * fade * exposure(x, z)
      if (alpha <= 0) continue
      const w = grain.width,
        h = w * (stretch + 0.34 * Math.sin(phase * 2)),
        lean = w * (0.61 * Math.cos(phase) - crosswind * rz * 0.48)
      const ax = rx * w,
        az = rz * w,
        bx = rx * lean - rz * sp * h,
        by = cp * h,
        bz = rz * lean + rx * sp * h
      write(x - ax - bx, y - by, z - az - bz, r, green, b, alpha, -1, -1)
      write(x + ax - bx, y - by, z + az - bz, r, green, b, alpha, 1, -1)
      write(x + ax + bx, y + by, z + az + bz, r, green, b, alpha, 1, 1)
      write(x - ax + bx, y + by, z - az + bz, r, green, b, alpha, -1, 1)
    }
  }

  return (g: Session) => {
    begin()
    if (preferences.reduced || reduced?.matches) return end()
    const p = g.player,
      open = exposure(p.x, p.z)
    if (!open) return end()
    const [pit, works, snow, bog, orchard] = regions(p)
    const visible =
      open * (1 - 0.35 * g.motion.sprint) * (1 - 0.4 * g.aim) * (1 - 0.35 * Math.min(1, g.kick * 3))
    draw(g, ash, visible * (pit * 0.37 + works * 0.49))
    draw(g, embers, visible * (pit * 0.39 + works * 0.83))
    draw(g, sleet, visible * snow * 0.56)
    draw(g, flakes, visible * snow * 0.78)
    draw(g, spores, visible * bog * 0.61)
    draw(g, petals, visible * orchard * 0.58)
    end()
  }
}
