import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'esbuild'

const program = await build({
  stdin: {
    resolveDir: resolve('scripts/model-review'),
    contents: `
      export {NullEngine, Scene, StandardMaterial, Vector3} from '@babylonjs/core'
      export {spawn} from './house/razors'
      export {enemySlot} from './survival/roster'
      export {useField, elevation} from './house/map'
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
const { NullEngine, Scene, StandardMaterial, Vector3, spawn, enemySlot, useField, elevation } =
  mod.exports
const engine = new NullEngine()
const scene = new Scene(engine)
scene.useRightHandedSystem = true
new StandardMaterial('contact', scene)
const data = readFileSync('outputs/pit-razor-hd/Pit-Razor-combat.glb')
const draw = await spawn(scene, new Uint8Array(data), 1)
const body = scene.meshes.find((m) => m.name === 'Pit Razor')
const rig = body.skeleton
const game = { foes: [], run: {}, exit: 0 }
function point(name) {
  const node = rig.bones.find((b) => b.name === name).getTransformNode()
  node.computeWorldMatrix(true)
  return node.getAbsolutePosition().clone()
}
function pose(f) {
  game.foes[0] = f
  draw(game, 1 / 60)
  return ['Spine', 'Skull', 'BladeL', 'BladeR', 'FootL', 'FootR'].map(point)
}
function deckClearance() {
  const world = body.computeWorldMatrix(true)
  rig.prepare(true)
  const vertices = body.getPositionData(true)
  const p = new Vector3()
  let minimum = Infinity
  for (let i = 0; i < vertices.length; i += 3) {
    Vector3.TransformCoordinatesFromFloatsToRef(
      vertices[i],
      vertices[i + 1],
      vertices[i + 2],
      world,
      p,
    )
    minimum = Math.min(minimum, p.y - elevation(p))
  }
  return minimum
}
useField({})
const baseline = pose(enemySlot({ x: 0, z: 0 }, 0))
let minimum = Infinity
for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2, Math.PI * 0.75]) {
  const f = enemySlot({ x: 0, z: -52 }, 0)
  f.hp = 0
  if (angle === Math.PI * 0.75) f.arm = 1
  f.angle = angle
  f.pin = { dx: -Math.sin(angle), dz: -Math.cos(angle), duration: 0.1 }
  const frames = []
  for (const age of [0, 0.06, 0.1, 0.22, 0.36, 0.56, 1.1, 1.25]) {
    const progress = Math.min(1, age / f.pin.duration)
    f.x = f.pin.dx * progress
    f.z = -52 + f.pin.dz * progress
    f.pin.height = elevation(f) + 1.04 - 0.21 * progress
    f.pin.age = age
    f.fall = age / 1.3
    const frame = pose(f)
    assert.ok(body.isEnabled())
    const target = new Vector3(f.x, f.pin.height, f.z)
    assert.ok(Vector3.Distance(frame[0], target) < 1e-4, 'Spine must follow the stud')
    minimum = Math.min(minimum, deckClearance())
    assert.ok(minimum > -0.035, `Razor clipped the ramp by ${-minimum} m at ${age} s`)
    frames.push(frame)
  }
  for (let i = 1; i < frames[0].length; i++) {
    const travel = (a, b) => Vector3.Distance(frames[a][i], frames[b][i])
    assert.ok(travel(2, 4) > 0.075, 'Head and limbs must swing on impact')
    assert.ok(travel(6, 7) < 0.04, 'Swing must settle')
  }
  f.shattered = true
  pose(f)
  assert.ok(!body.isEnabled())
  const reset = pose(enemySlot({ x: 0, z: 0 }, 0))
  assert.ok(body.isEnabled())
  assert.deepEqual(reset, baseline)
}
useField()
game.run = undefined
const corpse = enemySlot({ x: 0, z: 0 }, 0)
corpse.hp = 0
corpse.fall = 1
assert.ok(pose(corpse)[0].y < 0.5 && body.isEnabled(), 'Regular deaths still fall')
console.log({ minimum })
engine.dispose()
