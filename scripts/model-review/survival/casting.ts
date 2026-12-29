import { VertexData } from '@babylonjs/core'

const columns = 168
const rows = 88
const stride = columns + 1
const threshold = 139.5

function castProfile(x: number, y: number, inset: number) {
  const arc = (u: number, v: number, width: number, height: number) =>
    Math.exp(-(((x - u) / width) ** 2 + ((y - v) / height) ** 2))
  const skull = arc(0, 21, 10.1, 7.4)
  const eye = arc(5.96, 21.43, 3.38, 1.33)
  const forehead = arc(5, 22.35 + 0.18 * x, 4.65, 1.07)
  const cheek = arc(7.5, 19.19, 3.54, 1.34)
  const nose = arc(0, 20.7, 2.45, 2.04) - arc(1.13, 20.11, 0.72, 1.29)
  const tooth = arc(1, 16.91, 0.75, 0.95) + arc(2.61, 16.62, 0.6, 0.94)
  const taper = arc(11.9, 21.28, 8.82, 4.47)
  const prong = arc(10.23, 12.75, 3.4, 5.34)
  const bulk = 0.68 + 3.95 * skull + 1.66 * taper + 0.86 * prong
  const depth = bulk + 0.95 * forehead + 0.82 * cheek - 2.31 * eye + 1.1 * nose + 0.56 * tooth
  const t = Math.min(1, inset / (0.25 + bulk * 0.69))
  const round = Math.sqrt(t * (2 - t))
  const tip = Math.min(1, Math.max(0, (x - 17) / 2)) * Math.min(1, Math.max(0, (y - 25.3) / 2.86))
  const half =
    (0.08 + (depth - 0.08) * round) *
    (1 - 0.87 * tip) *
    (1 - 0.92 * Math.min(1, Math.max(0, 15.92 - y) / 2.52) * arc(5, 13.3, 1.3, 4.2))
  const bend = 1.08 * arc(20.3, 27.8, 3.8, 3.99) - 0.75 * arc(13.45, 21, 6.05, 2.35)
  const foot = Math.min(1, Math.max(0, (17 - y) / 4.5)) * Math.min(1, Math.max(0, (x - 6.1) / 1.45))
  const z = -25.19 - 0.0021 * x * x + bend - foot * 1.53
  const fang = Math.max(0, 15.9 - y) * arc(4.99, 13.2, 0.93, 2.4)
  const lift = 1.65 * tip ** 2 - 0.49 * fang
  return { z, half, lift, offset: foot * 1.52, shade: 0.78 + 0.22 * round - 0.36 * eye }
}

function edgeDistance(alpha: Uint8Array) {
  const field = Float32Array.from(alpha, (v) => (v > 246 ? 100 : (0.28 * (v - threshold)) / 255))
  const dx = 49 / columns
  const dy = 25 / rows
  const diagonal = Math.hypot(dx, dy)
  for (const step of [1, -1]) {
    const vertical = step * stride
    for (let j = 0; j < field.length; j++) {
      const i = step === 1 ? j : field.length - 1 - j
      if (field[i] <= 0) continue
      field[i] = Math.min(
        field[i],
        field[i - step] + dx,
        field[i - vertical] + dy,
        field[i - vertical + step] + diagonal,
        field[i - vertical - step] + diagonal,
      )
    }
  }
  const smooth = field.slice()
  for (let i = 0; i < field.length; i++)
    if (field[i] > 0)
      smooth[i] =
        0.4 * field[i] +
        0.15 * (field[i - 1] + field[i + 1] + field[i - stride] + field[i + stride])
  return smooth
}

function contour(image: HTMLImageElement) {
  const canvas = document.createElement('canvas')
  canvas.width = stride
  canvas.height = rows + 1
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Missing canvas for the stage casting')
  ctx.translate(0.5, rows + 0.5)
  ctx.scale(1, -1)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, 0, 0, columns, rows)
  const rgba = ctx.getImageData(0, 0, stride, rows + 1).data
  const alpha = new Uint8Array(stride * (rows + 1))
  for (let j = 1; j < rows; j++)
    for (let i = 1; i < columns; i++) {
      const n = j * stride + i
      alpha[n] = rgba[n * 4 + 3]
    }
  return alpha
}

export function casting(image: HTMLImageElement) {
  const alpha = contour(image)
  const distance = edgeDistance(alpha)
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const colors: number[] = []
  // Both faces and the rim share a pair of vertices at each contour crossing.
  const cache = new Map<number, number>()
  function vertex(i: number, j = i) {
    const key = Math.min(i, j) * alpha.length + Math.max(i, j)
    const present = cache.get(key)
    if (present !== undefined) return present
    const index = positions.length / 3
    cache.set(key, index)
    const t =
      i === j ? 0 : Math.min(0.98, Math.max(0.02, (threshold - alpha[i]) / (alpha[j] - alpha[i])))
    const u = ((1 - t) * (i % stride) + t * (j % stride)) / columns
    const v = ((1 - t) * Math.floor(i / stride) + t * Math.floor(j / stride)) / rows
    const x = (u - 0.5) * 49
    const y = 4 + v * 25
    const inset = i === j ? Math.max(0.05, distance[i]) : 0
    const { z, half, lift, offset, shade } = castProfile(Math.abs(x), y, inset)
    const side = x + Math.sign(x) * offset
    positions.push(side, y + lift, z + half, side, y + lift, z - half)
    const uvT = i === j ? 0 : t * 0.39 + 0.61 * (alpha[i] > threshold ? 0 : 1)
    const s = ((1 - uvT) * (i % stride) + uvT * (j % stride)) / columns
    const h = ((1 - uvT) * Math.floor(i / stride) + uvT * Math.floor(j / stride)) / rows
    const polish = Math.max(0, 1 - (y - 16.11) / 1.48) * 0.019
    const enamel = Math.abs(x) < 3.41 && y < 17.59 ? h + polish : h
    uvs.push(s, enamel, s, enamel)
    colors.push(shade, shade, shade, 1, shade, shade, shade, 1)
    return index
  }
  function plate(a: number, b: number, c: number) {
    indices.push(a, b, c, a + 1, c + 1, b + 1)
  }
  function clipped(a: number, b: number, c: number) {
    const ab = vertex(a, b),
      ac = vertex(a, c)
    if (alpha[a] > threshold) {
      plate(vertex(a), ab, ac)
      seam(ab, ac)
    } else {
      plate(ab, vertex(b), vertex(c))
      plate(ab, vertex(c), ac)
      seam(ac, ab)
    }
  }
  function seam(a: number, b: number) {
    indices.push(a, a + 1, b, b, a + 1, b + 1)
  }
  function triangle(a: number, b: number, c: number) {
    const i = alpha[a] > threshold,
      j = alpha[b] > threshold,
      k = alpha[c] > threshold
    if (i === j && j === k) {
      if (i) plate(vertex(a), vertex(b), vertex(c))
    } else if (j === k) clipped(a, b, c)
    else if (k === i) clipped(b, c, a)
    else clipped(c, a, b)
  }
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < columns; i++) {
      const n = j * stride + i
      triangle(n, n + 1, n + stride + 1)
      triangle(n, n + stride + 1, n + stride)
    }
  const data = new VertexData()
  data.positions = positions
  data.indices = indices
  data.colors = colors
  data.uvs = uvs
  data.normals = []
  VertexData.ComputeNormals(positions, indices, data.normals, { useRightHandedSystem: true })
  return data
}
