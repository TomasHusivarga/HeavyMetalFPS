import type { Ironworks, Vec } from './castings'
import type { Finishes } from './forges'
import { districts } from './land.ts'
import type { House } from './venues'

function fan(k: Ironworks, s: Finishes, x: number, y: number, z: number) {
  const { pipe } = k
  pipe(s.bronze, [x, y, z - 0.3], [x, y, z], 1.48, 1.4, '#ffe4be', 12)
  pipe(s.coal, [x, y, z], [x, y, z + 0.04], 1.25, 1.25, '#ffffff', 12)
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3
    const tip: Vec = [x + 0.92 * Math.cos(a), y + 0.92 * Math.sin(a), z + 0.13]
    pipe(s.steel, [x, y, z + 0.13], tip, 0.09, 0.32, '#ffdcc8', 4)
  }
  pipe(s.bronze, [x, y, z + 0.05], [x, y, z + 0.42], 0.43, 0.32, '#ffffff', 6)
}

function foundry(k: Ironworks, s: Finishes, far: boolean, x: number, front: number) {
  const { box, pipe } = k
  const lamp = districts[1].accent
  const z = front - 1.65
  if (far) {
    box(s.steel, 0, 5.09, front + 0.63, 12.35, 0.59, 1.73, '#cb7452')
    for (const a of [-x, x]) {
      box(s.chain, a, 3.92, front + 0.13, 4.93, 6.36, 0.38, '#68332a')
      for (let i = -2; i <= 2; i++) {
        const height = 4.74 - Math.abs(i) * 0.91
        box(s.lamp, a + i * 0.86, 1.58 + height / 2, front + 0.34, 0.38, height, 0.08, lamp)
      }
      for (const y of [2.4, 3.87, 5.34])
        box(s.steel, a, y, front + 0.41, 5.06, 0.29, 0.18, '#c57253')
    }
    for (let i = 0; i < 3; i++) {
      const a = x - i * 2.25
      const top = 14.8 - i * 1.25
      pipe(s.steel, [a, 8, z], [a, top, z], 1.08, 0.72, '#e99a7c')
      pipe(s.bronze, [a, top - 0.8, z], [a, top - 0.45, z], 0.88)
      pipe(s.chain, [a, top - 0.4, z], [a, top + 0.24, z], 0.95)
      pipe(s.coal, [a, top + 0.24, z], [a, top + 0.27, z], 0.75)
    }
    return 'SLAG KILN'
  }
  for (const y of [4.94, 5.28]) {
    const reach = y < 5 ? 0.74 : 1.28
    box(s.chain, 0, y, front + reach / 2, 11.84, 0.26, reach)
  }
  for (const a of [-x, x]) {
    box(s.steel, a, 6.35, front - 0.95, 4.03, 10.37, 2.49, '#c2856d')
    box(s.chain, a, 11.57, front - 0.95, 4.2, 0.34, 2.81)
    fan(k, s, a, 9.82, front + 0.47)
    fan(k, s, a, 5.97, front + 0.48)
    for (const y of [1.79, 2.44, 3.09, 3.74]) {
      box(s.chain, a, y, front + 0.35, 3.39, 0.47, 0.29)
      box(s.lamp, a, y - 0.19, front + 0.43, 2.88, 0.12, 0.16, lamp)
    }
  }
  return 'BLAST AIR'
}

