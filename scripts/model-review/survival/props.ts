import type { Ironworks, Vec } from './castings'
import { faceOf, type Finishes, outerWall, zoneLight } from './forges'
import { altitude, extent, stream } from './land'
import { solids, type Solid } from './venues'

type Piece = {
  k: Ironworks
  s: Finishes
  w: number
  d: number
  h: number
  accent: string
  zone: number
  roll: () => number
}
const soot = '#554843',
  iron = '#a5a3aa',
  lip = '#d6c1a4'
function cabinets({ k, s, w, h, d, accent }: Piece) {
  const { box, pipe } = k
  box(s.chain, 0, h * 0.5, 0, w, h, d, soot)
  const n = Math.max(2, Math.round(h / 3.5)),
    rows = h / n
  const cols = w > 6 ? 2 : 1,
    span = w / cols
  const size = Math.min(span, rows) * 0.41
  for (const side of [-1, 1]) {
    const z = side * d * 0.5
    for (let i = 0; i < n; i++)
      for (let j = 0; j < cols; j++) {
        const x = (j - (cols - 1) / 2) * span,
          y = rows * (i + 0.5)
        box(s.steel, x, y, z, span - 0.08, rows - 0.08, 0.13)
        box(s.coal, x, y, z + side * 0.075, span * 0.92, rows * 0.92, 0.12)
        const hub = (
          m: typeof s.coal,
          pos: number,
          len: number,
          r: number,
          r2: number,
          tint: string,
        ) => pipe(m, [x, y, z + side * pos], [x, y, z + side * (pos + len)], r, r2, tint, 16)
        hub(s.bronze, 0.12, 0.04, size * 1.1, size * 1.05, lip)
        hub(s.grate, 0.16, 0.03, size, size * 0.94, '#706364')
        hub(s.coal, 0.19, 0.02, size * 0.84, size * 0.73, '#ffffff')
        hub(s.lamp, 0.21, 0.02, size * 0.43, size * 0.43, accent)
        hub(s.steel, 0.23, 0.04, size * 0.38, size * 0.25, iron)
        for (const a of [-1, 1])
          box(s.steel, x + a * span * 0.37, y - rows * 0.39, z + side * 0.16, 0.28, 0.2, 0.1)
      }
    for (const a of [-1, 1]) box(s.bronze, a * (w * 0.5 - 0.07), h * 0.5, z, 0.18, h, 0.26, lip)
    const edge = side * w * 0.5
    for (let i = 0; i < n; i++) {
      const y = rows * (i + 0.5)
      box(s.grate, edge, y, 0, 0.13, rows * 0.84, d * 0.75, soot)
      box(s.coal, edge + side * 0.07, y, 0, 0.08, 0.56, d * 0.44)
      box(s.steel, edge + side * 0.12, y, 0, 0.12, 0.12, d * 0.34, iron)
      for (const a of [-1, 1])
        box(s.bronze, edge + side * 0.12, y, a * d * 0.17, 0.14, 0.29, 0.12, lip)
    }
  }
  for (let i = 0; i <= n; i++) box(s.chain, 0, i * rows, 0, w + 0.12, 0.14, d + 0.1)
}

