import type { Scene } from '@babylonjs/core'
import type { Session } from '../house/rules'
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
  return Math.max(0, (gap - 0.15) / 1.85)
}

export function weather(scene: Scene) {
  if (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches)
    return (_g: Session) => {}
  const lite = typeof location !== 'undefined' && location.hash === '#lite'
  const { begin, end, write } = quadBatch(scene, 'Festival air', fragmentSource, false)
  const seed = stream(4927)
  function layer(
    count: number,
    color: number,
    size: number,
    wind: number,
    rise: number,
    height: number,
  ) {
    const grains = Array.from({ length: lite ? Math.ceil(count / 3) : count }, () => ({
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
    }
  }
  const layers = [
    layer(175, 0xe8c5a7, 0.042, 0.57, -0.49, 10),
    layer(65, 0xff983f, 0.033, 0.41, 1.08, 7),
    layer(350, 0xe2f6ff, 0.046, 1.42, -1.34, 11),
    layer(108, 0xd7eb94, 0.036, 0.16, 0.18, 4),
    layer(135, 0xf5a4a9, 0.055, 0.69, -0.74, 9),
  ]
  return (g: Session) => {
    begin()
    const p = g.player,
      open = exposure(p.x, p.z)
    if (!open) return end()
    const [pit, works, snow, bog, orchard] = regions(p)
    const density = [
      pit * 0.37 + works * 0.49,
      pit * 0.39 + works * 0.83,
      snow * 0.62,
      bog * 0.61,
      orchard * 0.58,
    ]
    const visible =
      open * (1 - 0.35 * g.motion.sprint) * (1 - 0.4 * g.aim) * (1 - 0.35 * Math.min(1, g.kick * 3))
    const rx = Math.cos(g.yaw),
      rz = Math.sin(g.yaw),
      sp = Math.sin(g.pitch),
      cp = Math.cos(g.pitch)
    for (let i = 0; i < layers.length; i++) {
      if (!density[i]) continue
      const { grains, r, green, b, wind, rise, height } = layers[i]
      for (const grain of grains) {
        const time = g.time * grain.rate,
          phase = grain.phase + time
        const dx = wrap(grain.x + wind * time + 0.54 * Math.sin(phase) - p.x)
        const dz = wrap(grain.z + 0.41 * Math.cos(0.83 * phase) - p.z)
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
        const alpha = density[i] * visible * fade * exposure(x, z)
        if (alpha <= 0) continue
        const w = grain.width,
          h = w * (0.95 + 0.34 * Math.sin(phase * 2)),
          lean = w * 0.61 * Math.cos(phase)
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
    end()
  }
}
