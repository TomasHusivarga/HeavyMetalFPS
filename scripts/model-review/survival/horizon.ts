import { Color3, Material, Mesh, VertexData } from '@babylonjs/core'
import type { Ironworks, Vec } from './castings'
import type { Finishes } from './forges'
import { districts, local, stream, terrain } from './land.ts'

const ranges = [
  {
    tint: '#715b5f',
    crest: [33, 38, 21, 43, 46, 22, 30, 42, 40, 24, 19, 34, 30, 48, 39, 38, 23],
    foothills: [13, 19, 11, 12, 21, 14, 18, 19, 12, 10, 23, 16, 11],
  },
  {
    tint: '#abd2ea',
    crest: [21, 44, 38, 63, 24, 34, 59, 22, 38, 68, 43, 29, 22, 55, 32, 23, 38],
    foothills: [20, 17, 26, 13, 23, 10, 18, 19, 9, 21, 14, 27, 16],
  },
  {
    tint: '#59796b',
    crest: [32, 23, 19, 16, 29, 27, 42, 37, 26, 15, 23, 31, 26, 36, 23, 19, 23],
    foothills: [17, 9, 13, 12, 9, 16, 8, 6, 14, 10, 8, 16, 12],
  },
  {
    tint: '#99596c',
    crest: [23, 28, 54, 35, 18, 33, 28, 20, 46, 34, 51, 21, 16, 38, 43, 32, 37],
    foothills: [12, 14, 17, 12, 11, 19, 12, 9, 22, 17, 10, 13, 18],
  },
]

function ridge(k: Ironworks, s: Finishes, zone: number) {
  const mat = zone === 2 ? s.pale : s.rock
  const { crest, foothills, tint } = ranges[zone - 1]
  const roll = stream(3727 + zone)
  const setback = 226
  const cornerOverlap = 15
  const origin = local(zone, 0, setback)
  k.at(origin.x, 0, origin.z, -(zone - 1) * Math.PI * 0.5)
  const positions: number[] = [],
    indices: number[] = [],
    normals: number[] = []
  const colors: number[] = [],
    uvs: number[] = []
  const stone = Color3.FromHexString(tint)
  function vertex(x: number, y: number, z: number, shade: number) {
    positions.push(...k.project([x, y, z]))
    colors.push(stone.r * shade, stone.g * shade, stone.b * shade, 1)
    uvs.push(x * 0.165, y * 0.23 + 0.37 * Math.sin(x * 0.19))
  }
  function fold(
    profile: number[],
    depth: number,
    fracture: number,
    divisions: number,
    light: number,
  ) {
    const steps = (profile.length - 1) * divisions
    for (let i = 0; i <= steps; i++) {
      const j = Math.min(profile.length - 2, Math.floor(i / divisions))
      const t = i / divisions - j
      const fraction = (2 * i) / steps - 1
      const x = (setback + cornerOverlap - depth) * (0.66 * fraction + 0.34 * fraction ** 3)
      const ledge = Math.sin(x * 0.21 + zone) + 0.45 * Math.sin(x * 0.55 + depth)
      const wear = 0.38 * Math.sin(x * 1.14) + 0.48 * (roll() - 0.5)
      const blend = t * t * (3 - 2 * t)
      const h = profile[j] + (profile[j + 1] - profile[j]) * blend + fracture * (ledge + wear)
      const z = depth + 6 * Math.sin(x * 0.087) + 2 * ledge
      const lip = Math.sin(x * 0.13 + zone)
      const base = positions.length / 3
      // Only the skyline needs the intermediate erosion samples.
      if (i % 2) {
        vertex(x + 0.6 * wear, h, z, light * (1 + ledge * 0.11))
        continue
      }
      vertex(x - 5, -17, z + 24, 0.2 * light)
      vertex(
        x - 3 + lip * 2,
        h * (0.52 + lip * 0.16),
        z + 12 - lip * 4,
        light * (0.55 + wear * 0.26),
      )
      vertex(x + 0.6 * wear, h, z, light * (1 + ledge * 0.11))
      if (!i) continue
      const foot = base - 4,
        ledgeStart = base - 3,
        summit = base - 2,
        chip = base - 1
      indices.push(foot, base, base + 1, foot, base + 1, ledgeStart)
      indices.push(ledgeStart, base + 1, chip, ledgeStart, chip, summit, chip, base + 1, base + 2)
    }
  }
  fold(foothills, 18, 1.4, 8, 0.47)
  fold(crest, -17, [0, 2, 3.8, 1.5, 2.7][zone], 12, 1)
  const data = new VertexData()
  VertexData.ComputeNormals(positions, indices, normals, { useRightHandedSystem: true })
  Object.assign(data, { positions, indices, normals, colors, uvs })
  const mesh = new Mesh(`Horizon ${districts[zone].title}`, mat.getScene())
  data.applyToMesh(mesh)
  mesh.sideOrientation = Material.CounterClockWiseSideOrientation
  mesh.material = mat
  mesh.isPickable = false
  mesh.freezeWorldMatrix()
}

