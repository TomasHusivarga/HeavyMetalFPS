import type { Ironworks, Vec } from './castings'
import type { Finishes } from './forges'

function hotPress(k: Ironworks, s: Finishes, x: number, z: number) {
  const { box, pipe } = k
  const hand = Math.sign(x)
  const heat = '#e74416'
  const spindle: Vec = [x, 7.38, z + 0.72]
  pipe(s.bronze, spindle, [x, 7.38, z + 0.99], 2.93, 2.76, '#ffb486', 24)
  pipe(s.coal, spindle, [x, 7.38, z + 1.04], 2.68, 2.64, '#ffffff', 24)
  pipe(s.chain, spindle, [x, 7.38, z + 1.08], 1.91, 1.83, '#846457', 24)
  pipe(s.bronze, spindle, [x, 7.38, z + 1.13], 0.92, 0.85, '#fc8053', 16)
  pipe(s.steel, spindle, [x, 7.38, z + 1.29], 0.31, 0.25)
  const bearing: Vec = [x + hand * 2.34, 9.63, z + 1.23]
  const elbow: Vec = [x + hand * 2.15, 7.98, z + 1.23]
  const head: Vec = [x + hand * 1.19, 6.37, z + 1.23]
  pipe(s.chain, [bearing[0], bearing[1], z + 0.71], bearing, 0.54, 0.45)
  pipe(s.bronze, bearing, elbow, 0.24, 0.16)
  pipe(s.steel, elbow, head, 0.16, 0.14)
  box(s.bronze, head[0], head[1], head[2], 0.71, 0.54, 0.38)
  box(s.lamp, head[0], head[1] - 0.29, head[2], 0.48, 0.09, 0.31, heat)

  box(s.coal, x, 2.26, z + 0.65, 5.34, 2.5, 0.29)
  for (const edge of [-1, 1]) {
    const rod = x + edge * 2.37
    pipe(s.bronze, [rod, 0.82, z + 0.68], [rod, 3.64, z + 0.68], 0.22, 0.22)
    box(s.steel, x, 2.22 + edge * 1.23, z + 0.71, 5.66, 0.37, 0.35)
  }
  for (let i = 0; i < 4; i++) {
    const y = 1.52 + i * 0.45
    box(s.bronze, x, y, z + 0.79, 3.98, 0.28, 0.18, '#fd975c')
    box(s.lamp, x, y + 0.15, z + 0.827, 3.56, 0.072, 0.065, heat)
  }
}

function transmitter(k: Ironworks, s: Finishes, x: number, z: number) {
  const { box, pipe } = k
  const cold = '#51bedf'
  for (let i = -1; i <= 1; i++) {
    const core = x + i * 2.06
    const tip = 10.77 - Math.abs(i) * 2.17
    pipe(s.pale, [core, 3.96, z + 0.87], [core, tip, z + 0.87], 0.33, 0.16)
    pipe(s.steel, [core, tip - 0.72, z + 0.94], [core, tip - 0.39, z + 0.94], 0.48, 0.45)
    pipe(s.lamp, [core, tip - 0.4, z + 0.94], [core, tip - 0.27, z + 0.94], 0.36, 0.29, cold)
    for (let j = 0; j < 5; j++) {
      const y = tip - 1.05 - j * 0.61
      const span = 0.83 - Math.abs(j - 2) * 0.14
      box(s.pale, core, y, z + 0.93, span * 2, 0.17, 0.68, '#caf4ff')
      box(s.steel, core, y - 0.14, z + 0.87, span * 1.61, 0.15, 0.51)
    }
    box(s.chain, core, 2.18, z + 0.62, 1.37, 3.2, 0.35)
    box(s.pale, core, 2.32, z + 0.78, 0.85, 2.63, 0.13)
    box(s.coal, core, 2.32, z + 0.84, 0.56, 2.48, 0.063)
    box(s.lamp, core, 2.32, z + 0.87, 0.13, 2.22, 0.043, cold)
    for (const y of [1.32, 3.31]) box(s.bronze, core, y, z + 0.84, 1.19, 0.22, 0.13)
  }
  for (const side of [-1, 1])
    k.cable(s.chain, [x, 9.62, z + 0.95], [x + side * 2.06, 8.04, z + 0.95], 1.26, 0.083)
}

