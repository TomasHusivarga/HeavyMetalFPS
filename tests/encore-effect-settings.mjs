import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import { test } from 'node:test'
import { preferences } from '../scripts/model-review/tour/preferences.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Scene, StandardMaterial } = game('@babylonjs/core')
const hook = registerHooks({
  resolve(id, context, next) {
    return next(/^\.\.?\/[^.]+$/.test(id) ? `${id}.ts` : id, context)
  },
})
const { stageFire } = await import('../scripts/model-review/survival/fire.ts')
const { bursts } = await import('../scripts/model-review/survival/bursts.ts')
const { archway } = await import('../scripts/model-review/survival/archway.ts')
hook.deregister()

function fixture(t) {
  const engine = new NullEngine()
  const saved = { ...preferences }
  const media = { matches: false }
  globalThis.matchMedia = () => media
  t.after(() => {
    Object.assign(preferences, saved)
    delete globalThis.matchMedia
    engine.dispose()
  })
  const blast = { kind: 'blast', x: 0, y: 4, z: 16, radius: 4, time: 0.1, life: 0.5 }
  const field = { trace: (_p, _dx, _dz, r) => r, sight: () => true }
  const run = { field, rank: { saw: 0 }, fx: [blast], amps: [] }
  const g = { yaw: 0, time: 4, player: { x: 0, z: 27 }, run }
  return { scene: new Scene(engine), g, media }
}

test('Lite thins active fire and blasts without shrinking the warning rings', (t) => {
  const { scene, g } = fixture(t)
  const rings = []
  let sparks = 0
  const fire = stageFire(scene, {
    clip() {},
    glow() {},
    beam: () => sparks++,
    ring: (_p, radius) => rings.push(radius),
  })
  function sample() {
    sparks = rings.length = 0
    fire.begin()
    fire.draw(g, { x: 0, z: 16, radius: 4, age: 1 }, 1)
    fire.blast(g, g.run.fx[0])
    fire.end()
    return { rings: [...rings], sparks, indices: scene.meshes[0].subMeshes[0].indexCount }
  }
  const full = sample()
  assert.equal(full.rings.length, 2)
  preferences.simple = true
  const lite = sample()
  assert.ok(lite.indices > 0 && lite.indices < full.indices)
  assert.ok(lite.sparks > 0 && lite.sparks < full.sparks)
  assert.deepEqual(lite.rings, full.rings)
  preferences.reduced = true
  const reduced = sample()
  assert.equal(reduced.sparks, 0)
  assert.deepEqual(reduced.rings, full.rings)
  preferences.simple = preferences.reduced = false
  assert.deepEqual(sample(), full)
})

test('Blast fragments respond to both live motion settings on the same frame', (t) => {
  const { scene, g, media } = fixture(t)
  const draw = bursts(scene)
  function sample() {
    draw(g)
    return scene.getMeshByName('Discharge').thinInstanceCount
  }
  const full = sample()
  preferences.reduced = true
  const reduced = sample()
  assert.ok(reduced > 0 && reduced < full)
  preferences.reduced = false
  media.matches = true
  assert.equal(sample(), reduced)
  media.matches = false
  assert.equal(sample(), full)
})

test('The arch stops flickering while still signaling boss arrival and death', async (t) => {
  t.after(() => {
    delete globalThis.document
    delete globalThis.Image
  })
  const { scene, g } = fixture(t)
  globalThis.Image = class {
    async decode() {}
  }
  const ctx = {
    translate() {},
    scale() {},
    drawImage() {},
    getImageData: (_x, _y, w, h) => ({ data: new Uint8Array(w * h * 4).fill(255) }),
  }
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  const skin = new StandardMaterial('Iron', scene)
  const draw = await archway(scene, { mat: () => skin }, '')
  const coals = skin.pluginManager.getPlugin('Coals')
  draw(g)
  const initial = coals.power
  assert.equal(coals.time, g.time)
  preferences.reduced = true
  g.run.boss = true
  draw(g)
  assert.equal(coals.time, 0)
  assert.ok(coals.power > initial)
  g.run.bossDown = true
  preferences.reduced = false
  draw(g)
  assert.equal(coals.power, 0)
  assert.equal(coals.time, g.time)
})
