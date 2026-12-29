import {
  Matrix,
  type Mesh,
  MeshBuilder as B,
  Quaternion,
  type Scene,
  type StandardMaterial,
  Vector3 as V,
} from '@babylonjs/core'
import type { Contact } from '../survival/damage'
import { elevation, field, gantry, liftDrop, onLift, type Point, ray, walls } from './map.ts'
import type { Emit, Game } from './rules'
import { workshop } from './steel.ts'

type Particle = {
  position: V
  rotation: V
  scaling: V
  isVisible: boolean
  batch: ReturnType<typeof batch>
}

function particle(batch: Particle['batch']): Particle {
  return { position: new V(), rotation: new V(), scaling: new V(), isVisible: false, batch }
}

function batch(mesh: Mesh, material: StandardMaterial, capacity: number) {
  const transforms = new Float32Array(16 * capacity)
  const matrix = new Matrix()
  const q = new Quaternion()
  mesh.material = material
  mesh.isVisible = false
  mesh.isPickable = false
  mesh.alwaysSelectAsActiveMesh = true
  mesh.thinInstanceSetBuffer('matrix', transforms, 16, false)
  let used = 0
  return {
    add({ scaling, rotation, position }: Particle) {
      Quaternion.RotationYawPitchRollToRef(rotation.y, rotation.x, rotation.z, q)
      Matrix.ComposeToRef(scaling, q, position, matrix)
      matrix.copyToArray(transforms, 16 * used++)
    },
    sync() {
      mesh.isVisible = used > 0
      mesh.thinInstanceCount = used
      if (used) mesh.thinInstanceBufferUpdated('matrix')
      used = 0
    },
  }
}

