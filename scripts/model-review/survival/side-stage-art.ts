import { Color3, type Scene, StandardMaterial } from '@babylonjs/core'
import type { Point } from '../house/map'
import { type SideStage, sideStages, stageReach } from './b-sides.ts'
import { type Ironworks, ironworks, type Vec } from './castings.ts'
import type { Finishes } from './forges'
import { terrain } from './land.ts'
import { motionPreference } from './motion.ts'

const turn = Math.PI * 2
const brass = '#ffd496'

function escutcheon(k: Ironworks, s: Finishes, light: StandardMaterial, z: number, radius: number) {
  const pad = z === 0
  const count = pad ? 48 : 32
  const point = (r: number, a: number, y: number): Vec => [r * Math.sin(a), y, z + r * Math.cos(a)]
  k.pipe(s.steel, [0, -0.01, z], [0, 0.029, z], radius, radius - 0.04, '#655f62', count)
  for (let i = 0; i < count; i++) {
    const a = (turn * i) / count
    const b = (turn * (i + 1)) / count
    const band = (mat: StandardMaterial, outer: number, inner: number, y: number, tint: string) =>
      k.quad(
        mat,
        point(outer, a, y),
        point(outer, b, y),
        point(inner, b, y),
        point(inner, a, y),
        tint,
      )
    band(s.bronze, radius - 0.05, radius - 0.107, 0.04, brass)
    if (i % 4 !== 3) band(light, radius - 0.13, radius - 0.26, 0.043, '#ffffff')
    if (i % 4 === 3) {
      const mid = (a + b) / 2
      const pin = (y: number) => point(radius - 0.195, mid, y)
      k.pipe(s.bronze, pin(0.026), pin(0.057), 0.1, 0.077, brass, 6)
      const [x, y, t] = pin(0.064)
      k.quad(
        s.coal,
        [x - 0.034, y, t + 0.034],
        [x + 0.034, y, t + 0.034],
        [x + 0.034, y, t - 0.034],
        [x - 0.034, y, t - 0.034],
      )
    }
    if (!pad) continue
    band(s.coal, 2.85, 2.16, 0.039, '#ffffff')
    const corner = (r: number, angle: number) => point(r, angle, 0.048)
    k.quad(
      s.steel,
      corner(2.82, a),
      corner(2.82, b - 0.017),
      corner(2.22, b + 0.045),
      corner(2.22, a + 0.062),
      i % 4 ? '#bcb1a6' : '#f8ae55',
      0.17,
      0.35,
      0.65,
    )
    band(s.bronze, 2.15, 2.08, 0.041, brass)
  }
}

function die(k: Ironworks, s: Finishes, light: StandardMaterial, hammer: boolean) {
  for (const sign of [-1, 1]) {
    const x = sign * 1.33
    if (hammer) {
      for (let i = -1; i <= 1; i++) {
        const z = i * 0.77
        k.ring(s.bronze, x, 0.043, z, 0.262, 0.065, brass, 12, true)
        if (i !== 1)
          k.pipe(s.steel, [x, 0.077, z + 0.14], [x, 0.077, z + 0.63], 0.056, 0.056, '#ede4dc')
      }
      k.box(s.bronze, sign * 0.81, 0.05, 0.75, 0.26, 0.064, 0.94, brass)
      k.box(light, sign * 0.81, 0.084, 0.75, 0.142, 0.02, 0.71)
    } else {
      k.box(s.coal, x, 0.033, 0, 0.64, 0.031, 2.1)
      k.box(light, x, 0.052, 0, 0.4, 0.025, 2.05)
      for (let i = -3; i <= 3; i++) {
        const z = i * 0.31
        k.pipe(
          s.bronze,
          [x - 0.35, 0.061, z - 0.072],
          [x + 0.35, 0.061, z + 0.072],
          0.067,
          0.067,
          brass,
        )
      }
    }
  }
  if (hammer) {
    k.box(s.bronze, 0, 0.036, -0.61, 0.39, 0.04, 2.02, brass)
    for (let i = 0; i < 5; i++) k.box(s.steel, 0, 0.059, -1.47 + i * 0.235, 0.47, 0.035, 0.14)
    k.box(s.steel, 0, 0.047, 0.75, 1.37, 0.052, 0.78, '#edc3a1')
    k.box(light, 0, 0.076, 0.75, 1.18, 0.02, 0.43)
  } else {
    const p = (x: number, z: number): Vec => [x, 0.05, z]
    k.quad(light, p(-0.04, 1.57), p(0.74, 1.57), p(0.05, 0.1), p(-0.81, -0.21))
    k.quad(light, p(-0.81, -0.21), p(0.05, 0.1), p(0.8, 0.21), p(-0.04, -0.1))
    k.quad(light, p(-0.04, -0.1), p(0.8, 0.21), p(-0.46, -1.68), p(-0.58, -1.68))
  }
}

