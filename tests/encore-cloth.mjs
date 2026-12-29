import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'esbuild'

const program = await build({
  stdin: {
    resolveDir: resolve('scripts/model-review'),
    contents: `
      export {FreeCamera,NullEngine,Scene,SpotLight,StandardMaterial,Vector3} from '@babylonjs/core'
      export {spawn} from './house/razors'
      export {enemySlot} from './survival/roster'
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
const { FreeCamera, NullEngine, Scene, SpotLight, StandardMaterial, Vector3, spawn, enemySlot } =
  mod.exports
const engine = new NullEngine({ renderWidth: 1920, renderHeight: 1080 })
const scene = new Scene(engine)
scene.useRightHandedSystem = true
new StandardMaterial('contact', scene)
const camera = new FreeCamera('eyes', new Vector3(0, 2.74, 0), scene)
const aim = (z) => camera.setTarget(new Vector3(0, 2.74, z))
const data = readFileSync('outputs/pit-razor-hd/Pit-Razor-combat.glb')
const lights = ['Stage', 'stage', 'Muzzle'].map(
  (id) => new SpotLight(id, Vector3.Up(), Vector3.Down(), 0.48, 18, scene),
)
const uploaded = new WeakMap()
const create = engine.createDynamicVertexBuffer.bind(engine)
engine.createDynamicVertexBuffer = (values, ...args) => {
  const buffer = create(values, ...args)
  if (values instanceof Float32Array) uploaded.set(buffer, values.slice())
  return buffer
}
const draw = await spawn(scene, new Uint8Array(data), 2)
const actor = (z) => Object.assign(enemySlot({ x: 0, z }, 0), { speed: 5, age: 1 })
const foes = [actor(-32), actor(32)]
const game = { foes, run: {}, exit: 0 }
const bodies = scene.meshes.filter((m) => m.name === 'Pit Razor')
const hair = scene.meshes.filter((m) => m.name === 'Mane')
const layers = [...bodies, ...hair]
const positionBuffer = (mesh) => mesh.getVertexBuffer('position').getBuffer()
const writes = []
let bytes = 0
const update = engine.updateDynamicVertexBuffer.bind(engine)
engine.updateDynamicVertexBuffer = (buffer, values, offset = 0, length = values.byteLength) => {
  const mesh = layers.find((m) => positionBuffer(m) === buffer)
  if (mesh) {
    assert.ok(values instanceof Float32Array)
    assert.equal(offset % 12, 0)
    assert.equal(length % 12, 0)
    uploaded.get(buffer).set(values.subarray(0, length / 4), offset / 4)
    writes.push([mesh.name, offset, length])
    bytes += length
  }
  return update(buffer, values, offset, length)
}
function checkPositions() {
  for (const mesh of layers)
    assert.deepEqual(
      uploaded.get(positionBuffer(mesh)),
      mesh.getVerticesData('position'),
      mesh.name,
    )
}
for (const pair of [bodies, hair]) {
  assert.equal(pair.length, 2)
  assert.notEqual(pair[0].geometry, pair[1].geometry)
  for (const mesh of pair) {
    assert.deepEqual(
      lights.filter((l) => l.canAffectMesh(mesh)).map((l) => l.name),
      ['Muzzle'],
    )
  }
}
const fullActor = (bodies[0].getTotalVertices() + hair[0].getTotalVertices()) * 12
function frame(z, dt = 1 / 60) {
  bytes = 0
  writes.length = 0
  for (const f of foes) f.age += dt
  draw(game, dt)
  aim(z)
  scene.render()
  checkPositions()
  return bytes
}
function difference([a, b]) {
  const left = a.getVerticesData('position')
  const right = b.getVerticesData('position')
  return left.reduce((max, v, i) => Math.max(max, Math.abs(v - right[i])), 0)
}
const perActor = frame(-1)
assert.ok(perActor > 0 && perActor < 330_000, `Position uploads cost ${perActor} bytes`)
assert.ok(writes.length <= 3, 'Coalesce nearby moving regions')
const ranges = writes.slice()
for (let i = 1; i < 10; i++)
  assert.equal(frame(-1), perActor, 'Skip the distant rear actor during sustained movement')
for (const pair of [bodies, hair])
  assert.ok(difference(pair) > 0.001, 'Visible cloth and mane move while rear uploads are deferred')
assert.equal(frame(1, 0), perActor, 'Use the final camera on a paused turn')
for (const pair of [bodies, hair])
  assert.ok(difference(pair) < 1e-6, 'The returning pose tracks the continuously visible twin')
assert.equal(frame(1, 0), 0, 'No new simulation step')
for (const mesh of layers) {
  const original = positionBuffer(mesh)
  mesh.getVertexBuffer('position')._rebuild()
  assert.notEqual(positionBuffer(mesh), original)
}
checkPositions()
assert.equal(frame(1, 0), 0, 'Restored buffers already contain the paused pose')
foes[0].z = -6
foes[0].hitAt = foes[0].age
for (let i = 0; i < 6; i++)
  assert.equal(frame(1), perActor * 2, 'Preserve nearby offscreen shadow casters')
assert.ok(difference(hair) > 0.001, 'A gust only affects the struck actor')
foes[0] = actor(20)
foes[1] = actor(20)
assert.equal(frame(1), perActor * 2)
for (const pair of [bodies, hair])
  assert.equal(difference(pair), 0, 'Recycled actors must not inherit previous motion')
scene.shadowsEnabled = false
foes[0].z = -6
assert.equal(frame(1), perActor, 'Simple lighting has no offscreen caster')
foes[0].z = -32
foes[0].fall = 1
foes[0].hp = 0
foes[1].spawn = 0.5
assert.equal(frame(1), 0, 'Hidden final fall and pending spawn')
aim(-1)
scene.render()
checkPositions()
assert.equal(bytes, perActor, 'A settled body still needs its final pose on camera return')
assert.equal(frame(-1), 0, 'The same settled pose needs no further writes')
foes[0] = actor(-32)
foes[1].spawn = 0
draw(game, 1 / 60, true)
scene.render()
assert.equal(bytes, 0, 'Menu preview hides both occupied slots')
game.run = undefined
assert.equal(frame(1), perActor * 2, 'House Lights retains both poses')
console.log({ fullActor, perActor, ranges, hiddenUploads: 0 })
engine.dispose()
