import type { Scene } from '@babylonjs/core'
import type { Shop } from '../house/steel'
import type { Surfaces } from '../house/vista'
import { annex } from './annexes'
import { type Ironworks, ironworks, type Vec } from './castings'
import { weatherRock } from './geology'
import { districts, terrain } from './land'
import { buildings, gates, type House, type Solid } from './venues'

export const faceOf = (n: number) => -(n - 1) * Math.PI * 0.5
export const zoneLight = (zone: number) => districts[zone].accent
export function patina(shop: Shop, s: Surfaces) {
  const { slag } = s
  if (!slag) throw new Error('Survival requires the industrial landscape')
  const coal = shop.mat('Cast shadow', '#100e10')
  coal.specularColor.set(0.12, 0.12, 0.12)
  const lamp = shop.mat('Lamp filament', '#ffffff', 1.26)
  const pale = shop.mat('Frost', '#aaccdf')
  weatherRock(s.rock, pale)
  s.steel.diffuseColor.set(0.96, 0.95, 0.94)
  s.chain.diffuseColor.set(0.65, 0.61, 0.6)
  s.grate.specularColor.set(0.24, 0.23, 0.26)
  slag.specularColor.set(0.14, 0.125, 0.11)
  for (const m of [s.steel, s.cargo, s.chain, s.caseSkin, slag, s.bronze]) {
    if (m.bumpTexture) m.bumpTexture.level = 0.54
    m.specularColor.set(0.38, 0.34, 0.31)
    m.specularPower = 63
  }
  return { ...s, slag, coal, lamp, pale }
}
export type Finishes = ReturnType<typeof patina>

function tower(k: Ironworks, s: Finishes, b: House, x: number, z: number) {
  const { pipe, box } = k,
    lamp = zoneLight(b.zone),
    y = b.h
  const mast = (
    bottom: number,
    top: number,
    r: number,
    t: number,
    m: Finishes['steel'],
    tint = '#ffffff',
  ) => pipe(m, [x, y + bottom, z], [x, y + top, z], r, t, tint, 8)
  mast(-1, 2.4, 1.72, 1.32, s.chain)
  mast(1.7, 2.13, 1.58, 1.58, s.bronze)
  if (b.zone === 1) {
    mast(2.4, 8.5, 1.29, 0.91, s.steel)
    mast(7.5, 8, 1.03, 1.03, s.lamp, lamp)
    mast(8, 8.85, 1.36, 1.42, s.chain)
    mast(8.84, 8.9, 1.12, 1.12, s.coal)
    for (const a of [-1, 1])
      pipe(
        s.bronze,
        [x + a * 1.27, y + 2, z],
        [x + a, y + 7.58, z],
        0.13,
        0.13,
        '#fff2dc',
        5,
        false,
      )
  } else if (b.zone === 2) {
    mast(2.4, 5.6, 1.22, 0.44, s.pale)
    mast(5.6, 12, 0.31, 0.05, s.steel)
    for (const level of [6, 8, 10]) {
      const spread = 13 - level
      box(s.chain, x, y + level, z, spread, 0.21, 0.23)
      for (const a of [-1, 1])
        box(s.lamp, x + a * spread * 0.46, y + level, z, 0.17, 0.45, 0.26, lamp)
    }
  } else if (b.zone === 3) {
    mast(2.4, 5.5, 1.34, 1.34, s.cargo, '#96ac92')
    mast(5.5, 6.65, 1.34, 0.54, s.steel)
    mast(6.65, 7.3, 0.52, 0.52, s.chain)
    for (const level of [2.7, 5]) mast(level, level + 0.25, 1.44, 1.44, s.bronze)
    mast(4.5, 4.74, 1.37, 1.37, s.lamp, lamp)
  } else {
    const side = Math.sign(x)
    const joint: Vec = [x + side * 2.35, y + 6.1, z]
    pipe(s.pale, [x, y + 2, z], joint, 1.29, 0.68, '#ffeccf', 7)
    pipe(s.pale, joint, [x + side * 1.82, y + 10, z - 0.84], 0.69, 0.025, '#ffeccf', 7)
    mast(2.24, 2.55, 1.34, 1.34, s.lamp, lamp)
  }
}

