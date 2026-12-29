import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { build } from 'esbuild'

const program = await build({
  stdin: {
    resolveDir: resolve('scripts/model-review'),
    contents: `
      export { FreeCamera, NullEngine, Scene, Vector3 } from '@babylonjs/core'
      export { salvage } from './survival/salvage'
      export { createRun } from './survival/run'
      export { newGame } from './house/rules'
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
const { FreeCamera, NullEngine, Scene, Vector3, salvage, createRun, newGame, terrain } = mod.exports
const engine = new NullEngine()
const scene = new Scene(engine)
scene.useRightHandedSystem = true
const camera = new FreeCamera('eyes', Vector3.Zero(), scene)
const draw = salvage(scene)
const g = newGame('jaw', createRun())
const [amp] = g.run.amps
g.run.amps.length = 1
g.run.cases.length = g.run.barrels.length = 0
const parts = ['Backline', 'Amp driver lights', 'Hold perimeter', 'Charge'].map((name) => {
  const meshes = scene.meshes.filter((m) => m.name.startsWith(name))
  assert.equal(meshes.length, 1, name)
  return meshes[0]
})
const [cabinet, lights, , meter] = parts
function points(mesh) {
  const data = mesh.getVerticesData('position')
  return Array.from({ length: data.length / 3 }, (_, i) => Vector3.FromArray(data, i * 3))
}
for (const mesh of [cabinet, lights]) {
  for (const { x, y, z } of points(mesh)) {
    if (y <= 0.235) continue
    assert.ok(Math.abs(x) <= 1.181 && Math.abs(z) <= 0.556 && y <= 1.541, mesh.name)
  }
}
for (const face of [-1, 1]) {
  for (const side of [-1, 1])
    assert.ok(points(lights).some(({ x, y, z }) => x * side > 0.4 && z * face > 0.4 && y > 0.6))
}
assert.ok(points(meter).some(({ y, z }) => y > 1.5 && z > 0.25 && z < 0.5))
assert.ok((cabinet.getTotalIndices() + lights.getTotalIndices()) / 3 <= 3000)
Object.assign(g.player, { x: amp.x, z: amp.z + 4 })
camera.position.set(g.player.x, terrain(amp) + 2.74, g.player.z)
camera.setTarget(new Vector3(amp.x, terrain(amp) + 0.8, amp.z))
function check(charge, done, expected) {
  Object.assign(amp, { charge, active: charge > 0 && !done, done })
  draw(g)
  scene.render()
  assert.deepEqual(
    parts.map((part) => (part.isEnabled() ? part.thinInstanceCount : 0)),
    expected,
  )
}
check(0, false, [1, 1, 1, 0])
check(0.5, false, [1, 1, 1, 20])
check(0.999, false, [1, 1, 1, 39])
check(1, true, [1, 0, 0, 0])
check(0, false, [1, 1, 1, 0])
engine.dispose()