function receiver(k: Ironworks, s: Finishes, x: number, z: number) {
  const { box, pipe } = k
  const yaw = 0.31,
    tilt = 0.25
  const a = Math.sin(yaw),
    b = Math.cos(yaw),
    c = Math.sin(tilt),
    d = Math.cos(tilt)
  function dish(depth: number, angle = 0, radius = 0): Vec {
    const side = Math.cos(angle) * radius,
      rise = Math.sin(angle) * radius
    const ahead = d * depth - c * rise
    return [x + b * side - a * ahead, 12.85 + d * rise + c * depth, z + a * side + b * ahead]
  }
  const hub = dish(0),
    bowl = dish(0.35),
    rim = dish(1.13),
    feed = dish(3)
  box(s.chain, x, 10.1, z - 0.45, 1.24, 5.38, 1.08)
  pipe(s.bronze, dish(-0.9), dish(0.11), 0.65, 0.75)
  pipe(s.steel, hub, bowl, 0.68, 1.94, '#caddef', 16, false)
  pipe(s.steel, bowl, rim, 1.94, 3.05, '#caddef', 16, false)
  let last = dish(1.13, 0, 3.05)
  for (let i = 1; i <= 16; i++) {
    const angle = (i * Math.PI) / 8
    const prior = angle - Math.PI / 8
    const p = dish(1.13, angle, 3.05)
    const inner = dish(0.35, prior, 1.94)
    const outer = dish(0.35, angle, 1.94)
    const tint = i % 2 ? '#c1d9e7' : '#9db9ca'
    k.quad(s.pale, inner, last, p, outer, tint, 0.4, 0.5)
    k.quad(s.pale, dish(0, prior, 0.68), inner, outer, dish(0, angle, 0.68), tint, 0.4, 0.5)
    pipe(s.bronze, last, p, 0.095, 0.095, '#c6e7ff', 5, false)
    if (i % 4 === 2) pipe(s.chain, p, feed, 0.071, 0.061, '#c7ccd9', 5, false)
    last = p
  }
  pipe(s.bronze, hub, feed, 0.18)
  pipe(s.chain, dish(2.64), dish(3.21), 0.45, 0.38)
  pipe(s.lamp, dish(3.21), dish(3.31), 0.27, 0.27, districts[2].accent)
}

function station(k: Ironworks, s: Finishes, far: boolean, x: number, front: number) {
  const { box, pipe } = k
  const lamp = districts[2].accent
  const z = front - 1.56
  if (far) {
    for (const side of [-1, 1]) {
      const a = side * (x - 0.4)
      box(s.steel, a, 3.82, front + 0.17, 1.27, 7.61, 0.42, '#93b7c9')
      for (let i = -2; i <= 2; i++) {
        const span = 5.4 - 1.45 * Math.abs(i)
        const y = 4 + i * 1.35
        box(s.pale, a, y, front + 0.37, span, 0.45, 0.24)
        box(s.lamp, a, y, front + 0.49, span - 0.31, 0.13, 0.08, lamp)
      }
      pipe(s.pale, [side * 6.8, 5.23, front + 0.36], [side * 3.9, 7.8, front + 0.36], 0.54, 0.23)
    }
    box(s.pale, 0, 7.69, front + 0.5, 9.62, 0.36, 1.67)
    box(s.lamp, 0, 7.64, front + 1.34, 9.28, 0.09, 0.05, lamp)
    receiver(k, s, x - 1.28, z - 0.38)
    return 'UPLINK'
  }
  for (const y of [7.85, 8.52])
    k.cable(s.coal, [-x, y, front + 0.43], [x, y, front + 0.43], 0.57, 0.11, '#ffffff', 6)
  for (const a of [-x, x]) {
    box(s.steel, a, 8.19, front + 0.13, 0.46, 1.36, 0.57)
    for (const y of [7.85, 8.52]) {
      pipe(s.bronze, [a, y, front + 0.23], [a, y, front + 0.65], 0.25, 0.2, '#c7c1af', 6)
    }
    box(s.steel, a, 2.7, front + 0.12, 1.08, 4.83, 0.39, '#aacbe7')
    for (const y of [1.1, 2.04, 2.98, 3.92]) {
      box(s.pale, a, y, front + 0.22, 2.38, 0.48, 0.47)
      box(s.lamp, a, y, front + 0.45, 0.69, 0.24, 0.12, lamp)
    }
    const anchor = Math.sign(a) * 4.27
    k.cable(s.coal, [a, 6.21, front + 0.53], [anchor, 6.84, front + 0.48], 1.42, 0.16, '#ffffff', 6)
    box(s.bronze, anchor, 6.84, front + 0.25, 0.64, 1.18, 0.73)
    box(s.chain, a, 10.02, z, 0.72, 4.48, 0.92)
    for (const y of [10.74, 11.92]) {
      box(s.pale, a, y, z, 1.42, 0.31, 1.3)
      pipe(s.bronze, [a, y + 0.21, z], [a, y + 0.21, z + 2.15], 0.24)
    }
    const spool = z + 1.86
    pipe(s.bronze, [a, 6.21, spool - 0.5], [a, 6.21, spool], 1.43)
    pipe(s.coal, [a, 6.21, spool], [a, 6.21, spool + 0.07], 1.18)
    pipe(s.steel, [a, 6.21, spool + 0.07], [a, 6.21, spool + 0.32], 0.54)
  }
  for (const y of [10.95, 12.13]) k.cable(s.coal, [-x, y, z + 2.09], [x, y, z + 2.09], 1.57, 0.13)
  return 'WIRE SHOP'
}

