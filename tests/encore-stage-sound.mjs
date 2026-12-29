import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mix } from '../scripts/model-review/house/mix.ts'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'
import { sideStages } from '../scripts/model-review/survival/b-sides.ts'
import { terrain } from '../scripts/model-review/survival/land.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'

async function recorder(g) {
  const voices = []
  const node = () => ({
    connect: (next) => next,
    gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {} },
    pan: {},
    Q: {},
    frequency: {},
  })
  const ctx = {
    currentTime: 0,
    createGain: node,
    createStereoPanner: node,
    createBiquadFilter: node,
    createDynamicsCompressor: node,
    decodeAudioData: (data) => Buffer.from(data).toString(),
    createBufferSource: () => ({
      ...node(),
      playbackRate: {},
      start(time) {
        voices.push([this.buffer, time - ctx.currentTime])
      },
      stop() {},
    }),
  }
  const files = {}
  for (const id of ['iron', 'crash', 'scrape', 'shot', 'roar']) files[id] = btoa(id)
  const audio = mix(files, ctx)
  await audio.ready
  return (name, p) => {
    ctx.currentTime = g.time
    audio.emit(g, name, p)
    return voices.splice(0)
  }
}

for (const stage of sideStages) {
  test(`${stage.name} announces the attack over a crowd and releases only with the hazard`, async () => {
    const g = newGame('jaw', createRun())
    g.player = { x: stage.x, z: stage.z }
    g.y = terrain(stage) + 2.74
    Object.assign(g.run, { pack: 1, spawnTimer: 30 })
    g.run.cooldown.driver = 30
    const record = await recorder(g)
    const hammer = stage.id === 'hammer'
    const release = hammer ? 'blast' : 'rails'
    const events = []
    function emit(name, p) {
      if (p.variant !== stage.id || (name !== 'windup' && name !== release)) return
      const warning = name === 'windup'
      const other = { ...p, variant: 'base', attack: 'claw' }
      const competing = record(warning ? 'windup' : hammer ? 'blast' : 'arc', other)
      const voices = record(name, p)
      assert.equal(voices.length, 2, name)
      assert.equal(voices[0][1], 0)
      assert.notDeepEqual(voices, competing)
      assert.deepEqual(record(name, p), [])
      assert.equal(
        g.run.dangers.filter((d) => d.owner === p.id).length,
        warning ? 0 : hammer ? 1 : 2,
      )
      events.push(name)
    }
    for (let i = 0; i < 540 && events.length < 2; i++)
      step(g, { ...neutral, use: !i }, 1 / 120, emit)
    assert.deepEqual(events, ['windup', release])
  })
}

test('Follow-ups, Fork Shot arcs and kill explosions keep distinct sounds', async () => {
  const g = newGame('jaw', createRun())
  const record = await recorder(g)
  function cue(name, variant, attack, hp = 100) {
    g.time++
    return record(name, { x: 4, z: 27, variant, attack, hp }).map(([id]) => id)
  }
  assert.deepEqual(cue('arc', 'split', 'split'), cue('arc', 'base', 'claw'))
  assert.deepEqual(cue('blast', 'hammer', 'smash', 0), cue('blast', 'base', 'claw'))
  assert.notDeepEqual(cue('windup', 'hammer', 'smash'), cue('windup', 'base', 'smash'))
  assert.notDeepEqual(cue('windup', 'hammer', 'claw'), cue('windup', 'hammer', 'smash'))
  assert.notDeepEqual(cue('windup', 'split', 'spit'), cue('windup', 'split', 'split'))
  assert.deepEqual(cue('slash', 'hammer', 'claw'), ['crash'])
  assert.deepEqual(cue('slash', 'split', 'spit'), ['shot'])
  assert.deepEqual(cue('slash', 'base', 'spit'), ['scrape'])
})
