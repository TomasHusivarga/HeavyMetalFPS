import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { build } from 'esbuild'

const program = await build({
  stdin: {
    resolveDir: resolve('scripts/model-review'),
    contents: `
      export { FreeCamera, NullEngine, Scene, StandardMaterial, Vector3 } from '@babylonjs/core'
      export { atmosphere, sunlight } from './house/lighting'
      export { spawn } from './house/razors'
      export { newGame } from './house/rules'
      export { createRun } from './survival/run'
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
  atmosphere,
  sunlight,
  spawn,
  newGame,
  createRun,
} = mod.exports

function fixture(t, version, floatRender) {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  Object.defineProperty(engine, 'webGLVersion', { value: version })
  engine.getCaps().textureFloatRender = floatRender
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  sunlight(scene)
  const camera = new FreeCamera('eyes', new Vector3(0, 2.74, 0), scene)
  camera.setTarget(new Vector3(0, 2.74, 1))
  return { scene, camera, g: newGame('jaw', createRun()) }
}

test('A Razor six metres behind the camera only uploads in Standard', async (t) => {
  const { scene, camera, g } = fixture(t, 2, true)
  new StandardMaterial('contact', scene)
  const data = readFileSync('outputs/pit-razor-hd/Pit-Razor-combat.glb')
  const draw = await spawn(scene, new Uint8Array(data), 1)
  const air = atmosphere(scene, camera, true)
  const actor = g.foes.find((f) => f.kind === 'razor')
  Object.assign(actor, { x: 0, z: -6, live: true, speed: 5, age: 1 })
  g.foes = [actor]
  const body = scene.getMeshByName('Pit Razor')
  const writes = t.mock.method(scene.getEngine(), 'updateDynamicVertexBuffer')
  function uploads(simple) {
    writes.mock.resetCalls()
    actor.age += 1 / 60
    draw(g, 1 / 60)
    air(g, simple)
    scene.render()
    const positions = body.getVertexBuffer('position').getBuffer()
    return writes.mock.calls.some((call) => call.arguments[0] === positions)
  }
  assert.equal(uploads(true), false, 'Cold Lite')
  assert.equal(uploads(false), true, 'Standard retains the shadow caster')
  assert.equal(uploads(true), false, 'Back to Lite')
  camera.setTarget(new Vector3(0, 2.74, -1))
  assert.equal(uploads(true), true, 'Visible in Lite')
})

for (const [version, floatRender] of [
  [1, true],
  [2, false],
]) {
  test(`WebGL ${version}, float render ${floatRender} stays shadowless`, (t) => {
    const { scene, camera, g } = fixture(t, version, floatRender)
    const air = atmosphere(scene, camera, true)
    for (const simple of [false, true, false]) {
      air(g, simple)
      assert.equal(scene.shadowsEnabled, false)
    }
  })
}
