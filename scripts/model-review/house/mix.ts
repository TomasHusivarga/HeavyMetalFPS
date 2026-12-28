import type { Emit, Game } from './rules'
import { score } from './score'

export function mix(
  files: Record<string, string>,
  ctx: AudioContext | OfflineAudioContext = new AudioContext(),
) {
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
  const music = score(ctx, bus)
  let muted = false
  let effects = ctx.createGain()
  effects.connect(bus)
  function start() {
    if (ctx instanceof AudioContext) void ctx.resume()
    const master = samples.get('riff')
    if (!master) throw new Error('Missing score')
    music.start(master)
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
  function emitter(g: Game, p: Game['player']) {
    const distance = Math.hypot(p.x - g.player.x, p.z - g.player.z)
    const attenuation = 1 / (1 + Math.max(0, distance - 3) * 0.086)
    const pan = Math.max(
      -1,
      Math.min(
        1,
        ((p.x - g.player.x) * Math.cos(g.yaw) + (p.z - g.player.z) * Math.sin(g.yaw)) / 7,
      ),
    )
    return function hit(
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
      volume.gain.setValueAtTime(0, now)
      volume.gain.linearRampToValueAtTime(gain * attenuation, now + 0.002)
      volume.gain.setTargetAtTime(0, now + duration * 0.62, duration * 0.08)
      source.connect(volume).connect(location).connect(effects)
      source.start(now, time)
      source.stop(now + duration)
    }
  }
  function footsteps(g: Game, hit: ReturnType<typeof emitter>) {
    const run = g.motion.sprint
    const quiet = 1 - g.motion.low * 0.52
    hit(
      'boots',
      Math.floor(g.motion.stride) % 2 ? 0.25 : 3.294,
      (0.68 + 0.32 * run) * quiet,
      1 + 0.08 * run,
      0.3,
    )
    hit('iron', 1.64, 0.073 * quiet, 1.04 + run * 0.26, 0.14, 0.044)
  }
  function emit(g: Game, ...[name, p]: Parameters<Emit>) {
    const hit = emitter(g, p)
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
      case 'step':
        return footsteps(g, hit)
      case 'jump':
        hit('boots', 0.249, 0.92, 1.12, 0.22)
        hit('scrape', 0.04, 0.29, 1.58, 0.26)
        break
      case 'land':
      case 'plant':
        hit('boots', 6.607, name === 'land' ? 1.25 : 0.87, 0.87, 0.73)
        hit('boots', 3.3, 1, 0.78, 0.4, 0.042)
        break
      case 'dash':
      case 'slide':
        hit('boots', 0.25, 1.08, 0.77, 0.31)
        hit('scrape', 0.021, 0.63, name === 'dash' ? 1.55 : 1, name === 'dash' ? 0.23 : 0.52)
        break
      case 'ram':
        hit('boots', 6.61, 1.35, 0.72, 0.46)
        break
      case 'slam':
        hit('crash', 0.057, 0.95, 0.71, 0.87)
        hit('iron', 0.16, 0.62, 0.9, 0.45, 0.085)
        break
      case 'slash':
        hit('scrape', 0.028, 0.48, 1.86, 0.22)
        break
      case 'miss':
        hit('iron', 0.15, 0.45, 1.26, 0.36)
        break
      case 'fall':
        hit('crash', 0.041, 0.57, 0.64, 0.52)
        hit('iron', 0.16, 0.29, 1.05, 0.42, 0.066)
        break
      case 'growl':
        hit('roar', 0.275, 0.64, 1.03, 0.77)
        break
      case 'windup':
        hit('roar', 0.315, 0.74, 1.22, 0.46)
        hit('iron', 1.64, 0.43, 1.93, 0.23)
        break
      case 'gib':
        hit('crash', 0.04, 0.86, 0.91, 0.38, 0.021)
        hit('roar', 0.86, 0.53, 0.95, 0.55, 0.045)
        break
      case 'blood':
        hit('crash', 0.04, 0.62, 0.91, 0.38, 0.021)
        hit('roar', 0.86, 0.53, 1.52, 0.29, 0.045)
        break
      case 'hurt':
        hit('crash', 0.04, 0.9, 0.82, 0.59)
        hit('iron', 0.18, 0.84, 0.78, 0.34)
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
      case 'dry':
        hit('iron', 1.64, 0.18, 1.18, 0.27)
        break
      case 'pickup':
        hit('iron', 1.64, 0.55, 1.83, 0.27)
        break
      case 'snap':
        hit('iron', 1.64, 0.55, 1.18, 0.27)
    }
  }
  return {
    ready,
    start,
    emit,
    pause: () => (ctx instanceof AudioContext ? ctx.suspend() : Promise.resolve()),
    reset() {
      music.reset()
      effects.disconnect()
      effects = ctx.createGain()
      effects.connect(bus)
    },
    mute() {
      muted = !muted
      bus.gain.value = muted ? 0 : 1
      return muted
    },
    update: music.update,
  }
}