function pump(k: Ironworks, s: Finishes, x: number, z: number) {
  const { box, pipe } = k
  const hand = Math.sign(x)
  const shaft = x - hand * 0.83
  const piston = x + hand * 2.19
  const hub: Vec = [shaft, 7.93, z + 1]
  const pin: Vec = [shaft + hand * 0.82, 8.78, z + 1.39]
  k.ring(s.bronze, shaft, hub[1], hub[2], 1.89, 0.22, '#c6bf82', 18)
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3
    const rim: Vec = [shaft + 1.89 * Math.cos(a), hub[1] + 1.89 * Math.sin(a), hub[2]]
    pipe(s.cargo, hub, rim, 0.24, 0.16, '#a3c8a9', 6, false)
  }
  pipe(s.chain, [shaft, hub[1], z + 0.69], [shaft, hub[1], z + 1.25], 0.72, 0.61)
  pipe(s.bronze, [shaft, hub[1], z + 1.23], pin, 0.39, 0.23)
  pipe(s.steel, pin, [piston, 6.33, z + 1.14], 0.17)
  pipe(s.bronze, [piston, 5.55, z + 1.14], [piston, 6.5, z + 1.14], 0.29)
  pipe(s.cargo, [piston, 4, z + 0.85], [piston, 5.88, z + 0.85], 0.81, 0.7, '#90c6a9')
  for (const y of [4.23, 5.61]) box(s.chain, piston, y, z + 0.96, 1.71, 0.29, 1.46)
  box(s.cargo, x, 2.24, z + 0.6, 6, 2.94, 0.34, '#8fc6b4')
  for (const i of [-1, 1]) {
    const dial = x + i * 1.32
    pipe(s.bronze, [dial, 2.36, z + 0.71], [dial, 2.36, z + 0.82], 1.06, 0.99, '#eedca9', 16)
    pipe(s.pale, [dial, 2.36, z + 0.81], [dial, 2.36, z + 0.84], 0.83, 0.83, '#ffecb6', 16)
    for (let j = -2; j <= 2; j++) {
      const tick: Vec = [
        dial + Math.sin(j * 0.72) * 0.67,
        2.36 + Math.cos(j * 0.72) * 0.67,
        z + 0.85,
      ]
      box(j === 2 ? s.lamp : s.coal, ...tick, 0.09, 0.14, 0.04, '#95db61')
    }
    pipe(
      s.coal,
      [dial, 2.36, z + 0.86],
      [dial + i * hand * 0.43, 2.81, z + 0.87],
      0.055,
      0.022,
      '#ffffff',
      5,
    )
  }
}

function ossuary(k: Ironworks, s: Finishes, x: number, z: number) {
  const { pipe, box } = k
  const hand = Math.sign(x)
  const ivory = '#ffdfac'
  for (let i = 0; i < 4; i++) {
    const root = x + hand * (i * 1.52 - 1.74)
    const joint: Vec = [root - hand * 0.67, 7.62 - i * 0.35, z + 1.06]
    const tip: Vec = [root - hand * 1.18, 4.12 + i * 0.29, z + 1.19]
    const socket: Vec = [root, 10.5 - i * 0.33, z + 0.9]
    box(s.bronze, root, socket[1], socket[2], 1.19, 0.77, 0.94)
    pipe(s.pale, socket, joint, 0.52, 0.32, ivory, 7)
    pipe(s.pale, joint, tip, 0.33, 0.022, ivory, 7)
    const jaw = root - hand * 0.66
    box(s.chain, jaw, 1.12, z + 0.64, 1.39, 1.28, 0.43)
    pipe(
      s.pale,
      [jaw, 1.71, z + 0.55],
      [jaw - hand * 0.5, 3.52 - i * 0.29, z + 0.86],
      0.36,
      0.021,
      ivory,
      6,
    )
    box(s.lamp, jaw, 1.38, z + 0.86, 0.63, 0.089, 0.065, '#c95477')
  }
  for (const side of [-1, 1]) {
    const hook = x + side * 2.63
    box(s.chain, hook, 8.8, z + 1.17, 0.54, 0.73, 1.15)
    const link = (u: number): Vec => [
      hook - side * 2.63 * u,
      8.76 - 3.11 * u - 1.48 * u * (1 - u),
      z + 1.56,
    ]
    let tail = link(0)
    for (const t of [0.19, 0.47, 0.8]) {
      k.ring(s.bronze, ...link(t), 0.25, 0.087, '#e5c595', 7)
      pipe(s.chain, tail, link(t - 0.05), 0.115, 0.115, '#ffffff', 6, false)
      tail = link(t + 0.05)
    }
    pipe(s.chain, tail, link(1), 0.115, 0.115, '#ffffff', 6, false)
  }
  k.ring(s.chain, x, 5.35, z + 1.61, 0.41, 0.14, '#fff1e0', 10)
  pipe(s.bronze, [x, 5.02, z + 1.53], [x, 4.23, z + 1.53], 0.24, 0.04)
}

export function headworks(k: Ironworks, s: Finishes, zone: number, vault: number): void {
  for (const x of [-6.7, 6.7]) {
    if (zone === 1) hotPress(k, s, x, vault)
    else if (zone === 2) transmitter(k, s, x, vault)
    else if (zone === 3) pump(k, s, x, vault)
    else if (zone === 4) ossuary(k, s, x, vault)
  }
}
