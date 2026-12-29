import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { annex } from '../scripts/model-review/survival/annexes.ts'
import { ironworks } from '../scripts/model-review/survival/castings.ts'
import { buildings } from '../scripts/model-review/survival/venues.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Scene, StandardMaterial } = game('@babylonjs/core')

function checkClearance(mesh, width, depth, sign) {
  const positions = mesh.getVerticesData('position')
  const indices = mesh.getIndices()
  for (let i = 0; i < indices.length; i += 3) {
    const corners = indices.slice(i, i + 3)
    const x = Array.from(corners, (index) => positions[3 * index])
    const y = Array.from(corners, (index) => positions[3 * index + 1])
    const z = Array.from(corners, (index) => positions[3 * index + 2] - depth / 2)
    const offset = Math.max(Math.min(...x), -Math.max(...x))
    assert.ok(Math.max(...x.map(Math.abs)) <= width / 2 && Math.max(...z) <= 2, sign)
    assert.ok(Math.min(...y) >= 4.7 || (offset >= 4.6 && Math.max(...z) <= 0.55), sign)
    assert.ok(
      Math.min(...y) > 7.2 || Math.max(...y) < 5.6 || offset > 3.65 || Math.max(...z) < 0.6,
      sign,
    )
  }
}

function visibleDishArea(mesh) {
  const p = mesh.getVerticesData('position')
  const indices = mesh.getIndices()
  let area = 0
  for (let i = 0; i < indices.length; i += 3) {
    const a = 3 * indices[i],
      b = 3 * indices[i + 1],
      c = 3 * indices[i + 2]
    if (Math.min(p[a + 1], p[b + 1], p[c + 1]) < 9) continue
    const cross = (p[b] - p[a]) * (p[c + 1] - p[a + 1]) - (p[b + 1] - p[a + 1]) * (p[c] - p[a])
    area += Math.max(0, cross) * 0.5
  }
  return area
}

function checkReflector(sign, meshes, material) {
  if (sign !== 'UPLINK') return
  const dish = meshes.find((mesh) => mesh.material === material)
  const area = visibleDishArea(dish)
  assert.ok(area > 15, 'Uplink reflector presents only ' + area + ' m² to approaching players')
}

test('eight distinct annexes keep their openings, signs and fire lanes clear', (t) => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const k = ironworks(scene)
  const s = Object.fromEntries(
    ['steel', 'chain', 'bronze', 'pale', 'coal', 'cargo', 'lamp'].map((m) => [
      m,
      new StandardMaterial(m, scene),
    ]),
  )
  const signs = new Set()
  const skyline = new Set()
  const fronts = new Set()
  let triangles = 0
  for (const b of buildings.filter((hall) => !hall.chapel)) {
    const [width, depth] = b.face % 2 ? [b.w, b.d] : [b.d, b.w]
    const sign = annex(k, s, b, width, depth / 2)
    assert.match(sign, /^[A-Z ]{1,10}$/)
    signs.add(sign)
    const meshes = k.finish(sign)
    checkReflector(sign, meshes, s.pale)
    const profile = Array(8).fill(0)
    const relief = Array(7).fill(0)
    let trim = 0
    for (const mesh of meshes) {
      triangles += mesh.getTotalIndices() / 3
      assert.equal(mesh.isPickable, false)
      assert.ok(mesh.receiveShadows)
      checkClearance(mesh, width, depth, sign)
      const positions = mesh.getVerticesData('position')
      for (let i = 0; i < positions.length; i += 3) {
        const [x, y, z] = positions.slice(i, i + 3)
        const ahead = z - depth / 2
        if (ahead > 0.25 && y < 7 && Math.abs(x) > 4.6) {
          relief[Math.floor(y)] = Math.max(relief[Math.floor(y)], Math.round(ahead * 10))
          if (mesh.material === s.lamp) trim++
        }
        const bay = Math.min(7, Math.floor((x / width + 0.5) * 8))
        profile[bay] = Math.max(profile[bay], Math.round(y * 2) / 2)
      }
    }
    const high = Math.max(...profile)
    assert.ok(high > b.h + 3 && high < 17, sign)
    skyline.add(profile.join(','))
    assert.ok(trim > 0 && relief.slice(0, 4).some(Boolean), `${sign} has no street-level detail`)
    fronts.add(relief.join(','))
  }
  assert.equal(signs.size, 8)
  assert.equal(skyline.size, 8)
  assert.equal(fronts.size, 8)
  const hallBudget = 8 * 900
  t.diagnostic(`${triangles} triangles across eight annexes`)
  assert.ok(triangles <= hallBudget)
})