export function flightCase({ k, s, w, h, d, zone, accent }: Piece) {
  const { box } = k,
    front = d * 0.5
  box(
    zone === 4 ? s.cargo : s.caseSkin,
    0,
    h * 0.5,
    0,
    w - 0.09,
    h - 0.08,
    d - 0.08,
    zone === 3 ? '#799782' : zone === 2 ? '#9db6c6' : '#bb8776',
  )
  for (const y of [0.07, h * 0.75, h - 0.07]) box(s.steel, 0, y, 0, w, 0.14, d, iron)
  for (const a of [-1, 1]) {
    const z = a * front
    for (const f of [-1, 1]) {
      box(s.chain, f * (w * 0.5 - 0.08), h * 0.5, z - 0.08 * a, 0.2, h, 0.21)
      box(s.bronze, f * w * 0.29, h * 0.73, z, 0.26, 0.45, 0.12, lip)
      box(s.steel, f * w * 0.29, h * 0.74, z + 0.064 * a, 0.17, 0.22, 0.07)
    }
    box(s.coal, 0, h * 0.46, z, w * 0.3, h * 0.29, 0.065)
    box(s.chain, 0, h * 0.45, z + a * 0.049, w * 0.18, 0.1, 0.09)
    box(s.lamp, 0, h * 0.88, z, w * 0.24, 0.046, 0.09, accent)
    const x = a * w * 0.5
    box(s.coal, x, h * 0.45, 0, 0.06, 0.42, d * 0.39)
    box(s.steel, x + a * 0.035, h * 0.45, 0, 0.085, 0.09, d * 0.32, iron)
    box(s.chain, x * 0.61, h - 0.026, 0, 0.18, 0.052, d - 0.18)
  }
}
function girder({ k, s, w, h, d, accent, zone }: Piece) {
  const { pipe, box } = k
  const rise = h * 0.78,
    top = h - rise,
    legs = zone === 2 ? 5 : 3
  box(s.steel, 0, 0.74, 0, w, 1.48, d)
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      const x = a * w * 0.39,
        z = b * d * 0.39
      pipe(s.chain, [x, 1, z], [x * 0.75, rise, z * 0.75], 0.32, 0.19, iron)
      pipe(s.steel, [x * 0.75, rise, z * 0.75], [x * 0.97, h, z * 0.97], 0.42, 0.018)
      for (let j = 0; j < legs; j++) {
        const scale = 1 - (0.25 * j) / legs,
          end = scale - 0.25 / legs,
          y = 1 + ((rise - 1) * j) / legs,
          dy = (rise - 1) / legs
        const t = j % 2 === 0 ? -1 : 1
        pipe(
          s.steel,
          [t * x * scale, y, z * scale],
          [-t * x * end, y + dy, z * end],
          0.12,
          0.1,
          '#eee8df',
          6,
          false,
        )
        if (a === b)
          pipe(
            s.steel,
            [x * scale, y, t * z * scale],
            [x * end, y + dy, -t * z * end],
            0.11,
            0.1,
            iron,
            6,
            false,
          )
      }
    }
  pipe(s.chain, [0, 1, 0], [0, rise, 0], w * 0.19, w * 0.17)
  pipe(s.lamp, [0, rise * 0.52, 0], [0, rise, 0], w * 0.18, w * 0.17, accent)
  box(s.bronze, 0, rise, 0, w * 0.95, 0.68, d * 0.95)
  for (let i = 0; i < 3; i++) {
    const y = rise + top * (i * 0.21 + 0.21)
    pipe(s.lamp, [0, y - 0.23, 0], [0, y + 0.23, 0], w * 0.32, w * 0.34, accent, 12)
    pipe(s.chain, [0, y + 0.23, 0], [0, y + top * 0.21 - 0.23, 0], w * 0.32, w * 0.28)
  }
  pipe(s.steel, [0, h - top * 0.23, 0], [0, h, 0], w * 0.46, 0.05, '#ffffff', 12)
}