function truss(k: Ironworks, s: Finishes, b: House, w: number, d: number) {
  const { box, pipe, quad } = k,
    h = b.h,
    lamp = zoneLight(b.zone)
  const ridge = w * [0, 0.1, 0.036, 0.235, 0.065][b.zone]
  const apex = h + [0, 5.2, 8, 4.1, 9][b.zone] * (b.chapel ? 1 : 0.49)
  const half = w * 0.5,
    front = d * 0.5
  const shade = ['', '#dba99a', '#d2ecff', '#a6c8bc', '#e7c7ac'][b.zone]
  const span = Math.hypot(half - ridge, apex - h)
  const bays = [-front + 0.36, -d * 0.29, -d * 0.16, d * 0.14, d * 0.31, front - 0.36]
  for (const a of [-1, 1]) {
    const edge = a * half,
      peak = a * ridge
    const p: Vec = [edge, h, -front],
      q: Vec = [edge, h, front],
      r: Vec = [peak, apex, front],
      t: Vec = [peak, apex, -front]
    const skin = a < 0 ? ([p, q, r, t] as const) : ([q, p, t, r] as const)
    quad(s.steel, skin[0], skin[1], skin[2], skin[3], shade, d / 4, span / 4)
    quad(s.steel, skin[1], skin[0], skin[3], skin[2], '#927f78', d / 4, span / 4)
    box(s.chain, edge - a * 0.48, h - 0.38, 0, 1.48, 1.44, d + 0.59)
    box(s.bronze, edge - a * 0.48, h + 0.19, 0, 1.6, 0.15, d + 0.65)
    box(s.chain, peak, apex, 0, 0.54, 0.56, d + 0.58)
    for (const z of bays) {
      pipe(s.chain, [edge, h, z], [peak, apex, z], 0.43, 0.43, '#ffecdb', 6, false)
      pipe(
        s.steel,
        [a * (half - 0.78), h - 2.85, z],
        [edge * 0.56, h - 0.46, z],
        0.44,
        0.22,
        shade,
        5,
        false,
      )
      pipe(s.chain, [peak, h - 0.45, z], [peak, apex, z], 0.21, 0.21, '#dfd2c5', 5, false)
      if (Math.abs(z) > front - 1) continue
      const x = (edge + peak) * 0.5
      pipe(s.steel, [x, h - 0.46, z], [x, (apex + h) * 0.5, z], 0.15, 0.15, shade, 5, false)
      pipe(s.bronze, [x, h - 0.46, z], [peak, apex, z], 0.14, 0.14, '#efe0c7', 5, false)
    }
    if (b.chapel) {
      tower(k, s, b, a * (half - 1.42), front - 1.35)
      tower(k, s, b, a * (half - 1.42), -front + 1.35)
    }
    const x = edge * 0.44
    k.cable(s.coal, [x, h - 0.5, bays[2]], [x, h - 0.5, bays[3]], 1.37, 0.086, '#ffffff', 8)
    box(s.chain, x, h - 1.94, (bays[2] + bays[3]) * 0.5, 0.61, 0.32, 3.8)
    box(s.lamp, x, h - 2.12, (bays[2] + bays[3]) * 0.5, 0.42, 0.09, 3.44, lamp)
  }
  for (const z of bays) box(s.steel, 0, h - 0.46, z, w - 0.79, 0.68, 0.57, shade)
  const inset = (half - ridge) / 4
  const rise = (apex - h) / 4
  const gableUV: Parameters<typeof quad>[9] = [
    [0, 0],
    [w / 4, 0],
    [w / 4 - inset, rise],
    [inset, rise],
  ]
  for (const a of [-1, 1]) {
    const z = a * front
    quad(
      s.steel,
      [-a * half, h, z],
      [a * half, h, z],
      [a * ridge, apex, z],
      [-a * ridge, apex, z],
      shade,
      w / 4,
      (apex - h) / 4,
      0.53,
      gableUV,
    )
    quad(
      s.steel,
      [a * half, h, z],
      [-a * half, h, z],
      [-a * ridge, apex, z],
      [a * ridge, apex, z],
      '#978883',
      w / 4,
      (apex - h) / 4,
      1,
      gableUV,
    )
    box(s.chain, 0, h - 0.36, z, w + 0.45, 1.05, 0.86)
    box(s.bronze, 0, h + 0.075, z, w + 0.51, 0.16, 0.95)
    for (const side of [-1, 1]) {
      pipe(s.chain, [side * half, h, z], [side * ridge, apex, z], 0.41, 0.41, '#ffe9cf', 6)
      pipe(
        s.bronze,
        [side * half, h + 0.23, z + a * 0.28],
        [side * ridge, apex + 0.23, z + a * 0.28],
        0.105,
        0.105,
        '#ffeecc',
        5,
        false,
      )
    }
  }
  box(s.steel, 0, apex, 0, 2 * ridge, 0.32, d + 0.34, shade)
  if (b.zone === 3 && b.chapel) {
    pipe(s.cargo, [0, apex + 0.37, -front], [0, apex + 0.37, front], 1.19, 1.19, '#9fbea8', 10)
    for (const z of bays)
      pipe(s.bronze, [0, apex + 0.37, z - 0.11], [0, apex + 0.37, z + 0.11], 1.31, 1.31)
  }
}

