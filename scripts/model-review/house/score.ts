import type { Game } from './rules'

const beat = 60 / 144
const breaker = beat * 64
const finale = beat * 112

function intensity(g: Game) {
  if (!g.hp || g.exit > 2.16) return 0
  if (g.exit) return 4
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
  let voices = new Map<AudioBufferSourceNode, GainNode>()

  function play(index: number, at: number) {
    for (const [source, gain] of voices) {
      gain.gain.setTargetAtTime(0, at, 0.012)
      source.stop(at + 0.078)
    }
    const source = ctx.createBufferSource(),
      gain = ctx.createGain()
    source.buffer = track
    source.loop = index !== 2
    source.loopStart = [0, breaker, finale][index]
    source.loopEnd = [breaker, finale, track.duration][index]
    source.connect(gain).connect(tone)
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(1, at + 0.012)
    source.start(at, source.loopStart)
    const active = voices
    source.onended = () => active.delete(source)
    voices.set(source, gain)
    section = index
  }
  function start(buffer: AudioBuffer) {
    if (section >= 0) return
    origin = ctx.currentTime
    track = buffer
    play(0, origin)
  }
  function update(g: Game) {
    const now = ctx.currentTime
    if (g.exit && section !== 2) play(2, now)
    else if (g.power && section === 0) play(1, origin + Math.ceil((now - origin) / beat) * beat)
    const target = intensity(g)
    if (target === level) return
    const response = target > level ? 0.065 : target === 0 ? 0.09 : 0.56
    tone.frequency.setTargetAtTime([800, 1150, 11500, 18800, 15500][target], now, response)
    music.gain.setTargetAtTime([0, 0.128, 0.43, 0.6, 0.52][target], now, response)
    level = target
  }
  function reset() {
    for (const [source, gain] of voices) {
      source.stop()
      gain.disconnect()
    }
    voices = new Map()
    section = level = -1
    for (const param of [music.gain, tone.frequency]) param.cancelScheduledValues(ctx.currentTime)
    music.gain.value = 0
    tone.frequency.value = 1280
  }
  return { start, update, reset }
}