function still({ k, s, h, w, d, zone, accent }: Piece, smoke: boolean) {
  const { box, pipe } = k,
    r = Math.min(w, d) * 0.48,
    n = smoke ? 4 : 2
  const core = zone === 3 ? s.cargo : s.steel
  box(s.chain, 0, 0.61, 0, w, 1.25, d)
  const top = smoke ? r * 0.58 : r
  pipe(core, [0, 0.9, 0], [0, h - 0.3, 0], r, top, zone === 3 ? '#567063' : '#8d6555', 12)
  for (let i = 0; i <= n; i++) {
    const y = 1.38 + ((h - 1.6) * i) / n,
      rad = r + ((top - r) * i) / n + 0.09
    pipe(s.chain, [0, y - 0.15, 0], [0, y + 0.16, 0], rad, rad, '#cfc4b4', 12)
  }
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      const x = r * 0.73 * a,
        z = r * 0.72 * b
      pipe(s.bronze, [x, 0.94, z], [(x * top) / r, h - 0.2, (z * top) / r], 0.17, 0.146, lip)
      pipe(s.lamp, [x, 1.55, z], [x, 2.1, z], 0.2, 0.2, accent)
    }
  pipe(s.coal, [0, h - 0.24, 0], [0, h, 0], top, top, '#ffffff', 12)
  pipe(s.lamp, [0, h, 0], [0, h + 0.04, 0], top * 0.84, top * 0.84, accent, 12)
  if (smoke)
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2,
        x = Math.sin(a) * top,
        z = Math.cos(a) * top
      pipe(s.steel, [x, h - 0.3, z], [x * 1.2, h + 0.93, z * 1.2], 0.23, 0.01)
    }
}
function engine({ k, s, w, h, d, zone, accent }: Piece, hot: boolean) {
  const { box, pipe } = k
  box(s.chain, 0, h * 0.5, 0, w, h, d, soot)
  const c = zone === 3 ? '#577967' : hot ? '#974f38' : '#968570'
  for (const side of [-1, 1]) {
    const z = d * side * 0.5
    box(s.cargo, 0, h * 0.5, z, w * 0.94, h * 0.84, 0.09, c)
    box(s.coal, 0, h * 0.53, z + side * 0.05, w * 0.77, h * 0.6, 0.08)
    box(s.lamp, 0, h * 0.52, z + side * 0.1, w * 0.62, h * (hot ? 0.35 : 0.16), 0.08, accent)
    for (let j = -4; j <= 4; j++)
      box(s.steel, j * w * 0.082, h * 0.53, z + side * 0.17, 0.17, h * 0.65, 0.16, '#98897a')
    for (const b of [-1, 1]) {
      const x = side * w * 0.46
      pipe(s.bronze, [x, 0, d * 0.42 * b], [x, h, d * 0.42 * b], 0.23, 0.23, lip)
    }
    for (let i = 0; i < 4; i++)
      box(s.steel, w * 0.496 * side, h * (0.26 + i * 0.17), 0, 0.19, h * 0.095, d * 0.71)
  }
  box(s.steel, 0, h - 0.32, 0, w + 0.09, 0.66, d + 0.12)
  if (hot)
    for (let i = -1; i <= 1; i++)
      pipe(
        s.chain,
        [i * w * 0.29, h, 0],
        [i * w * 0.29, h + 1.6 - Math.abs(i) * 0.54, 0],
        0.57,
        0.45,
      )
}
function trailer({ k, s, w, h, d, zone, accent }: Piece) {
  const { box, pipe } = k,
    tint = ['#c67754', '#b95839', '#84adc1', '#6a8a73', '#a65153'][zone]
  function axleGround(side: number) {
    const [x, y, z] = k.project([side * (w * 0.5 - 0.25), 0, 0])
    return altitude(x, z) - y
  }
  const deck = 1.78 + Math.max(axleGround(-1), axleGround(1)),
    rise = h - deck,
    mid = deck + rise * 0.5
  box(s.chain, 0, (deck + 0.47) * 0.5, 0, w - 1.08, deck - 0.47, d - 0.54, soot)
  box(s.cargo, 0, mid, 0, w - 0.32, rise - 0.18, d - 0.34, tint)
  for (const y of [deck, h - 0.12]) box(s.steel, 0, y, 0, w, 0.24, d, '#9b8981')
  for (const a of [-1, 1]) {
    const x = a * w * 0.5,
      end = a * d * 0.5,
      ground = axleGround(a),
      axle = ground + 0.77
    box(
      s.chain,
      x - a * 0.29,
      (deck + ground + 0.28) * 0.5,
      0,
      0.48,
      deck - ground - 0.28,
      d * 0.37,
    )
    box(s.steel, x - a * 0.06, ground + 0.48, 0, 0.12, 0.19, d * 0.39, iron)
    box(s.coal, x - a * 0.13, mid, 0, 0.1, rise * 0.52, d * 0.36)
    box(s.grate, x - a * 0.07, mid, 0, 0.07, rise * 0.44, d * 0.34, '#9d9688')
    box(s.lamp, x - a * 0.04, mid + rise * 0.24, 0, 0.08, 0.08, d * 0.33, accent)
    box(s.chain, 0, mid, end - a * 0.11, 0.14, rise, 0.18)
    box(s.steel, 0, 1.15, end - a * 0.26, w - 0.25, 0.37, 0.45)
    for (const b of [-1, 1]) {
      const z = d * 0.342 * b
      for (let i = 0; i < 4; i++)
        box(
          s.steel,
          x - a * 0.11,
          mid,
          z + b * (i - 1.5) * 0.09 * d,
          0.21,
          rise - 0.12,
          0.14,
          '#968881',
        )
      box(s.steel, x - a * 0.33, ground + 1.69, z, 0.65, 0.16, 3.54, iron)
      for (const off of [-0.85, 0.85]) {
        const wheel = (
          m: typeof s.coal,
          start: number,
          stop: number,
          r: number,
          top: number,
          tint: string,
          n = 12,
        ) => pipe(m, [x - a * start, axle, z + off], [x - a * stop, axle, z + off], r, top, tint, n)
        wheel(s.coal, 0.69, 0.095, 0.825, 0.8, '#ffffff')
        wheel(s.steel, 0.12, 0.055, 0.55, 0.49, iron)
        wheel(s.chain, 0.065, 0.037, 0.39, 0.35, soot, 10)
        wheel(s.bronze, 0.04, 0.004, 0.22, 0.16, lip, 6)
      }
      box(s.chain, b * w * 0.26, mid, end - a * 0.16, w * 0.43, rise - 0.46, 0.14)
      box(s.cargo, b * w * 0.26, mid, end - a * 0.094, w * 0.39, rise - 0.64, 0.12, tint)
      box(s.steel, b * 0.61, mid, end - a * 0.064, 0.125, rise - 0.32, 0.12, iron)
      box(s.bronze, b * 0.91, mid - 0.42, end - a * 0.065, 0.81, 0.14, 0.13, lip)
      box(s.lamp, b * w * 0.41, 1.16, end - a * 0.04, 0.52, 0.15, 0.08, accent)
    }
  }
}