function cutter(k: Ironworks, s: Finishes, x: number, y: number, z: number, lamp: string) {
  const { pipe } = k
  for (let i = 0; i < 14; i++) {
    const angle = (i * Math.PI) / 7
    const tooth = (r: number, a: number): Vec => [x + r * Math.cos(a), y + r * Math.sin(a), z]
    pipe(s.steel, tooth(2.46, angle), tooth(3.43, angle + 0.21), 0.55, 0.025, '#fee1c2', 4, false)
  }
  pipe(s.chain, [x, y, z - 0.45], [x, y, z + 0.45], 2.76, 2.76, '#e2cdc2', 14)
  pipe(s.bronze, [x, y, z - 0.51], [x, y, z + 0.51], 2.28, 2.28, '#ffd6ac', 14)
  pipe(s.lamp, [x, y, z - 0.53], [x, y, z + 0.53], 1.86, 1.86, lamp, 14)
  pipe(s.chain, [x, y, z - 0.66], [x, y, z + 0.66], 1.74, 1.74, '#b99989', 14)
  pipe(s.bronze, [x, y, z - 0.86], [x, y, z + 0.86], 0.76, 0.76, '#ffdeaf', 6)
}

function machinery(k: Ironworks, s: Finishes, zone: number, x: number, y: number, z: number) {
  const { box, pipe } = k
  const lamp = zoneLight(zone)
  if (zone === 1) {
    cutter(k, s, x, y, z, lamp)
  } else if (zone === 2) {
    box(s.steel, x, y, z, 0.68, 7.6, 1.02, '#b1c7d7')
    for (let i = -2; i <= 2; i++) {
      const level = y + i * 1.34
      const span = 3.2 - Math.abs(i) * 0.82
      box(s.pale, x, level, z, 2 * span, 0.32, 0.68)
      box(s.bronze, x, level, z, 1.04, 0.71, 1.18)
      for (const a of [-1, 1]) box(s.lamp, x + a * span, level, z, 0.21, 0.78, 0.76, lamp)
    }
  } else if (zone === 3) {
    pipe(s.cargo, [x, y - 2.9, z], [x, y + 2.9, z], 1.63, 1.63, '#97bc95', 10, false)
    for (const a of [-1, 1]) {
      const end = y + a * 2.88
      pipe(s.bronze, [x, end, z], [x, end + a * 0.86, z], 1.64, 0.67, '#e2cd9e')
      pipe(s.chain, [x, end + a * 0.03, z], [x, end - a * 0.44, z], 1.77, 1.77)
      pipe(s.lamp, [x, end - a * 0.45, z], [x, end - a * 0.56, z], 1.7, 1.7, lamp, 10)
      const elbow = x + a * 2.56
      pipe(s.bronze, [x, y, z], [elbow, y, z], 0.43)
      pipe(s.chain, [elbow, y - 0.43, z], [elbow, y + 3.2, z], 0.49)
    }
  } else {
    for (const a of [-1, 1]) {
      const joint: Vec = [x + a * 2.36, y + 0.32, z]
      pipe(s.pale, [x + a * 0.64, y - 2.71, z], joint, 0.98, 0.55, '#ffe4be', 7)
      pipe(s.pale, joint, [x + a * 1.56, y + 3.77, z], 0.58, 0.025, '#ffe4be', 7)
    }
    pipe(s.chain, [x, y - 3.18, z], [x, y - 1.72, z], 1.45, 1.67)
    pipe(s.lamp, [x, y - 2.14, z], [x, y - 1.99, z], 1.69, 1.69, lamp)
    pipe(s.pale, [x, y - 1.82, z], [x, y + 1.9, z], 0.77, 0.02, '#ffdfbe', 6)
  }
}

