import { MeshBuilder as B, type Scene, Vector3 as V } from '@babylonjs/core'
import { type Point, ray } from './map'
import type { Emit, Game } from './rules'
import { workshop } from './steel'
export function impacts(scene: Scene) {
  const { mat } = workshop(scene)
  const red = mat('blood', '#a90805'),
    wet = mat('pool', '#590704'),
    orange = mat('spark', '#ff9d32', 2),
    iron = mat('shrapnel', '#65534a')
  const sparks = Array.from({ length: 110 }, () => {
    const m = B.CreateBox('shard', { size: 1 }, scene)
    m.isVisible = false
    return { m, v: new V(), life: 0 }
  })
  const stains = Array.from({ length: 96 }, () => {
    const m = B.CreateSphere('spatter', { diameter: 1, segments: 6 }, scene)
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
    for (let j = 0; j < count; j++) shard(g, p, y, metal, kill, j, dx * kick, dz * kick)
    if (!metal) for (let j = 0; j < (kill ? 14 : 4); j++) stain(g, p, kill, j)
  }
  function shard(
    g: Game,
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
    s.m.scaling.set(size, size, size * 2.7)
    s.m.rotation.y = -g.yaw

    s.v.set(dx + Math.random() * 9 - 4.5, Math.random() * 7 - 1, dz + Math.random() * 9 - 4.5)
    s.life = metal ? 0.32 : 1
  }
  function stain(g: Game, p: Point, kill: boolean, j: number) {
    const a = g.yaw + Math.random() - 0.5,
      x = Math.sin(a),
      z = -Math.cos(a),
      r = ray(p, x, z, g.power),
      wall = r < 4 && j % 2
    const d = wall ? r - 0.012 : Math.random() * Math.min(r, 3)
    const m = stains[ink++ % stains.length],
      size = (j ? Math.random() * 0.49 : 1.55) * (kill ? 1 : 0.47)
    m.isVisible = true
    m.position.set(p.x + x * d, wall ? Math.random() * 2 : 0.012, p.z + z * d)
    const horizontal =
      ray(p, x + 0.001, z, g.power) < r - 0.00001 || ray(p, x - 0.001, z, g.power) < r - 0.00001
    m.scaling.set(
      wall && horizontal ? 0.045 : size,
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
    update(dt: number) {
      for (const s of sparks) {
        if (!s.m.isVisible) continue
        s.life -= dt
        s.v.y -= 19 * dt
        s.m.position.addInPlace(s.v.scale(dt))
        s.m.rotation.x += dt * 12
        if (s.m.position.y < 0.03) {
          s.v.y = Math.abs(s.v.y) * 0.3
          s.m.position.y = 0.03
        }
        if (s.life <= 0) s.m.isVisible = false
      }
    },
  }
}
