import type { Ironworks, Vec } from './castings'
import type { Finishes } from './forges'
import type { Solid } from './venues'

export const powerTrailer = (b: Solid) => b.kind === 'trailer' && !b.zone && b.x > 0
export const blower = { y: 3.65, z: -2, radius: 1.49, inset: 0.092 }

const chrome = '#ece0cf'
const copper = '#ffa270'
const enamel = '#ffb133'

export function tourWheel(k: Ironworks, s: Finishes, side: number, axle: number, z: number) {
  const { pipe, quad } = k
  const center = (depth: number): Vec => [side * (3 - depth), axle, z]
  const radial = (depth: number, radius: number, angle: number): Vec => [
    side * (3 - depth),
    axle - radius * Math.sin(angle),
    z + side * radius * Math.cos(angle),
  ]
  const segments = 16
  pipe(s.coal, center(0.69), center(0.19), 0.825, 0.825, '#b7bfc6', segments)
  pipe(s.coal, center(0.19), center(0.082), 0.825, 0.73, '#ffffff', segments, false)
  const ring = (depth: number, r: number) => (i: number) =>
    radial(depth, r, (i * 2 * Math.PI) / segments)
  const wall = ring(0.082, 0.73),
    rim = ring(0.065, 0.54),
    lip = ring(0.033, 0.435),
    dish = ring(0.185, 0.165)
  const uv = ([, y, p]: Vec): [number, number] => [0.58 + (p - z) * 0.23, 0.25 + (y - axle) * 0.23]
  const band = (m: Finishes['chain'], a: Vec, b: Vec, c: Vec, d: Vec, ink: string, light: number) =>
    quad(m, a, b, c, d, ink, 1, 1, light, [uv(a), uv(b), uv(c), uv(d)])
  for (let i = 0; i < segments; i++) {
    const j = i + 1
    band(s.coal, wall(i), wall(j), rim(j), rim(i), '#e3e1dd', 1.68)
    band(s.steel, rim(i), rim(j), lip(j), lip(i), chrome, 0.68)
    band(s.chain, lip(i), lip(j), dish(j), dish(i), '#775f57', 1.45)
  }
  pipe(s.steel, center(0.19), center(0.004), 0.195, 0.125, chrome, 8)
  for (let i = 0; i < 6; i++) {
    const lug = (depth: number) => radial(depth, 0.285, (i * Math.PI) / 3)
    pipe(s.bronze, lug(0.16), lug(0.045), 0.059, 0.049, chrome, 6)
  }
}

function hoist(k: Ironworks, s: Finishes, a: number) {
  const { pipe, cable, box, quad } = k
  const point = (z: number, y: number, depth: number): Vec => [a * (3 - depth), y, z]
  function pivot(z: number, y: number, r: number) {
    pipe(s.chain, point(z, y, 0.19), point(z, y, 0.04), r, r, '#d3b49b', 8)
    pipe(s.steel, point(z, y, 0.05), point(z, y, 0.01), r * 0.64, r * 0.53, chrome, 6)
  }
  function beam(z: number, y: number, end: number, top: number, width: number, tint: string) {
    const sign = a * Math.sign(z - end)
    const edge = (v: number, depth: number) => {
      const start = point(z, y + v, depth)
      const stop = point(end, top + v, depth)
      return sign > 0 ? [start, stop] : [stop, start]
    }
    const [l, r] = edge(-width, 0.075)
    const [u, v] = edge(width, 0.075)
    const [back, far] = edge(width + 0.04, 0.18)
    quad(s.bronze, l, r, v, u, tint, 1.8, 0.19, 1.5)
    const p = (u: number, v: number) => {
      const t = sign > 0 ? u : 1 - u
      return point(z + (end - z) * t, y + (top - y) * t + v, 0.069)
    }
    for (let i = 0; i < 4; i++) {
      const t = 0.25 + 0.069 * i
      quad(
        s.lamp,
        p(t, -width * 0.88),
        p(t + 0.036, -width * 0.88),
        p(t + 0.107, width * 0.88),
        p(t + 0.071, width * 0.88),
        '#b56517',
        1,
        1,
        0.6,
      )
    }
    quad(
      s.lamp,
      p(0.12, width * 0.7),
      p(0.83, width * 0.7),
      p(0.83, width * 0.9),
      p(0.12, width * 0.9),
      '#ef9824',
    )
    quad(s.steel, u, v, far, back, chrome, 1.8, 0.04)
    const [b, f] = edge(-width - 0.05, 0.18)
    quad(s.chain, b, f, r, l, '#ab8169', 1.8, 0.05)
  }
  box(s.steel, a * 2.85, 2.37, 3.9, 0.13, 0.96, 2.28, '#b46532')
  box(s.steel, a * 2.95, 2.35, -6.31, 0.052, 0.62, 1.61, '#ad6043')
  for (const z of [-6.91, -5.71])
    for (const y of [2.16, 2.54])
      pipe(s.steel, point(z, y, 0.04), point(z, y, 0.003), 0.065, 0.055, chrome, 6)
  beam(4.12, 2.67, -0.5, 4.94, 0.33, enamel)
  beam(-0.5, 4.94, -4.98, 4.72, 0.23, '#e78a35')
  pipe(s.bronze, point(2.99, 2.38, 0.1), point(1.16, 3.65, 0.1), 0.1, 0.1, copper, 8)
  pipe(s.steel, point(1.16, 3.65, 0.1), point(-0.27, 4.64, 0.1), 0.07, 0.07, chrome, 8)
  cable(s.coal, point(4.1, 2.58, 0.055), point(-0.5, 4.94, 0.055), 1.18, 0.045, chrome, 8)
  cable(s.chain, point(4.1, 2.6, 0.05), point(-0.5, 4.94, 0.05), 1.46, 0.04, copper, 8)
  for (const [z, y, r] of [
    [2.99, 2.38, 0.21],
    [4.12, 2.67, 0.44],
    [-0.5, 4.94, 0.39],
    [-4.98, 4.72, 0.29],
  ])
    pivot(z, y, r)
  const hub = (depth: number) => point(-3.4, 3.32, depth)
  pipe(s.coal, hub(0.21), hub(0.135), 1.1, 1.1, chrome, 16)
  pipe(s.lamp, hub(0.058), hub(0.043), 0.96, 0.89, '#a85d18', 16, false)
  pipe(s.bronze, hub(0.15), hub(0.04), 1.12, 0.98, enamel, 16, false)
  for (const r of [0.83, 0.64, 0.45])
    pipe(s.steel, hub(0.13), hub(0.08), r, r - 0.062, '#bca895', 16, false)
  pivot(-3.4, 3.32, 0.34)
  cable(s.steel, point(-4.42, 3.32, 0.07), point(-4.98, 4.72, 0.07), 0.09, 0.046, chrome, 4)
  pipe(s.chain, point(-4.98, 4.6, 0.08), point(-4.98, 2.9, 0.08), 0.047)
  box(s.steel, a * 2.92, 2.78, -4.98, 0.15, 0.46, 0.45, enamel)
}

