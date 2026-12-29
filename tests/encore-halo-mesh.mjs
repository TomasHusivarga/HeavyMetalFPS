import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { halo } from '../scripts/model-review/survival/burst-parts.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { Material, NullEngine, Scene, Vector3 } = game('@babylonjs/core')

test('the instanced Razor Halo is closed and faces the right-handed camera', (t) => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const mesh = halo(scene)
  assert.equal(
    mesh.sideOrientation,
    Material.CounterClockWiseSideOrientation,
    'show the outward faces',
  )
  assert.equal(mesh.subMeshes.length, 1)
  assert.ok(mesh.getTotalIndices() / 3 <= 1600)
  t.diagnostic(`${mesh.getTotalIndices() / 3} triangles, ${mesh.getTotalVertices()} vertices`)
  const p = mesh.getVerticesData('position')
  const n = mesh.getVerticesData('normal')
  const indices = mesh.getIndices()
  const edges = new Set()
  const tips = new Set()
  let cap = false
  function key(v) {
    return v
      .asArray()
      .map((x) => Math.round(x * 1e6))
      .join(',')
  }
  for (let i = 0; i < indices.length; i += 3) {
    const ids = Array.from(indices.slice(i, i + 3))
    const points = ids.map((id) => Vector3.FromArray(p, 3 * id))
    const [a, b, c] = points
    const face = Vector3.Cross(b.subtract(a), c.subtract(a)).normalize()
    if (points.every((v) => v.y > 0.1) && points.some((v) => !v.x && !v.z)) {
      assert.ok(face.y > 0, 'motor cap is culled from above')
      cap = true
    }
    for (const [j, v] of points.entries()) {
      assert.ok(Vector3.Dot(face, Vector3.FromArray(n, 3 * ids[j])) > 0, 'inverted lighting')
      const radius = Math.hypot(v.x, v.z)
      assert.ok(radius < 0.89001)
      if (radius > 0.88999) tips.add(key(new Vector3(v.x, 0, v.z)))
      const from = key(v)
      const to = key(points[(j + 1) % 3])
      assert.ok(!edges.has(`${from}/${to}`), 'overlapping face or reversed edge')
      edges.add(`${from}/${to}`)
    }
  }
  assert.ok(cap, 'missing motor cap')
  assert.equal(tips.size, 16)
  for (const edge of edges) {
    const [from, to] = edge.split('/')
    assert.ok(edges.has(`${to}/${from}`), `open seam at ${edge}`)
  }
})
