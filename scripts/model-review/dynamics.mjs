import { Matrix, Quaternion, Vector3 as V } from '@babylonjs/core'

const dt = 1 / 60
const run = 37
const links = 4 * run
const columns = 7
const panel = 30 * columns

function particle(rest, fixed, chain) {
  return {
    rest,
    p: rest.clone(),
    prev: rest.clone(),
    w: fixed ? 0 : 1,
    chain,
    rotation: Matrix.Identity(),
  }
}
function bind(mesh, points, chain) {
  const uv = mesh.getVerticesData('uv2')
  const ids = Uint16Array.from(
    { length: uv.length / 2 },
    (_, i) => Math.round(uv[i * 2] * 4096) - 1,
  )
  const attributes = ['position', 'normal', 'tangent'].map((name) => {
    const original = Float32Array.from(mesh.getVerticesData(name))
    const data = original.slice()
    mesh.setVerticesData(name, data, true)
    return { name, original, data, stride: name === 'tangent' ? 4 : 3 }
  })
  if (!chain) {
    ids.forEach((id, i) => {
      const row = Math.floor(((id - links) % panel) / columns)
      points[id] ??= particle(V.FromArray(attributes[0].original, i * 3), row < 4, false)
    })
  }
  const v = new V()
  function upload() {
    for (const { name, original, data, stride } of attributes) {
      const position = name === 'position'
      for (let i = 0; i < ids.length; i++) {
        const a = points[ids[i]]
        const k = i * stride
        v.copyFromFloats(original[k], original[k + 1], original[k + 2])
        if (position) v.subtractInPlace(a.rest)
        V.TransformNormalToRef(v, a.rotation, v)
        if (position) v.addInPlace(a.p)
        v.toArray(data, k)
      }
      mesh.updateVerticesData(name, data)
    }
  }
  return { ids, upload }
}

