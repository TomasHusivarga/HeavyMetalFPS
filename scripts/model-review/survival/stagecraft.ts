import { type Scene, TransformNode } from '@babylonjs/core'
import type { Session } from '../house/rules'
import { stageFront } from '../house/stage'
import { crest, type Shop } from '../house/steel'
import { set as shredder } from '../tour/chain/set'
import { set as record } from '../tour/disc/set'
import { set as signal } from '../tour/tower/set'
import { type Ironworks, ironworks, type Vec } from './castings'
import type { Finishes } from './forges'
import { horizon } from './horizon'
import { stream } from './land'
import { antlers } from './props'
import { skydome } from './skydome'
import { monuments, pillar } from './venues'

function pennant(
  k: Ironworks,
  s: Finishes,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  tint: string,
  billow = 1,
) {
  const roll = stream(982313)
  k.pipe(s.chain, [x - w * 0.59, y, z], [x + w * 0.59, y, z], 0.17)
  const cols = 18,
    rows = 9
  const fringe = Array.from({ length: cols + 1 }, () => roll() ** 5)
  function point(i: number, j: number): Vec {
    const v = j / rows,
      u = i / cols
    const fold = Math.sin(23 * u + v * 1.73) * 0.19 * Math.min(1, v * 6) + v * v * 1.2
    return [
      x + w * (u - 0.5) + Math.sign(x) * w * v * v * 0.19,
      y - h * v + fringe[i] * v ** 8 * 1.72,
      z + fold * billow,
    ]
  }
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      const a = point(i, j),
        b = point(i + 1, j),
        c = point(i + 1, j + 1),
        d = point(i, j + 1)
      const ink = i === 1 || i === cols - 2 ? '#e5b492' : tint
      k.quad(s.caseSkin, d, c, b, a, ink, 0.12, 0.19, 0.78)
      k.quad(s.caseSkin, c, d, a, b, ink, 0.12, 0.19, 0.78)
    }
}

function flywheel(scene: Scene, s: Finishes, center: Vec, heading: number) {
  const { pipe, ring, finish } = ironworks(scene)
  const metal = s.steel
  pipe(metal, [0, 0, -0.85], [0, 0, 0.85], 2.43, 2.43, '#734639', 24)
  ring(metal, 0, 0, 0, 5, 0.34, '#bd8b69', 32)
  for (let i = 0; i < 5; i++) {
    const angle = (i * 2 * Math.PI) / 5
    const point = (r: number, turn: number, z: number): Vec => [
      r * Math.cos(angle + turn),
      r * Math.sin(angle + turn),
      z,
    ]
    const joint = point(3.75, 0.19, 0.25)
    pipe(metal, point(2.1, 0, -0.18), joint, 0.68, 0.47, '#ecd0a4')
    pipe(metal, joint, point(5, 0.55, 0), 0.48, 0.25, '#ecd0a4')
    pipe(metal, point(3.75, 0.19, -0.42), point(3.75, 0.19, 0.8), 0.37, 0.37, '#794431')
    pipe(metal, point(3.75, 0.19, 0.78), point(3.75, 0.19, 0.93), 0.21, 0.21, '#d6baa1', 6)
  }
  const [rotor] = finish('Ossuary flywheel', false)
  rotor.position.set(...center)
  rotor.rotation.y = heading
  const reduced =
    typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduced) rotor.freezeWorldMatrix()
  const coast = 1.8
  let cut: number | undefined
  return ({ time, power }: Pick<Session, 'time' | 'power'>) => {
    if (reduced) return
    if (!power) cut = undefined
    else if (cut === undefined || time < cut) cut = time
    const elapsed = Math.min(coast, time - (cut ?? time))
    const travel = (cut ?? time) + elapsed * (1 - elapsed / (2 * coast))
    rotor.rotation.z = -0.47 * travel
  }
}

