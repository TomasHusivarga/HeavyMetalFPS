import type { Emit, Game } from './rules'
export function mix(files: Record<string, string>) {
  const ctx = new AudioContext()
  const bus = ctx.createGain(),
    compress = ctx.createDynamicsCompressor()
  bus.connect(compress).connect(ctx.destination)
  const samples = new Map<string, AudioBuffer>()
  const ready = Promise.all(
    Object.entries(files).map(async ([name, data]) => {
      const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
      samples.set(name, await ctx.decodeAudioData(bytes.buffer))
    }),
  )
  const music = ctx.createGain()
  music.gain.value = 0
  music.connect(bus)
  let loop: AudioBufferSourceNode | undefined
  let muted = false
  let effects = ctx.createGain()
  effects.connect(bus)
  function start() {
    void ctx.resume()
    if (loop) return
    loop = ctx.createBufferSource()
    loop.buffer = samples.get('riff') ?? null
    loop.loop = true
    loop.loopStart = 1.47
    loop.loopEnd = 3.47
    loop.connect(music)
    loop.start()
  }
  function toll() {
    const start = ctx.currentTime + 0.12
    for (const [hz, level, decay] of [
      [55, 0.16, 1.1],
      [110, 0.17, 1.25],
      [132, 0.09, 0.75],
      [221, 0.085, 0.6],
      [302, 0.065, 0.51],
      [462, 0.05, 0.26],
      [739, 0.026, 0.13],
    ]) {
      const part = ctx.createOscillator(),
        gain = ctx.createGain()
      part.frequency.value = hz
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(level, start + 0.009)
      gain.gain.setTargetAtTime(0, start + 0.01, decay)
      part.connect(gain).connect(effects)
      part.start(start)
      part.stop(start + decay * 6)
    }
  }
  function emit(g: Game, ...[name, p]: Parameters<Emit>) {
    const pan = Math.max(
      -1,
      Math.min(
        1,
        ((p.x - g.player.x) * Math.cos(g.yaw) + (p.z - g.player.z) * Math.sin(g.yaw)) / 7,
      ),
    )
    function hit(
      id: string,
      time: number,
      gain: number,
      rate: number,
      duration: number,
      delay = 0,
    ) {
      const source = ctx.createBufferSource(),
        volume = ctx.createGain(),
        location = ctx.createStereoPanner()
      location.pan.value = pan * 0.78
      source.buffer = samples.get(id) ?? null
      source.playbackRate.value = rate * (0.96 + Math.random() * 0.08)
      const now = ctx.currentTime + delay
      volume.gain.setValueAtTime(gain, now)
      volume.gain.setTargetAtTime(0, now + duration * 0.62, duration * 0.08)
      source.connect(volume).connect(location).connect(effects)
      source.start(now, time)
      source.stop(now + duration)
    }
    switch (name) {
      case 'shot':
        if (g.weapon === 'jaw') {
          hit('shot', 0.064, 1.22, 1.33, 0.58)
          hit('shot', 0.078, 0.85, 0.66, 0.54, 0.009)
          hit('iron', 1.64, 0.33, 1.65, 0.14, 0.12)
          break
        }
        hit('shot', 0.064, 1.35, 1, 0.95)
        hit('crash', 0.04, 0.58, 0.68, 0.65, 0.028)
        break
      case 'growl':
      case 'windup':
        hit('roar', 0.29, 0.68, name === 'growl' ? 1.09 : 1.46, 0.65)
        break
      case 'gib':
      case 'blood':
      case 'hurt':
        hit('crash', 0.04, 0.9, 0.82, 0.59)
        hit('roar', 0.86, 0.52, name === 'hurt' ? 0.65 : 1.3, 0.46)
        break
      case 'lift':
      case 'power':
        if (name === 'power') toll()
        hit('scrape', 0.02, 0.92, 0.59, 1.7)
        hit('iron', 0.16, 1, 0.83, 1, 0.18)
        break
      case 'load':
        hit('iron', 1.64, 0.52, 1.7, 0.19)
        hit('iron', 1.64, 0.48, 1.58, 0.18, 0.12)
        break
      case 'strike':
      case 'open':
        hit('scrape', 0.02, 0.52, 1.62, 0.35)
        break
      default:
        hit('iron', 1.64, name === 'dry' ? 0.18 : 0.55, name === 'pickup' ? 1.83 : 1.18, 0.27)
    }
  }
  return {
    ready,
    start,
    emit,
    pause: () => ctx.suspend(),
    reset() {
      loop?.stop()
      loop = undefined
      music.gain.cancelScheduledValues(ctx.currentTime)
      music.gain.value = 0
      effects.disconnect()
      effects = ctx.createGain()
      effects.connect(bus)
    },
    mute() {
      muted = !muted
      bus.gain.value = muted ? 0 : 1
      return muted
    },
    update(g: Game) {
      const active = g.foes.filter((f) => f.awake && f.hp > 0).length
      music.gain.setTargetAtTime(
        g.exit || !g.hp ? 0 : active > 1 ? 0.6 : active ? 0.42 : 0.045,
        ctx.currentTime,
        active ? 0.13 : 0.55,
      )
    },
  }
}