function constraints(points, cloth, indices) {
  const edges = []
  const seen = new Set()
  function connect(i, j, strength = 1) {
    const key = Math.min(i, j) * points.length + Math.max(i, j)
    if (seen.has(key)) return
    seen.add(key)
    const a = points[i],
      b = points[j]
    if (a.w + b.w)
      edges.push({ a, b, length: V.Distance(a.rest, b.rest), weight: strength / (a.w + b.w) })
  }
  for (let i = 1; i < links; i++) if (i % run) connect(i - 1, i)
  for (let k = 0; k < indices.length; k += 3) {
    for (let j = 0; j < 3; j++) connect(cloth[indices[k + j]], cloth[indices[k + ((j + 1) % 3)]])
  }
  points.forEach((_, i) => {
    if (
      i >= links &&
      (i - links) % panel >= 2 * columns &&
      points[i - columns] &&
      points[i - 2 * columns]
    )
      connect(i, i - 2 * columns, 0.32)
  })
  return edges
}
function solve(edges, reverse) {
  const delta = new V()
  for (let i = 0; i < edges.length; i++) {
    const { a, b, length, weight } = edges[reverse ? edges.length - 1 - i : i]
    b.p.subtractToRef(a.p, delta)
    delta.scaleInPlace(weight * (1 - length / Math.max(0.000001, delta.length())))
    if (a.w) a.p.addInPlace(delta)
    if (b.w) b.p.subtractInPlace(delta)
  }
}
function move(a, time, pulse, speed, impact) {
  if (!a.w) return
  const { p, prev, rest: r, chain } = a
  const wave = Math.sin(time * 4 + r.z * 3 + r.y * 2)
  const wind = wave + 0.45 * Math.sin(time * 6 - r.x * 3 + r.z)
  const drag = chain ? 0.969 : 0.934
  const spring = chain ? 24 : 19
  const x = p.x,
    y = p.y,
    z = p.z
  p.x +=
    (x - prev.x) * drag +
    dt *
      dt *
      ((r.x - x) * spring -
        speed * speed * 0.07 +
        wind * (chain ? 0.85 : 2.6) +
        pulse * (chain ? 7 : 15))
  p.y +=
    (y - prev.y) * drag +
    dt *
      dt *
      ((r.y - y) * spring +
        (chain ? -1.8 : -1.3 + wind * 2.2) +
        -impact * 6 +
        pulse * (chain ? 3 : 12 + wave * 5))
  p.z +=
    (z - prev.z) * drag +
    dt * dt * ((r.z - z) * spring - speed * (chain ? 0.45 : 1.55) + wave - pulse * (chain ? 5 : 12))
  prev.set(x, y, z)
}
function limit({ p, rest: r, chain }) {
  const side = Math.sign(r.x)
  const flank = Math.min(Math.abs(r.x), 1.27)
  p.x = side * Math.max(flank, side * p.x)
  const distance = V.Distance(r, p)
  const max = chain ? 0.35 : 0.72
  if (distance > max)
    p.subtractInPlace(r)
      .scaleInPlace(max / distance)
      .addInPlace(r)
}
function orient(points) {
  const from = new V(),
    to = new V(),
    q = new Quaternion()
  points.forEach((p, i) => {
    const n = p.chain ? 1 : columns
    const row = p.chain ? i % run : Math.floor(((i - links) % panel) / columns)
    const a = row > 0 ? (points[i - n] ?? p) : p
    const b = row < (p.chain ? run - 1 : 29) ? (points[i + n] ?? p) : p
    b.rest.subtractToRef(a.rest, from)
    b.p.subtractToRef(a.p, to)
    Quaternion.FromUnitVectorsToRef(from.normalize(), to.normalize(), q)
    q.toRotationMatrix(p.rotation)
  })
}
export function makeDynamics(meshes) {
  const points = Array.from({ length: links }, (_, i) => {
    const j = Math.floor(i / run) % 2,
      t = (i % run) / (run - 1),
      s = Math.sin(Math.PI * t)
    const rest = new V(
      (i < links / 2 ? 1 : -1) * (2.29 + (2.98 - j * 0.75) * s - 0.53 * t),
      6.85 - 1.89 * t - (0.44 + j * 2.35) * s,
      1.42 - 5.4 * t,
    ).scale(0.5)
    return particle(rest, t === 0 || t === 1, true)
  })
  const chains = bind(
    meshes.find((m) => m.name === 'Chains'),
    points,
    true,
  )
  const mesh = meshes.find((m) => m.name === 'Shroud')
  const cloth = bind(mesh, points, false)
  if (new Set(chains.ids).size !== links || new Set(cloth.ids).size !== 2088)
    throw new Error('Unexpected attachment topology')
  const all = constraints(points, cloth.ids, mesh.getIndices())
  const edges = all.filter((e) => e.a.chain)
  const fabricEdges = all.filter((e) => !e.a.chain)
  let time = 0,
    remaining = 0,
    elapsed = 0
  function update() {
    orient(points)
    chains.upload()
    cloth.upload()
  }
  function step(seconds, speed = 0, impact = 0) {
    remaining += seconds
    if (remaining + 1e-9 < dt) return
    while (remaining + 1e-9 >= dt) {
      remaining -= dt
      time += dt
      const pulse = Math.sin(Math.PI * Math.min(1, elapsed / 0.29))
      elapsed += dt
      points.forEach((a) => {
        move(a, time, pulse, speed, impact)
      })
      for (let j = 0; j < 5; j++) {
        solve(fabricEdges, j % 2)
        points.forEach(limit)
      }
      for (let j = 0; j < 40; j++) {
        solve(edges, j % 2)
        for (let i = 0; i < links; i++) limit(points[i])
      }
    }
    update()
  }
  function reset() {
    time = remaining = 0
    elapsed = 1
    for (const a of points.filter(Boolean)) {
      a.p.copyFrom(a.rest)
      a.prev.copyFrom(a.rest)
    }
    update()
  }
  function metrics() {
    let chain = 0,
      fabric = 0,
      pins = 0,
      stretch = 0
    points.forEach((a) => {
      const d = V.Distance(a.p, a.rest)
      if (!a.w) pins = Math.max(pins, d)
      else if (a.chain) chain = Math.max(chain, d)
      else fabric = Math.max(fabric, d)
    })
    for (const { a, b, length } of edges)
      if (a.chain) stretch = Math.max(stretch, V.Distance(a.p, b.p) / length - 1)
    return { chain, fabric, pins, stretch }
  }
  reset()
  return {
    step,
    reset,
    metrics,
    gust() {
      elapsed = 0
    },
  }
}
