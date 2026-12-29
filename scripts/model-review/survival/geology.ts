import { MaterialPluginBase, RawTexture, type StandardMaterial, Texture } from '@babylonjs/core'
import { stream } from './land'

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
