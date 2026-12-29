import type { Ironworks, Vec } from './castings'
import type { Finishes } from './forges'
import type { Solid } from './venues'

export function reliquary(k: Ironworks, s: Finishes, { w, d, h }: Solid) {
  const { box, quad } = k
  const foot = 0.89
  const crown = h - 0.72
  const height = crown - foot
  const inset = 0.42
  box(s.chain, 0, h / 2, 0, w - inset * 2, h - 0.24, d - inset * 2, '#927675')
  box(s.rock, 0, foot / 2, 0, w, foot, d, '#ba9482', 2.7)
  box(s.steel, 0, h - 0.36, 0, w, 0.72, d, '#bda7a0')
  for (const y of [foot - 0.12, crown + 0.12]) {
    box(s.bronze, 0, y, 0, w + 0.06, 0.17, d + 0.06, '#cfac91')
  }
  for (const [x, z] of [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ]) {
    const span = (x ? d : w) / 2
    const edge = (x ? w : d) / 2
    const point = (u: number, v: number, depth: number): Vec => [
      z * u * span + x * (edge - depth),
      foot + v * height,
      -x * u * span + z * (edge - depth),
    ]
    const rim = (width: number, low: number, cut: number, depth: number, rise = cut * 0.46) => [
      point(-width + cut, low, depth),
      point(width - cut, low, depth),
      point(width, low + rise, depth),
      point(width, 1 - low - rise, depth),
      point(width - cut, 1 - low, depth),
      point(-width + cut, 1 - low, depth),
      point(-width, 1 - low - rise, depth),
      point(-width, low + rise, depth),
    ]
    const outer = rim(1, 0, 0.47, 0, 0)
    const lip = rim(0.82, 0.038, 0.29, 0.025)
    const bevel = rim(0.77, 0.058, 0.27, 0.006)
    const back = rim(0.72, 0.08, 0.25, inset)
    for (let i = 0; i < lip.length; i++) {
      const j = (i + 1) % lip.length
      quad(s.rock, outer[i], outer[j], lip[j], lip[i], '#e3bda5', i % 4 === 2 ? height / 3 : 1, 0.3)
      quad(s.bronze, lip[i], lip[j], bevel[j], bevel[i], '#d6ae88', 2, 0.12)
      quad(s.steel, bevel[i], bevel[j], back[j], back[i], '#977775', 2, 0.25, 1.3)
    }
    for (let i = 0; i < 4; i++) {
      const y = 0.095 + 0.197 * i
      const breadth = 0.085 + i * 0.021
      const top = y + 0.19
      const near = 0.21 - 0.035 * i
      const front = point(0, y + 0.04, near + 0.05)
      const ridge = point(0, top, near)
      const left = point(-breadth, top - 0.025, inset)
      const right = point(breadth, top - 0.025, inset)
      quad(s.pale, point(-breadth * 0.51, y, inset), front, ridge, left, '#e3c298', 0.34, 0.4)
      quad(s.pale, front, point(breadth * 0.51, y, inset), right, ridge, '#bea080', 0.34, 0.4)
      quad(s.bronze, left, ridge, right, point(0, top + 0.006, inset), '#ffc492', 0.46, 0.17)
    }
    function carveRib(side: number, t: number) {
      const y = 0.78 - t * 0.39
      const rib = (index: number) => {
        const angle = (index * Math.PI * 2) / 5
        const rise = Math.cos(angle) / height
        const depth = side * Math.sin(angle)
        return [
          point(side * 0.79, y + rise * 0.31, 0.265 + depth * 0.205),
          point(side * (0.44 + t * 0.08), y - 0.052 + rise * 0.22, 0.176 + depth * 0.17),
          point(side * (0.064 + t * 0.17), y - 0.237 + rise * 0.012, inset + 0.02 + depth * 0.009),
        ]
      }
      let prior = rib(0)
      for (let j = 1; j <= 5; j++) {
        const next = rib(j)
        quad(s.pale, prior[0], next[0], next[1], prior[1], '#efc99f', 0.14, 0.54, 0.68)
        quad(s.pale, prior[1], next[1], next[2], prior[2], '#ffdfac', 0.14, 0.75)
        prior = next
      }
    }
    const ribs = height > 6 ? 3 : 2
    for (const side of [-1, 1]) {
      for (let i = 0; i < ribs; i++) carveRib(side, i / (ribs - 1))
    }
  }
}
