import type { Ironworks, Vec } from './castings'
import type { Finishes } from './forges'
import { districts, local, stream, terrain } from './land'

function ridge(k: Ironworks, s: Finishes, zone: number, roll: () => number) {
  const mat = zone === 2 ? s.pale : s.rock
  const tint = ['', '#854533', '#6c93ac', '#465d54', '#724451'][zone]
  const origin = local(zone, 0, 226)
  k.at(origin.x, 0, origin.z, -(zone - 1) * Math.PI * 0.5)
  let foot: Vec = [-246, -20, 0],
    ledge: Vec = [-246, 7, 0],
    crest: Vec = [-246, 20, -7]
  for (let x = -240; x <= 246; x += 6) {
    const z = roll() * 5
    const height = 21 + 8 * Math.sin(x * 0.042 + zone) + 5 * Math.sin(x * 0.097) + roll() * 5
    const a: Vec = [x, -20, z + 6],
      b: Vec = [x, height * 0.62, z],
      c: Vec = [x, height, z - 4 - roll() * 6]
    k.quad(mat, foot, a, b, ledge, tint, 1.3, 4, 0.46)
    k.quad(mat, ledge, b, c, crest, tint, 1.3, 2, 0.75)
    foot = a
    ledge = b
    crest = c
  }
}

function works(k: Ironworks, s: Finishes, zone: number, h: number, roll: () => number) {
  const { pipe, box, ring, cable } = k
  const ink = districts[zone].accent
  const roof = h * 0.35
  box(s.steel, 0, roof * 0.5 - 5, 0, 24, roof + 10, 17, '#614d4a')
  box(s.steel, 0, roof, 0, 26, 1, 18)
  for (const a of [-1, 1]) {
    const top = roof * (0.4 + roll() * 0.5)
    box(s.steel, a * 18, top * 0.5 - 4, -3, 14, top + 8, 13, '#796464')
    for (let j = 0; j < 4; j++) box(s.steel, a * (11.7 - j * 3), roof * 0.5, 8.5, 0.84, roof, 1)
  }
  if (zone === 1) {
    for (const [x, scale, r] of [
      [-8, 0.74, 2.7],
      [-2, 1, 3.8],
      [7, 0.55, 2.4],
    ]) {
      const top = scale * h
      pipe(s.steel, [x, roof, 0], [x, top, 0], r, r * 0.68)
      for (const y of [top - 1, top - 5]) pipe(s.steel, [x, y - 1, 0], [x, y, 0], r * 0.9, r * 0.9)
      pipe(s.lamp, [x, top - 1, 0], [x, top, 0], r * 0.74, r * 0.74, ink)
      pipe(s.steel, [x, roof, 6], [x, top - 6, 6], 0.83)
      pipe(s.steel, [x, top - 6, 6], [x, top - 6, 0], 0.83)
    }
  } else if (zone === 2) {
    pipe(s.steel, [0, roof, 0], [0, h + 9, 0], 2.4, 0.36)
    for (const side of [-1, 1]) {
      cable(s.steel, [side * 11, roof, 0], [0, h - 4, 0], 2, 0.28)
      for (let j = 0; j < 4; j++) {
        const y = h - 5 * j,
          x = side * (4 + j * 1.6)
        pipe(s.steel, [0, y, 0], [x, y, 0], 0.58)
        pipe(s.steel, [x, y - 2, 0], [x, y + 3, 0], 0.51)
      }
    }
    pipe(s.lamp, [0, h + 8, 0], [0, h + 10, 0], 0.68, 0.54, ink)
  } else if (zone === 3) {
    const center = h * 0.74,
      r = h * 0.25
    for (const a of [-1, 1]) {
      pipe(s.steel, [a * 10, roof, 0], [0, center, 0], 2, 1)
      ring(s.steel, 0, center, 3 * a, r, 0.97, '#847776', 24)
    }
    pipe(s.steel, [0, center, -5], [0, center, 5], 3)
    for (let i = 0; i < 12; i++) {
      const x = r * Math.cos((i * Math.PI) / 6),
        y = center + r * Math.sin((i * Math.PI) / 6)
      pipe(s.steel, [0, center, 3], [x, y, 3], 0.6, 0.47, '#ffffff', 5, false)
      pipe(s.steel, [x, y, -4], [x, y, 4], 1.27, 1.27, '#867260', 6)
    }
  } else {
    for (const side of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const x = side * (10 + i * 4),
          z = 5 - i * 5,
          y = h * (1 - i * 0.17)
        const knee: Vec = [x * 1.25, y * 0.64, z],
          elbow: Vec = [x * 0.92, y * 0.88, z]
        pipe(s.rock, [x * 0.63, roof, z], knee, 3.6, 2.5)
        pipe(s.rock, knee, elbow, 2.6, 1.37)
        pipe(s.rock, elbow, [side * 2, y, z], 1.44, 0.05)
        pipe(s.rock, knee, [x * 1.61, y * 0.81, z], 1.64, 0.04)
      }
  }
}

export function horizon(k: Ironworks, s: Finishes) {
  const roll = stream(2933)
  const sites = [
    [
      [-136, 56],
      [-68, 81],
      [83, 52],
    ],
    [
      [-103, 68],
      [64, 78],
      [139, 47],
    ],
    [
      [-111, 62],
      [92, 47],
    ],
    [
      [-139, 51],
      [-73, 73],
      [103, 64],
    ],
  ]
  for (const zone of [1, 2, 3, 4]) {
    const turn = -(zone - 1) * Math.PI * 0.5
    ridge(k, s, zone, roll)
    for (const [x, h] of sites[zone - 1]) {
      const p = local(zone, x, 189 + roll() * 18)
      k.at(p.x, terrain(p), p.z, turn)
      works(k, s, zone, h, roll)
    }
    let last: Vec | undefined
    for (const x of [-151, -49, 48, 149]) {
      const p = local(zone, x + roll() * 12 - 6, 171 + roll() * 5)
      const h = 21 + roll() * 14,
        y = terrain(p)
      k.at(p.x, y, p.z, turn)
      for (const a of [-1, 1]) {
        k.pipe(s.steel, [a * 4, -4, 0], [a * 1.6, h, 0], 1.22, 0.58)
        for (let j = 0; j < 6; j++) {
          const w = 4 - j * 0.4,
            dy = (h + 4) / 6
          k.pipe(
            s.steel,
            [a * w, j * dy - 4, 0],
            [-a * (w - 0.4), (j + 1) * dy - 4, 0],
            0.32,
            0.32,
            '#ffffff',
            5,
            false,
          )
        }
        k.pipe(s.steel, [a * 1.6, h, 0], [a * 2.7, h + 5, 0], 0.74, 0.04)
      }
      k.box(s.steel, 0, h, 0, 8, 1.25, 2)
      k.box(s.steel, 0, h - 1, 0, 1.6, 2, 1.5)
      k.at(p.x, y, p.z)
      if (last)
        for (let j = 0; j < 2; j++) {
          k.cable(
            s.steel,
            [0, h - j * 1.5, 0],
            [last[0] - p.x, last[1] - y - j * 1.5, last[2] - p.z],
            8 + j * 1.72,
            0.23,
          )
        }
      last = [p.x, y + h, p.z]
    }
  }
}
