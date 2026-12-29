import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { build } from 'esbuild'

const program = await build({
  stdin: {
    resolveDir: resolve('scripts/model-review'),
    contents: `
      export { NullEngine, Scene } from '@babylonjs/core'
      export { glints } from './survival/glints'
      export { altitude } from './survival/land'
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
const { NullEngine, Scene, glints, altitude } = mod.exports
const engine = new NullEngine()
const scene = new Scene(engine)
const glow = glints(scene)
const mesh = scene.meshes[0]
let upload
engine.updateDynamicVertexBuffer = (_, data, offset, length) => {
  assert.equal(offset, 0)
  assert.equal(upload, undefined, 'Expected one batched upload per frame')
  upload = data.slice(0, length / data.BYTES_PER_ELEMENT)
}

function frame(kind, height, distance = 0, x = 0, z = 0, count = 1) {
  upload = undefined
  for (let i = 0; i < count; i++)
    glow.add({ x, z, kind }, { x: x + distance, z }, altitude(x, z) + height)
  glow.sync()
  assert.equal(mesh.isEnabled(), !!upload)
  return upload
}
const med = frame('med', 1.31)
assert.ok(med[3] > med[4] && med[3] > med[5])
assert.ok(frame('xp', 0.51)[6] < med[6] / 2)
assert.ok(frame('med', 1.83)[6] < med[6])
assert.ok(frame('med', 1.31, 19)[6] < med[6])
assert.equal(frame('gold', 1.31, 21), undefined)

const slope = frame('ammo', 1.31, 2, 44.1, -67.9, 500)
assert.equal(scene.meshes.length, 1)
assert.equal(scene.lights.length, 0)
assert.equal(mesh.subMeshes[0].indexCount, 150 * 4 * 6)
for (let i = 0; i < slope.length; i += 36) {
  const x = (slope[i] + slope[i + 18]) / 2
  const z = (slope[i + 2] + slope[i + 20]) / 2
  const lift = (slope[i + 1] + slope[i + 19]) / 2 - altitude(x, z)
  assert.ok(lift > 0 && lift < 0.025, 'Spill clips or floats at a ramp seam')
}
frame('magnet', 1.31)
assert.equal(mesh.subMeshes[0].indexCount, 6)
function amp(charge, distance = 0) {
  upload = undefined
  const p = { x: 26, z: 112.5 }
  glow.amplifier(p, { x: p.x, z: p.z - distance }, charge)
  glow.sync()
  return upload
}
const ready = amp(0)
const charging = amp(0.9)
assert.ok(ready[5] > ready[3] && ready[0] < 26 - 1.53, 'Blue light must extend beyond the amp base')
assert.ok(charging[6] > ready[6] && charging[0] < ready[0])
assert.ok(amp(0.9, 32)[6] < charging[6])
assert.equal(amp(0.9, 40), undefined)
assert.equal(scene.meshes.length, 1)
assert.equal(scene.lights.length, 0)
glow.sync()
assert.equal(mesh.isEnabled(), false)
engine.dispose()
