import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { build } from 'esbuild'

const program = await build({
  stdin: {
    resolveDir: resolve('scripts/model-review'),
    contents: `
 export {FreeCamera,NullEngine,Scene,Vector3} from '@babylonjs/core'
 export {salvage} from './survival/salvage'
 export {createRun} from './survival/run'
 export {collect, pick} from './survival/rewards'
 export {newGame} from './house/rules'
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
const { FreeCamera, NullEngine, Scene, Vector3, salvage, newGame, createRun, collect, pick } =
  mod.exports
const engine = new NullEngine({ renderWidth: 1920, renderHeight: 1080 })
const scene = new Scene(engine)
scene.useRightHandedSystem = true
const camera = new FreeCamera('eyes', new Vector3(0, 2.74, 0), scene)
camera.fov = 1.12
camera.minZ = 0.025
camera.maxZ = 512
const draw = salvage(scene)
const g = newGame('jaw', createRun())
Object.assign(g.player, { x: 0, z: 0 })
const { drops, cases, amps, barrels } = g.run
cases.length = amps.length = barrels.length = 0
const sample = (z) => {
  draw(g)
  camera.setTarget(new Vector3(0, 2.74, z))
  scene.render()
}
function check(label, count) {
  const parts = scene.meshes.filter((m) => m.name.startsWith(label))
  assert.ok(parts.length, label)
  for (const part of parts)
    assert.equal(part.isEnabled() ? part.thinInstanceCount : 0, count, label)
}
const drop = (kind, x, z) => ({ kind, x, z, pull: false, value: 1, age: 1 })
for (let i = 0; i < 180; i++) drops.push(drop('xp', (i % 12) - 6, -10 - Math.floor(i / 12)))
drops.push(drop('xp', 0, 10), drop('xp', 0, -159), drop('xp', 11.24, -10))
for (const kind of ['med', 'ammo', 'gold', 'magnet']) drops.push(drop(kind, 0, -12))
cases.push({ x: 0, z: -17, zone: 0, opened: false, elite: true, hidden: true })
amps.push({ x: 16, z: -5, zone: 1, active: true, charge: 0.5, done: false })
sample(-10)
check('XP crystal', 181)
const spill = scene.meshes.filter((m) => m.material?.name === 'Pickup spill')
assert.equal(spill.length, 1)
assert.equal(spill[0].isEnabled(), true)
for (const name of [
  'Repair pack',
  'Speed strip',
  'Scrap token',
  'Grave magnet',
  'Flight case',
  'Elite trophy',
  'Vault bullion',
])
  check(name, 1)
check('Hold perimeter', 1)
check('Charge', 20)
sample(10)
check('XP crystal', 1)
assert.equal(spill[0].subMeshes[0].indexCount, 6)
check('Flight case', 0)
check('Speed strip', 0)
assert.equal(drops.length, 187)
drops.length = 0
amps[0].done = true
g.time = 19.5
g.player.z = camera.position.z = -15
collect(g, false, 1 / 120, () => {})
assert.equal(g.run.offer.type, 'vault')
sample(-25)
for (const part of ['Flight case', 'Elite trophy', 'Vault bullion']) check(part, 0)
for (const part of ['Spent case', 'Case lid', 'Case clasps', 'Case lining']) check(part, 1)
assert.ok(pick(g, 0))
g.time += 0.39
sample(-25)
check('Case lid', 1)
g.time += 1.3
collect(g, false, 1 / 120, () => {})
assert.equal(g.run.chests, 1)
assert.equal(g.run.offer, null)
sample(-25)
for (const part of scene.meshes) assert.equal(part.isEnabled(), false, part.name)
engine.dispose()