function waterworks(k: Ironworks, s: Finishes, far: boolean, x: number, front: number) {
  const { box, pipe } = k
  const lamp = districts[3].accent
  const z = front - 2.26
  if (far) {
    box(s.cargo, 0, 7.72, front + 0.63, 13.42, 0.49, 2.1, '#819e86')
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const a = side * (6.98 + i * 1.77)
        const h = 2.3 + i * 1.1
        pipe(
          s.steel,
          [a, 0.56, front - 0.28],
          [a, 7.25, front - 0.28],
          0.76,
          0.76,
          '#8fcbbb',
          8,
          false,
        )
        box(s.chain, a, 3.84, front + 0.42, 0.59, 5.52, 0.15)
        box(s.lamp, a, 1.28 + h / 2, front + 0.49, 0.22, h, 0.08, lamp)
      }
      for (const y of [0.78, 6.92]) box(s.bronze, side * 8.75, y, front + 0.24, 5.49, 0.51, 0.59)
    }
    for (const a of [x, x - 3.75]) {
      pipe(s.cargo, [a, 8, z], [a, 13.27, z], 1.75, 1.75, '#9dbaa3')
      pipe(s.steel, [a, 13.27, z], [a, 14.14, z], 1.75, 0.48)
      for (const y of [10.73, 12.76]) pipe(s.bronze, [a, y, z], [a, y + 0.31, z], 1.84)
    }
    return 'FILTER BED'
  }
  pipe(s.cargo, [-5.47, 5.12, front + 0.37], [5.47, 5.12, front + 0.37], 0.39, 0.39, '#89bf9b')
  for (const a of [-1, 1]) {
    const end = a * x
    const bend = a * 5.47
    pipe(s.bronze, [bend, 4.78, front + 0.37], [bend, 6.41, front + 0.37], 0.48)
    pipe(s.steel, [end, 6.04, front + 0.37], [bend, 6.04, front + 0.37], 0.37, 0.37, '#8fcbbb')
    pipe(s.cargo, [end, 0.13, front - 0.53], [end, 6.29, front - 0.53], 1, 1, '#91c4bf')
    for (const y of [1.32, 3.22])
      pipe(s.bronze, [end, y, front - 0.53], [end, y + 0.36, front - 0.53], 1.06)
    pipe(s.chain, [end, 5.59, front], [end, 5.59, front + 0.51], 1.53, 1.43, '#ffffff', 12)
    pipe(s.lamp, [end, 5.59, front + 0.5], [end, 5.59, front + 0.54], 1.22, 1.22, lamp, 12)
    pipe(s.steel, [end, 5.59, front + 0.53], [end, 5.59, front + 0.68], 0.82)
    pipe(s.bronze, [end - 0.65, 5.13, front + 0.71], [end + 0.8, 6.22, front + 0.71], 0.15)
    const inner = a * (x - 3.6)
    const y = 12.4
    for (const joint of [end, inner]) {
      pipe(s.cargo, [joint, 8, z], [joint, y, z], 0.91, 0.91, '#8ebca0')
      pipe(s.bronze, [joint, y - 0.92, z], [joint, y - 0.49, z], 1.06)
      pipe(s.chain, [joint, y - 0.5, z], [joint, y + 0.89, z], 1.04)
    }
    pipe(s.cargo, [end, y, z], [inner, y, z], 0.91, 0.91, '#8ebca0', 8, false)
  }
  return 'SIPHON'
}

