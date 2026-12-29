import { MaterialPluginBase, RawTexture, type StandardMaterial, Texture } from '@babylonjs/core'
import type { Ironworks, Vec } from './castings'
import { stream } from './land.ts'

// Each cast face starts at UV zero. Offset by world position before sampling both maps.
class Bedding extends MaterialPluginBase {
  constructor(m: StandardMaterial) {
    super(m, 'Bedding', 200, {}, true, true)
  }
  getClassName() {
    return 'Bedding'
  }
  getCustomCode(stage: string) {
    return stage === 'vertex'
      ? {
          CUSTOM_VERTEX_UPDATE_WORLDPOS: `
   #ifdef UV1
   uvUpdated=uvUpdated*vec2(.51,.21)+vec2(dot(worldPos.xz,vec2(.061,.047)),dot(worldPos.xyz,vec3(-.021,.116,.017)));
   #endif
  `,
        }
      : null
  }
}

export function weatherRock(rock: StandardMaterial, pale: StandardMaterial) {
  const size = 512,
    mask = size - 1,
    random = stream(3167)
  const grain = Float32Array.from({ length: size * size }, () => random() - 0.5)
  const index = (x: number, y: number) => (y & mask) * size + (x & mask)
  function noise(u: number, v: number, w: number, h: number) {
    const x = u * w,
      y = v * h,
      i = Math.floor(x),
      j = Math.floor(y)
    const a = x - i,
      b = y - j,
      s = a * a * (3 - 2 * a),
      t = b * b * (3 - 2 * b)
    const l = i & (w - 1),
      r = (i + 1) & (w - 1),
      top = (j & (h - 1)) * size,
      base = ((j + 1) & (h - 1)) * size
    return (
      (grain[top + l] * (1 - s) + grain[top + r] * s) * (1 - t) +
      (grain[base + l] * (1 - s) + grain[base + r] * s) * t
    )
  }
  const paint = new Uint8ClampedArray(grain.length * 4),
    relief = new Uint8ClampedArray(paint.length)
  const height = new Float32Array(grain.length)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = index(x, y),
        k = i * 4,
        u = x / size,
        v = y / size
      const rockMass = noise(u, v, 4, 4),
        chips = noise(u, v, 64, 64),
        dust = noise(u, v, 128, 256)
      const a = u + 0.058 * noise(u, v, 8, 8) + 0.012 * chips + 0.003 * dust
      const b = v + 0.094 * rockMass + 0.018 * noise(u, v, 16, 16) + 0.005 * chips + 0.002 * dust
      const fault = noise(a + b, b, 8, 8) + 0.09 * chips + 0.04 * dust
      const dip = b + 0.11 * noise(a, b, 4, 4) + (fault > 0 ? 0.047 : 0)
      const beds = noise(a, dip, 8, 16),
        shale = noise(a, dip, 32, 64)
      const crack = Math.max(0, 1 - Math.abs(fault) * 32) * Math.max(0, 0.64 - beds)
      const seam = Math.max(0, 1 - Math.abs(beds + 0.12 * shale) * 25)
      const ledge = Math.min(1, Math.max(-1, beds * 9))
      const strata = v + 0.052 * rockMass + 0.004 * chips + (fault > 0 ? 0.023 : 0)
      const plate = noise(a, strata, 4, 32)
      const flakes = noise(a, strata, 32, 128)
      const joint = plate + 0.12 * flakes + 0.04 * dust
      const vein = Math.max(0, 1 - Math.abs(joint - 0.16) * 15) * Math.max(0, beds + 0.48)
      const lip = Math.max(0, 1 - Math.abs(joint + 0.18) * 10)
      const mineral = rockMass * 24 + shale * 12 + lip * 9
      const value =
        134 +
        rockMass * 52 +
        ledge * 5 +
        beds * 18 +
        plate * 72 +
        flakes * 36 +
        vein * 91 -
        lip * 26 +
        shale * 29 +
        Math.abs(fault) * 42 +
        chips * 38 +
        dust * 40 +
        grain[i] * 34 -
        crack * 96 -
        seam * 32
      paint[k] = value + mineral
      paint[k + 1] = value - 3
      paint[k + 2] = value - 6 - mineral
      height[i] =
        beds * 1.12 +
        ledge * 0.11 +
        plate * 0.76 +
        flakes * 0.34 +
        vein * 0.46 -
        lip * 0.36 +
        shale * 0.32 +
        chips * 0.54 +
        dust * 0.2 +
        grain[i] * 0.09 -
        crack * 0.84 -
        seam * 0.29
    }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const k = index(x, y) * 4
      const a = height[index(x - 1, y)] - height[index(x + 1, y)]
      const b = height[index(x, y - 1)] - height[index(x, y + 1)]
      const strength = 127 / Math.sqrt(a * a + b * b + 1)
      relief[k] = 128 + a * strength
      relief[k + 1] = 128 + b * strength
      relief[k + 2] = 128 + strength
      relief[k + 3] = paint[k + 3] = 255
    }
  function tile(pixels: Uint8ClampedArray) {
    const map = RawTexture.CreateRGBATexture(
      new Uint8Array(pixels.buffer),
      size,
      size,
      rock.getScene(),
      true,
      false,
      Texture.TRILINEAR_SAMPLINGMODE,
    )
    map.wrapU = map.wrapV = Texture.WRAP_ADDRESSMODE
    map.anisotropicFilteringLevel = 4
    return map
  }
  rock.specularTexture = null
  rock.diffuseTexture?.dispose()
  rock.bumpTexture?.dispose()
  rock.diffuseTexture = pale.diffuseTexture = tile(paint)
  rock.bumpTexture = pale.bumpTexture = tile(relief)
  rock.bumpTexture.level = 0.68
  rock.diffuseColor.set(1.05, 0.97, 0.85)
  rock.specularColor.set(0.081, 0.073, 0.068)
  rock.specularPower = 27
  pale.specularColor.set(0.14, 0.17, 0.21)
  pale.specularPower = 41
  new Bedding(rock)
  new Bedding(pale)
}