function directed(p: Point): p is Contact {
  return 'dx' in p && 'dz' in p && 'side' in p && 'slope' in p
}
export function impacts(scene: Scene) {
  const { mat } = workshop(scene)
  const red = mat('blood', '#630306'),
    wet = mat('pool', '#230307'),
    orange = mat('spark', '#ff8b27', 2),
    iron = mat('shrapnel', '#65534a')
  red.specularColor.set(0.53, 0.27, 0.25)
  wet.specularColor.set(0.46, 0.28, 0.22)
  wet.specularPower = 91
  const sparkCount = 110,
    stainCount = 96,
    shapes = 4
  function pieces(material: StandardMaterial) {
    return batch(
      B.CreateIcoSphere('shard', { radius: 0.5, subdivisions: 1, flat: false }, scene),
      material,
      sparkCount,
    )
  }
  const sprayBatch = pieces(red),
    steelBatch = pieces(iron),
    sparkBatch = pieces(orange)
  const sparks = Array.from({ length: sparkCount }, () => ({
    m: particle(sprayBatch),
    v: new V(),
    life: 0,
    drop: false,
  }))
  const marks = Array.from({ length: shapes }, (_, i) => {
    const m = B.CreateSphere('spatter', { diameter: 1, segments: 10 }, scene)
    const vertices = m.getVerticesData('position')
    if (vertices) {
      const phase = (i / shapes) * Math.PI * 2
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
    return batch(m, wet, Math.ceil(stainCount / shapes))
  })
  const stains = Array.from({ length: stainCount }, (_, i) => ({
    m: particle(marks[i % shapes]),
    diameter: 0,
    age: 0,
    lift: false,
  }))
  const batches = [sprayBatch, steelBatch, sparkBatch, ...marks]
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
        let x = -4 * Math.sin(g.yaw),
          z = 4 * Math.cos(g.yaw)
        if (directed(p)) {
          const bounce = 2 * p.side * p.side - 1
          const skim = 2 * p.side * Math.sqrt(1 - p.side * p.side)
          x = 6 * (bounce * p.dx - skim * p.dz)
          z = 6 * (bounce * p.dz + skim * p.dx)
        }
        for (let j = 0; j < count; j++) shard(p, y, true, false, j, x, z)
        return
      }
      case 'blood':
      case 'gib':
        spray(g, p, y, name === 'gib')
    }
  }
  function sprayOrigin(p: Point, yaw: number, y: number) {
    if (directed(p))
      return {
        contact: p,
        dx: p.dx,
        dz: p.dz,
        slope: Math.max(-1, Math.min(1, p.slope)),
        angle: Math.atan2(p.dx, -p.dz),
        height: y,
      }
    const dx = Math.sin(yaw),
      dz = -Math.cos(yaw)
    const contact = { x: p.x - 0.34 * dx, z: p.z - 0.34 * dz }
    return { contact, dx, dz, slope: 0, angle: yaw, height: undefined }
  }
  function spray(g: Game, p: Point, y: number, kill: boolean) {
    const { contact, dx, dz, slope, angle, height } = sprayOrigin(p, g.yaw, y)
    const kick = kill ? 6.7 : 3.8
    const count = kill ? 48 : 16
    for (let j = 0; j < count; j++) {
      const force = j % 4 ? kick : -0.43 * kick
      shard(contact, y, false, kill, j, dx * force, dz * force, slope * force)
    }
    const countStains = kill ? 7 : 2
    for (let j = 0; j < countStains; j++) stain(g, p, kill, angle, height, slope)
  }
  function shard(
    p: Point,
    y: number,
    metal: boolean,
    kill: boolean,
    j: number,
    dx: number,
    dz: number,
    dy = 0,
  ) {
    const s = sparks[index++ % sparks.length],
      size = metal ? 0.014 : Math.random() ** 1.5 * (kill ? 0.125 : 0.074) + 0.018
    s.m.isVisible = true
    s.m.batch = metal ? sparkBatch : kill && j % 6 === 0 ? steelBatch : sprayBatch
    s.m.position.set(p.x, y, p.z)
    const width = metal ? size : size * 0.68
    s.m.scaling.set(width, width * 0.82, size * (metal ? 9 : 2.45))

    s.v.set(dx + Math.random() * 9 - 4.5, dy + Math.random() * 7 - 1, dz + Math.random() * 9 - 4.5)
    s.m.rotation.x = -Math.atan2(s.v.y, Math.hypot(s.v.x, s.v.z))
    s.m.rotation.y = Math.atan2(s.v.x, s.v.z)
    s.life = metal ? 0.14 + Math.random() * 0.18 : 1
    s.drop = !metal && j % 3 === 0 && s.m.batch === sprayBatch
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
  function stainHeight(height: number, size: number, impact: number | undefined, range: number) {
    if (impact === undefined) return size + Math.random() * (Math.min(height, 2) - 2 * size)
    return Math.max(size, Math.min(height - size, impact + (Math.random() - 0.5) * 0.18 * range))
  }
  function face(wall: NonNullable<ReturnType<typeof receiver>>, x: number, z: number) {
    const alongX = wall.w / 2 - Math.abs(x - wall.x)
    const alongZ = wall.d / 2 - Math.abs(z - wall.z)
    if (Math.min(alongX, alongZ) > 0.0001) return
    const horizontal = alongX < alongZ
    const floorY = 'y' in wall ? Number(wall.y) : 0
    return { horizontal, edge: horizontal ? alongZ : alongX, floorY }
  }
  function receiver(g: Game, p: Point, hitX: number, hitZ: number) {
    const touches = (b: Point & { w: number; d: number }) =>
      Math.abs(hitX - b.x) <= b.w / 2 + 0.0001 && Math.abs(hitZ - b.z) <= b.d / 2 + 0.0001
    if (field)
      return field
        .near(p)
        .find(
          (b) =>
            touches(b) &&
            field?.solid(b) &&
            ['panel', 'crate', 'generator', 'trailer', 'foundation'].includes(b.kind),
        )
    return walls(g.power).find(
      (b) => b.kind !== 'wall' && b.kind !== 'rail' && b.kind !== 'gate' && touches(b),
    )
  }
  function stain(
    g: Game,
    p: Point,
    kill: boolean,
    yaw: number,
    y: number | undefined,
    slope: number,
  ) {
    const a = yaw + Math.random() - 0.5,
      x = Math.sin(a),
      z = -Math.cos(a),
      r = field && y !== undefined ? field.trace(p, x, z, 4, 0, y, slope) : ray(p, x, z, g.power),
      hitX = p.x + x * r,
      hitZ = p.z + z * r
    if (r >= 4) return
    const wall = receiver(g, p, hitX, hitZ)
    if (!wall) return
    const surface = face(wall, hitX, hitZ)
    if (!surface) return
    const { horizontal, edge, floorY } = surface
    const impact = y === undefined ? undefined : y + r * slope - floorY
    const offset = field ? 0.035 : 0.006
    const stain = stains[ink++ % stains.length]
    stain.diameter = 0
    stain.lift = false
    const m = stain.m
    const size = Math.max(0.008, Math.min(edge, wall.h / 2, Math.random() * (kill ? 0.54 : 0.27)))
    m.isVisible = true
    const height = stainHeight(wall.h, size, impact, r)
    m.position.set(hitX - x * offset, floorY + height, hitZ - z * offset)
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
  function fly(s: (typeof sparks)[number], dt: number, drop: number) {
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
  }
  return {
    emit,
    reset() {
      for (const s of sparks) s.m.isVisible = false
      for (const { m } of stains) m.isVisible = false
      for (const group of batches) group.sync()
    },
    update(dt: number, exit: number) {
      const drop = liftDrop(exit)
      spread(dt, drop)
      for (const s of sparks) {
        if (!s.m.isVisible) continue
        fly(s, dt, drop)
        if (s.life <= 0) s.m.isVisible = false
        else s.m.batch.add(s.m)
      }
      for (const { m } of stains) if (m.isVisible) m.batch.add(m)
      for (const group of batches) group.sync()
    },
  }
}