function orchard(k: Ironworks, s: Finishes, far: boolean, x: number, front: number) {
  const { box, pipe } = k
  const lamp = districts[4].accent
  const z = front - 1.96
  if (far) {
    for (const side of [-1, 1]) {
      box(s.chain, side * 8.65, 4.11, front + 0.13, 5.83, 6.29, 0.36, '#66394c')
      box(s.lamp, side * 8.65, 4.24, front + 0.31, 5.34, 0.46, 0.09, lamp)
      for (let i = 0; i < 4; i++) {
        const a = side * (6.56 + i * 1.37)
        pipe(
          s.pale,
          [a, 7.06, front - 0.08],
          [a - side * 0.49, 3.56 + i * 0.38, front + 0.44],
          0.63,
          0.03,
          '#ffe2b7',
          6,
          false,
        )
        pipe(
          s.pale,
          [a, 1.01, front - 0.09],
          [a + side * 0.56, 2.89 + i * 0.41, front + 0.46],
          0.6,
          0.04,
          '#eab9a4',
          6,
          false,
        )
      }
      for (const y of [1.02, 7.03]) box(s.bronze, side * 8.65, y, front + 0.24, 5.97, 0.65, 0.57)
      for (let i = 0; i < 4; i++) {
        const tooth = side * (0.63 + i * 1.16)
        pipe(
          s.pale,
          [tooth, 5.22, front + 0.21],
          [tooth - side * 0.29, 5.17 - i * 0.13, front + 0.99],
          0.37,
          0.04,
          '#ffdcaf',
          5,
        )
      }
    }
    box(s.chain, x - 2.4, 10.1, z, 7.12, 4.26, 2.87)
    box(s.bronze, x - 2.4, 12.15, z, 7.45, 0.34, 3.15)
    for (let i = 0; i < 5; i++) {
      const a = x + 0.4 - i * 1.4
      pipe(s.pale, [a, 12.26, z], [a + 1, 15.92 - i * 0.54, z], 0.65, 0.03, '#ffeac2', 6)
      box(s.steel, a, 11.12, z + 1.51, 0.78, 1.76, 0.26)
    }
    return 'TOOTH MILL'
  }
  for (const a of [-x, x]) {
    box(s.steel, a, 3.92, front + 0.13, 3.77, 6.83, 0.29, '#8f4645')
    for (const side of [-1, 1]) {
      pipe(
        s.bronze,
        [a + side * 1.71, 0.82, front + 0.32],
        [a - side * 1.71, 7.16, front + 0.32],
        0.21,
        0.21,
        '#ffdbc0',
        5,
        false,
      )
    }
    pipe(s.chain, [a, 4, front + 0.22], [a, 4, front + 0.44], 1.23)
    pipe(s.lamp, [a, 4, front + 0.43], [a, 4, front + 0.48], 0.91, 0.91, lamp)
    pipe(s.bronze, [a, 4, front + 0.47], [a, 4, front + 0.54], 0.69, 0.69, '#ffe6d2', 6)
    box(s.chain, a, 10.76, z, 0.85, 5.84, 1.06)
    pipe(s.bronze, [a, 10.08, z], [a * 0.62, 13.64, z], 0.29, 0.29, '#ffdcc8', 5)
  }
  box(s.chain, 0, 5.17, front + 0.53, 2 * x + 3.8, 0.72, 1.67)
  for (let i = -7; i <= 7; i++)
    pipe(
      s.bronze,
      [i * 1.21 - 0.21, 4.89, front + 1.37],
      [i * 1.21 + 0.21, 5.46, front + 1.37],
      0.13,
      0.13,
      '#ffdb99',
      4,
      false,
    )
  box(s.steel, 0, 13.74, z, 2 * x + 2, 0.81, 1.31)
  box(s.bronze, 0, 14.19, z, 2 * x + 2.3, 0.18, 1.55)
  const trolley = -x * 0.63
  box(s.chain, trolley, 13.69, z + 1.26, 2.5, 1.31, 3.42)
  const nose = front + 0.82
  for (const a of [-1, 1])
    pipe(s.coal, [trolley + a * 0.63, 13.45, nose], [trolley, 10.3, nose], 0.12)
  pipe(s.bronze, [trolley, 10.34, nose - 0.31], [trolley, 10.34, nose + 0.28], 0.69)
  pipe(s.pale, [trolley, 10, nose], [trolley + 0.68, 8.91, nose], 0.36, 0.24, '#ffeac2')
  pipe(s.pale, [trolley + 0.58, 8.92, nose], [trolley + 1.49, 9.83, nose], 0.26, 0.02, '#ffeac2')
  return 'RIG LOFT'
}

export function annex(k: Ironworks, s: Finishes, b: House, width: number, front: number) {
  const far = Math.max(Math.abs(b.x), Math.abs(b.z)) > 112
  const x = width / 2 - 2.75
  const workplace = [foundry, station, waterworks, orchard][b.zone - 1]
  return workplace(k, s, far, x, front)
}