function feedBank(k: Ironworks, s: Finishes, zone: number, x: number, z: number) {
  const { box, pipe } = k
  const skin = [s.steel, s.bronze, s.pale, s.cargo, s.pale][zone]
  const hand = Math.sign(x)
  const lamp = zoneLight(zone)
  box(s.chain, x, 7.62, z, 6.76, 7.92, 1.47, '#695b57')
  for (const level of [3.89, 11.4]) box(s.bronze, x, level, z, 7.09, 0.24, 1.68)
  const rear = z - 0.91
  box(s.chain, x, 3.97, rear, 5.35, 0.49, 1.22)
  for (let i = -1; i <= 1; i++) {
    const inlet = x + hand * i * 1.68
    const high = 8.53 + 1.3 * i
    pipe(skin, [inlet, 3.9, rear], [inlet, high, rear], 0.58, 0.54, '#d6c6b8', 6, false)
    box(s.chain, inlet, high - 0.31, rear, 1.25, 0.62, 1.24)
    box(s.lamp, inlet, high - 0.29, rear - 0.63, 0.88, 0.11, 0.07, lamp)
  }
}

function works(k: Ironworks, s: Finishes, b: House, w: number, front: number) {
  const { box, pipe } = k
  const vault = -front + 7.5
  const gantry = b.h - 1.12
  const lamp = zoneLight(b.zone)
  for (const a of [-1, 1]) {
    const flank = a * (w * 0.25 + 2)
    feedBank(k, s, b.zone, flank, front - 0.5)
    machinery(k, s, b.zone, flank, 7.64, front + 0.46)
    feedBank(k, s, b.zone, a * 6.7, vault)
    box(s.chain, a * 2.52, b.h / 2, vault, 1.02, b.h, 1.26)
    for (let i = 0; i < 3; i++) {
      const x = a * (3.74 + i * 1.37)
      const end: Vec = [x, 6.2 + i * 1.46, vault + 0.8]
      pipe(s.bronze, [x, 0, vault + 0.42], end, 0.26, 0.35, '#f4d0a6', 7, false)
      pipe(
        s.bronze,
        end,
        [a * (6.2 + i * 1.8), end[1] + 1.08, vault + 0.6],
        0.35,
        0.27,
        '#f4d0a6',
        7,
      )
      box(s.chain, x, 3.89, vault + 0.72, 0.94, 0.73, 0.94)
      box(s.lamp, x, 3.92, vault + 1.2, 0.53, 0.1, 0.08, lamp)
    }
    const rail = a * 3.26
    box(s.chain, rail, gantry, 0, 0.74, 0.72, 2 * front - 1)
    box(s.bronze, rail, gantry - 0.36, 0, 0.92, 0.13, 2 * front - 1)
    k.cable(s.coal, [rail, gantry, 0], [a * 5.2, 7.04, front - 1.42], 2.64, 0.13)
    box(s.steel, a * 4.65, 7.2, front - 1.37, 1.44, 2.68, 1.02)
    pipe(s.bronze, [a * 3.27, 7.3, front - 1.49], [a * 4.15, 7.3, front - 1.49], 1.13)
    box(s.lamp, a * 4.65, 6.49, front - 1.89, 0.9, 0.12, 0.09, lamp)
  }
  pipe(s.chain, [-3.5, 7.3, front - 1.49], [3.5, 7.3, front - 1.49], 0.93, 0.93, '#d6c6b8', 10)
  box(s.chain, 0, 11.36, 0, 8.44, 0.72, 2.2)
  machinery(k, s, b.zone, 0, 9.26, 0)
  if (b.zone === 4) {
    for (const a of [-1, 1]) pipe(s.bronze, [a * 2.2, 9.48, 0], [a * 2.2, 11.28, 0], 0.68, 0.79)
  }
}

