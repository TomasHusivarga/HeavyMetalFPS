import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { build } from 'esbuild'
import { backgroundPage, openGame } from './background-page.mjs'

async function render(files) {
  Math.random = () => 0.5
  const rate = 48000
  const ctx = new OfflineAudioContext(2, 13 * rate, rate)
  let voices = 0
  const source = ctx.createBufferSource.bind(ctx)
  ctx.createBufferSource = () => {
    voices++
    return source()
  }
  const { mix, createRun, newGame } = window.arena
  const audio = mix(files, ctx)
  const game = newGame('jaw', createRun())
  await audio.ready
  await audio.prepare('survival', {})
  const cue = (time, action) =>
    ctx.suspend(time).then(() => {
      action()
      return ctx.resume()
    })
  const emit = (name, p = game.player) => audio.emit(game, name, p)
  const enemy = { x: 7, z: game.player.z }
  const results = {}
  const cues = [
    cue(0.15, () => emit('alert', enemy)),
    cue(0.75, () => emit('xp')),
    cue(1.1, () => emit('bolt')),
    cue(1.6, () => emit('arc')),
    cue(2.1, () => emit('saw', enemy)),
    cue(2.5, () => emit('pulse')),
    cue(3.2, () => emit('amp', enemy)),
    cue(4, () => emit('reward')),
    cue(4.8, () => {
      const before = voices
      for (let i = 0; i < 62; i++) {
        for (const event of ['blast', 'gib', 'fall', 'windup', 'slash']) emit(event, enemy)
      }
      results.crowd = voices - before
      const after = voices
      emit('shot')
      emit('step')
      results.player = voices - after
    }),
    cue(5.8, () => {
      audio.start()
      audio.update(game)
    }),
    cue(6.7, () => {
      game.run.boss = true
      audio.update(game)
    }),
    cue(8, () => audio.draft(true)),
    cue(9, () => emit('rank')),
    cue(9.7, () => {
      audio.mute()
      audio.draft(false)
      emit('shot')
    }),
    cue(10.3, () => {
      audio.mute()
      game.run.bossDown = true
      audio.update(game)
    }),
    cue(11.25, () => audio.draft(true)),
    cue(11.6, () => {
      audio.reset()
      game.run.boss = game.run.bossDown = false
      audio.start()
      audio.update(game)
    }),
  ]
  const pcm = await ctx.startRendering()
  await Promise.all(cues)
  function rms(start, end, channel = 0) {
    const data = pcm.getChannelData(channel).subarray(start * rate, end * rate)
    return Math.sqrt(data.reduce((sum, v) => sum + v * v, 0) / data.length)
  }
  return {
    ...results,
    peak: Math.max(
      ...[0, 1].map((c) => pcm.getChannelData(c).reduce((p, v) => Math.max(p, Math.abs(v)), 0)),
    ),
    left: rms(0.15, 0.55),
    right: rms(0.15, 0.55, 1),
    events: [0.75, 1.1, 1.6, 2.1, 2.5, 3.2, 4].map((t) => rms(t, t + 0.18, 1)),
    calm: rms(6.1, 6.65),
    boss: rms(7.2, 7.95),
    draft: rms(8.35, 8.95),
    rank: rms(9, 9.35),
    muted: rms(9.8, 10.25),
    final: rms(10.48, 11.15),
    restart: rms(11.9, 12.45),
  }
}

test('survival mix under crowd load, drafting, mute and restart', {
  skip: process.env.NODE_TEST_CONTEXT ? 'Run separately with node tests/encore-sound.mjs' : false,
}, async () => {
  const bundle = await build({
    stdin: {
      resolveDir: resolve('scripts/model-review'),
      contents: `
        import {mix} from './house/mix'
        import {newGame} from './house/rules'
        import {createRun} from './survival/run'
        window.arena = {mix, newGame, createRun}
      `,
    },
    bundle: true,
    write: false,
  })
  const load = (path) => readFileSync(`outputs/${path}`, 'base64')
  const files = { riff: load('roadie/sound/score.mp3'), boots: load('roadie/sound/boots.mp3') }
  for (const name of ['iron', 'crash', 'scrape', 'shot', 'roar'])
    files[name] = load(`black-mass/motion/foley/source/${name}.wav`)
  const { browser, page } = await backgroundPage()
  try {
    await openGame(page, 'data:text/html,<title>Survival offline mix</title>')
    await page.addScriptTag({ content: bundle.outputFiles[0].text })
    const levels = await page.evaluate(render, files)
    console.log(levels)
    assert.ok(levels.peak > 0.1 && levels.peak < 0.98)
    assert.ok(levels.crowd > 0 && levels.crowd <= 16 && levels.player >= 2)
    assert.ok(levels.right > levels.left * 1.5)
    assert.ok(levels.events.every((value) => value > 0.0001))
    assert.ok(levels.boss > levels.calm && levels.draft < levels.boss * 0.65)
    assert.ok(levels.rank > levels.draft && levels.final > 0.001)
    assert.equal(levels.muted, 0)
    assert.ok(levels.restart > levels.calm * 0.85 && levels.restart < levels.calm * 1.15)
  } finally {
    await browser.close()
  }
})
