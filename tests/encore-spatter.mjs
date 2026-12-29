import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { impacts } from '../scripts/model-review/house/impact.ts'
import { newGame } from '../scripts/model-review/house/rules.ts'
import { local, terrain } from '../scripts/model-review/survival/land.ts'
import { enemySlot } from '../scripts/model-review/survival/roster.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { studImpact } from '../scripts/model-review/survival/stud.ts'
import { gates } from '../scripts/model-review/survival/venues.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { Matrix, NullEngine, Scene, Vector3 } = game('@babylonjs/core')

function stage(t) {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  t.mock.method(Math, 'random', () => 0.5)
  const fx = impacts(scene)
  function surfaces() {
    const marks = []
    for (const mesh of scene.meshes) {
      if (!mesh.isVisible || mesh.name !== 'spatter') continue
      const positions = mesh.getVerticesData('position')
      for (let i = 0; i < mesh.thinInstanceCount; i++) {
        const matrix = Matrix.FromArray(mesh._thinInstanceDataStorage.matrixData, i * 16)
        const points = []
        for (let j = 0; j < positions.length; j += 3)
          points.push(Vector3.TransformCoordinates(Vector3.FromArray(positions, j), matrix))
        marks.push({ points, indices: mesh.getIndices() })
      }
    }
    return marks
  }
  return { fx, surfaces }
}

function checkSurface({ points, indices }, normal, clearance) {
  const gaps = points.map(clearance)
  assert.ok(Math.min(...gaps) > 0 && Math.max(...gaps) < 0.014, 'Stain must sit on its receiver')
  assert.ok(Math.max(...gaps) - Math.min(...gaps) < 0.004, 'Stain must stay thin')
  assert.ok(indices.length / 3 <= 400)
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = indices.slice(i, i + 3)
    const face = Vector3.Cross(points[c].subtract(points[a]), points[b].subtract(points[a]))
    assert.ok(Vector3.Dot(face, normal) > 0, 'Triangle faces the playable side')
  }
}

test('Spray and descending runs face outwards on all four vault walls', (t) => {
  const { fx, surfaces } = stage(t)
  const g = newGame('shotgun', createRun())
  for (const gate of gates) {
    fx.reset()
    const along = (distance) => {
      const step = local(gate.face, 0, -distance)
      return { x: gate.x + step.x, z: gate.z + step.z }
    }
    const from = along(7)
    const target = along(2.5)
    const pin = studImpact(g.run.field, enemySlot(target, 0, 'snare'), from, terrain(from) + 2.38)
    const normal = new Vector3(-pin.dx, 0, -pin.dz)
    fx.emit(g, 'steel', pin, pin.y)
    fx.emit(g, 'blood', { ...target, dx: pin.dx, dz: pin.dz, side: 0, slope: 0 }, pin.y)
    fx.update(0, 0)
    const marks = surfaces()
    assert.equal(marks.length, 5)
    for (const mark of marks)
      checkSurface(mark, normal, (p) => (p.x - pin.x) * normal.x + (p.z - pin.z) * normal.z)
    fx.update(0.8, 0)
    const runs = surfaces().filter(({ points }) => {
      const heights = points.map((p) => p.y)
      return Math.max(...heights) - Math.min(...heights) > 0.3
    })
    assert.equal(runs.length, 2)
    for (const mark of runs) {
      checkSurface(mark, normal, (p) => (p.x - pin.x) * normal.x + (p.z - pin.z) * normal.z)
      const top = Math.max(...mark.points.map((p) => p.y))
      assert.ok(Math.abs(top - pin.y - 0.02) < 1e-5, 'The trail stays attached to the pin')
    }
  }
})

test('Every floor splash lies flush with the sloping east road', (t) => {
  const { fx, surfaces } = stage(t)
  const g = newGame('jaw', createRun())
  const east = { x: 51, z: 6 }
  for (let i = 0; i < 4; i++) fx.emit(g, 'fall', east, terrain(east))
  fx.update(0.7, 0)
  const marks = surfaces()
  assert.equal(marks.length, 4)
  for (const mark of marks) checkSurface(mark, new Vector3(-5 / 24, 1, 0), (p) => p.y - terrain(p))
})
