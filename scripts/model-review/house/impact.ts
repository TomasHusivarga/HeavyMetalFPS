import { MeshBuilder as B, type Scene, Vector3 as V } from '@babylonjs/core'
import { elevation, field, gantry, liftDrop, onLift, type Point, ray, walls } from './map'
import type { Emit, Game } from './rules'
import { workshop } from './steel'
export function impacts(scene: Scene) {
  const { mat } = workshop(scene)
  const red = mat('blood', '#630306'),
    wet = mat('pool', '#230307'),
    orange = mat('spark', '#ff8b27', 2),
    iron = mat('shrapnel', '#65534a')
  red.specularColor.set(0.53, 0.27, 0.25)
  wet.specularColor.set(0.46, 0.28, 0.22)
  wet.specularPower = 91
  const sparks = Array.from({ length: 110 }, () => {
    const m = B.CreateIcoSphere('shard', { radius: 0.5, subdivisions: 1, flat: false }, scene)
    m.isVisible = false
    return { m, v: new V(), life: 0, drop: false }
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
    return { m, diameter: 0, age: 0, lift: false }
  })
  let index = 0,
    ink = 0
  function emit(g: Game, ...[name, p, y = 1]: Parameters<Emit>) {
    switch (name) {
      case 'fall':
        pool(p, 0.65 + Math.random() * 0.42)
        for (let j = 0; j < 7; j++) shard(p, y + 0.12, true, false, j, 0, 0)
        return
      case 'hurt':
      case 'ram': {
        const length = Math.max(0.1, Math.hypot(p.x - g.player.x, p.z - g.player.z))
        const x = (p.x - g.player.x) / length,
          z = (p.z - g.player.z) / length
        const shoulder = { x: g.player.x + 0.65 * x, z: g.player.z + 0.65 * z }
        for (let j = 0; j < 11; j++) shard(shoulder, g.y - 0.46, true, false, j, 4 * x, 4 * z)
        return
      }
      case 'steel':
      case 'slam': {
        const count = name === 'slam' ? 30 : 16
        for (let j = 0; j < count; j++)
          shard(p, y, true, false, j, -4 * Math.sin(g.yaw), 4 * Math.cos(g.yaw))
        return
      }
      case 'blood':
      case 'gib':
        spray(g, p, y, name === 'gib')
    }
  }
  function spray(g: Game, p: Point, y: number, kill: boolean) {
    const dx = Math.sin(g.yaw),
      dz = -Math.cos(g.yaw)
    const kick = kill ? 6.7 : 3.8
    const count = kill ? 48 : 16
    const contact = { x: p.x - 0.34 * dx, z: p.z - 0.34 * dz }
    for (let j = 0; j < count; j++) {
      const force = j % 4 ? kick : -0.43 * kick
      shard(contact, y, false, kill, j, dx * force, dz * force)
    }
    for (let j = 0; j < (kill ? 7 : 2); j++) stain(g, p, kill)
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
      size = metal ? 0.014 : Math.random() ** 1.5 * (kill ? 0.125 : 0.074) + 0.018
    s.m.isVisible = true
    s.m.material = metal ? orange : kill && j % 6 === 0 ? iron : red
    s.m.position.set(p.x, y, p.z)
    const width = metal ? size : size * 0.68
    s.m.scaling.set(width, width * 0.82, size * (metal ? 9 : 2.45))

    s.v.set(dx + Math.random() * 9 - 4.5, Math.random() * 7 - 1, dz + Math.random() * 9 - 4.5)
    s.m.rotation.x = -Math.atan2(s.v.y, Math.hypot(s.v.x, s.v.z))
    s.m.rotation.y = Math.atan2(s.v.x, s.v.z)
    s.life = metal ? 0.14 + Math.random() * 0.18 : 1
    s.drop = !metal && j % 3 === 0 && s.m.material === red
  }
  function pool(p: Point, size: number) {
    if (
      field
        ? !field.open(p, 0.01)
        : p.z < -19 || p.z > 30 || Math.abs(p.x) > (p.z > 19.5 ? 4.12 : 16)
    )
      return
    const stain = stains[ink++ % stains.length]
    stain.diameter = size
    stain.age = 0
    stain.lift = onLift(p)
    const { m } = stain
    m.position.set(p.x, elevation(p) + 0.009, p.z)
    m.rotation.x = -Math.atan2(
      elevation({ x: p.x, z: p.z + 0.08 }) - elevation({ x: p.x, z: p.z - 0.08 }),
      0.16,
    )
    m.rotation.z = field
      ? Math.atan2(
          elevation({ x: p.x + 0.08, z: p.z }) - elevation({ x: p.x - 0.08, z: p.z }),
          0.16,
        )
      : 0
    if (!field && Math.abs(p.x - gantry.edge) < size && elevation(p) > 0)
      stain.diameter = Math.min(size, 1.56 * Math.abs(p.x - gantry.edge))
    m.scaling.set(0.01, 0.012, 0.01)
    m.isVisible = true
  }
  function stainHeight(height: number, size: number) {
    return size + Math.random() * (Math.min(height, 2) - 2 * size)
  }
  function stain(g: Game, p: Point, kill: boolean) {
    const a = g.yaw + Math.random() - 0.5,
      x = Math.sin(a),
      z = -Math.cos(a),
      r = ray(p, x, z, g.power),
      hitX = p.x + x * r,
      hitZ = p.z + z * r
    const wall =
      r < 4
        ? (field
            ? field
                .near(p)
                .filter(
                  (b) =>
                    field?.solid(b) &&
                    ['panel', 'crate', 'generator', 'trailer', 'foundation'].includes(b.kind),
                )
            : walls(g.power)
          ).find(
            (b) =>
              b.kind !== 'wall' &&
              b.kind !== 'rail' &&
              b.kind !== 'gate' &&
              Math.abs(hitX - b.x) <= b.w / 2 + 0.0001 &&
              Math.abs(hitZ - b.z) <= b.d / 2 + 0.0001,
          )
        : undefined
    if (!wall) return
    const d = r - (field?.near(p) ? 0.035 : 0.006)
    const stain = stains[ink++ % stains.length]
    stain.diameter = 0
    stain.lift = false
    const m = stain.m
    const horizontal = Math.abs(Math.abs(hitX - wall.x) - wall.w / 2) < 0.0001
    const edge = horizontal
      ? wall.d / 2 - Math.abs(hitZ - wall.z)
      : wall.w / 2 - Math.abs(hitX - wall.x)
    const size = Math.max(0.008, Math.min(edge, wall.h / 2, Math.random() * (kill ? 0.54 : 0.27)))
    m.isVisible = true
    const floorY = 'y' in wall ? Number(wall.y) : 0
    m.position.set(p.x + x * d, floorY + stainHeight(wall.h, size), p.z + z * d)
    m.rotation.setAll(0)
    m.scaling.set(horizontal ? 0.045 : size, size * 1.6, horizontal ? size * 0.76 : 0.045)
  }
  function spread(dt: number, drop: number) {
    for (const stain of stains) {
      const { m, diameter } = stain
      if (!m.isVisible || !diameter) continue
      if (stain.lift) m.position.y = 0.009 - drop
      if (stain.age >= 1) continue
      stain.age = Math.min(1, stain.age + dt * (diameter > 0.4 ? 1.65 : 13))
      const extent = diameter * (1 - 0.91 * (1 - stain.age) ** 3)
      m.scaling.set(extent, 0.015, extent * 0.72)
    }
  }
  return {
    emit,
    reset() {
      for (const s of sparks) s.m.isVisible = false
      for (const { m } of stains) m.isVisible = false
    },
    update(dt: number, exit: number) {
      const drop = liftDrop(exit)
      spread(dt, drop)
      for (const s of sparks) {
        if (!s.m.isVisible) continue
        s.life -= dt
        s.v.y -= 19 * dt
        s.v.scaleAndAddToRef(dt, s.m.position)
        s.m.rotation.x = -Math.atan2(s.v.y, Math.hypot(s.v.x, s.v.z))
        const ground = elevation(s.m.position) + 0.03 - (onLift(s.m.position) ? drop : 0)
        if (s.m.position.y < ground) {
          if (s.drop) {
            pool(s.m.position, Math.random() ** 2 * 0.22 + 0.042)
            s.life = 0
          }
          s.v.y = Math.abs(s.v.y) * 0.3
          s.v.x *= 0.48
          s.v.z *= 0.48
          s.m.position.y = ground
        }
        if (s.life <= 0) s.m.isVisible = false
      }
    },
  }
}
