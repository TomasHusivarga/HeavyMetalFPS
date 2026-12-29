import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { ironworks } from '../scripts/model-review/survival/castings.ts'
import { engine, rotors } from '../scripts/model-review/survival/dynamos.ts'
import { districts } from '../scripts/model-review/survival/land.ts'
import { solids } from '../scripts/model-review/survival/venues.ts'
import { preferences } from '../scripts/model-review/tour/preferences.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Scene, StandardMaterial, Ray, Vector3 } = game('@babylonjs/core')

function checkBacking(meshes, b, label) {
  for (const [dx, dz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const depth = dx ? b.w : b.d
    const span = dx ? b.d : b.w
    for (const offset of [-0.38, 0, 0.38]) {
      for (const height of [0.3, b.h / 2, b.h - 0.15]) {
        const origin = new Vector3(
          b.x + dx * (depth / 2 + 1) + dz * span * offset,
          b.y + height,
          b.z + dz * (depth / 2 + 1) + dx * span * offset,
        )
        const ray = new Ray(origin, new Vector3(-dx, 0, -dz), 1.1)
        assert.ok(
          meshes.some((mesh) => mesh.intersects(ray).hit),
          label,
        )
      }
    }
  }
}

function checkClearance(steel, b, d) {
  const vertices = steel.getVerticesData('position')
  const alongZ = b.face && b.face % 2 === 0
  const radius = Math.min(d * 0.36, b.h * 0.28)
  for (let i = 0; i < vertices.length; i += 3) {
    const x = vertices[i] - b.x
    const y = vertices[i + 1] - b.y - b.h * 0.56
    const z = vertices[i + 2] - b.z
    const reach = Math.hypot(y, alongZ ? x : z) / radius
    if (reach <= 0.34 || reach >= 0.94) continue
    const inset = alongZ ? b.d / 2 - Math.abs(z) : b.w / 2 - Math.abs(x)
    assert.ok(inset > 0.07, 'static steel in the blade sweep')
  }
}

test('generator and furnace rotors clear their casings and leave solid backing for studs', (t) => {
  const renderer = new NullEngine()
  t.after(() => renderer.dispose())
  const scene = new Scene(renderer)
  scene.useRightHandedSystem = true
  const k = ironworks(scene)
  const s = Object.fromEntries(
    ['chain', 'steel', 'cargo', 'lamp', 'bronze', 'coal'].map((m) => [
      m,
      new StandardMaterial(m, scene),
    ]),
  )
  let triangles = 0
  let budget = 0
  const machines = solids.filter((b) => b.kind === 'generator' || b.kind === 'furnace')
  assert.ok(machines.length)
  for (const b of machines) {
    const hot = b.kind === 'furnace'
    const label = `${b.kind} at ${b.x},${b.z}`
    const [w, d] = b.face && b.face % 2 === 0 ? [b.d, b.w] : [b.w, b.d]
    k.at(b.x, b.y, b.z, b.face ? -(b.face - 1) * Math.PI * 0.5 : 0)
    engine({ k, s, w, d, h: b.h, zone: b.zone, accent: districts[b.zone].accent }, hot)
    const meshes = k.finish(label)
    const bounds = scene.getWorldExtends()
    for (const mesh of meshes) {
      triangles += mesh.getTotalIndices() / 3
      if (mesh.material === s.steel) checkClearance(mesh, b, d)
    }
    budget += hot ? 632 : 536
    assert.ok(
      bounds.min.equalsWithEpsilon(new Vector3(b.x - b.w / 2, b.y, b.z - b.d / 2), 0.0001),
      label,
    )
    assert.ok(
      bounds.max.equalsWithEpsilon(new Vector3(b.x + b.w / 2, b.y + b.h, b.z + b.d / 2), 0.0001),
      label,
    )
    checkBacking(meshes, b, label)
    for (const mesh of meshes) mesh.dispose()
  }
  const spin = rotors(scene, s)
  assert.equal(scene.meshes.length, 1)
  const [fans] = scene.meshes
  assert.equal(fans.material, s.steel)
  const blower = solids.find((b) => b.kind === 'trailer' && b.zone === 0 && b.x > 0)
  assert.ok(blower)
  assert.equal(fans.thinInstanceCount, machines.length * 2 + 2, 'Both sides of the power trailer')
  assert.equal(fans.getTotalIndices() / 3, 14)
  triangles += (fans.getTotalIndices() / 3) * machines.length * 2
  t.diagnostic(`${machines.length} machines, ${triangles} triangles (previously ${budget})`)
  assert.ok(triangles <= budget)
  checkRotation(fans, spin, [...machines, blower])
  globalThis.matchMedia = (name) => ({ matches: name === '(prefers-reduced-motion: reduce)' })
  t.after(() => delete globalThis.matchMedia)
  const idle = rotors(scene, s)
  const fixed = scene.meshes[1]
  const initial = fixed.thinInstanceGetWorldMatrices().map((m) => m.clone())
  idle(0.25)
  assert.equal(fixed.thinInstanceCount, fans.thinInstanceCount)
  assert.ok(
    fixed.thinInstanceGetWorldMatrices().every((m, i) => m.equals(initial[i])),
    'Reduced motion spins the fans',
  )
})

function checkMount(vertices, matrix, axle, b) {
  const alongZ = b.face && b.face % 2 === 0
  const power = b.kind === 'trailer'
  const offset = axle.subtract(
    new Vector3(b.x, b.y + (power ? 3.65 : b.h * 0.56), b.z - (power ? 2 : 0)),
  )
  assert.ok(Math.abs(offset.y) < 0.0001)
  assert.ok(Math.abs(alongZ ? offset.x : offset.z) < 0.0001)
  const inset = power ? 0.092 : 0
  assert.ok(Math.abs(offset.length() + inset - (alongZ ? b.d : b.w) / 2) < 0.0001)
  const radius = power ? 1.49 : Math.min((alongZ ? b.w : b.d) * 0.36, b.h * 0.28)
  const normal = offset.normalize()
  for (let j = 0; j < vertices.length; j += 3) {
    const v = Vector3.TransformCoordinates(Vector3.FromArray(vertices, j), matrix).subtract(axle)
    const depth = -Vector3.Dot(v, normal)
    assert.ok(depth > 0.025 && depth < 0.066)
    if (power) assert.ok(depth + inset > 0.08 && depth + inset < 0.18, 'Inside fan cage')
    assert.ok(v.add(normal.scale(depth)).length() < radius * 0.92)
  }
}

function checkRotation(fans, spin, machines) {
  const vertices = fans.getVerticesData('position')
  const snapshot = () => fans.thinInstanceGetWorldMatrices().map((m) => m.clone())
  const start = snapshot()
  spin(0.25)
  const moving = snapshot()
  const speeds = new Set()
  for (const [i, matrix] of moving.entries()) {
    const b = machines[Math.floor(i / 2)]
    const axle = matrix.getTranslation()
    checkMount(vertices, matrix, axle, b)
    if (i % 2) assert.ok(moving[i - 1].getTranslation().subtract(axle).length() > 1)
    const up = (m) => Vector3.TransformNormal(Vector3.Up(), m).normalize()
    const turn = Math.acos(Vector3.Dot(up(start[i]), up(matrix)))
    assert.ok(turn > 0.1 && turn < 0.85)
    speeds.add(turn.toFixed(2))
  }
  assert.ok(speeds.size > 2)
  spin(0.25)
  assert.ok(snapshot().every((m, i) => m.equals(moving[i])))
  preferences.reduced = true
  spin(36)
  preferences.reduced = false
  assert.ok(
    snapshot().every((m, i) => m.equals(moving[i])),
    'Motion changed after opening Options',
  )
  spin(36.001)
  assert.ok(
    snapshot().every((m, i) => !m.equals(moving[i]) && m.equalsWithEpsilon(moving[i], 0.006)),
    'Resuming should advance one frame without catching up on skipped motion',
  )
  spin(482)
  assert.ok(snapshot().every((m, i) => !m.equals(moving[i])))
  spin(0)
  assert.ok(snapshot().every((m, i) => m.equals(start[i])))
}
