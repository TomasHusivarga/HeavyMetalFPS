import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { build } from 'esbuild'
import { backgroundPage, openGame } from './background-page.mjs'

async function render(files) {
  Math.random = () => 0.5
  const rate = 48000
  const ctx = new OfflineAudioContext(2, 25 * rate, rate)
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
  const results = { warnings: [] }
  function warnings(order) {
    for (const attack of order) {
      const before = voices
      const foe = { x: attack === 'hook' ? -7 : 3, z: game.player.z, attack }
      emit('windup', foe)
      results.warnings.push(voices - before)
    }
  }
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
    cue(12.5, () => audio.levels(0, 1)),
    cue(13, () => emit('alert', { x: 2, z: game.player.z })),
    cue(13.6, () => emit('alert', { x: 7, z: game.player.z - 24 })),
    cue(14.2, () => {
      game.yaw = Math.PI
      emit('alert', { x: 2, z: game.player.z })
    }),
    cue(14.8, () => {
      game.yaw = 0
      game.run.boss = true
      audio.levels(1, 1)
      audio.update(game)
    }),
    ...Array.from({ length: 6 }, (_, i) =>
      cue(15.3 + i * 0.43, () => {
        emit('shot')
        emit('step')
        emit('gib', enemy)
        emit('bolt')
        warnings(i % 2 ? ['fuse', 'hook', 'claw'] : ['claw', 'hook', 'fuse'])
        warnings(['hook', 'fuse'])
      }),
    ),
    cue(18.5, () => {
      game.run.bossDown = true
      emit('blast', { ...enemy, kind: 'press' })
      audio.update(game)
    }),
    cue(20.1, () => audio.finish()),
    cue(22.5, () => {
      audio.reset()
      game.run.bossDown = false
      audio.start()
      audio.update(game)
    }),
    cue(23, () => {
      game.hp = 0
      emit('hurt')
      audio.update(game)
      audio.finish()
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
    alarm: rms(0.15, 0.195, 1),
    right: rms(0.15, 0.55, 1),
    events: [0.75, 1.1, 1.6, 2.1, 2.5, 3.2, 4].map((t) => rms(t, t + 0.18, 1)),
    calm: rms(6.1, 6.65),
    boss: rms(7.2, 7.95),
    draft: rms(8.35, 8.95),
    rank: rms(9, 9.35),
    muted: rms(9.8, 10.25),
    final: rms(10.48, 11.15),
    restart: rms(11.9, 12.45),
    close: rms(13, 13.4, 1) / rms(13, 13.4),
    oblique: rms(13.6, 14, 1) / rms(13.6, 14),
    turned: rms(14.2, 14.6) / rms(14.2, 14.6, 1),
    pressure: rms(15.3, 17.9),
    clear: rms(18.75, 19.05, 1),
    afterClear: rms(21.85, 22.45),
    death: rms(23.1, 23.3),
    afterDeath: rms(24.75, 24.95),
  }
}

async function renderAlerts(files) {
  const rate = 48000
  const ctx = new OfflineAudioContext(2, 8 * rate, rate)
  let voices = 0
  const source = ctx.createBufferSource.bind(ctx)
  ctx.createBufferSource = () => {
    voices++
    return source()
  }
  const { mix, createRun, newGame } = window.arena
  const audio = mix(files, ctx)
  await audio.ready
  await audio.prepare('survival', {})
  const game = newGame('jaw', createRun())
  game.run.boss = true
  const press = game.foes.find((f) => f.kind === 'press')
  Object.assign(press, { live: true, x: 15, z: game.player.z - 12 })
  const at = (time, emit) =>
    ctx.suspend(time).then(() => {
      emit()
      return ctx.resume()
    })
  const alerts = [
    { time: 0.2, spawn: 1.6, attack: 'charge', charge: 0 },
    { time: 2, spawn: 0, attack: 'charge', charge: 1.58 },
    { time: 3.8, spawn: 0, attack: 'salvo', charge: 0 },
  ]
  const cues = alerts.map(({ time, spawn, attack, charge }) =>
    at(time, () => {
      Object.assign(press, { spawn, attack, charge })
      audio.emit(game, 'alert', press)
    }),
  )
  const voiceCounts = []
  cues.push(
    at(5.8, () => {
      for (const point of [game.player, game.player, { ...game.player, kind: 'door', secret: 0 }]) {
        const before = voices
        audio.emit(game, 'slam', point)
        voiceCounts.push(voices - before)
      }
    }),
  )
  const pcm = await ctx.startRendering()
  await Promise.all(cues)
  const signal = pcm.getChannelData(1)
  function rms(t, width) {
    const data = signal.subarray(t * rate, (t + width) * rate)
    return Math.sqrt(data.reduce((a, b) => a + b * b, 0) / data.length)
  }
  return {
    attack: alerts.map(({ time }) => rms(time, 0.055)),
    decay: alerts.map(({ time }) => rms(time + 0.37, 0.12)),
    tail: alerts.map(({ time }) => rms(time + 0.74, 0.12)),
    gate: rms(5.8, 0.075),
    voiceCounts,
    peak: signal.reduce((m, v) => Math.max(m, Math.abs(v)), 0),
  }
}

async function doubleReport(files) {
  const rate = 48000
  const ctx = new OfflineAudioContext(2, 4 * rate, rate)
  const { mix, newGame } = window.arena
  const audio = mix(files, ctx)
  const game = newGame('shotgun')
  await audio.ready
  const hits = [
    [0.1, 'shot', 1],
    [0.425, 'shot', 0],
    [0.75, 'open', 0],
    [1.05, 'eject', 0],
    [1.45, 'load', 1],
    [1.55, 'load', 2],
    [1.87, 'snap', 2],
    [2.4, 'steel', 2],
    [3.1, 'load', 2],
  ]
  const cues = hits.map(([time, event, ammo]) =>
    ctx.suspend(time).then(() => {
      game.loaded = ammo
      game.spent = 2 - ammo
      audio.emit(game, event, game.player)
      return ctx.resume()
    }),
  )
  const pcm = await ctx.startRendering()
  await Promise.all(cues)
  const signal = pcm.getChannelData(0)
  const rms = (start, width) => {
    const data = signal.subarray(start * rate, (start + width) * rate)
    return Math.sqrt(data.reduce((sum, v) => sum + v * v, 0) / data.length)
  }
  return {
    peak: signal.reduce((p, v) => Math.max(p, Math.abs(v)), 0),
    onsets: hits.map(([time]) => rms(time, 0.036)),
    between: rms(1.515, 0.028),
    afterSingle: rms(3.21, 0.12),
  }
}

async function checkPause(files) {
  const ctx = new AudioContext()
  const audio = window.arena.mix(files, ctx)
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  try {
    await audio.ready
    audio.mute()
    audio.start()
    await ctx.resume()
    audio.finish()
    await wait(150)
    const tail = ctx.state
    audio.reset()
    audio.start()
    await wait(2000)
    const retry = ctx.state
    await audio.pause()
    const paused = ctx.state
    audio.start()
    await ctx.resume()
    audio.finish()
    await wait(2000)
    return { tail, retry, paused, ended: ctx.state }
  } finally {
    await ctx.close()
  }
}

async function renderLevels(files) {
  const rate = 48000
  const ctx = new OfflineAudioContext(2, 6 * rate, rate)
  const { mix, createRun, newGame } = window.arena
  const audio = mix(files, ctx)
  const game = newGame('jaw', createRun())
  await audio.ready
  await audio.prepare('survival', {})
  const emit = (event) => audio.emit(game, event, game.player)
  const cue = (time, action) =>
    ctx.suspend(time).then(() => {
      action()
      return ctx.resume()
    })
  audio.levels(1, 0)
  audio.start()
  emit('step')
  emit('shot')
  emit('reward')
  const cues = [
    cue(1, () => audio.levels(0, 1)),
    cue(1.7, () => emit('step')),
    cue(2.2, () => emit('shot')),
    cue(3, () => {
      audio.draft(true)
      emit('rank')
    }),
    cue(3.6, () => {
      audio.mute()
      audio.levels(1, 0)
      audio.draft(false)
      audio.update(game)
    }),
    cue(4, () => audio.mute()),
    cue(4.7, () => audio.levels(0, 0)),
    cue(5, () => {
      audio.reset()
      audio.start()
      audio.update(game)
      emit('shot')
      emit('rank')
    }),
  ]
  const pcm = await ctx.startRendering()
  await Promise.all(cues)
  const rms = (start, end) => {
    const data = pcm.getChannelData(0).subarray(start * rate, end * rate)
    return Math.sqrt(data.reduce((sum, v) => sum + v * v, 0) / data.length)
  }
  return {
    silentStart: rms(0, 0.95),
    wind: rms(1.1, 1.65),
    step: rms(1.7, 2),
    shot: rms(2.2, 2.6),
    rank: rms(3, 3.35),
    muted: rms(3.7, 3.95),
    score: rms(4.1, 4.65),
    silentReset: rms(4.85, 6),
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
    const levels = await page.evaluate(render, {
      ...files,
      'stamping-press': load('arsenal/audio/engines/stamping-press.mp3'),
    })
    console.log(levels)
    assert.ok(levels.peak > 0.1 && levels.peak < 0.98)
    assert.ok(levels.crowd > 0 && levels.crowd <= 16 && levels.player >= 2)
    assert.ok(levels.right > levels.left * 1.5)
    assert.ok(levels.alarm > 0.001, 'Offscreen projectile alert had no onset within 45 ms')
    assert.ok(levels.events.every((value) => value > 0.0001))
    assert.ok(levels.boss > levels.calm && levels.draft < levels.boss * 0.65)
    assert.ok(levels.rank > levels.draft && levels.final > 0.001)
    assert.equal(levels.muted, 0)
    assert.ok(levels.restart > levels.calm * 0.85 && levels.restart < levels.calm * 1.15)
    assert.ok(levels.warnings.every((count, i) => (i % 5 < 3 ? count > 0 : count === 0)))
    assert.ok(levels.close > 2 && levels.turned > 2 && levels.oblique > 1 && levels.oblique < 2)
    assert.ok(levels.pressure > levels.calm && levels.pressure < 0.5)
    assert.ok(levels.clear > 0.001 && levels.death > 0.001)
    assert.ok(levels.afterClear < 0.00001 && levels.afterDeath < 0.00001)
    const alerts = await page.evaluate(renderAlerts, files)
    console.log(alerts)
    assert.ok(
      alerts.voiceCounts[0] && !alerts.voiceCounts[1] && alerts.voiceCounts[2],
      'A previous slam muted the breach',
    )
    assert.ok(alerts.gate > 0.001 && alerts.peak < 0.98)
    assert.ok(
      alerts.attack.every((v) => v > 0.001),
      'A Press warning starts with silence',
    )
    assert.ok(
      alerts.tail[0] > 0.001 && alerts.tail[1] < 0.0001 && alerts.tail[2] < 0.0001,
      'Only arrival has a sustained roar',
    )
    assert.ok(
      alerts.decay[1] > 0.001 && alerts.decay[2] < 0.0001,
      'Charge must outlast the mortar rattle',
    )
    const double = await page.evaluate(doubleReport, files)
    console.log(double)
    assert.ok(double.peak > 0.1 && double.peak < 0.98)
    assert.ok(
      double.onsets.every((rms) => rms > 0.001),
      'An accepted action had no prompt sound',
    )
    assert.ok(double.between < Math.min(...double.onsets.slice(4, 6)) * 0.2)
    assert.equal(double.afterSingle, 0, 'One shell played a second insertion')
    const sliders = await page.evaluate(renderLevels, {
      ...files,
      'stadium-wind': load('arsenal/audio/weather/stadium-wind.mp3'),
    })
    console.log(sliders)
    assert.equal(sliders.silentStart, 0)
    assert.equal(sliders.muted, 0)
    assert.equal(sliders.silentReset, 0)
    assert.ok(sliders.wind > 0.00001 && sliders.score > 0.001)
    assert.ok(
      sliders.step > sliders.wind && sliders.shot > sliders.wind && sliders.rank > sliders.wind,
    )
    assert.deepEqual(await page.evaluate(checkPause, { riff: files.riff }), {
      tail: 'running',
      retry: 'running',
      paused: 'suspended',
      ended: 'suspended',
    })
  } finally {
    await browser.close()
  }
})