function works(k: Ironworks, s: Finishes, zone: number, h: number, roll: () => number) {
  const { box } = k
  const roof = h * 0.35
  box(s.steel, 0, roof * 0.5 - 5, 0, 24, roof + 10, 17, '#614d4a')
  box(s.steel, 0, roof, 0, 26, 1, 18)
  for (const a of [-1, 1]) {
    const top = roof * (0.4 + roll() * 0.5)
    box(s.steel, a * 18, top * 0.5 - 4, -3, 14, top + 8, 13, '#796464')
    for (let j = 0; j < 4; j++) box(s.steel, a * (11.7 - j * 3), roof * 0.5, 8.5, 0.84, roof, 1)
  }
  const crown = [furnaces, relay, wheel, horns][zone - 1]
  crown(k, s, h, roof, districts[zone].accent)
}

function furnaces(k: Ironworks, s: Finishes, h: number, roof: number, ink: string) {
  const { box, pipe } = k
  const gantry = h * 0.63
  box(s.steel, -4, gantry, 0, 20, 1.6, 9, '#8a6554')
  for (const x of [-13, 5]) {
    pipe(s.steel, [x, gantry, 3], [x, roof, 3], 0.72, 1, '#906856', 5, false)
    pipe(s.steel, [x, gantry, 3], [-4, gantry - 6, 3], 0.54, 0.54, '#906856', 5, false)
  }
  for (const [x, scale, r] of [
    [-8, 0.74, 2.7],
    [-2, 1, 3.8],
    [7, 0.55, 2.4],
  ]) {
    const top = scale * h
    pipe(s.steel, [x, roof, 0], [x, top, 0], r, r * 0.68)
    for (const y of [top - 1, top - 5]) pipe(s.steel, [x, y - 1, 0], [x, y, 0], r * 0.9, r * 0.9)
    pipe(s.lamp, [x, top - 1, 0], [x, top, 0], r * 0.74, r * 0.74, ink)
    pipe(s.steel, [x, roof, 6], [x, top - 6, 6], 0.83, 0.83, '#ae7e68', 6, false)
    pipe(s.steel, [x, top - 6, 6], [x, top - 6, 0], 0.83, 0.83, '#ae7e68', 6)
  }
}

function relay(k: Ironworks, s: Finishes, h: number, roof: number, ink: string) {
  const { pipe, cable } = k
  pipe(s.steel, [0, roof, 0], [0, h + 9, 0], 2.4, 0.36)
  for (const side of [-1, 1]) {
    cable(s.steel, [side * 11, roof, 0], [0, h - 4, 0], 2, 0.28, '#a0a8ba', 5)
    for (let j = 0; j < 4; j++) {
      const y = h - 5 * j,
        x = side * (4 + j * 1.6)
      pipe(s.steel, [0, y, 0], [x, y, 0], 0.58, 0.58, '#abbcd8', 5, false)
      pipe(s.steel, [x, y - 2, 0], [x, y + 3, 0], 0.51, 0.51, '#abbcd8', 5)
      pipe(s.steel, [0, y - 3, 0], [x, y, 0], 0.35, 0.35, '#abbcd8', 4, false)
    }
  }
  pipe(s.lamp, [0, h + 8, 0], [0, h + 10, 0], 0.68, 0.54, ink)
}

function wheel(k: Ironworks, s: Finishes, h: number, roof: number) {
  const { pipe, ring } = k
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
    pipe(s.steel, [x, y, -4], [x, y, 4], 1.27, 1.27, '#867260', 5)
    const tooth: Vec = [x * 1.16 - (y - center) * 0.16, y + (y - center + x) * 0.16, 0]
    pipe(s.steel, [x, y, 0], tooth, 1.7, 0.12, '#a68264', 5, false)
  }
}

function horns(k: Ironworks, s: Finishes, h: number, roof: number) {
  const { pipe, cable } = k
  for (const side of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const x = side * (10 + i * 4),
        z = 5 - i * 5,
        y = h * (1 - i * 0.17)
      const knee: Vec = [x * 1.25, y * 0.64, z],
        elbow: Vec = [x * 0.92, y * 0.88, z]
      pipe(s.rock, [x * 0.63, roof, z], knee, 3.6, 2.5, '#ab7b73', 7)
      pipe(s.rock, knee, elbow, 2.6, 1.37, '#c58e7d', 7)
      pipe(s.rock, elbow, [side * 2, y, z], 1.44, 0.05, '#dfb197', 6, false)
      pipe(s.rock, knee, [x * 1.61, y * 0.81, z], 1.64, 0.04, '#c78d74', 6, false)
      if (i === 0) cable(s.steel, elbow, [0, y * 0.66, z], 4, 0.38, '#67535c', 5)
    }
}

export function horizon(k: Ironworks, s: Finishes) {
  // Keep the original plant and pylon placements independent of ridge tessellation.
  const siteSeeds = [2223882243, 1878061136, 2789240129, 70057481]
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
    const roll = stream(siteSeeds[zone - 1])
    const turn = -(zone - 1) * Math.PI * 0.5
    ridge(k, s, zone)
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
        k.pipe(s.steel, [a * 4, -4, 0], [a * 1.6, h, 0], 1.22, 0.58, '#ffffff', 7, false)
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
            4,
            false,
          )
        }
        k.pipe(s.steel, [a * 1.6, h, 0], [a * 2.7, h + 5, 0], 0.74, 0.04, '#ffffff', 6, false)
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
            '#ffffff',
            8,
          )
        }
      last = [p.x, y + h, p.z]
    }
  }
}
