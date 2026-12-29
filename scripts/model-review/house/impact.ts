import {
  MeshBuilder as B,
  Matrix,
  type Mesh,
  Quaternion,
  type Scene,
  type StandardMaterial,
  Vector3 as V,
} from '@babylonjs/core'
import type { Contact } from '../survival/damage'
import { bulletDents } from '../survival/dents.ts'
import type { StudImpact } from '../survival/stud'
import type { Solid } from '../survival/venues'
import { elevation, field, gantry, liftDrop, onLift, type Point, ray, walls } from './map.ts'
import type { Emit, Game } from './rules'
import { spatter } from './spatter.ts'
import { droplet } from './spray.ts'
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
function anchored(p: Point): p is StudImpact {
  return 'wall' in p && 'body' in p && 'dx' in p && 'dz' in p
}

function pattern(p: Point, kill: boolean) {
  const side = directed(p) ? Math.abs(p.side) : 0
  const graze = side >= 0.72
  const fan = kill && directed(p) && p.shotgun && (p.shattered || side <= 0.48)
  return { graze, fan, spread: graze ? 0.32 : 1, count: (kill ? 48 : 16) * (graze ? 0.5 : 1) }
}

// Offsets to the continuous backing faces in outerWall, lock and cabinets.
function backing(wall: Solid | undefined, normalX: boolean, edge: number, height: number) {
  if (!wall) return 0
  switch (wall.kind) {
    case 'panel':
      if (height < 0.98 && (normalX ? wall.w : wall.d) === 1) return 0.115
      return -0.013
    case 'pier':
      return height < 1.24 ? 0.09 : -0.05
    case 'door':
      return 0
    case 'amp':
      if (!normalX || edge < 0.56) return
      return 0
    case 'rail':
    case 'crate':
      return -0.025
    case 'trailer':
    case 'gateway':
      return
    case 'pylon':
    case 'furnace':
    case 'generator':
    case 'foundation':
      return 0
    default:
      return 0.012
  }
}
export function impacts(scene: Scene) {
  const { mat } = workshop(scene)
  const dents = bulletDents(scene)
  const red = mat('blood', '#4b0408'),
    wet = mat('pool', '#700409'),
    orange = mat('spark', '#ff8b27', 2),
    iron = mat('shrapnel', '#65534a')
  wet.specularColor.set(0.46, 0.28, 0.22)
  wet.specularPower = 91
  const sparkCount = 110,
    stainCount = 96,
    shapes = 3
  function pieces(material: StandardMaterial) {
    return batch(
      B.CreateIcoSphere('shard', { radius: 0.5, subdivisions: 1, flat: false }, scene),
      material,
      sparkCount,
    )
  }
  const sprayBatch = batch(droplet(scene, red), red, sparkCount),
    steelBatch = pieces(iron),
    sparkBatch = pieces(orange)
  const sparks = Array.from({ length: sparkCount }, () => ({
    m: particle(sprayBatch),
    v: new V(),
    life: 0,
    stretch: 0,
    drop: false,
  }))
  const marks = Array.from({ length: shapes }, (_, i) =>
    batch(spatter(scene, i), wet, Math.ceil(stainCount / shapes)),
  )
  const runs = batch(spatter(scene, 0, true), wet, stainCount)
  const stains = Array.from({ length: stainCount }, (_, i) => ({
    m: particle(marks[i % shapes]),
    splash: marks[i % shapes],
    diameter: 0,
    age: 0,
    lift: false,
    wall: undefined as Solid | undefined,
    run: 0,
    top: 0,
  }))
  const batches = [sprayBatch, steelBatch, sparkBatch, ...marks, runs]
  let index = 0,
    ink = 0
  function nextMark(wall?: Solid) {
    const stain = stains[ink++ % stains.length]
    stain.wall = wall
    stain.run = stain.diameter = stain.age = 0
    stain.lift = false
    stain.m.batch = stain.splash
    stain.m.rotation.setAll(0)
    stain.m.isVisible = true
    return stain
  }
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
      case 'slam':
        return deflect(g, p, y, name === 'slam')
      case 'blood':
      case 'gib':
        spray(g, p, y, name === 'gib')
    }
  }
  function deflect(g: Game, p: Point, y: number, slam: boolean) {
    if (anchored(p)) return pinStrike(p)
    const gun = 'surfaceShot' in p ? p.surfaceShot : null
    if (gun === 'jaw' || gun === 'shotgun' || gun === 'bash') {
      const strike = dents?.strike(g, p, y, gun)
      if (strike) {
        const { position, bounce } = strike
        for (let j = 0; j < 16; j++)
          shard(position, position.y, true, false, j, 5 * bounce.x, 5 * bounce.z, 5 * bounce.y)
        return
      }
    }
    const count = slam ? 30 : 16
    let x = -4 * Math.sin(g.yaw),
      z = 4 * Math.cos(g.yaw)
    if (directed(p)) {
      const bounce = 2 * p.side * p.side - 1
      const skim = 2 * p.side * Math.sqrt(1 - p.side * p.side)
      x = 6 * (bounce * p.dx - skim * p.dz)
      z = 6 * (bounce * p.dz + skim * p.dx)
    }
    for (let j = 0; j < count; j++) shard(p, y, true, false, j, x, z)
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
    const { graze, fan, spread, count } = pattern(p, kill)
    const kick = kill ? 6.7 : 3.8
    for (let j = 0; j < count; j++) {
      const force = j % 4 ? kick : -0.43 * kick
      const cross = fan ? ((j % 9) - 4) * 1.15 : 0
      shard(
        contact,
        y,
        false,
        kill,
        j,
        dx * force - dz * cross,
        dz * force + dx * cross,
        slope * force,
        spread,
      )
    }
    const countStains = kill && !graze ? 7 : 2
    for (let j = 0; j < countStains; j++) {
      const offset = fan ? (j - 3 + Math.random() - 0.5) * 0.18 : (Math.random() - 0.5) * spread
      stain(g, p, kill && !graze, angle + offset, height, slope)
    }
  }
  function shape(s: (typeof sparks)[number], j: number, size: number) {
    const metal = s.m.batch === sparkBatch
    const width = metal ? size : size * 0.68
    if (s.m.batch === sprayBatch) {
      const strand = ((j * 7) % 11) / 10
      s.m.rotation.z = index * 2.4
      s.m.scaling.set(width * 0.83, width * (0.82 - 0.3 * strand), 0)
      s.stretch = 0.16 + 0.36 * strand
    } else {
      s.m.rotation.z = 0
      s.m.scaling.set(width, width * 0.82, size * (metal ? 9 : 2.45))
    }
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
    spread = 1,
  ) {
    const s = sparks[index++ % sparks.length],
      size = metal ? 0.014 : Math.random() ** 1.5 * (kill ? 0.125 : 0.074) + 0.018
    s.m.isVisible = true
    s.m.batch = metal ? sparkBatch : kill && j % 6 === 0 ? steelBatch : sprayBatch
    s.m.position.set(p.x, y, p.z)
    shape(s, j, size)

    s.v.set(
      dx + (Math.random() * 9 - 4.5) * spread,
      dy + (Math.random() * 7 - 1) * spread,
      dz + (Math.random() * 9 - 4.5) * spread,
    )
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
    const stain = nextMark()
    stain.diameter = size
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
    m.scaling.set(0.01, 1, 0.01)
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
    const nx = horizontal ? Math.sign(x - wall.x) : 0
    const nz = horizontal ? 0 : Math.sign(z - wall.z)
    const solid = 'zone' in wall ? (wall as Solid) : undefined
    return { horizontal, edge: horizontal ? alongZ : alongX, floorY, nx, nz, solid }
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
            ['panel', 'door', 'pier', 'crate', 'generator', 'trailer', 'foundation'].includes(
              b.kind,
            ),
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
    const x = Math.sin(yaw),
      z = -Math.cos(yaw),
      r = field && y !== undefined ? field.trace(p, x, z, 4, 0, y, slope) : ray(p, x, z, g.power),
      hitX = p.x + x * r,
      hitZ = p.z + z * r
    if (r >= 4) return
    const wall = receiver(g, p, hitX, hitZ)
    if (!wall) return
    const surface = face(wall, hitX, hitZ)
    if (!surface) return
    const { horizontal, edge, floorY, nx, nz, solid } = surface
    const impact = y === undefined ? undefined : y + r * slope - floorY
    const size = Math.max(0.008, Math.min(edge, wall.h / 2, Math.random() * (kill ? 0.54 : 0.27)))
    const height = stainHeight(wall.h, size, impact, r)
    const offset = backing(solid, horizontal, edge, height)
    if (offset === undefined) return
    const { m } = nextMark(solid)
    m.position.set(hitX + nx * (offset + 0.006), floorY + height, hitZ + nz * (offset + 0.006))
    m.rotation.set(Math.PI / 2, Math.atan2(nx, nz), 0)
    m.scaling.set(horizontal ? size * 0.76 : size, 1, size * 1.6)
  }
  function pinStrike(pin: StudImpact) {
    const { wall, x, y, z, dx, dz } = pin
    if (!field?.solid(wall)) return
    const surface = face(wall, x, z)
    if (!surface) return
    const { horizontal, edge, nx, nz } = surface
    const height = y - wall.y
    const offset = backing(wall, horizontal, edge, height)
    const impact = { x: x + nx * (offset ?? 0), z: z + nz * (offset ?? 0) }
    const reflect = 2 * (nx * dx + nz * dz)
    for (let i = 0; i < 16; i++)
      shard(impact, y, true, false, i, 8 * (dx - reflect * nx), 8 * (dz - reflect * nz))
    if (offset === undefined) return
    wallRun(pin, impact, nx, nz)
  }
  function wallRun(pin: StudImpact, impact: Point, nx: number, nz: number) {
    const { wall, y } = pin
    const bottom = Math.max(
      elevation(pin),
      wall.y + (wall.kind === 'pier' && y - wall.y >= 1.24 ? 1.24 : 0),
    )
    const room = y - bottom - 0.06
    if (room < 0.12) return
    for (const [side, width, length] of [
      [0, 0.31, 0],
      [-0.06, 0.041, 0.84],
      [0.09, 0.029, 0.48],
    ]) {
      const mark = nextMark(wall)
      mark.top = y
      mark.run = Math.min(length, room * 0.8)
      const { m } = mark
      m.position.set(impact.x + nx * 0.005 + nz * side, y, impact.z + nz * 0.005 - nx * side)
      if (length) m.batch = runs
      m.rotation.set(Math.PI / 2, Math.atan2(nx, nz), 0)
      m.scaling.set(width, 1, length ? 0.04 : 0.22)
    }
  }
  function drip(stain: (typeof stains)[number], dt: number) {
    if (stain.wall?.secret !== undefined && !field?.solid(stain.wall)) {
      stain.m.isVisible = false
      return
    }
    if (!stain.run || stain.age >= 1) return
    stain.age = Math.min(1, stain.age + dt * 1.15)
    const distance = stain.run * stain.age ** 2
    stain.m.position.y = stain.top - distance * 0.5
    stain.m.scaling.z = 0.04 + distance
  }
  function spread(dt: number, drop: number) {
    for (const stain of stains) {
      const { m, diameter } = stain
      if (!m.isVisible) continue
      if (!diameter) {
        drip(stain, dt)
        continue
      }
      if (stain.lift) m.position.y = 0.009 - drop
      if (stain.age >= 1) continue
      stain.age = Math.min(1, stain.age + dt * (diameter > 0.4 ? 1.65 : 13))
      const extent = diameter * (1 - 0.91 * (1 - stain.age) ** 3)
      m.scaling.set(extent, 1, extent * 0.72)
    }
  }
  function fly(s: (typeof sparks)[number], dt: number, drop: number) {
    s.life -= dt
    s.v.y -= 19 * dt
    s.v.scaleAndAddToRef(dt, s.m.position)
    const horizontal = Math.hypot(s.v.x, s.v.z)
    s.m.rotation.x = -Math.atan2(s.v.y, horizontal)
    if (s.m.batch === sprayBatch) {
      const speed = Math.min(7, Math.sqrt(horizontal * horizontal + s.v.y * s.v.y))
      s.m.scaling.z = s.m.scaling.x * (1.2 + speed * s.stretch * Math.max(0, s.life))
    }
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
      dents?.reset()
      for (const s of sparks) s.m.isVisible = false
      for (const { m } of stains) m.isVisible = false
      for (const group of batches) group.sync()
    },
    update(dt: number, exit: number) {
      dents?.sync()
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
