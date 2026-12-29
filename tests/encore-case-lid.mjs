import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { build } from 'esbuild'

const program = await build({
  stdin: {
    resolveDir: resolve('scripts/model-review'),
    contents: `
      export { NullEngine, Scene, FreeCamera, Vector3, Matrix, StandardMaterial } from '@babylonjs/core'
      export { caseLids, caseOpeningSeconds } from './survival/case-lid'
      export { ironworks } from './survival/castings'
      export { terrain } from './survival/land'
    `,
  },
  bundle: true,
  format: 'cjs',
  platform: 'node',
  write: false,
  minify: true,
})
const mod = {}
new Function('module', 'exports', program.outputFiles[0].text)(mod, {})
const {
  NullEngine,
  Scene,
  FreeCamera,
  Vector3,
  Matrix,
  StandardMaterial,
  caseLids,
  caseOpeningSeconds,
  ironworks,
  terrain,
} = mod.exports
const engine = new NullEngine()
const scene = new Scene(engine)
const body = new StandardMaterial('metal', scene)
const lamp = new StandardMaterial('emissive', scene)
const lids = caseLids(scene, { body, lamp, shop: ironworks(scene) })
const uploads = []
engine.updateDynamicVertexBuffer = (_, data, offset, length) => {
  assert.equal(offset, 0)
  uploads.push(data.slice(0, length / data.BYTES_PER_ELEMENT))
}
const flat = { x: 0, z: 0, zone: 0 }
function frame(age, point = flat, count = 1) {
  uploads.length = 0
  for (let i = 0; i < count; i++) lids.render({ ...point, x: point.x + i }, age)
  lids.sync()
  assert.equal(uploads.length, scene.meshes.filter((m) => m.isEnabled()).length)
  for (const [i, data] of uploads.entries()) {
    assert.equal(data.length, 16 * scene.meshes[i].thinInstanceCount)
    assert.ok(data.every(Number.isFinite))
  }
  return uploads.map((data) => Matrix.FromArray(data))
}
function height(index, matrix) {
  const vertices = scene.meshes[index].getVerticesData('position')
  let high = -Infinity
  for (let i = 0; i < vertices.length; i += 3) {
    const vertex = Vector3.TransformCoordinates(Vector3.FromArray(vertices, i), matrix)
    high = Math.max(high, vertex.y - terrain(vertex))
  }
  return high
}
const at = (m, x, y, z) => Vector3.TransformCoordinates(new Vector3(x, y, z), m)
assert.equal(frame(-0.1).length, 0)
const start = frame(0)
assert.equal(start.length, 4)
assert.equal(scene.meshes[3].material, lamp)
assert.ok(Math.abs(height(1, start[1]) - 1.6) < 0.001)
const release = frame(0.08)
assert.deepEqual(release[1].asArray(), start[1].asArray())
assert.ok(at(release[2], 0, 0.26, 0).z > 1)
const open = frame(0.39)
assert.ok(height(1, open[1]) > 2.3)
assert.ok(at(open[1], 0, 0, 1.4).z < -0.8)
assert.ok(height(3, open[3]) > 0.77)
const settled = frame(0.9)
assert.ok(height(3, settled[3]) < 0.67)
assert.ok(at(settled[1], 0, 0, 1.4).z > -0.75)
for (const matrix of frame(1.59).entries()) assert.ok(height(...matrix) < 0)
assert.equal(frame(caseOpeningSeconds).length, 0)
for (const [i, matrix] of frame(0.39).entries())
  assert.deepEqual(matrix.asArray(), open[i].asArray())

const slope = { x: 56, z: -55, zone: 2 }
for (const age of [0, 0.12, 0.24, 0.39, 0.55, 0.86, 1.26]) {
  const [base, lid, clasp] = frame(age, slope)
  for (const x of [-0.73, 0.73]) {
    assert.ok(Vector3.Distance(at(base, x, 0.91, -0.71), at(lid, x, 0, 0)) < 0.00001)
    assert.ok(Vector3.Distance(at(base, x, 0.71, 0.77), at(clasp, x, 0, 0)) < 0.00001)
    const foot = at(base, x, 0, 0.61)
    if (age < 0.9) assert.ok(Math.abs(foot.y - terrain(foot)) < 0.00001)
  }
}
const eye = new Vector3(slope.x, terrain(slope) + 1.7, slope.z)
scene.activeCamera = new FreeCamera('crouch', eye, scene)
for (let i = 0; i < 80; i++) {
  for (const [index, matrix] of frame(i / 60, slope).entries()) {
    assert.ok(height(index, matrix) < 1.5)
  }
}
frame(0.3, flat, 500)
assert.equal(scene.meshes.length, 4)
assert.equal(scene.lights.length, 0)
for (const data of uploads) {
  assert.equal(data.length, 16 * 16)
  assert.equal(data[15 * 16 + 12], 15)
}
frame(0.2)
assert.ok(scene.meshes.every((mesh) => mesh.thinInstanceCount === 1 && !mesh.isPickable))
lids.sync()
assert.ok(scene.meshes.every((mesh) => !mesh.isEnabled()))
engine.dispose()
console.log('Case release, hinge, slope, camera clearance, batching and reset passed')