function boneyard(scene: Scene, k: Ironworks, s: Finishes, heading: number, foot: number) {
  const { pipe, ring, cable } = k,
    roll = stream(123)
  for (const a of [-1, 1]) {
    const ox = a * pillar.span
    for (const z of [-pillar.depth, pillar.depth]) {
      pipe(
        s.rock,
        [ox, foot, z],
        [ox, pillar.height, z],
        pillar.foot,
        pillar.tip,
        '#743a34',
        pillar.sides,
      )
      for (let i = 0; i < 4; i++) {
        const x = ox + a * (i - 1) * 1.23
        pipe(s.cargo, [x, 6, z], [x + a * 1.41, 18 + i * 2, z + 0.8], 1.28, 0.6, '#eed0ac')
        pipe(
          s.cargo,
          [x + a * 1.41, 18 + i * 2, z + 0.8],
          [x + a * 2.7, 23 + i * 2.4, z + 1.4],
          0.6,
          0.02,
          '#eed0ac',
        )
      }
      pipe(s.chain, [ox, 11, z], [a * 5, 25, z], 0.66, 0.35)
      pipe(s.chain, [a * 5, 25, z], [0, 26, z], 0.35, 0.27)
    }
    pipe(s.chain, [ox, 6, 1], [ox, 19, 1], 0.62)
    pipe(s.chain, [ox, 19, 1], [ox, 19, 4.7], 0.42)
    pipe(s.chain, [ox, 14, 1], [ox, 19, 4.7], 0.26)
    for (let i = 0; i < 7; i++) {
      const y = 5 + i * 1.89
      pipe(s.cargo, [ox, y, 1], [ox * 0.68, y + 0.67, 4.2], 0.76, 0.42, '#e1c4a0')
      pipe(s.cargo, [ox * 0.68, y + 0.67, 4.2], [ox * 0.4, y - 0.9, 6.1], 0.42, 0.02, '#e1c4a0')
    }
    for (const r of [6.8, 7.3]) ring(s.steel, 0, 17, a * 0.8, r, 0.41, '#968383', 32)
    for (const z of [-3, 3])
      cable(s.chain, [a * 5, 25, z], [a * 3.5, 23.2, Math.sign(z) * 0.8], 0.18, 0.21)
    pennant(k, s, a * 10, 19, 4.7, 3.8, 11, '#75253c')
  }
  for (let j = 0; j < 12; j++) {
    const a = (j * Math.PI) / 6,
      x = Math.cos(a),
      y = Math.sin(a)
    pipe(s.cargo, [x * 7, 17 + y * 7, 0], [x * 10, 17 + y * 10, 0], 0.88, 0.032, '#ffecce')
    pipe(s.steel, [x * 7, 17 + y * 7, -0.8], [x * 7, 17 + y * 7, 0.8], 0.48)
    pipe(s.steel, [x * 7, 17 + y * 7, 0], [x * 5.87, 17 + y * 5.87, 0], 0.51, 0.22)
    if (j % 3 === 0) pipe(s.chain, [x * 7, 17 + y * 7, -0.94], [0, 17, -2.35], 0.32, 0.62)
  }
  ring(s.lamp, 0, 17, 0, 5.87, 0.22, '#ff4e70', 32)
  pipe(s.chain, [0, 17, -2.85], [0, 17, 1.78], 2.16, 1.98, '#fff1db', 16)
  ring(s.steel, 0, 17, 1.76, 2.14, 0.24, '#b68061', 24)
  pipe(s.lamp, [0, 17, 1.77], [0, 17, 2], 2.02, 2.02, '#fe213d', 16)
  for (let i = -1; i <= 1; i++) pipe(s.chain, [i, 15, 2], [i, 19, 2], 0.25)
  for (const offset of [-1, 1]) {
    const q = k.project([offset * 15, foot, -1])
    const last = k.project([0, 0, 0])
    k.at(...q)
    antlers({ k, s, w: 4, h: 23, d: 4, accent: '#ff416e', zone: 4, roll })
    k.at(...last, heading)
  }
  return flywheel(scene, s, k.project([0, 17, 0]), heading)
}

function truss(k: Ironworks, s: Finishes, x: number) {
  for (const z of [-28, -25]) {
    for (const side of [-1, 1]) k.pipe(s.chain, [x + side * 2, 13, z], [x + side * 2, 25, z], 0.31)
    for (let i = 0; i < 5; i++) {
      const y = 14 + i * 2,
        dx = i % 2 === 0 ? 2 : -2
      k.pipe(s.steel, [x + dx, y, z], [x - dx, y + 2, z], 0.21)
    }
  }
}

