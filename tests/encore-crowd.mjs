import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'esbuild'

const program = await build({
  stdin: {
    resolveDir: resolve('scripts/model-review'),
    contents: `
 export {FreeCamera,NullEngine,Scene,StandardMaterial,Vector3} from '@babylonjs/core'
 export {horde} from './survival/actors'
 export {collapse} from './survival/pursuit'
 export {alternatives,kinds,enemySlot,pool} from './survival/roster'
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
  FreeCamera,
  NullEngine,
  Scene,
  StandardMaterial,
  Vector3,
  horde,
  collapse,
  alternatives,
  kinds,
  enemySlot,
  pool,
} = mod.exports
const engine = new NullEngine({ renderWidth: 1920, renderHeight: 1080 })
const scene = new Scene(engine)
scene.useRightHandedSystem = true
new StandardMaterial('contact', scene)
const camera = new FreeCamera('eyes', new Vector3(0, 2.74, 0), scene)
camera.fov = 1.12
camera.minZ = 0.025
camera.maxZ = 512
const urls = {}
for (const id of kinds.filter((k) => k !== 'razor')) {
  const data = readFileSync(resolve('outputs/arsenal', id, 'stage.glb'))
  urls[id] = 'data:model/gltf-binary;base64,' + data.toString('base64')
}
const draw = await horde(scene, urls)
const roster = pool.filter((k) => k !== 'razor')
const foes = roster.map((kind, id) => {
  const angle = id * Math.PI * (3 - Math.sqrt(5))
  const f = enemySlot({ x: 36 * Math.sin(angle), z: 36 * Math.cos(angle) }, id, kind)
  return Object.assign(f, {
    live: true,
    speed: 5,
    angle,
    walk: id * 0.3,
    variant: alternatives[kind]?.[0] ?? 'base',
    elite: id % 3 === 0,
  })
})
const game = { foes }
const active = () => scene.meshes.filter((m) => m.isEnabled() && m.hasThinInstances)
const shadows = () => scene.meshes.filter((m) => m.name === 'Soft contact' && m.isVisible)
const aim = (z) => camera.setTarget(new Vector3(0, 2.74, z))
aim(-10)
function sample() {
  const times = []
  for (let i = 0; i < 150; i++) {
    for (const f of foes) {
      f.age += 1 / 60
      f.walk += f.speed / 60
    }
    const start = performance.now()
    draw(game)
    if (i >= 30) times.push(performance.now() - start)
  }
  times.sort((a, b) => a - b)
  const parts = active()
  console.log({
    actors: shadows().length,
    batches: parts.length,
    triangles: parts.reduce((s, m) => s + (m.getTotalIndices() * m.thinInstanceCount) / 3, 0),
    medianMs: times[59],
    p95Ms: times[113],
  })
}
sample()
assert.ok(shadows().length > 0 && shadows().length < foes.length / 2)
for (const f of foes) Object.assign(f, { x: f.id * 0.2, z: -36 })
sample()
assert.equal(shadows().length, foes.length)
for (const kind of new Set(roster)) {
  const root = scene.getTransformNodeByName('Mount ' + kind)
  const instances = foes.filter((f) => f.kind === kind)
  const parts = active().filter((m) => m.name.startsWith(kind + ' / '))
  assert.ok(parts.length)
  for (const part of parts) {
    const source = root.getChildMeshes().find((m) => m.geometry === part.geometry)
    const poses = part.thinInstanceGetWorldMatrices()
    assert.equal(poses.length, instances.length)
    assert.deepEqual(poses.at(-1).m, source.computeWorldMatrix(true).m, part.name)
    if (poses.length > 1) assert.notDeepEqual(poses[0].m, poses.at(-1).m, part.name)
  }
}
// Babylon caches thinInstanceGetWorldMatrices across direct buffer uploads.
const matrices = (mesh) => mesh._thinInstanceDataStorage.matrixData
for (const [kind, socket, attachment, pivots] of [
  ['razorwire', 'Blind skull', 'Fusewing', 5],
  ['snare', 'Cast shoulder', 'Meathook', 26],
]) {
  const root = scene.getTransformNodeByName(`Mount ${kind}`)
  const pair = foes
    .filter((f) => f.kind === kind)
    .slice(0, 2)
    .map((f) => ({ ...f, elite: false }))
  const [first, second] = pair
  Object.assign(first, { hitAt: first.age, precision: true, knock: 0.6 })
  Object.assign(second, { wind: 1, charge: 0.25, angle: -0.5 })
  draw({ foes: pair })
  const body = active().filter((m) => m.name.startsWith(`${kind} / `))
  const gear = active().filter((m) => m.name.startsWith(attachment))
  assert.ok(gear.length)
  const sources = [...body, ...gear].map((mesh) => [
    mesh,
    body.includes(mesh)
      ? root.getChildMeshes().find((m) => m.geometry === mesh.geometry)
      : root.getDescendants().find((n) => n.name === socket),
  ])
  for (const visible of [pair, [second], [second, first]]) {
    const expected = visible.map((foe) => {
      draw({ foes: [foe] })
      return sources.map(([, source]) => source.computeWorldMatrix(true).m.slice())
    })
    draw({ foes: visible })
    for (const [index, [mesh]] of sources.entries()) {
      assert.equal(mesh.thinInstanceCount, visible.length)
      expected.forEach((frame, i) => {
        assert.deepEqual(matrices(mesh).slice(i * 16, i * 16 + 16), frame[index], mesh.name)
      })
    }
  }
  assert.equal(new Set(body.map(matrices)).size, pivots, `${kind} rigid pose buffers`)
}
aim(10)
draw(game)
assert.equal(active().length, 0, 'A reversed view must drop every distant body and attachment')
assert.equal(shadows().length, 0)
const wing = foes[0]
Object.assign(wing, { x: 23, z: 20 })
draw(game)
assert.equal(shadows().length, 1, 'Wings crossing the right edge must survive center culling')
Object.assign(wing, { x: 0, z: -0.5 })
draw(game)
assert.equal(shadows().length, 1, 'Near-camera wings and shadows overlap the view')
assert.ok(active().some((m) => m.name.startsWith('Fusewing')))
assert.ok(active().some((m) => m.name.startsWith('Gold trident')))
Object.assign(wing, { variant: 'base', elite: false, spawn: 1 })
draw(game)
assert.equal(active().length, 0)
Object.assign(wing, { z: 12, spawn: 0 })
draw(game)
assert.ok(active().length)
assert.ok(active().every((m) => m.name.startsWith('razorwire / ') && m.thinInstanceCount === 1))
assert.equal(shadows()[0].position.z, 12)
Object.assign(wing, { hp: 0, fall: 0.5 })
draw(game)
assert.ok(shadows()[0].visibility > 0 && shadows()[0].visibility < 0.51)
wing.fall = 1
draw(game)
assert.equal(active().length, 0)
Object.assign(wing, { hp: 38, fall: 0 })
draw(game)
assert.equal(shadows().length, 1)
draw(game, true)
assert.equal(active().length, 0)
assert.equal(shadows().length, 0)
const press = foes.at(-1)
Object.assign(press, { x: 0, z: 15, age: 5, speed: 0, hp: 100, elite: false })
draw(game)
const furnace = active().find(
  (part) => part.name.startsWith('press / ') && part.material.emissiveColor.r > 0.1,
).material
const glow = () => furnace.emissiveIntensity * furnace.emissiveColor.r
const lit = glow()
const mount = scene.getTransformNodeByName('Mount press')
const size = mount.scaling.x
Object.assign(press, { hp: 0, hitAt: press.age })
const finale = { run: { bossDown: true, fx: [], shards: [] }, foes: [press] }
for (let i = 0; i < 186; i++) collapse(finale, 1 / 120, () => {})
draw(finale)
assert.ok(
  active().some((m) => m.name.startsWith('press / ')),
  'Wreck disappeared before the victory screen',
)
assert.equal(mount.scaling.x, size, 'The chassis shrank on contact')
assert.ok(glow() < lit * 0.1, 'The Press should power down')
assert.ok(shadows()[0].visibility > 0.45)
Object.assign(press, { hp: 100, hitAt: -1, fall: 0 })
draw(game)
assert.equal(glow(), lit, 'An Encore needs a live furnace')
engine.dispose()
