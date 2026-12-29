import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { ironworks } from '../scripts/model-review/survival/castings.ts'
import { crags } from '../scripts/model-review/survival/geology.ts'
import { stream } from '../scripts/model-review/survival/land.ts'
import { solids } from '../scripts/model-review/survival/venues.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Ray, Scene, StandardMaterial, Vector3 } = game('@babylonjs/core')

test('outcrop variation keeps the following props on their original seed sequence', () => {
  const k = { quad() {}, project: (p) => p }
  for (const [zone, next] of [
    [1, 0.3545174209866673],
    [2, 0.77251982758753],
  ]) {
    const roll = stream(5357)
    crags({ k, s: {}, w: 6, d: 6, h: 5, zone, roll })
    assert.equal(roll(), next)
  }
})

function checkBedding(positions, uv, indices) {
  const mapped = []
  const bedding = new Map()
  const seams = new Set()
  for (let i = 0; i < positions.length / 3; i++) {
    const [x, y, z] = positions.slice(i * 3, i * 3 + 3)
    const corner = [x, y, z].join(',')
    const u = uv[i * 2] * 0.51 + x * 0.061 + z * 0.047
    const v = uv[i * 2 + 1] * 0.21 - x * 0.021 + y * 0.116 + z * 0.017
    mapped.push(new Vector3(u, v, 0))
    const previous = bedding.get(corner)
    if (
      previous &&
      (Math.abs(u - previous.x - Math.round(u - previous.x)) > 1e-5 ||
        Math.abs(v - previous.y) > 1e-5)
    )
      seams.add(corner)
    bedding.set(corner, mapped[i])
  }
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = indices.slice(i, i + 3)
    const area = (p, q, r) => Vector3.Cross(q.subtract(p), r.subtract(p)).length()
    const point = (index) => Vector3.FromArray(positions, index * 3)
    const ratio = area(mapped[a], mapped[b], mapped[c]) / area(point(a), point(b), point(c))
    assert.ok(ratio > 0.005, 'Stone grain must have width and height on every facet')
  }
  assert.ok(seams.size <= bedding.size / 6, 'Only the summit rim needs a separate projection')
}

test('outcrops fill their cover height and stay inside their solid with outward faces', (t) => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const s = {
    rock: new StandardMaterial('rock', scene),
    pale: new StandardMaterial('ice', scene),
    lamp: new StandardMaterial('lamp', scene),
  }
  const k = ironworks(scene)
  const roll = stream(5357)
  for (const b of solids.filter((o) => o.kind === 'outcrop')) {
    const [w, d] = b.face && b.face % 2 === 0 ? [b.d, b.w] : [b.w, b.d]
    k.at(b.x, b.y, b.z, b.face ? ((1 - b.face) * Math.PI) / 2 : 0)
    crags({ k, s, w, d, h: b.h, zone: b.zone, roll })
    const meshes = k.finish('outcrop')
    assert.equal(meshes.length, 1, 'Only the stone surface should draw')
    const [mesh] = meshes
    assert.equal(mesh.material, b.zone === 2 ? s.pale : s.rock)
    assert.ok(mesh.getTotalIndices() / 3 <= 620)
    const p = mesh.getVerticesData('position')
    const indices = mesh.getIndices()
    checkBedding(p, mesh.getVerticesData('uv'), indices)
    const vertex = (i) => Vector3.FromArray(p, 3 * indices[i])
    let high = -Infinity
    for (let i = 0; i < p.length; i += 3) {
      assert.ok(Math.abs(p[i] - b.x) <= b.w / 2 + 0.0001)
      assert.ok(Math.abs(p[i + 2] - b.z) <= b.d / 2 + 0.0001)
      high = Math.max(high, p[i + 1])
    }
    assert.ok(Math.abs(high - b.y - b.h) < 0.0001)
    for (const direction of [
      Vector3.Right(),
      Vector3.Left(),
      Vector3.Forward(),
      Vector3.Backward(),
    ]) {
      const center = new Vector3(b.x, b.y + b.h * 0.43, b.z)
      const ray = new Ray(center.subtract(direction.scale(10)), direction)
      const hit = ray.intersectsMesh(mesh)
      assert.ok(hit.hit, 'Cover should be visible from each approach')
      const i = hit.faceId * 3
      const a = vertex(i)
      const normal = Vector3.Cross(vertex(i + 1).subtract(a), vertex(i + 2).subtract(a))
      assert.ok(Vector3.Dot(normal, direction) < 0, 'First surface must survive back-face culling')
    }
    for (let i = 0; i < indices.length; i += 3) {
      const a = vertex(i)
      const normal = Vector3.Cross(vertex(i + 1).subtract(a), vertex(i + 2).subtract(a))
      assert.ok(normal.lengthSquared() > 1e-12)
      if (a.y === high || vertex(i + 1).y === high || vertex(i + 2).y === high)
        assert.ok(normal.y > 0, 'Summits must be visible from above')
    }
    mesh.dispose()
  }
})