function gable(k: Ironworks, s: Finishes, b: House, front: number) {
  const { box, pipe } = k
  const y = b.h + 0.1
  const lamp = zoneLight(b.zone)
  for (const a of [-1, 1]) {
    const root: Vec = [a * 1.63, y, front + 0.19]
    if (b.zone === 1) {
      for (let i = 0; i < 3; i++)
        box(s.chain, a * 4.84, y + 0.48 + i * 0.64, front, 6.7 - 1.39 * i, 0.42, 0.74)
    } else if (b.zone === 2) {
      for (let i = 0; i < 3; i++) {
        const x = a * (2.78 + i * 1.43)
        const tip = y + 6.36 - i * 1.44
        pipe(s.pale, [x, y, front], [x, tip, front], 0.68, 0.11, '#effaff', 6)
      }
    } else if (b.zone === 3) {
      const joint: Vec = [a * 5.84, y + 1.34, front + 0.21]
      pipe(s.cargo, root, joint, 0.72, 0.72, '#9fbea8')
      pipe(s.bronze, joint, [a * 5.84, y - 1.59, front + 0.21], 0.79, 0.84)
      box(s.chain, a * 5.84, y - 1.61, front, 2.26, 0.55, 2.25)
    } else {
      const joint: Vec = [a * 4.51, y + 2.1, front + 0.58]
      pipe(s.pale, root, joint, 1.16, 0.85, '#ffe4be', 7)
      pipe(s.pale, joint, [a * 5.64, y + 8.29, front], 0.88, 0.025, '#ffe4be', 7)
    }
  }
  pipe(s.chain, [0, y, front - 0.23], [0, y, front + 0.54], 2.42, 2.14, '#fff5ed', 12)
  pipe(s.bronze, [0, y, front + 0.53], [0, y, front + 0.71], 1.86, 1.71, '#fff4d5', 12)
  pipe(s.lamp, [0, y, front + 0.7], [0, y, front + 0.75], 1.57, 1.57, lamp, 12)
  pipe(s.steel, [0, y, front + 0.74], [0, y, front + 0.9], 1.39, 1.23, '#dfd2c3', 12)
  for (let i = -2; i <= 2; i++)
    box(s.lamp, i * 0.34, y, front + 0.905, 0.15, 1.88 - 0.49 * Math.abs(i), 0.08, lamp)
}