function crags({ k, s, w, h, d, zone, roll, accent }: Piece) {
  const basalt = zone === 2 ? s.pale : s.rock
  const color = ['#a27868', '#aa755e', '#a6cbdb', '#748f79', '#b38b82'][zone]
  const edge = ['#b08c72', '#d19672', '#d3eefb', '#91a385', '#e0c3a9'][zone]
  const tilt = roll() > 0.5 ? 1 : -1
  const needle = zone === 2 || zone === 4
  const count = needle ? 7 : 5
  for (let i = 0; i < count; i++) {
    const a = ((i - 1) * Math.PI * 2) / (count - 1) + 0.15 * roll()
    const x = i ? 0.31 * Math.sin(a) : 0,
      z = i ? 0.31 * Math.cos(a) : 0
    const top = i ? h * (0.24 + roll() * (needle ? 0.69 : 0.51)) : h
    const rx = i ? Math.min(0.5 - Math.abs(x), 0.22 + roll() * 0.1) : 0.45
    const rz = i ? Math.min(0.5 - Math.abs(z), 0.23 + roll() * 0.12) : 0.46
    const lean = tilt * (0.19 + roll() * 0.37),
      cut = 0.27 + roll() * 0.5
    const outline = [
      [-cut, 1],
      [0.63, 0.93],
      [1, -0.28],
      [cut, -1],
      [-0.81, -0.77],
      [-1, 0.32],
    ]
    const slope = (0.07 + roll() * 0.17) * tilt
    function shelf(y: number, size: number, shift: number, skew: number): Vec[] {
      return outline.map(([u, v]) => [
        w * (x + rx * (u * size + shift * lean)),
        y + skew * top * (u * slope - Math.abs(slope)),
        d * (z + rz * v * size),
      ])
    }
    const foot = shelf(-0.32, 1, 0, 0)
    const waist = shelf(top * (0.39 + roll() * 0.17), 0.84, 0.18, 0.53)
    const shoulder = shelf(top * (needle ? 0.69 : 0.86), 0.68, 0.47, 0.74)
    const peak = shelf(top, needle ? 0.045 + roll() * 0.13 : 0.31 + roll() * 0.24, 0.8, 1)
    function course(lower: Vec[], upper: Vec[], tint: string, shade: number) {
      for (let j = 0; j < 6; j++) {
        const n = (j + 1) % 6,
          b = lower[j],
          c = lower[n]
        const u = Math.hypot(b[0] - c[0], b[2] - c[2]) / 2.7
        k.quad(basalt, b, c, upper[n], upper[j], tint, u, (upper[j][1] - b[1]) / 2.7, shade)
      }
    }
    course(foot, waist, color, 0.44)
    course(waist, shoulder, color, 0.91)
    course(shoulder, peak, edge, 0.76)
    for (const j of [0, 3])
      k.quad(basalt, peak[j], peak[j + 1], peak[j + 2], peak[(j + 3) % 6], edge, rx, rz)
    if (i % 3 === 1) {
      const j = z > 0 ? 0 : 3,
        n = (j + 1) % 6
      k.pipe(s.lamp, waist[j], waist[n], 0.012, 0.045, accent, 5)
      k.pipe(s.lamp, waist[n], shoulder[n], 0.045, 0.007, accent, 5)
    }
  }
}
export function antlers({ k, s, w, d, h, roll, accent }: Piece) {
  const { pipe, project } = k,
    r = Math.min(w, d) * 0.5,
    bone = '#d6b79c'
  const twist = roll() * Math.PI * 2
  const point = (angle: number, span: number, y: number): Vec => [
    Math.cos(angle) * span,
    y,
    Math.sin(angle) * span,
  ]
  const clearance = Math.max(
    ...[-1, 1].flatMap((a) =>
      [-1, 1].map((b) => {
        const [x, y, z] = project([a * w, 0, b * d])
        return altitude(x, z) - y + 3.45
      }),
    ),
  )
  const fork = Math.max(h * 0.42, Math.min(h * 0.78, clearance + 0.24 * r))
  const knee = point(twist, 0.11 * r, fork * 0.58),
    crown = point(twist + 2, 0.2 * r, fork)
  pipe(s.rock, [0, -0.45, 0], knee, r * 0.89, r * 0.57, '#876451', 8)
  pipe(s.rock, knee, crown, r * 0.6, r * 0.39, bone, 8)
  for (let i = 0; i < 6; i++) {
    const a = twist + (i * Math.PI) / 3
    const root = point(a, 0.87 * r, -0.27)
    pipe(s.rock, root, knee, 0.125 * r, 0.35 * r, '#a8836a', 5)
  }
  const tip = point(twist + 1, 0.49 * r, h)
  pipe(s.rock, crown, tip, r * 0.42, 0.023, bone, 7)
  const limbs = h > 11 ? 6 : 4
  for (let i = 0; i < limbs; i++) {
    const t = i / limbs,
      angle = twist + i * 2.4 + roll() * 0.42
    const base: Vec = [
      crown[0] + (tip[0] - crown[0]) * t,
      fork + (h - fork) * t,
      crown[2] + (tip[2] - crown[2]) * t,
    ]
    const span = Math.min(w * 0.93, (h - fork) * (0.48 + roll() * 0.36)) * (1 - 0.5 * t)
    const width = Math.min(r * 0.23, span * 0.28) * (1 - 0.54 * t)
    const lift = h - base[1],
      elbow = point(angle, span, base[1] + lift * (0.17 + roll() * 0.19))
    const tine = point(angle + 0.19, span * 1.25, elbow[1] + lift * (0.29 + roll() * 0.28))
    pipe(s.rock, base, elbow, width, width * 0.74, '#b28b76', 6)
    pipe(s.rock, elbow, tine, width * 0.83, 0.016, bone, 6)
    pipe(
      s.rock,
      elbow,
      point(angle - 0.38, span * 1.47, elbow[1] + lift * 0.17),
      width * 0.56,
      0.012,
      '#ead1b4',
      5,
    )
    if (i < 2 && elbow[1] > clearance + 1) {
      const [x, y, z] = elbow,
        low = Math.max(clearance + 0.43, y - 2.2)
      pipe(s.chain, elbow, [x, low, z], 0.05, 0.05, iron, 5)
      pipe(s.bronze, [x, low + 0.09, z], [x, low - 0.04, z], 0.1, 0.24, lip, 6)
      pipe(s.lamp, [x, low - 0.04, z], [x, low - 0.42, z], 0.17, 0.015, accent, 6)
    }
  }
}
function foundation({ k, s, w, d, h, accent }: Piece) {
  const { box, pipe } = k
  box(s.rock, 0, h * 0.5, 0, w, h, d, '#725b54')
  for (const y of [0.37, h * 0.78, h - 0.15]) box(s.steel, 0, y, 0, w + 0.12, 0.32, d + 0.12)
  for (const a of [-1, 1]) {
    const z = a * d * 0.5
    for (let i = -5; i <= 5; i++) {
      const x = (w * i) / 11
      box(s.grate, x, h * 0.45, z, w / 12, h * 0.58, 0.22)
      box(s.lamp, x, h * 0.7, z, w / 13, 0.12, 0.28, accent)
      pipe(s.chain, [x - 1, 0.54, z], [x + 1, h * 0.69, z], 0.18)
    }
    for (const b of [-1, 1])
      pipe(
        s.bronze,
        [a * w * 0.49, 0, b * d * 0.47],
        [a * w * 0.49, h + 0.25, b * d * 0.47],
        0.69,
        0.55,
      )
  }
}
function backstop(k: Ironworks, s: Finishes) {
  for (let zone = 1; zone <= 4; zone++)
    for (let cross = -extent; cross < extent; cross += 8) {
      const angle = faceOf(zone),
        out = extent + 0.55
      const x = (cross + 4) * Math.cos(angle) - out * Math.sin(angle)
      const z = -out * Math.cos(angle) - (cross + 4) * Math.sin(angle)
      const y = altitude(x, z)
      k.at(x, y, z, angle)
      k.box(s.steel, 0, 0.62, 0, 8.05, 4.2, 1.05, '#645956')
      k.box(s.chain, 0, 2.69, 0, 8.1, 0.38, 1.36)
      for (let i = -3; i <= 3; i += 2) {
        k.pipe(s.steel, [i, 2.8, 0], [i, 3.8 + Math.sin(i) * 0.45, -0.26], 0.24, 0.006)
      }
      if (cross % 16 === 0) k.box(s.lamp, 0, 2.2, 0.54, 4, 0.09, 0.13, zoneLight(zone))
    }
}

