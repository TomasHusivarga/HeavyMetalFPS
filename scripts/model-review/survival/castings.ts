import {
  Color3,
  Material,
  Mesh,
  type Scene,
  type StandardMaterial,
  Vector3 as V,
  VertexData,
} from '@babylonjs/core'

export type Vec = [number, number, number]
type UV = [number, number]
type Finish = StandardMaterial
type Geometry = { p: number[]; uv: number[]; index: number[]; color: number[]; m: Finish }
const colors = new Map<string, Color3>()
function rgb(tint: string) {
  let c = colors.get(tint)
  if (!c) {
    c = Color3.FromHexString(tint)
    colors.set(tint, c)
  }
  return c
}

export function ironworks(scene: Scene) {
  const batches = new Map<string, Geometry>()
  let cell = '',
    x0 = 0,
    y0 = 0,
    z0 = 0,
    s = 0,
    c = 1
  function at(x: number, y: number, z: number, angle = 0) {
    x0 = x
    y0 = y
    z0 = z
    s = Math.sin(angle)
    c = Math.cos(angle)
    cell = Math.floor(x / 48) + ':' + Math.floor(z / 48) + ':'
  }
  function project([x, y, z]: Vec): Vec {
    return [x0 + x * c + z * s, y0 + y, z0 + z * c - x * s]
  }
  function group(m: Finish) {
    const key = cell + m.uniqueId
    let data = batches.get(key)
    if (!data) {
      data = { p: [], uv: [], index: [], color: [], m }
      batches.set(key, data)
    }
    return data
  }
  function put(data: Geometry, p: Vec, tint: Color3, shade: number, u: number, v: number) {
    const [x, y, z] = project(p)
    data.p.push(x, y, z)
    data.uv.push(u, v)
    data.color.push(tint.r * shade, tint.g * shade, tint.b * shade, 1)
  }
  function quad(
    m: Finish,
    a: Vec,
    b: Vec,
    h: Vec,
    k: Vec,
    tint = '#ffffff',
    u = 1,
    v = 1,
    lower = 1,
    corners?: [UV, UV, UV, UV],
  ) {
    const data = group(m),
      start = data.p.length / 3,
      ink = rgb(tint)
    put(data, a, ink, lower, corners?.[0][0] ?? 0, corners?.[0][1] ?? 0)
    put(data, b, ink, lower, corners?.[1][0] ?? u, corners?.[1][1] ?? 0)
    put(data, h, ink, 1, corners?.[2][0] ?? u, corners?.[2][1] ?? v)
    put(data, k, ink, 1, corners?.[3][0] ?? 0, corners?.[3][1] ?? v)
    data.index.push(start, start + 1, start + 2, start, start + 2, start + 3)
  }
  function box(
    m: Finish,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tint = '#ffffff',
    tile = 3.4,
  ) {
    const l = x - w * 0.5,
      r = x + w * 0.5,
      b = y - h * 0.5,
      t = y + h * 0.5,
      f = z + d * 0.5,
      k = z - d * 0.5
    const u = w / tile,
      v = h / tile,
      q = d / tile,
      ao = h > 2 ? 0.62 : 0.87
    quad(m, [l, b, f], [r, b, f], [r, t, f], [l, t, f], tint, u, v, ao)
    quad(m, [r, b, k], [l, b, k], [l, t, k], [r, t, k], tint, u, v, ao)
    quad(m, [r, b, f], [r, b, k], [r, t, k], [r, t, f], tint, q, v, ao)
    quad(m, [l, b, k], [l, b, f], [l, t, f], [l, t, k], tint, q, v, ao)
    quad(m, [l, t, f], [r, t, f], [r, t, k], [l, t, k], tint, u, q)
    quad(m, [l, b, k], [r, b, k], [r, b, f], [l, b, f], tint, u, q)
  }
  function pipe(
    m: Finish,
    a: Vec,
    b: Vec,
    r: number,
    top = r,
    tint = '#ffffff',
    n = 8,
    cap = true,
  ) {
    const axis = new V(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const length = axis.length()
    if (length < 0.0001) return
    axis.normalize()
    const u = V.Cross(axis, Math.abs(axis.y) > 0.96 ? V.Right() : V.Up()).normalize()
    const v = V.Cross(axis, u)
    const ink = rgb(tint)
    const data = group(m)
    const start = data.p.length / 3
    const amp = (Math.PI * (top + r)) / 3
    for (let i = 0; i <= n; i++) {
      const phase = (i * Math.PI * 2) / n
      const dx = u.x * Math.cos(phase) + v.x * Math.sin(phase)
      const dy = u.y * Math.cos(phase) + v.y * Math.sin(phase)
      const dz = u.z * Math.cos(phase) + v.z * Math.sin(phase)
      put(data, [a[0] + r * dx, a[1] + r * dy, a[2] + r * dz], ink, 0.85, (i / n) * amp, 0)
      put(
        data,
        [b[0] + top * dx, b[1] + top * dy, b[2] + top * dz],
        ink,
        1,
        (i / n) * amp,
        length / 3,
      )
      if (!i) continue
      const k = start + i * 2
      data.index.push(k - 2, k, k + 1, k - 2, k + 1, k - 1)
    }
    if (!cap) return
    function endFace(mid: Vec, rad: number, reverse: 0 | 1) {
      if (rad < 0.001) return
      const base = data.p.length / 3
      put(data, mid, ink, 1, 0.5, 0.5)
      for (let i = 0; i <= n; i++) {
        const angle = (i * Math.PI * 2) / n
        const x = Math.cos(angle),
          y = Math.sin(angle)
        put(
          data,
          [
            mid[0] + rad * (u.x * x + v.x * y),
            mid[1] + rad * (u.y * x + v.y * y),
            mid[2] + rad * (u.z * x + v.z * y),
          ],
          ink,
          1,
          0.5 + x * 0.5,
          0.5 + y * 0.5,
        )
        if (i) data.index.push(base, base + i + 1 - reverse, base + i + reverse)
      }
    }
    endFace(a, r, 0)
    endFace(b, top, 1)
  }
  function cable(m: Finish, a: Vec, b: Vec, drop: number, r: number, tint = '#ffffff', steps = 10) {
    let last = a
    for (let i = 1; i <= steps; i++) {
      const t = i / steps
      const p: Vec = [
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t - 4 * drop * t * (1 - t),
        a[2] + (b[2] - a[2]) * t,
      ]
      pipe(m, last, p, r, r, tint, 5, false)
      last = p
    }
  }
  function ring(
    m: Finish,
    x: number,
    y: number,
    z: number,
    r: number,
    width: number,
    tint = '#ffffff',
    n = 16,
    horizontal = false,
  ) {
    let last: Vec = [x + r, y, z]
    for (let i = 1; i <= n; i++) {
      const a = (2 * Math.PI * i) / n,
        v = Math.sin(a) * r
      const p: Vec = [x + r * Math.cos(a), y + (horizontal ? 0 : v), z + (horizontal ? v : 0)]
      pipe(m, last, p, width, width, tint, 6, false)
      last = p
    }
  }
  function finish(label: string, freeze = true) {
    const meshes: Mesh[] = []
    for (const [key, d] of batches) {
      const data = new VertexData()
      const normals: number[] = []
      VertexData.ComputeNormals(d.p, d.index, normals, { useRightHandedSystem: true })
      data.positions = d.p
      data.normals = normals
      data.colors = d.color
      data.indices = d.index
      data.uvs = d.uv
      const mesh = new Mesh(label + ' ' + key, scene)
      data.applyToMesh(mesh)
      mesh.sideOrientation = Material.CounterClockWiseSideOrientation
      mesh.material = d.m
      mesh.isPickable = false
      mesh.receiveShadows = true
      if (freeze) mesh.freezeWorldMatrix()
      meshes.push(mesh)
    }
    batches.clear()
    return meshes
  }
  at(0, 0, 0)
  return { at, box, pipe, quad, cable, ring, finish, project }
}
export type Ironworks = ReturnType<typeof ironworks>
