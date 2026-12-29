import {
  MeshBuilder as B,
  Mesh,
  Quaternion,
  type StandardMaterial,
  TransformNode,
  Vector3 as V,
  VertexBuffer,
} from '@babylonjs/core'
import type { SetDressing } from '../types'

const pivotY = 20
const pivotZ = -35.4
const tau = 2 * Math.PI
const polar = (r: number, a: number, z: number) => new V(r * Math.cos(a), r * Math.sin(a), z)
const ease = (t: number) => {
  const u = Math.max(0, Math.min(1, t))
  return u * u * (3 - 2 * u)
}

export const set: SetDressing = (scene, shop) => {
  const iron = shop.metal('Mill scale', '#524e54', 3)
  const plate = shop.metal('Receiver steel', '#aaa4a1', 1)
  const red = shop.metal('Oxide enamel', '#c43027', 1)
  const black = shop.mat('Bitumen', '#171419')
  const brass = shop.mat('Worn brass', '#cc9356')
  const copper = shop.mat('Armature', '#ad5434')
  copper.specularColor.set(0.64, 0.39, 0.2)
  const ivory = shop.mat('Fired porcelain', '#d6c6ab')
  const live = shop.mat('Carrier', '#be83ff', 1)
  const rec = shop.mat('Recording', '#ff1608', 1)
  const count = Array.from({ length: 4 }, (_, i) => shop.mat(`Beat ${i + 1}`, '#ffb448', 1))
  const batches = new Map<StandardMaterial, Mesh[]>()
  function add(m: StandardMaterial, mesh: Mesh) {
    mesh.material = m
    if (!batches.has(m)) batches.set(m, [])
    batches.get(m)?.push(mesh)
    return mesh
  }
  function finish(parent?: TransformNode) {
    for (const [m, meshes] of batches) {
      const mesh = Mesh.MergeMeshes(meshes, true, true)
      if (!mesh) throw new Error(`Cannot batch ${m.name}`)
      mesh.name = `Transmitter / ${m.name}`
      mesh.parent = parent ?? null
      mesh.isPickable = false
    }
    batches.clear()
  }
  const box = (
    m: StandardMaterial,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) => add(m, shop.box(m, x, y, z, w, h, d))
  function shaft(m: StandardMaterial, a: V, b: V, r: number, tip = r, sides = 10) {
    const axis = b.subtract(a)
    const p = add(
      m,
      B.CreateCylinder(
        m.name,
        { height: axis.length(), diameterBottom: r * 2, diameterTop: tip * 2, tessellation: sides },
        scene,
      ),
    )
    p.position.copyFrom(V.Center(a, b))
    p.rotationQuaternion = Quaternion.FromUnitVectorsToRef(
      V.Up(),
      axis.normalize(),
      new Quaternion(),
    )
    return p
  }
  function pipe(m: StandardMaterial, path: V[], radius: number, tessellation = 8) {
    return add(m, B.CreateTube(m.name, { path, radius, tessellation }, scene))
  }
  function shell(m: StandardMaterial, sections: number[][], start = 0, span = tau, steps = 48) {
    const pathArray = sections.map(([r, z]) =>
      Array.from({ length: steps + 1 }, (_, i) => polar(r, start + (span * i) / steps, z)),
    )
    return add(m, B.CreateRibbon(m.name, { pathArray, sideOrientation: Mesh.DOUBLESIDE }, scene))
  }
  function hoop(m: StandardMaterial, r: number, z: number, radius: number) {
    pipe(
      m,
      Array.from({ length: 49 }, (_, i) => polar(r, (tau * i) / 48, z)),
      radius,
    )
  }
  const dish = new TransformNode('Gimbal', scene)
  dish.position.set(0, pivotY, pivotZ)
  function reflector() {
    const profile = [
      [0.8, 0],
      [2.5, 0.24],
      [4.4, 0.78],
      [6.1, 1.56],
      [7.4, 2.4],
    ]
    for (let i = 0; i < 24; i++) {
      const a = (i * tau) / 24
      shell([red, plate, iron, plate, iron, plate][i % 6], profile, a, tau / 24, 3)
      pipe(
        brass,
        profile.map(([r, z]) => polar(r, a, z)),
        0.063,
      )
      shaft(black, polar(6.88, a, 2.22), polar(7.59, a, 2.6), 0.33, 0.41)
      shaft(
        plate,
        polar(7.52, a, 2.54),
        polar(i % 3 === 0 && i !== 18 ? 9.55 : 8.42, a + 0.047, 3.04),
        0.36,
        0,
      )
      shaft(brass, polar(6.85, a, 2.28), polar(6.85, a, 2.52), 0.14, 0.1)
      if (i % 6 === 3) shaft(copper, polar(6.1, a, 1.56), polar(0.8, a, 5.25), 0.11)
    }
    hoop(black, 7.36, 2.38, 0.36)
    hoop(copper, 7.4, 2.68, 0.17)
    hoop(live, 6.45, 1.91, 0.083)
    hoop(brass, 4.4, 0.84, 0.105)
    shaft(iron, new V(0, 0, -1.7), new V(0, 0, 0.7), 2.1, 1.6, 32)
    shaft(black, new V(0, 0, 0.7), new V(0, 0, 5.5), 1.1, 0.64, 24)
    for (let i = 0; i < 9; i++) hoop(i % 2 ? copper : live, 1.5 - i * 0.084, 0.91 + i * 0.46, 0.155)
    shell(red, [
      [0.6, 4.7],
      [1.42, 5.1],
      [1.31, 5.82],
      [0.8, 6.1],
    ])
    hoop(brass, 1.27, 5.84, 0.12)
    shaft(rec, new V(0, 0, 5.8), new V(0, 0, 6.23), 0.99, 0.74, 32)
    finish(dish)
  }
  function shutter(side: number) {
    const hinge = new TransformNode('Lens shutter', scene)
    hinge.parent = dish
    hinge.position.z = 5.61
    const latitude = (angle: number) =>
      Array.from({ length: 25 }, (_, i) => {
        const x = ((i - 12) * Math.PI) / 24
        const r = 1.48 * Math.cos(x)
        return new V(1.48 * Math.sin(x), side * r * Math.sin(angle), r * Math.cos(angle))
      })
    const pathArray = Array.from({ length: 13 }, (_, i) => latitude(i * 0.11))
    add(iron, B.CreateRibbon('Lens guard', { pathArray, sideOrientation: Mesh.DOUBLESIDE }, scene))
    pipe(brass, latitude(0.04), 0.054)
    pipe(red, latitude(0.28), 0.093)
    shaft(copper, new V(side * 1.26, 0, 0), new V(side * 1.57, 0, 0), 0.34, 0.26, 16)
    finish(hinge)
    return hinge
  }
  function base() {
    box(iron, 0, 1, -34, 29.4, 4, 16)
    box(black, 0, 3, -34, 29.6, 0.33, 16.3)
    box(plate, 0, 3.32, -34, 29.7, 0.32, 16.5)
    box(iron, 0, 6, -34, 14, 5.5, 10)
    box(black, 0, 8.85, -34, 15, 0.53, 11)
    box(red, 0, 9.21, -34, 15.2, 0.25, 11.2)
    for (let i = -6; i <= 6; i++) {
      box(black, i * 2.15, 1.44, -25.94, 1.96, 2.66, 0.25)
      box(i % 3 === 0 ? red : iron, i * 2.15, 1.44, -25.72, 1.82, 2.5, 0.27)
      vent(i * 2.15, i % 3 === 0)
      for (const s of [-1, 1])
        for (const y of [0.44, 2.44])
          shaft(
            brass,
            new V(i * 2.15 + s * 0.69, y, -25.61),
            new V(i * 2.15 + s * 0.69, y, -25.5),
            0.09,
            0.08,
            6,
          )
    }
  }
  function vent(x: number, marked: boolean) {
    box(black, x, 1.8, -25.57, 1.39, 1.21, 0.088)
    for (let i = 0; i < 5; i++) {
      box(marked ? brass : plate, x, 1.37 + i * 0.21, -25.48, 1.26, 0.092, 0.18).rotation.x = 0.42
    }
    for (const s of [-1, 1]) {
      box(black, x + s * 0.84, 1.53, -25.54, 0.065, 1.39, 0.12)
      box(copper, x + s * 0.84, 1.55, -25.47, 0.05, 1.27, 0.065)
    }
  }
  function mast(s: number) {
    for (const z of [-40.4, -42.1]) {
      shaft(iron, new V(s * 6, 8, z), new V(s * 0.7, 29, z), 0.58, 0.22)
      for (let j = 0; j < 5; j++) {
        const w = 5.75 - j,
          y = 9 + j * 4
        shaft(j % 2 ? red : plate, new V(s * w, y, z), new V(-s * (w - 1), y + 4, z), 0.16)
        if (z === -40.4) shaft(black, new V(s * w, y, z), new V(s * w, y, -42.1), 0.2)
      }
    }
    box(iron, s * 5.8, 5.9, -40.2, 2.1, 5.4, 5.2)
    box(red, s * 5.8, 8.66, -40.2, 2.32, 0.38, 5.4)
    shaft(black, new V(s * 5.9, 8.7, -40.35), new V(s * 3, 19.5, -42.1), 0.26)
    shaft(iron, new V(s * 3, 19.75, -40.4), new V(0, pivotY, -36.7), 0.45)
    shaft(iron, new V(s * 3, 19.75, -40.4), new V(s * 3, 19.75, -42.1), 0.44)
    box(copper, s * 1.67, 25.72, -41.3, 0.52, 1.94, 0.54)
    for (let i = 0; i < 3; i++)
      shaft(brass, new V(s * 2, 25 + i * 0.7, -41), new V(s * 1.54, 25 + i * 0.7, -41.3), 0.15)
  }
  function transformer(s: number) {
    const x = 12 * s
    const post = (y: number) => new V(x, y, -33)
    shaft(iron, post(3), post(10), 2.23, 1.46, 16)
    shaft(black, post(10), post(21.9), 0.77)
    for (let i = 0; i < 15; i++) {
      const y = 10 + i * 0.74
      shaft(i % 5 === 0 ? red : ivory, post(y), post(y + 0.38), 1.48, 0.89, 20)
      shaft(copper, post(y + 0.38), post(y + 0.57), 0.88, 0.88, 20)
    }
    for (let j = 0; j < 3; j++) {
      const y = 21 + j * 0.54
      shaft(copper, post(y), post(y + 0.46), 1.94, 1.78, 24)
      shaft(live, post(y + 0.46), post(y + 0.54), 1.57, 1.57, 24)
    }
    shaft(plate, post(22.62), post(25), 0.78, 0)
    for (let j = 0; j < 3; j++) {
      pipe(
        black,
        Array.from({ length: 17 }, (_, k) => {
          const t = k / 16
          return new V(
            s * (12 - 10 * t),
            20 + j * 0.7 + 5 * t - 4 * Math.sin(t * Math.PI),
            -33 - 8 * t,
          )
        }),
        0.083,
      )
    }
    pipe(
      copper,
      Array.from({ length: 257 }, (_, i) => {
        const a = (i * tau) / 16
        return new V(x + Math.cos(a) * 2.12, 3.8 + i * 0.022, -33 + Math.sin(a) * 2.12)
      }),
      0.143,
    )
    for (const y of [3.65, 9.6]) shaft(red, post(y - 0.22), post(y + 0.22), 2.43, 2.43, 24)
  }
  function horn(s: number, i: number) {
    const mouth = new V(s * (5.52 + i * 2.68), 6.4 + i * 3.94, -27.65)
    const angle = s * (0.17 + 0.28 * i)
    const orient = (p: Mesh) => {
      p.position.copyFrom(mouth)
      p.rotation.set(0.16, angle, 0)
    }
    orient(
      shell(
        red,
        [
          [0.58, -5.7],
          [0.78, -3.3],
          [1.16, -1.53],
          [1.74, -0.48],
          [2, 0],
        ],
        0,
        tau,
        24,
      ),
    )
    orient(
      shell(
        black,
        [
          [0.01, -3.35],
          [0.7, -3.15],
          [1, -1.53],
          [1.65, -0.48],
          [1.89, 0],
        ],
        0,
        tau,
        24,
      ),
    )
    orient(
      shell(
        brass,
        [
          [1.88, -0.15],
          [1.9, 0.05],
          [2.08, 0.06],
          [2.04, -0.23],
        ],
        0,
        tau,
        24,
      ),
    )
    orient(
      shell(
        live,
        [
          [0.02, -2.91],
          [0.69, -2.91],
          [0.75, -3.04],
        ],
        0,
        tau,
        24,
      ),
    )
    orient(
      shell(
        copper,
        [
          [0.72, -2.91],
          [0.78, -2.82],
          [0.83, -2.84],
        ],
        0,
        tau,
        24,
      ),
    )
    for (let k = -2; k <= 2; k++) {
      const edge = (h: number) =>
        mouth.add(new V(k * 0.53 * Math.cos(angle), h, -k * 0.53 * Math.sin(angle) + 0.16 * h))
      const y = Math.sqrt(3.9 - (k * 0.53) ** 2)
      shaft(ivory, edge(y), edge(y - 0.55 - 0.3 * Math.abs(k)), 0.23, 0)
      shaft(brass, edge(-y), edge(-y + 0.47), 0.18, 0)
    }
    shaft(iron, new V(s * 5, 5, -34), mouth.add(new V(-s, 0, -3)), 0.44)
  }
  reflector()
  const upper = shutter(1)
  const lower = shutter(-1)
  base()
  for (const s of [-1, 1]) {
    mast(s)
    transformer(s)
    horn(s, 0)
    horn(s, 1)
  }
  shaft(black, new V(0, pivotY, -42.4), new V(0, pivotY, pivotZ), 1.48)
  box(red, 0, 28.93, -41.25, 2.42, 0.59, 2.45)
  shaft(plate, new V(0, 29, -41.25), new V(0, 30.9, -41.25), 0.47, 0)
  box(black, 0, 6.28, -28.64, 7.24, 4.68, 1)
  shop.label('DEAD AIR', 0, 6.05, -28.1, 6.52, '#ffc471').isPickable = false
  for (let i = -7; i <= 7; i++) {
    box(i % 2 ? copper : brass, i * 0.41, 4.7, -28.11, 0.17, 0.73, 0.11).rotation.z = -0.49
  }
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 1.58
    box(brass, x, 7.9, -28.12, 1.32, 1.28, 0.25)
    box(black, x, 7.9, -27.94, 1.23, 1.19, 0.25)
    box(count[i], x, 7.9, -27.8, 0.99, 0.96, 0.16)
    for (let j = 0; j <= i; j++) box(ivory, x + (j - i / 2) * 0.19, 6.97, -28.11, 0.095, 0.34, 0.12)
  }
  finish()

  function makeArcs(s: number) {
    const points = Array.from({ length: 19 }, () => V.Zero())
    const forks = [points, Array.from({ length: 9 }, () => V.Zero())]
    return forks.map((path, f) => {
      const targetX = s * (f ? 9.3 : 7.4)
      const from = f ? points[8] : new V(s * 11, 21.8, -33)
      const widths = path.map((_, i) => (f ? 0.064 * (1 - i / (path.length - 1)) : 0.104))
      const mesh = new Mesh('Carrier fork', scene)
      const vertices = new Float32Array(path.length * 6)
      const indices: number[] = []
      for (let j = 2; j < 2 * path.length; j++) indices.push(j - 2, j - 1, j)
      mesh.setVerticesData(VertexBuffer.PositionKind, vertices, true)
      mesh.setIndices(indices)
      mesh.material = live
      mesh.isPickable = false
      return (t: number, pitch: number, charge: number) => {
        mesh.setEnabled(charge > 0)
        if (!charge) return
        const endY = pivotY - 2.65 * Math.sin(pitch),
          endZ = pivotZ + 2.65 * Math.cos(pitch)
        for (let i = 0; i < path.length; i++) {
          const u = i / (path.length - 1)
          const jitter = Math.sin(Math.PI * u)
          const p = path[i]
          p.x = from.x + (targetX - from.x) * u + 0.27 * jitter * Math.sin(i * 17 + t * 10)
          p.y =
            from.y +
            ((f ? 22.9 : endY) - from.y) * u +
            jitter * (0.51 * Math.sin(i * 39 + t * 14 + s) + 0.4 * Math.cos(i * 21 - t * 9))
          p.z = from.z + (endZ - from.z) * u + 0.45 * jitter * Math.sin(i * 24 + t * 6)
          const width = widths[i] * charge
          p.toArray(vertices, i * 6)
          p.toArray(vertices, i * 6 + 3)
          vertices[i * 6] += s * width * 0.73
          vertices[i * 6 + 3] -= s * width * 0.73
          vertices[i * 6 + 1] -= width
          vertices[i * 6 + 4] += width
        }
        mesh.updateVerticesData(VertexBuffer.PositionKind, vertices, true)
      }
    })
  }
  const arcs = [-1, 1].flatMap(makeArcs)
  live.backFaceCulling = false
  let cut: number | undefined
  return ({ time, power }) => {
    if (!power) cut = undefined
    else if (cut === undefined || time < cut) cut = time
    const elapsed = cut === undefined ? 0 : time - cut
    const charge = 1 - ease(elapsed / 0.73)
    const drop = ease(elapsed / 2.5)
    const pitch = (0.21 + 0.17 * Math.sin(time * 0.72)) * (1 - drop) + 0.84 * drop
    dish.rotation.x = pitch
    upper.rotation.x = -1.24 * (1 - ease((elapsed - 0.24) / 0.78))
    lower.rotation.x = -upper.rotation.x
    live.emissiveColor.set(0.8 * charge, 0.32 * charge, 1.85 * charge)
    rec.emissiveColor.set(2 * charge, 0.044 * charge, 0.01 * charge)
    count.forEach((lamp, i) => {
      const phase = (time % 3.2) - i * 0.65
      const output = charge * ease(phase / 0.21) * (1 - ease((phase - 2.57 + i * 0.65) / 0.57))
      lamp.emissiveColor.set(1.7 * output, 0.71 * output, 0.21 * output)
    })
    for (const arc of arcs) arc(time, pitch, charge)
  }
}
