import type { Game } from './rules'

const beat = 60 / 144
const breaker = beat * 64
const finale = beat * 112

function nearbyPressure(g: Game, previous: number) {
  const range = previous >= 2 ? 18 : 14
  const threshold = previous === 3 ? 3 : 5
  let active = 0
  for (const f of g.foes) {
    if (!f.live || f.hp <= 0 || f.spawn > 0) continue
    const dx = f.x - g.player.x,
      dz = f.z - g.player.z
    if (dx * dx + dz * dz > range * range && !f.charge) continue
    active += f.elite ? 2 : 1
    if (active >= threshold) return 3
  }
  return active ? 2 : 1
}

function intensity(g: Game, previous: number) {
  if (!g.hp || g.exit > 2.16) return 0
  if (g.exit || g.run?.bossDown) return 4
  if (g.run) {
    if (g.run.boss || g.run.redline > 0) return 3
    const pressure = nearbyPressure(g, previous)
    if (pressure > 1) return pressure
    return g.hit || g.hurt || g.run.dangers.some((d) => d.owner >= 0) ? 2 : 1
  }
  let active = 0
  for (const f of g.foes) if (f.live && f.awake && f.hp > 0) active++
  if (active > 1) return 3
  return active || g.hit ? 2 : 1
}

export function score(ctx: BaseAudioContext, bus: AudioNode) {
  const music = ctx.createGain(),
    tone = ctx.createBiquadFilter()
  tone.type = 'lowpass'
  tone.Q.value = -2
  tone.frequency.value = 1280
  music.gain.value = 0
  tone.connect(music).connect(bus)
  let origin = 0
  let section = -1,
    level = -1
  let track: AudioBuffer
  let pair: [GainNode, GainNode] | undefined
  let voices = new Map<AudioBufferSourceNode, GainNode>()

  function play(index: number, at: number, arena = false) {
    for (const [source, gain] of voices) {
      gain.gain.setTargetAtTime(0, at, 0.012)
      source.stop(at + 0.078)
    }
    const source = ctx.createBufferSource(),
      gain = ctx.createGain()
    source.buffer = track
    source.loop = index !== 2
    source.loopStart = [0, breaker, finale][index]
    source.loopEnd = [arena ? finale : breaker, finale, track.duration][index]
    source.connect(gain).connect(tone)
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(1, at + 0.012)
    source.start(at, source.loopStart)
    const active = voices
    source.onended = () => active.delete(source)
    voices.set(source, gain)
    section = index
  }
  function loop(buffer: AudioBuffer, gain: GainNode) {
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    gain.gain.value = 0
    source.connect(gain).connect(tone)
    source.start(origin)
    voices.set(source, gain)
    return gain
  }
  function start(buffer: AudioBuffer, calm?: AudioBuffer, fight?: AudioBuffer, arena = false) {
    if (section >= 0) return
    origin = ctx.currentTime
    if (calm && fight) {
      section = 0
      pair = [loop(calm, ctx.createGain()), loop(fight, ctx.createGain())]
      return
    }
    track = buffer
    play(0, origin, arena)
  }
  function advanceSection(g: Game, now: number) {
    const finish = g.run ? g.run.bossDown : g.exit
    const fight = g.run ? g.run.boss : g.power
    if (finish) {
      if (section !== 2) play(2, now)
    } else if (fight) {
      const interval = g.run ? 4 * beat : beat
      if (section === 0) play(1, origin + Math.ceil((now - origin) / interval) * interval)
    } else if (g.run && section !== 0) {
      origin = now
      play(0, now, true)
    }
  }
  function crossfade(layers: [GainNode, GainNode], target: number, now: number) {
    const fighting = target >= 2 && target !== 4
    const delay = fighting ? 0.06 : 0.32
    layers[0].gain.setTargetAtTime(fighting ? 0 : 1, now, delay)
    layers[1].gain.setTargetAtTime(fighting ? 1 : 0, now, delay)
  }
  function update(g: Game) {
    if (section < 0) return
    const now = ctx.currentTime
    const target = intensity(g, level)
    if (!pair) advanceSection(g, now)
    if (target === level) return
    if (pair) crossfade(pair, target, now)
    const response = target > level ? 0.065 : target === 0 ? 0.09 : 0.56
    tone.frequency.setTargetAtTime([800, 1150, 11500, 18800, 15500][target], now, response)
    const levels = g.run ? [0, 0.17, 0.36, 0.48, 0.52] : [0, 0.128, 0.43, 0.6, 0.52]
    music.gain.setTargetAtTime(levels[target], now, response)
    level = target
  }
  function reset() {
    for (const [source, gain] of voices) {
      source.stop()
      gain.disconnect()
    }
    voices = new Map()
    pair = undefined
    section = level = -1
    for (const param of [music.gain, tone.frequency]) param.cancelScheduledValues(ctx.currentTime)
    music.gain.value = 0
    tone.frequency.value = 1280
  }
  return { start, update, reset }
}
