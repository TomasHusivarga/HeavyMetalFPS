import { RawTexture, type Scene, Texture } from '@babylonjs/core'
import { stream } from './land'

export function forgeFinish(scene: Scene) {
  const size = 256,
    mask = size - 1,
    random = stream(912)
  const height = Float32Array.from({ length: size * size }, () => random() * 0.08)
  const scale = new Float32Array(height.length)
  const index = (x: number, y: number) => (y & mask) * size + (x & mask)
  for (let i = 0; i < 1900; i++) {
    const x = (random() * size) | 0,
      y = (random() * size) | 0
    const radius = i < 180 ? 6 + random() * 17 : 1 + random() * 5
    const depth = random() - 0.56
    const rust = random() - 0.56
    for (let dy = -Math.floor(radius); dy <= radius; dy++)
      for (let dx = -Math.floor(radius); dx <= radius; dx++) {
        const w = Math.max(0, 1 - (dx * dx + dy * dy) / (radius * radius))
        const k = index(x + dx, y + dy)
        height[k] += depth * w * w
        scale[k] += rust * w
      }
  }
  for (let i = 0; i < 410; i++) {
    const x = random() * size,
      y = random() * size,
      slope = random() - 0.5
    const length = 3 + random() ** 3 * 43
    for (let j = 0; j < length; j++) {
      const k = index(x + j, y + slope * j)
      height[k] -= 0.17
      scale[k] -= 0.28
      scale[index(x + j, y + 1 + slope * j)] += 0.4
    }
  }
  const paint = new Uint8ClampedArray(height.length * 4),
    relief = new Uint8ClampedArray(paint.length)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = index(x, y),
        k = i * 4
      const oxide = Math.max(0, -scale[i] - 0.16)
      const value = 121 + scale[i] * 83 + height[i] * 33 + random() * 28
      paint[k] = value + oxide * 78
      paint[k + 1] = value - oxide * 14
      paint[k + 2] = value + 4 - oxide * 36
      const a = height[index(x - 1, y)] - height[index(x + 1, y)]
      const b = height[index(x, y - 1)] - height[index(x, y + 1)]
      const strength = 127 / Math.hypot(a, b, 1)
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
      scene,
      true,
      false,
      Texture.TRILINEAR_SAMPLINGMODE,
    )
    map.wrapU = map.wrapV = Texture.WRAP_ADDRESSMODE
    map.uScale = map.vScale = 3
    return map
  }
  return { grain: tile(paint), dents: tile(relief) }
}