function turbine(k: Ironworks, s: Finishes, a: number) {
  const { pipe, box } = k
  const hub = (depth: number): Vec => [a * (3 - depth), blower.y, blower.z]
  const rim = (angle: number, radius: number, depth: number): Vec => [
    a * (3 - depth),
    blower.y + radius * Math.sin(angle),
    blower.z - a * radius * Math.cos(angle),
  ]
  pipe(s.coal, hub(0.21), hub(0.184), 1.6, 1.6, chrome, 32)
  pipe(s.bronze, hub(0.19), hub(0.025), 1.58, 1.43, copper, 32, false)
  pipe(s.lamp, hub(0.182), hub(0.176), 1.414, 0.27, '#0e5c70', 24, false)
  pipe(s.lamp, hub(0.018), hub(0.011), 0.36, 0.274, '#65e2ff', 12, false)
  pipe(s.steel, hub(0.17), hub(0.065), 0.42, 0.35, chrome, 12)
  pipe(s.bronze, hub(0.08), hub(0.015), 0.26, 0.21, copper, 6)
  for (let i = 0; i < 8; i++) {
    const t = (i * Math.PI) / 4
    pipe(s.chain, rim(t, 0.24, 0.043), rim(t, 1.46, 0.043), 0.035, 0.04, chrome, 5, false)
  }
  pipe(s.steel, hub(0.058), hub(0.014), 1.02, 0.965, chrome, 24, false)
  box(s.grate, a * 2.825, 3.64, 3.09, 0.06, 2.73, 4.32, '#7b909a')
  for (let i = 0; i < 4; i++) {
    const z = 1.18 + i * 0.56
    const y = 2.42 + i * 0.56
    const elbow: Vec = [a * 2.91, y, z]
    pipe(s.bronze, [a * 2.91, 5.29, z], elbow, 0.09, 0.09, copper, 8)
    pipe(s.bronze, elbow, [a * 2.91, y, 5.24], 0.09, 0.09, copper, 8)
    box(s.steel, a * 2.9, y, 4.76, 0.2, 0.31, 0.22, chrome)
  }
}

export function backstage(
  k: Ironworks,
  s: Finishes,
  power: boolean,
  tint: string,
  light: string,
  deck: number,
  h: number,
) {
  const { box } = k
  const mid = (h + deck) / 2
  // Studs anchor 22 cm inside the collider. Keep the recess shallower.
  box(s.chain, 0, mid, 0, 5.58, h - deck - 0.2, 15.66, '#655150')
  box(s.steel, 0, h - 0.22, 0, 5.86, 0.2, 16, tint)
  if (power) {
    for (const z of [-4, 0, 4]) box(s.chain, 0, h - 0.09, z, 6, 0.18, 2.96)
  } else {
    box(s.steel, 0, h - 0.12, 2.52, 6, 0.24, 9.86, enamel)
  }
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      box(power ? s.steel : s.bronze, a * 2.85, mid, b * 6.61, 0.16, 3.46, 2.47, tint)
      box(s.chain, a * 2.89, mid, b * 5.34, 0.22, 3.49, 0.21)
      box(s.steel, a * 2.89, mid, b * 7.79, 0.22, 3.49, 0.24, chrome)
      box(s.grate, a * 2.94, 3.64, b * 6.57, 0.05, 1.38, 1.73, '#7b7874')
      for (let i = -1; i <= 1; i++)
        box(s.steel, a * 2.965, 3.64 + i * 0.38, b * 6.57, 0.07, 0.08, 1.83, tint)
      box(s.lamp, a * 2.96, 4.89, b * 6.57, 0.08, 0.086, 1.46, light)
    }
    if (power) turbine(k, s, a)
    else hoist(k, s, a)
  }
}