function decorate(k: Ironworks, s: Finishes, b: Solid, roll: () => number) {
  const { kind, zone, h } = b
  if (['door', 'rail'].includes(kind)) return
  if (kind === 'panel' || kind === 'pier') {
    k.at(b.x, b.y, b.z)
    outerWall(k, s, b)
    return
  }
  const turn = b.face ? faceOf(b.face) : 0
  const [w, d] = b.face && b.face % 2 === 0 ? [b.d, b.w] : [b.w, b.d]
  k.at(b.x, b.y, b.z, turn)
  const p = { k, s, w, d, h, zone, accent: zoneLight(zone), roll }
  switch (kind) {
    case 'crate':
      return flightCase(p)
    case 'amp':
      return cabinets(p)
    case 'pylon':
      return girder(p)
    case 'generator':
    case 'furnace':
      return engine(p, kind === 'furnace')
    case 'trailer':
      return trailer(p)
    case 'outcrop':
      return crags(p)
    case 'stump':
      return antlers(p)
    case 'foundation':
      return foundation(p)
    case 'stack':
    case 'tank':
      return still(p, kind === 'stack')
  }
}

export function fittings(k: Ironworks, s: Finishes) {
  const roll = stream(5357)
  for (const b of solids) decorate(k, s, b, roll)
  backstop(k, s)
}