function portal(k: Ironworks, s: Finishes, b: House, w: number, d: number) {
  const { box, pipe } = k,
    lamp = zoneLight(b.zone),
    h = b.h,
    front = d * 0.5
  const width = b.chapel ? 11.2 : 7,
    y = b.chapel ? 8.5 : 6.42
  const opening = b.chapel ? 5.5 : 4.6,
    lintel = b.chapel ? 5.3 : 4.7
  const casing = b.zone === 2 ? s.pale : b.zone === 3 ? s.cargo : s.steel
  box(s.steel, 0, (h + lintel) * 0.5, front - 0.5, opening * 2, h - lintel, 1, '#71666b')
  box(s.chain, 0, lintel + 0.26, front - 0.5, opening * 2 + 0.6, 0.52, 1.36)
  box(s.bronze, 0, lintel + 0.55, front - 0.5, opening * 2 + 0.78, 0.114, 1.39)
  box(s.chain, 0, y, front + 0.16, width + 0.84, width * 0.2 + 0.68, 0.7)
  box(s.bronze, 0, y, front + 0.54, width + 0.31, width * 0.2 + 0.27, 0.14)
  for (const a of [-1, 1]) {
    const x = a * (opening + 0.77)
    box(casing, x, h * 0.5, front - 0.49, 1.48, h, 1.32, '#fff5eb')
    box(s.chain, x, h * 0.5, front + 0.18, 1.1, h - 0.6, 0.19)
    box(s.bronze, x, 2.1, front + 0.29, 0.45, 3.8, 0.12)
    box(s.lamp, x, 3.15, front + 0.36, 0.13, 2.27, 0.065, lamp)
    box(s.chain, x, 0.66, front - 0.47, 1.55, 1.32, 1.55)
    box(s.bronze, x, 1.27, front - 0.47, 1.58, 0.22, 1.59)
    if (!b.chapel) continue
    pipe(
      casing,
      [x, lintel - 0.85, front + 0.15],
      [a * (opening - 1.6), lintel + 1.49, front + 0.15],
      0.49,
      0.34,
      '#fff2dc',
      6,
    )
    pipe(
      s.bronze,
      [x, lintel - 0.85, front + 0.52],
      [a * (opening - 1.6), lintel + 1.49, front + 0.52],
      0.13,
      0.13,
      '#fff4d8',
      5,
    )
    for (const z of [front - 0.5, -front + 0.5])
      box(s.steel, a * (w * 0.5 - 1.39), h - 0.71, z, 2.67, 1.62, 1.53)
  }
  if (b.chapel) {
    gable(k, s, b, front)
    works(k, s, b, w, front)
  } else {
    box(s.steel, 0, (h + lintel) * 0.5, -front + 0.5, 5, h - lintel, 1)
    box(s.chain, 0, lintel + 0.21, -front + 0.5, 5.86, 0.42, 1.24)
  }
  return { width, y }
}

function lock(shell: Ironworks, s: Finishes, g: Solid) {
  const { box, pipe } = shell
  box(s.caseSkin, 0, g.h * 0.5, 0, 4, g.h, 1)
  for (const side of [-1, 1]) {
    box(s.chain, side * 1.76, g.h * 0.5, 0, 0.4, g.h, 1.11)
    for (const y of [0.42, 4.7, 8.35, 11.86]) box(s.chain, 0, y, side * 0.54, 3.98, 0.31, 0.16)
    for (const a of [-1, 1]) {
      pipe(
        s.chain,
        [a * 1.63, 4.75, side * 0.54],
        [0, 6.83, side * 0.54],
        0.19,
        0.19,
        '#fff1c8',
        5,
        false,
      )
      box(s.lamp, a * 1.76, 2.61, side * 0.566, 0.1, 3.27, 0.061, '#ffb341')
    }
    pipe(s.chain, [0, 2.58, side * 0.48], [0, 2.58, side * 0.68], 1.63, 1.52, '#fff2df', 12)
    pipe(s.lamp, [0, 2.58, side * 0.67], [0, 2.58, side * 0.7], 1.36, 1.36, '#ffb341', 12)
    pipe(s.caseSkin, [0, 2.58, side * 0.69], [0, 2.58, side * 0.74], 1.26, 1.19, '#60504b', 12)
    const path: Vec[] = [
      [0.52, 3.51, side * 0.77],
      [-0.48, 2.43, side * 0.77],
      [0.46, 2.69, side * 0.77],
      [-0.51, 1.66, side * 0.77],
    ]
    for (let i = 1; i < path.length; i++)
      pipe(s.lamp, path[i - 1], path[i], 0.096, 0.076, '#ffce65', 6)
  }
}

