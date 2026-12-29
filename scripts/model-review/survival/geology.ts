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
      const beds = noise(a, b, 8, 32),
        shale = noise(a, b, 16, 128)
      const fault = noise(a + b, b, 16, 8) + 0.18 * chips + 0.05 * dust
      const crack = Math.max(0, 1 - Math.abs(fault) * 26) * Math.max(0, 0.42 - beds)
      const seam = Math.max(0, 1 - Math.abs(beds + 0.12 * shale) * 19)
      const ledge = Math.min(1, Math.max(-1, beds * 9))
      const mineral = rockMass * 19 + shale * 12
      const value =
        134 +
        rockMass * 52 +
        ledge * 12 +
        beds * 31 +
        shale * 36 +
        chips * 38 +
        dust * 40 +
        grain[i] * 34 -
        crack * 86 -
        seam * 46
      paint[k] = value + mineral
      paint[k + 1] = value - 3
      paint[k + 2] = value - 6 - mineral
      height[i] =
        beds * 1.52 +
        ledge * 0.21 +
        shale * 0.32 +
        chips * 0.54 +
        dust * 0.2 +
        grain[i] * 0.09 -
        crack * 0.55 -
        seam * 0.39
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
  rock.specularColor.set(0.044, 0.04, 0.038)
  rock.specularPower = 21
  pale.specularColor.set(0.14, 0.17, 0.21)
  pale.specularPower = 41
  new Bedding(rock)
  new Bedding(pale)
}

function slab(i: number, count: number, h: number, rise: number, roll: () => number) {
  const a = ((i - 1) * Math.PI * 2) / (count - 1) + 0.15 * roll()
  const x = i ? 0.31 * Math.sin(a) : 0,
    z = i ? 0.31 * Math.cos(a) : 0
  const top = i ? h * (0.24 + roll() * rise) : h
  const rx = i ? Math.min(0.5 - Math.abs(x), 0.22 + roll() * 0.1) : 0.45
  const rz = i ? Math.min(0.5 - Math.abs(z), 0.23 + roll() * 0.12) : 0.46
  return { x, z, top, rx, rz }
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
  const cleft = ['#684e46', '#693f38', '#447994', '#475955', '#785058'][zone]
  const tilt = roll() > 0.5 ? 1 : -1
  const needle = ice || zone === 4
  const count = needle ? 7 : 5
  for (let i = 0; i < count; i++) {
    const { x, z, top, rx, rz } = slab(i, count, h, needle ? 0.69 : 0.51, roll)
    const lean = tilt * (0.19 + roll() * 0.37),
      cut = 0.27 + roll() * 0.5
    const slope = (0.07 + roll() * 0.14) * tilt
    const split = 0.29 + roll() * 0.21
    const crown = needle ? 0.13 + roll() * 0.24 : 0.42 + roll() * 0.24
    // Keep chips independent of the random sequence used to place the next prop.
    const chip = stream(Math.floor(cut * 1e9))
    const outline = [
      [-cut, 1],
      [0.42 + chip() * 0.46, 1],
      [1, 0.19 + chip() * 0.62],
      [1, -0.22 - chip() * 0.46],
      [cut, -1],
      [-0.46 - chip() * 0.37, -1],
      [-1, -0.46 - chip() * 0.22],
      [-1, 0.29 + chip() * 0.49],
    ]
    const fault = outline.map(([u, v]) => u * slope - v * 0.075 + (chip() - 0.5) * 0.09)
    function shelf(level: number, size: number, skew: number, broken = false): Vec[] {
      return outline.map(([u, v], j) => {
        const radius = size - (broken ? chip() * 0.13 : 0)
        return [
          w * (x + rx * (u * radius + (1 - size) * lean)),
          level * top + skew * top * (broken ? fault[j] : u * slope - Math.abs(slope)),
          d * (z + rz * v * radius),
        ]
      })
    }
    function course(lower: Vec[], upper: Vec[], tint: string, shade: number) {
      for (let j = 0; j < outline.length; j++) {
        const n = (j + 1) % outline.length,
          b = lower[j],
          c = lower[n]
        const u = Math.hypot(b[0] - c[0], b[2] - c[2]) / 2.7
        k.quad(basalt, b, c, upper[n], upper[j], tint, u, (upper[j][1] - b[1]) / 2.7, shade)
      }
    }
    const foot = shelf(-0.32 / top, 1, 0)
    const waist = shelf(split, 0.94, 0.48, true)
    const notch = shelf(split + 0.043, 0.79, 0.48, true)
    const ledge = shelf(split + 0.069, 0.9, 0.48, true)
    const shoulder = shelf(0.83, needle ? 0.55 : 0.78, 0.62)
    const peak = shelf(1, crown, 1)
    course(foot, waist, color, 0.43)
    course(waist, notch, cleft, 0.84)
    course(notch, ledge, color, 0.45)
    course(ledge, shoulder, i % 3 === 1 ? edge : color, 0.74)
    course(shoulder, peak, edge, 0.81)
    for (let j = 1; j < 7; j += 2)
      k.quad(
        basalt,
        peak[0],
        peak[j],
        peak[j + 1],
        peak[j + 2],
        edge,
        w * rx * crown,
        d * rz * crown,
      )
  }
}