function feeders(k: Ironworks, s: Finishes, light: StandardMaterial, reach: number) {
  const length = reach - stageReach - 1.55
  const center = stageReach + length / 2
  for (const sign of [-1, 1]) {
    const x = sign * 0.72
    k.box(s.coal, x, 0.009, center, 0.42, 0.028, length + 0.3)
    k.box(light, x, 0.028, center, 0.118, 0.021, length + 0.22)
    for (const edge of [-0.143, 0.143]) {
      k.pipe(
        s.bronze,
        [x + edge, 0.021, center - length / 2],
        [x + edge, 0.021, center + length / 2],
        0.048,
        0.048,
        brass,
      )
    }
    for (let i = 0; i <= 4; i++) {
      const z = stageReach + (length * i) / 4
      k.box(s.steel, x, 0.042, z, 0.52, 0.076, 0.16, '#c7bab2')
      if (i === 4) continue
      const tip = z + length / 8 + 0.25
      const a: Vec = [0, 0.031, tip],
        b: Vec = [sign * 0.45, 0.031, tip - 0.52]
      const c: Vec = [b[0], 0.031, b[2] - 0.23],
        d: Vec = [0, 0.031, tip - 0.23]
      if (sign === 1) k.quad(light, a, b, c, d)
      else k.quad(light, d, c, b, a)
    }
  }
  for (let i = -4; i <= 4; i++) {
    const x = 0.25 * i
    const length = 2 * Math.sqrt(1.12 ** 2 - x * x)
    k.box(s.steel, x, 0.034, reach, 0.194, 0.034, length, '#ccbdb7')
    if (i % 2 === 0) k.box(light, x, 0.054, reach, 0.065, 0.016, length * 0.8)
  }
}

function illuminate(
  state: SideStage,
  time: number,
  still: boolean,
  accent: Color3,
  pad: Color3,
  hatch: Color3,
) {
  const active = state.slot >= 0
  const pulse = still ? 0 : 0.115 * Math.sin(time * (active ? 4 : 2))
  accent.scaleToRef(state.claimed ? 0.065 : active ? 0.27 : 0.88 + pulse, pad)
  accent.scaleToRef(state.claimed ? 0.04 : active ? 0.88 + pulse : 0.34, hatch)
}

export function sideStageArt(scene: Scene, s: Finishes) {
  const reduced = motionPreference()
  const sites = sideStages.map((stage) => {
    const k = ironworks(scene)
    const dx = stage.deck.x - stage.x,
      dz = stage.deck.z - stage.z
    const distance = Math.hypot(dx, dz)
    k.at(stage.x, terrain(stage), stage.z, Math.atan2(dx, dz))
    const accent = Color3.FromHexString(stage.accent)
    const pad = new StandardMaterial(`${stage.name} die`, scene)
    const hatch = new StandardMaterial(`${stage.name} hatch`, scene)
    pad.disableLighting = hatch.disableLighting = true
    escutcheon(k, s, pad, 0, stageReach)
    die(k, s, pad, stage.id === 'hammer')
    escutcheon(k, s, hatch, distance, 1.7)
    feeders(k, s, hatch, distance)
    const meshes = k.finish(stage.name)
    let visible = true
    return (time: number, state: SideStage, player: Point) => {
      const near = (player.x - stage.x) ** 2 + (player.z - stage.z) ** 2 < 64 ** 2
      if (near !== visible) {
        for (const mesh of meshes) mesh.setEnabled(near)
        visible = near
      }
      if (near) illuminate(state, time, reduced(), accent, pad.emissiveColor, hatch.emissiveColor)
    }
  })
  return (time: number, stages: SideStage[], player: Point) => {
    for (let i = 0; i < sites.length; i++) sites[i](time, stages[i], player)
  }
}