export function outerWall(k: Ironworks, s: Finishes, b: Solid) {
  const { box, pipe } = k,
    { w, d, h, kind } = b
  const lamp = zoneLight(b.zone)
  const side = w > d
  const stone = b.zone === 4 ? s.rock : b.zone === 2 ? s.pale : b.zone === 3 ? s.cargo : s.steel
  if (kind === 'pier') {
    box(s.chain, 0, h * 0.5, 0, w - 0.1, h, d - 0.1, '#71666a')
    box(s.bronze, 0, 0.62, 0, w + 0.18, 1.24, d + 0.18)
    for (const a of [-1, 1])
      for (const c of [-1, 1]) {
        const x = (w / 2 - 0.16) * a,
          z = (d / 2 - 0.16) * c
        pipe(s.steel, [x, 0.2, z], [x, h, z], 0.24, 0.19)
        pipe(s.lamp, [x, h * 0.68, z], [x, h * 0.85, z], 0.21, 0.21, lamp, 6)
      }
    box(s.steel, 0, h - 0.65, 0, w + 0.1, 1.3, d + 0.1)
    return
  }
  const length = side ? w : d,
    n = Math.max(2, Math.ceil(length / 3.9))
  const bay = (length - 0.4) / n
  const tone = ['', '#dfb6a0', '#d3e2ed', '#9eb4a3', '#ecd5be'][b.zone]
  box(stone, 0, h * 0.5, 0, w - 0.026, h, d - 0.026, tone, 3.65)
  function panel(
    m: Finishes['steel'],
    t: number,
    y: number,
    width: number,
    height: number,
    depth: number,
    color = '#ffffff',
  ) {
    box(m, side ? t : 0, y, side ? 0 : t, side ? width : depth, height, side ? depth : width, color)
  }
  for (let i = 0; i <= n; i++) {
    const t = (i - n * 0.5) * bay
    panel(s.chain, t, h * 0.5, 0.39, h, 1.29)
    panel(s.steel, t, 1.07, 0.65, 2.14, 1.45, tone)
    panel(s.bronze, t, 2.13, 0.68, 0.18, 1.53)
    if (i === n) continue
    const p = t + bay * 0.5
    panel(s.grate, p, h * 0.695, bay - 0.38, h * 0.29, 1.043, '#a6abad')
    panel(s.chain, p, h * 0.55, bay - 0.26, 0.32, 1.32)
    panel(s.bronze, p, h * 0.84, bay - 0.34, 0.17, 1.21)
    panel(s.lamp, p, h * 0.55, bay * 0.46, 0.102, 1.35, lamp)
  }
  for (const [y, height] of [
    [0.49, 0.98],
    [h - 0.4, 0.8],
    [3.3, 0.38],
  ]) {
    panel(s.chain, 0, y, length, height, 1.23)
  }
}
export function venues(scene: Scene, shop: Shop, s: Finishes, k: Ironworks) {
  for (const b of buildings) {
    const y = terrain(b)
    k.at(b.x, y, b.z, faceOf(b.face))
    const [w, d] = b.face % 2 ? [b.w, b.d] : [b.d, b.w]
    truss(k, s, b, w, d)
    const signboard = portal(k, s, b, w, d)
    const [x, level, z] = k.project([0, signboard.y, d * 0.5 + 0.635])
    const sign = shop.label(
      b.chapel ? districts[b.zone].name.toUpperCase() : annex(k, s, b, w, d * 0.5),
      x,
      level,
      z,
      signboard.width,
      zoneLight(b.zone),
      faceOf(b.face),
    )
    sign.name = 'Marquee'
  }
  return gates.map((g) => {
    const shell = ironworks(scene)
    const y = terrain(g)
    shell.at(g.x, y, g.z, faceOf(g.face))
    lock(shell, s, g)
    const meshes = shell.finish('Breakable')
    return (shown: boolean) => {
      for (const m of meshes) if (m.isEnabled() !== shown) m.setEnabled(shown)
    }
  })
}
