import type { AbstractMesh, Skeleton } from '@babylonjs/core'

const mergeGapBytes = 4 * 1024

function spring() {
  return { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }
}
type Spring = ReturnType<typeof spring>
function advance(s: Spring, k: number, x: number, y: number, z: number) {
  const damping = 1.27 * Math.sqrt(k)
  s.vx += ((x - s.x) * k - s.vx * damping) / 120
  s.vy += ((y - s.y) * k - s.vy * damping) / 120
  s.vz += ((z - s.z) * k - s.vz * damping) / 120
  s.x += s.vx / 120
  s.y += s.vy / 120
  s.z += s.vz / 120
}

function bind(mesh: AbstractMesh, hair: boolean) {
  const uv = mesh.getVerticesData(hair ? 'uv' : 'uv2')
  const positions = mesh.getVerticesData('position')
  if (!uv || !positions) throw new Error('Missing motion coordinates')
  const base = Float32Array.from(positions)
  const data = base.slice()
  mesh.setVerticesData('position', data, true)
  const engine = mesh.getScene().getEngine()
  const spans: { start: number; end: number }[] = []
  const groups = Array.from({ length: hair ? 49 : 27 }, () => ({
    root: spring(),
    tip: spring(),
    indices: [] as number[],
    weights: [] as number[],
    center: 0,
  }))
  for (let i = 0; i < uv.length / 2; i++) {
    const id = Math.round(uv[i * 2] * 256)
    if (id === 0) continue
    const start = i * 3
    const previous = spans[spans.length - 1]
    if (previous && (start - previous.end) * data.BYTES_PER_ELEMENT <= mergeGapBytes)
      previous.end = start + 3
    else spans.push({ start, end: start + 3 })
    const g = groups[id]
    const free = Math.max(0, (uv[i * 2 + 1] - 0.16) / 0.84)
    g.indices.push(start)
    g.weights.push(free)
    g.center += base[start]
  }
  for (const g of groups.slice(1)) {
    if (!g.indices.length) throw new Error('Missing cloth or mane group')
    g.center /= g.indices.length
  }
  const chunks = spans.map(({ start, end }) => data.subarray(start, end))
  function upload() {
    for (const { indices, weights, root, tip } of groups) {
      for (let i = 0; i < indices.length; i++) {
        const j = indices[i],
          w = weights[i]
        const a = 2 * w * (1 - w),
          b = w * w
        data[j] = base[j] + a * root.x + b * tip.x
        data[j + 1] = base[j + 1] + a * root.y + b * tip.y
        data[j + 2] = base[j + 2] + a * root.z + b * tip.z
      }
    }
    // VertexBuffer.updateDirectly discards the CPU copy needed for context restoration.
    const buffer = mesh.getVertexBuffer('position')?.getBuffer()
    if (buffer)
      for (const chunk of chunks) engine.updateDynamicVertexBuffer(buffer, chunk, chunk.byteOffset)
  }
  return { groups, upload }
}

function driveGroup(
  group: { root: Spring; tip: Spring; center: number },
  i: number,
  hair: boolean,
  forces: {
    speed: number
    time: number
    drive: number[]
    down: number
    bounce: number
    gust: number
  },
) {
  const { speed, time, drive, down, bounce, gust } = forces
  const { root, tip, center } = group

  const tail = !hair && i === 20
  const fitted = !hair && i > 20
  const flex = hair || tail ? 1 : fitted ? 0.09 : 0.64
  const k = (hair ? 202 : tail ? 165 : 345) + (i % 7) * 17
  const wave = Math.sin(time * (4 + (i % 4)) + i * 2.7)
  const flutter = Math.sin(11 * time + i * 0.53)
  const lift = drive[center < 0.07 ? 0 : 1]
  const x = flex * (0.013 * wave + 0.012 * speed * flutter + 0.165 * gust - speed * speed * 0.002)
  const dy =
    hair || tail
      ? 0.076 * down + 0.012 * speed + 0.03 * wave + 0.08 * gust
      : flex * (0.05 * bounce + 0.02 * flutter + 0.34 * lift)
  const dz =
    hair || tail
      ? -0.023 * speed + 0.018 * flutter - 0.045 * gust
      : flex * ((i <= 8 ? 0.7 * lift : -0.016 * speed - 0.32 * lift) + 0.024 * wave - 0.06 * gust)
  advance(root, k * 1.6, x * 0.38, dy * 0.4, dz * 0.42)
  advance(tip, k, x * 0.45 + root.x * 1.38, dy * 0.42 + root.y * 1.35, dz * 0.42 + root.z * 1.36)
}

export function razorFabric(meshes: AbstractMesh[], rig: Skeleton) {
  function get(name: string, hair: boolean) {
    const mesh = meshes.find((m) => m.name === name)
    if (!mesh) throw new Error(`Missing ${name}`)
    return bind(mesh, hair)
  }
  const mane = get('Mane', true),
    cloth = get('Pit Razor', false)
  function joint(name: string) {
    const node = rig.bones.find((b) => b.name === name)?.getTransformNode()
    if (!node) throw new Error(`Missing ${name}`)
    return node
  }
  const head = joint('Skull'),
    hips = joint('Hips')
  const knees = [joint('ShinL'), joint('ShinR')]
  let lastHead = 0,
    lastHip = 0,
    wind = 0
  function tick(speed: number, heading: number, time: number) {
    const y = head.computeWorldMatrix(true).getTranslation().y
    const h = hips.computeWorldMatrix(true).getTranslation().y
    const down = lastHead ? Math.max(-2, Math.min(2, (lastHead - y) * 120)) : 0
    const bounce = lastHip ? Math.max(-2, Math.min(2, (lastHip - h) * 120)) : 0
    lastHead = y
    lastHip = h
    const hip = hips.getAbsolutePosition()
    const drive = knees.map((node) => {
      const p = node.computeWorldMatrix(true).getTranslation().subtract(hip)
      return Math.max(0, p.z * Math.cos(heading) + p.x * Math.sin(heading) - 0.19)
    })
    wind = Math.max(0, wind - 1 / 120)
    const gust = Math.sin((Math.PI * wind) / 0.55)
    for (const layer of [mane, cloth]) {
      for (let i = 1; i < layer.groups.length; i++) {
        driveGroup(layer.groups[i], i, layer === mane, { speed, time, drive, down, bounce, gust })
      }
    }
  }
  return {
    tick,
    reset() {
      lastHead = lastHip = wind = 0
      for (const layer of [mane, cloth])
        for (const { root, tip } of layer.groups) {
          root.x = root.y = root.z = root.vx = root.vy = root.vz = 0
          tip.x = tip.y = tip.z = tip.vx = tip.vy = tip.vz = 0
        }
    },
    upload() {
      mane.upload()
      cloth.upload()
    },
    gust() {
      wind = 0.55
    },
  }
}
