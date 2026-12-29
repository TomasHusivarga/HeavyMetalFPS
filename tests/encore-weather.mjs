import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import { test } from 'node:test'
import { terrain } from '../scripts/model-review/survival/land.ts'
import { buildings } from '../scripts/model-review/survival/venues.ts'
import { preferences } from '../scripts/model-review/tour/preferences.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Scene } = game('@babylonjs/core')
const hook = registerHooks({
  resolve(id, context, next) {
    return next(/^\.\.?\/[^.]+$/.test(id) ? `${id}.ts` : id, context)
  },
})
const { weather } = await import('../scripts/model-review/survival/weather.ts')
hook.deregister()

function fixture(t) {
  const engine = new NullEngine()
  const saved = { ...preferences }
  t.after(() => {
    Object.assign(preferences, saved)
    engine.dispose()
  })
  const scene = new Scene(engine)
  const draw = weather(scene)
  const g = {
    player: { x: 74, z: 30 },
    yaw: Math.PI / 2,
    pitch: 0.2,
    motion: { sprint: 0 },
    aim: 0,
    kick: 0,
    time: 4.5,
  }
  let vertices
  engine.updateDynamicVertexBuffer = (_, data, _offset, bytes) => {
    vertices = data.slice(0, bytes / data.BYTES_PER_ELEMENT)
  }
  function sample() {
    vertices = new Float32Array()
    draw({ ...g, y: terrain(g.player) + 2.74 })
    assert.equal(scene.meshes.length, 1)
    assert.equal(scene.meshes[0].isEnabled(), vertices.length > 0)
    return vertices
  }
  return { sample, g }
}

test('Radio Chapel weather changes density live and resumes the same particles', (t) => {
  const { sample, g } = fixture(t)
  const full = sample()
  assert.ok(full.length > 0)
  preferences.simple = true
  const lite = sample()
  assert.ok(lite.length > 0 && lite.length < full.length / 2)
  preferences.reduced = true
  assert.equal(sample().length, 0)
  preferences.simple = preferences.reduced = false
  assert.deepEqual(sample(), full)
  g.aim = 1
  const aimed = sample()
  for (let i = 6; i < full.length; i += 9) assert.ok(aimed[i] < full[i])
})

test('System motion reduction clears the current batch without restarting the scene', (t) => {
  const media = { matches: false }
  const original = Object.getOwnPropertyDescriptor(globalThis, 'matchMedia')
  globalThis.matchMedia = () => media
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'matchMedia', original)
    else Reflect.deleteProperty(globalThis, 'matchMedia')
  })
  const { sample } = fixture(t)
  const full = sample()
  assert.ok(full.length > 0)
  media.matches = true
  assert.equal(sample().length, 0)
  media.matches = false
  assert.deepEqual(sample(), full)
})

test('Venue roofs and eaves keep falling weather outside', (t) => {
  const { sample, g } = fixture(t)
  for (const b of buildings) {
    g.player = b
    assert.equal(sample().length, 0)
    g.yaw = (b.face - 1) * (Math.PI / 2)
    g.player = {
      x: b.x - Math.sin(g.yaw) * (b.w / 2 + 7),
      z: b.z + Math.cos(g.yaw) * (b.d / 2 + 7),
    }
    for (g.time = 0; g.time < 8; g.time += 0.25) {
      const data = sample()
      for (let i = 0; i < data.length; i += 9)
        assert.ok(
          Math.abs(data[i] - b.x) > b.w / 2 + 0.475 ||
            Math.abs(data[i + 2] - b.z) > b.d / 2 + 0.475,
        )
    }
  }
})
