import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import { test } from 'node:test'
import { newGame } from '../scripts/model-review/house/rules.ts'
import { cast } from '../scripts/model-review/survival/roster.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { preferences } from '../scripts/model-review/tour/preferences.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Scene } = game('@babylonjs/core')
const hook = registerHooks({
  resolve(id, context, next) {
    return next(/^\.\.?\/[^.]+$/.test(id) ? id + '.ts' : id, context)
  },
})
const { threats } = await import('../scripts/model-review/survival/threats.ts')
hook.deregister()

function fixture(t, kind, elite = false) {
  const engine = new NullEngine()
  const original = { ...preferences }
  t.after(() => {
    engine.dispose()
    Object.assign(preferences, original)
  })
  const scene = new Scene(engine)
  const g = newGame('jaw', createRun())
  const f = g.foes.find((v) => v.kind === kind)
  Object.assign(f, { live: true, hp: 79, elite, x: 0, z: 16 })
  const draw = threats(scene)
  const batches = []
  engine.updateDynamicVertexBuffer = (_, data, _offset, bytes) => {
    batches.push(data.slice(0, bytes / data.BYTES_PER_ELEMENT))
  }
  const sample = (spawn) => {
    batches.length = 0
    f.spawn = spawn
    draw(g)
    const visible = scene.meshes.filter((m) => m.isEnabled())
    assert.equal(visible.length, batches.length)
    return batches.flatMap((data) => {
      assert.equal(data.length % 36, 0)
      assert.ok(data.every(Number.isFinite))
      return Array.from({ length: data.length / 9 }, (_, i) => data.slice(i * 9, i * 9 + 9))
    })
  }
  return { g, f, sample }
}

for (const [kind, elite, life] of [
  ['razor', false, 0.52],
  ['razorwire', false, 0.52],
  ['jaw-heavy', true, 1],
  ['press', false, 1.39],
  ['press', false, 1.6],
]) {
  test(
    kind + ' entrance ' + life + 's always marks the ground and clears as the target becomes live',
    (t) => {
      const { g, f, sample } = fixture(t, kind, elite)
      if (life === 1.6) f.age = 72
      const position = [f.x, f.z, f.hp, f.age]
      const height = (vertices) => Math.max(...vertices.map((v) => v[1]))
      const sign = (v) => v[1] > 0.04 && v[1] < 0.14 && v[3] > 0.9 && v[6] > 0.53
      const first = sample(life)
      const crest = sample(life * 0.36)
      const finish = sample(0.01)
      for (const frame of [first, crest, finish]) {
        assert.ok(frame.some(sign))
        assert.ok(frame.length < 1400)
      }
      assert.ok(height(crest) > height(first), 'rise')
      assert.ok(height(crest) > height(finish), 'clear the aim point before arrival')
      assert.ok(height(crest) > cast[kind].h * 0.5)
      preferences.reduced = true
      const still = sample(life * 0.36)
      assert.ok(still.some(sign))
      assert.ok(height(still) < height(crest) && still.length < crest.length)
      preferences.reduced = false
      preferences.simple = true
      assert.ok(sample(life * 0.36).length < crest.length)
      preferences.simple = false
      assert.deepEqual(sample(life * 0.36), crest)
      g.run.bossDown = true
      assert.equal(sample(life * 0.25).length, 0)
      g.run.bossDown = false
      assert.equal(sample(0).length, 0)
      assert.deepEqual([f.x, f.z, f.hp, f.age], position)
    },
  )
}

test('A Rush through a forming boss keeps the eye clear even with fast motion enabled', (t) => {
  const { g, f, sample } = fixture(t, 'press')
  Object.assign(g.player, { x: f.x, z: f.z })
  const frame = sample(0.59)
  assert.ok(frame.length > 0)
  for (const [x, y, z] of frame) {
    if (Math.hypot(x - f.x, z - f.z) < 0.7) assert.ok(y < g.y - 0.35)
  }
})