function mainStage(scene: Scene, shop: Shop, s: Finishes, k: Ironworks, arch: string) {
  const { box, pipe, cable } = k
  k.at(0, 0, 0)
  stageFront(scene, shop, s, arch, false)
  for (const a of [-1, 1]) {
    const x = a * 13
    truss(k, s, x)
    for (const side of [-1, 1]) box(s.chain, x + side * 2, 22, -26.5, 0.57, 5.6, 3.4)
    box(s.steel, x, 22.9, -27, 1.1, 4.4, 1.1)
    for (let j = 0; j < 3; j++) {
      const top = 25 - 1.6 * j
      pipe(s.steel, [a * (11 + 2 * j), top, -27], [a * (12 + 2 * j), top + 7 - j, -27], 0.78, 0.02)
      pipe(s.chain, [a * 11, top, -27], [a * 15, top, -27], 0.44)
      cable(s.chain, [a * 14, top, -27], [a * 24, 16 - j * 0.43, 15], 6 + j, 0.16)
      cable(s.coal, [a * 24, 16 - j * 0.43, 15], [a * 15, 6, 31], 3 + j * 0.24, 0.12)
      cable(s.chain, [a * 14, top, -27], [a * 18, 12.9, -53], 6 + j, 0.21)
    }
    box(s.steel, x, 24.78, -26.42, 5.4, 0.74, 4.45)
    const start: Vec = [a * 11.8, 13.55, -23.9]
    pipe(s.chain, [x, 14.18, -25], start, 0.51, 0.66)
    pipe(s.lamp, start, [a * 11.73, 13.35, -23.56], 0.55, 0.46, '#55dfff')
    box(s.steel, a * 16.8, 14.1, -28, 8.7, 0.76, 0.84)
    pipe(s.chain, [a * 15, 20, -28], [a * 21, 14.1, -28], 0.26)
    for (let i = 0; i < 5; i++) {
      const x0 = a * (13 + i * 1.84),
        h = 10 - i * 0.49
      pipe(s.chain, [x0, h, -25], [x0, 14.1, -28], 0.33)
      pipe(s.steel, [x0, h, -25], [x0, h + 3.45, -24.03], 0.59, 0.48)
    }
    box(s.steel, 17 * a, 19.1, -25, 9.5, 0.4, 0.51)
    pipe(s.chain, [x, 21, -27], [a * 21, 19, -25], 0.21)
    pennant(k, s, a * 19.4, 19.1, -24.84, 4.1, 8.52, '#ae3027', 0.48)
    for (const side of [-1, 1]) {
      const px = a * 19.7 + side * 0.98
      pipe(s.chain, [px, 19.1, -25], [px, 17, -24.38], 0.082)
    }
    pipe(s.bronze, [a * 19.7, 15.77, -24.5], [a * 19.7, 15.77, -24.31], 1.61, 1.61, '#c49360', 24)
    pipe(s.coal, [a * 19.7, 15.77, -24.31], [a * 19.7, 15.77, -24.24], 1.51, 1.51, '#ffffff', 24)
    shop.sign('Stage crest', a * 19.7, 15.77, -24.22, 3.04, 3.04, crest)
    cable(s.coal, [a * 15, 24, -28], [0, 22, -28], 2.5, 0.44)
  }
  box(s.chain, 0, 22, -28, 32, 1, 1)
  for (let i = -6; i <= 6; i++) {
    const x = i * 1.65
    pipe(s.steel, [x, 22, -28], [x, 20, -28], 0.5, 0.12)
  }
}

export function equipment(scene: Scene, shop: Shop, s: Finishes, k: Ironworks, arch: string) {
  mainStage(scene, shop, s, k, arch)
  const shows = [record, signal, shredder]
  const updates = monuments.map(({ x, z, zone, heading, height, deck }, i) => {
    k.at(x, height, z, heading)
    if (zone === 4) return boneyard(scene, k, s, heading, deck - height)
    const root = new TransformNode(`Headliner ${zone}`, scene)
    const prior = new Set(scene.rootNodes)
    const tick = shows[i](scene, shop)
    for (const n of [...scene.rootNodes])
      if (!prior.has(n) && n instanceof TransformNode) n.parent = root
    root.position.set(x, height, z)
    root.rotation.y = heading
    return tick
  })
  const cue = { time: 0, power: false }
  return (g: Session) => {
    cue.time = g.time
    for (let i = 0; i < updates.length; i++) {
      cue.power = g.run.amps[i].done
      updates[i](cue)
    }
  }
}

export function skyline(scene: Scene, s: Finishes, k: Ironworks, src: string) {
  const sky = skydome(scene, src)
  horizon(k, s)
  k.finish('Horizon')
  return sky
}