function slab(i: number, count: number, h: number, rise: number, roll: () => number) {
  const a = ((i - 1) * Math.PI * 2) / (count - 1) + 0.66 * roll()
  const x = i ? 0.365 * Math.sin(a) : 0,
    z = i ? 0.365 * Math.cos(a) : 0
  const top = i ? h * (0.18 + roll() * rise) : h
  const rx = i ? Math.min(0.5 - Math.abs(x), 0.18 + roll() * 0.16) : 0.49
  const rz = i ? Math.min(0.5 - Math.abs(z), 0.18 + roll() * 0.16) : 0.49
  return { x, z, top, rx, rz }
}

const tile = 4.5
const distance = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

function perimeterUV(foot: Vec[], offset: number) {
  const arc = [0]
  for (let j = 0; j < foot.length; j++)
    arc.push(arc[j] + distance(foot[j], foot[(j + 1) % foot.length]))
  const length = arc[foot.length]
  const repeats = Math.max(1, Math.round((length * 0.84) / tile))
  return arc.map((s) => offset + (s / length) * repeats)
}

export function crags({
  k,
  s,
  w,
  h,
  d,
  zone,
  roll,
}: {
  k: Ironworks
  s: { pale: StandardMaterial; rock: StandardMaterial }
  w: number
  h: number
  d: number
  zone: number
  roll: () => number
}) {
  const ice = zone === 2
  const basalt = ice ? s.pale : s.rock
  const color = ['#a27868', '#955f4d', '#87bed8', '#748f79', '#b38b82'][zone]
  const edge = ['#b08c72', '#d6996b', '#e3f7ff', '#91a385', '#e0c3a9'][zone]

  const tilt = roll() > 0.5 ? 1 : -1
  const needle = ice || zone === 4
  const count = needle ? 7 : 5
  const rise = needle ? 0.69 : 0.51
  const leanRange = ice ? 0.43 : 0.28
  const shoulderWidth = ice ? 0.68 : 0.79
  const shoulderShade = ice ? 0.64 : 0.96
  const shoulderWear = ice ? 0.045 : 0.11
  const jointDepth = ice ? 0.15 : 0.23
  const jointWidth = ice ? 0.075 : 0.052
  for (let i = 0; i < count; i++) castSlab(i)

  function castSlab(i: number) {
    const { x, z, top, rx, rz } = slab(i, count, h, rise, roll)
    const lean = tilt * (0.12 + roll() * leanRange)
    const turn = roll() * Math.PI * 2
    const slope = (0.06 + roll() * 0.11) * tilt
    const split = 0.36 + roll() * 0.11
    const crown = ice ? 0.11 + roll() * 0.16 : 0.26 + roll() * 0.27
    // Keep erosion independent of the random sequence used to place the next prop.
    const chip = stream(Math.floor(turn * 1e8))
    const drift = (chip() - 0.5) * 0.62
    const sides = i ? 6 : 12
    const outline = Array.from({ length: sides }, (_, j) => {
      const angle = turn + ((j + (chip() - 0.5) * 0.33) * Math.PI * 2) / sides
      const u = Math.sin(angle),
        v = Math.cos(angle)
      const block = Math.hypot(u ** 3, v ** 3) ** (-1 / 3)
      const fault = u * slope - v * drift * 0.35
      const wear = chip()
      return { u, v, block, fault, wear, cleft: j % 5 === 1 ? 1 : 0 }
    })
    const highest = Math.max(...outline.map((p) => p.fault))
    function ring(level: number, size: number, fracture: number, erosion: number): Vec[] {
      return outline.map(({ u, v, block, fault, wear, cleft }) => {
        const cut = erosion * (0.36 * wear + 0.42 * chip() + cleft * 0.58)
        // Keep the main basalt joint broadest on diagonals where the box corners need support.
        const core = !i && !ice && level === split ? 0.78 + 0.2 * Math.abs(u * v) : 0
        const radius = Math.max(core, size - cut) * (level === 1 ? 1 : block)
        const y = level + fracture * (fault + (wear - 0.5) * 0.14)
        return [
          w * (x + rx * (u * radius + (1 - size) * lean)),
          top * (level === 1 ? 1 + fault - highest : y),
          d * (z + rz * (v * radius + (1 - size) * drift)),
        ]
      })
    }
    const foot = ring(-0.32 / top, 1, 0, 0.025)
    const root = ring(0.14, 0.99, 0.35, 0.09)
    const waist = ring(split, 0.95, 0.65, i ? 0.26 : jointDepth)
    const ridge = ring(split + jointWidth, 0.97, 0.65, i ? 0.17 : 0.1)
    const shoulder = ring(0.77 - highest * 0.66, shoulderWidth, 0.62, shoulderWear)
    const peak = ring(1, crown, 0, 0)
    const tint = i && !ice && chip() < 0.16 ? edge : color
    const u = perimeterUV(foot, turn)
    let v = foot.map(() => turn)
    // Cancel Bedding's shared world offset for the unwrapped stone faces.
    function unwrap(p: Vec, across: number, along: number): [number, number] {
      const [x, y, z] = k.project(p)
      return [
        (across - x * 0.061 - z * 0.047) / 0.51,
        (along + x * 0.021 - y * 0.116 - z * 0.017) / 0.21,
      ]
    }
    function course(lower: Vec[], upper: Vec[], tint: string, shade: number) {
      const next = upper.map((p, j) => v[j] + distance(lower[j], p) / tile)
      for (let j = 0; j < outline.length; j++) {
        const n = (j + 1) % outline.length
        const { cleft, wear } = outline[j]
        const shadow = 1 - cleft * 0.19 - wear * (lower === waist ? 0.34 : 0.07)
        k.quad(basalt, lower[j], lower[n], upper[n], upper[j], tint, 1, 1, shade * shadow, [
          unwrap(lower[j], u[j], v[j]),
          unwrap(lower[n], u[j + 1], v[n]),
          unwrap(upper[n], u[j + 1], next[n]),
          unwrap(upper[j], u[j], next[j]),
        ])
      }
      v = next
    }
    course(foot, root, tint, 0.34)
    course(root, waist, tint, 0.83)
    course(waist, ridge, tint, 0.93)
    course(ridge, shoulder, tint, 0.96)
    course(shoulder, peak, ice ? edge : tint, shoulderShade)
    const cap = peak.map((p) => unwrap(p, turn + p[0] / tile, turn - p[2] / tile))
    for (let j = 1; j < sides - 1; j += 2)
      k.quad(basalt, peak[0], peak[j], peak[j + 1], peak[j + 2], edge, 1, 1, 1, [
        cap[0],
        cap[j],
        cap[j + 1],
        cap[j + 2],
      ])
  }
}
