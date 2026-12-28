import { MeshBuilder as B, type Scene, Vector3 as V } from '@babylonjs/core'
import { elevation, liftDrop, onLift, type Point, ray, walls } from './map'
import type { Emit, Game } from './rules'
import { workshop } from './steel'
export function impacts(scene: Scene) {
  const { mat } = workshop(scene)
  const red = mat('blood', '#780407'),
    wet = mat('pool', '#450709'),
    orange = mat('spark', '#ff9d32', 2),
    iron = mat('shrapnel', '#65534a')
  red.specularColor.set(0.53, 0.27, 0.25)
  wet.specularColor.set(0.4, 0.25, 0.23)
  const sparks = Array.from({ length: 110 }, () => {
    const m = B.CreateIcoSphere('shard', { radius: 0.5, subdivisions: 1, flat: false }, scene)
    m.isVisible = false
    return { m, v: new V(), life: 0 }
  })
  const stains = Array.from({ length: 96 }, () => {
    const m = B.CreateSphere('spatter', { diameter: 1, segments: 10 }, scene)
    const vertices = m.getVerticesData('position')
    if (vertices) {
      const phase = Math.random() * Math.PI * 2
      for (let i = 0; i < vertices.length; i += 3) {
        const x = vertices[i],
          y = vertices[i + 1],
          z = vertices[i + 2]
        const ripple =
          1 +
          0.18 * Math.sin(13 * x + phase) * Math.cos(17 * z + 9 * y) +
          0.12 * Math.sin(29 * z + phase + 18 * x - 17 * y)
        for (let axis = 0; axis < 3; axis++) vertices[i + axis] *= ripple
      }
      m.setVerticesData('position', vertices)
    }
    m.material = wet
    m.isVisible = false
    return m
  })
  let index = 0,
    ink = 0
  function emit(g: Game, ...[name, p, y = 1]: Parameters<Emit>) {
    if (!['blood', 'gib', 'steel'].includes(name)) return
    const kill = name === 'gib',
      metal = name === 'steel',
      dx = Math.sin(g.yaw),
      dz = -Math.cos(g.yaw)
    const kick = metal ? -4 : kill ? 8 : 4
    const count = kill ? 42 : 14
    for (let j = 0; j < count; j++) shard(p, y, metal, kill, j, dx * kick, dz * kick)
    if (!metal) for (let j = 0; j < (kill ? 14 : 4); j++) stain(g, p, kill, j)
  }
  function shard(
    p: Point,
    y: number,
    metal: boolean,
    kill: boolean,
    j: number,
    dx: number,
    dz: number,
  ) {
    const s = sparks[index++ % sparks.length],
      size = metal ? 0.024 : Math.random() * (kill ? 0.17 : 0.09) + 0.02
    s.m.isVisible = true
    s.m.material = metal ? orange : kill && j % 6 === 0 ? iron : red
    s.m.position.set(p.x, y, p.z)
    const width = metal ? size : size * 0.68
    s.m.scaling.set(width, width * 0.82, size * (metal ? 4 : 1.75))

    s.v.set(dx + Math.random() * 9 - 4.5, Math.random() * 7 - 1, dz + Math.random() * 9 - 4.5)
    s.m.rotation.x = -Math.atan2(s.v.y, Math.hypot(s.v.x, s.v.z))
    s.m.rotation.y = Math.atan2(s.v.x, s.v.z)
    s.life = metal ? 0.32 : 1
  }
  function moveStains(exit: number) {
    const y = 0.012 - liftDrop(exit)
    for (const m of stains) if (m.isVisible && m.metadata) m.position.y = y
  }
  function alignStain(m: (typeof stains)[number], flat: boolean) {
    m.rotation.x = 0
    if (!flat) return
    const p = m.position
    p.y += elevation(p)
    const ahead = elevation({ x: p.x, z: p.z + 0.01 })
    const behind = elevation({ x: p.x, z: p.z - 0.01 })
    m.rotation.x = -Math.atan2(ahead - behind, 0.02)
  }
  function stainHeight(height: number, size: number) {
    return size + Math.random() * (Math.min(height, 2) - 2 * size)
  }
  function stain(g: Game, p: Point, kill: boolean, j: number) {
    const a = g.yaw + Math.random() - 0.5,
      x = Math.sin(a),
      z = -Math.cos(a),
      r = ray(p, x, z, g.power),
      hitX = p.x + x * r,
      hitZ = p.z + z * r
    const wall =
      r < 4 && j % 2
        ? walls(g.power).find(
            (b) =>
              b.kind !== 'wall' &&
              b.kind !== 'rail' &&
              b.kind !== 'gate' &&
              Math.abs(hitX - b.x) <= b.w / 2 + 0.0001 &&
              Math.abs(hitZ - b.z) <= b.d / 2 + 0.0001,
          )
        : undefined
    const d = wall ? r - 0.006 : Math.random() * Math.min(r, 3)
    const m = stains[ink++ % stains.length],
      size = (j ? Math.random() * 0.49 : 1.55) * (kill ? 1 : 0.47)
    m.isVisible = true
    const horizontal = wall && Math.abs(Math.abs(hitX - wall.x) - wall.w / 2) < 0.0001
    m.position.set(p.x + x * d, wall ? stainHeight(wall.h, size) : 0.012, p.z + z * d)
    alignStain(m, !wall)
    m.metadata = !wall && onLift(m.position)
    m.scaling.set(
      horizontal ? 0.045 : size,
      wall ? size * 1.6 : 0.018,
      wall && !horizontal ? 0.045 : size * 0.76,
    )
  }
  return {
    emit,
    reset() {
      for (const s of sparks) s.m.isVisible = false
      for (const m of stains) m.isVisible = false
    },
    update(dt: number, exit: number) {
      if (exit) moveStains(exit)
      for (const s of sparks) {
        if (!s.m.isVisible) continue
        s.life -= dt
        s.v.y -= 19 * dt
        s.m.position.addInPlace(s.v.scale(dt))
        s.m.rotation.x = -Math.atan2(s.v.y, Math.hypot(s.v.x, s.v.z))
        const ground = elevation(s.m.position) + 0.03
        if (s.m.position.y < ground) {
          s.v.y = Math.abs(s.v.y) * 0.3
          s.m.position.y = ground
        }
        if (s.life <= 0) s.m.isVisible = false
      }
    },
  }
}
