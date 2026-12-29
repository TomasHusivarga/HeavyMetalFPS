import type { Ironworks, Vec } from './castings'
import type { Finishes } from './forges'
import type { Solid } from './venues'

function furnace({ box, pipe }: Ironworks, s: Finishes, hand: number) {
  box(s.steel, 0, 6.35, 0, 3.64, 4.1, 3.16, '#bf7961')
  box(s.chain, 0, 8.44, 0, 3.98, 0.48, 3.82)
  for (const side of [-1, 1]) {
    const x = side * hand * 0.95
    const top = side > 0 ? 13 : 11.6
    pipe(s.steel, [x, 8.5, 0], [x, top - 0.43, 0], 0.94, 0.68, '#a58073', 10)
    pipe(s.bronze, [x, 8.67, 0], [x, 9.16, 0], 1, 0.98)
    pipe(s.lamp, [x, top - 0.8, 0], [x, top - 0.5, 0], 0.76, 0.76, '#ff6426', 10)
    pipe(s.chain, [x, top - 0.52, 0], [x, top, 0], 0.83, 0.94, '#584240')
    box(s.chain, 0, 6.46, side * 1.65, 2.8, 2.86, 0.27)
    for (let i = 0; i < 4; i++) {
      const y = 5.54 + i * 0.59
      box(s.lamp, 0, y, side * 1.79, 2.2 - i * 0.23, 0.16, 0.06, '#ff6426')
      box(s.steel, 0, y + 0.19, side * 1.83, 2.45 - i * 0.23, 0.19, 0.32, '#cc9276')
    }
  }
}

function insulator({ box, pipe }: Ironworks, s: Finishes) {
  box(s.steel, 0, 5.07, 0, 3.7, 1.4, 3.7, '#899cb4')
  pipe(s.chain, [0, 5.6, 0], [0, 12.57, 0], 1.24, 0.72)
  for (let i = 0; i < 5; i++) {
    const y = 5.86 + i * 1.21
    const r = 1.98 - i * 0.14
    pipe(s.pale, [0, y, 0], [0, y + 0.59, 0], r, r - 0.6, '#eef7ff', 12)
    pipe(s.steel, [0, y - 0.13, 0], [0, y + 0.01, 0], r - 0.05, r, '#8496b2', 12)
    pipe(s.lamp, [0, y + 0.57, 0], [0, y + 0.77, 0], r - 0.5, r - 0.5, '#68dfff', 10)
  }
  pipe(s.pale, [0, 11.46, 0], [0, 12.55, 0], 1.06, 0.81)
  pipe(s.bronze, [0, 12.45, 0], [0, 13, 0], 0.95, 0.92)
}

function pump({ box, pipe }: Ironworks, s: Finishes, hand: number) {
  box(s.steel, 0, 6.46, 0, 3.22, 4.25, 2.87, '#699487')
  box(s.chain, 0, 8.51, 0, 3.76, 0.52, 3.68)
  pipe(s.steel, [0, 10.37, -1.43], [0, 10.37, 1.43], 1.96, 1.96, '#87b59a', 14)
  box(s.bronze, 0, 12.56, 0, 1.03, 0.88, 1.34)
  for (const side of [-1, 1]) {
    const flange = (r: number, start: number, end: number, m: Finishes['steel'], tint?: string) =>
      pipe(m, [0, 10.37, start * side], [0, 10.37, end * side], r, r, tint, 12)
    flange(1.84, 1.41, 1.61, s.chain)
    flange(1.51, 1.59, 1.67, s.lamp, '#a2ee6f')
    flange(1.36, 1.66, 1.75, s.steel, '#657d74')
    const wrist: Vec = [hand * 0.69, 10.74, side * 1.83]
    pipe(s.bronze, [0, 4.24, side * 1.7], wrist, 0.22, 0.14, '#eac899', 6, false)
    pipe(s.steel, [wrist[0], wrist[1], side * 1.72], [wrist[0], wrist[1], side * 2], 0.4)
    box(s.chain, 0.13 * hand, 5.37, side * 1.51, 0.95, 1.93, 0.96)
    box(s.bronze, 0.13 * hand, 6.31, side * 1.5, 1.09, 0.21, 1)
  }
}

function reliquary({ box, pipe }: Ironworks, s: Finishes) {
  pipe(s.chain, [0, 4.26, 0], [0, 11.83, 0], 1.85, 0.85, '#854659', 8)
  for (let i = 0; i < 4; i++) {
    const y = 5.13 + i * 1.48
    const z = 1.7 - i * 0.18
    box(s.lamp, 0, y, 0, 0.27, 0.69, z * 2 + 0.24, '#f786ae')
    for (const side of [-1, 1]) {
      const joint: Vec = [1.57 * side, y + 0.67, 0]
      for (const face of [-1, 1])
        pipe(s.pale, joint, [0.26 * side, y - 0.12, face * z], 0.38, 0.16, '#ffce99', 6)
    }
  }
  for (const side of [-1, 1]) {
    const elbow: Vec = [side * 1.51, 11.42, 0]
    pipe(s.pale, [side * 0.49, 10.16, 0], elbow, 0.65, 0.4, '#ffd2ae', 7)
    pipe(s.pale, elbow, [side * 1.74, 12.99, 0], 0.42, 0.04, '#ffedd4', 7)
  }
  pipe(s.bronze, [0, 11.53, 0], [0, 11.96, 0], 0.91, 0.73)
}

export function gatepost(k: Ironworks, s: Finishes, b: Solid): void {
  const { box, pipe } = k
  const yaw = -(b.face - 1) * Math.PI * 0.5
  const hand = Math.sign(b.x * Math.cos(yaw) - b.z * Math.sin(yaw))
  k.at(b.x, b.y, b.z, yaw)
  const paint = ['', '#ba6347', '#abc6d9', '#779783', '#955568'][b.face]
  box(s.chain, 0, 0.65, 0, 4, 1.3, 4)
  box(s.steel, 0, 2.86, 0, 3.65, 3.2, 3.65, paint)
  box(s.bronze, 0, 1.34, 0, 3.98, 0.19, 3.98)
  box(s.chain, 0, 4.34, 0, 4, 0.44, 4)
  for (const side of [-1, 1]) {
    box(s.chain, side * 1.8, 2.79, 0, 0.35, 2.77, 3.92)
    box(s.steel, 0, 2.79, side * 1.86, 2.65, 1.86, 0.15, '#8a8081')
    for (const x of [-1.12, 1.12])
      for (const y of [2.09, 3.49])
        pipe(s.bronze, [x, y, side * 1.92], [x, y, side * 2], 0.11, 0.11, '#ebccaa', 6)
  }
  if (b.face === 1) furnace(k, s, hand)
  else if (b.face === 2) insulator(k, s)
  else if (b.face === 3) pump(k, s, hand)
  else if (b.face === 4) reliquary(k, s)
}
