import { binary } from './assets.ts'
import type { Emit, EventName, Foe, Game } from './rules'
import { score } from './score.ts'

const beds = [
  ['stadium-wind'],
  ['mill-steam', 'cold-circulation', 'iron-undertow', 'stamping-press'],
  ['chain-hall', 'vault-toll', 'chain-surge', 'chain-winch'],
  ['transmitter-storm', 'crush', 'carrier-collapse'],
]
const hardware = [
  'pneumatic-dash',
  'grating-shuffle',
  'knee-lock',
  'pressure-pack-reset',
  'switch-relay',
  'freight-lift',
]
const arenaBed = ['stadium-wind', 'stamping-press']
const sliderFade = 0.02
const outcomeTailSeconds = 1.7
type CrowdKey = EventName | 'hook' | 'fuse' | 'stageWindup' | 'stageRelease'

function setLevel(node: GainNode, value: number, now: number) {
  const gain = node.gain
  const current = gain.value
  gain.cancelScheduledValues(now)
  if (!now) {
    gain.setValueAtTime(value, now)
    return
  }
  gain.setValueAtTime(current, now)
  gain.linearRampToValueAtTime(value, now + sliderFade)
}

const crowdIntervals: Partial<Record<EventName, number>> = {
  fall: 0.24,
  gib: 0.12,
  blood: 0.07,
  saw: 0.095,
  slash: 0.12,
  miss: 0.18,
  windup: 0.14,
  alert: 0.15,
  blast: 0.11,
  rails: 0.11,
  ram: 0.09,
  slam: 0.16,
  steel: 0.065,
  clatter: 0.074,
  pickup: 0.09,
}

export function mix(
  files: Record<string, string>,
  ctx: AudioContext | OfflineAudioContext = new AudioContext(),
) {
  const bus = ctx.createGain(),
    compress = ctx.createDynamicsCompressor(),
    output = ctx.createGain()
  const headroomDb = 3
  output.gain.value = 10 ** (-headroomDb / 20)
  bus.connect(compress).connect(output).connect(ctx.destination)
  const samples = new Map<string, AudioBuffer>()
  const pending = new Map<string, Promise<void>>()
  const loadCore = ([name, source]: [string, string]) => {
    if (samples.has(name)) return
    const active = pending.get(name)
    if (active) return active
    const task = binary(source)
      .then(async (bytes) => {
        samples.set(name, await ctx.decodeAudioData(bytes.buffer))
      })
      .finally(() => pending.delete(name))
    pending.set(name, task)
    return task
  }
  const backing = ctx.createGain(),
    world = ctx.createGain()
  backing.connect(world).connect(bus)
  let drafting = false
  function draft(active: boolean) {
    if (drafting === active) return
    drafting = active
    world.gain.setTargetAtTime(active ? 0.28 : 1, ctx.currentTime, active ? 0.06 : 0.12)
  }
  const soundtrack = ctx.createGain(),
    ambience = ctx.createGain()
  soundtrack.connect(backing)
  ambience.connect(backing)
  const music = score(ctx, soundtrack)
  let bed = beds[0]
  let air: AudioBufferSourceNode | undefined
  let fetchExtras: (() => Promise<void>) | undefined
  let started = false
  async function prepare(track: number | 'survival', bank: Record<string, string>) {
    const previous = bed
    bed = track === 'survival' ? arenaBed : beds[track]
    for (const id of previous) if (!bed.includes(id)) samples.delete(id)
    const load = async (id: string) => {
      if (!bank[id] || samples.has(id)) return
      try {
        const response = await fetch(bank[id], { signal: AbortSignal.timeout(10000) })
        if (!response.ok) return
        const data = await ctx.decodeAudioData(await response.arrayBuffer())
        if (bed.includes(id) || hardware.includes(id)) samples.set(id, data)
      } catch {
        // The core mix remains playable when an optional download is interrupted.
      }
    }
    const ids = [...bed, ...hardware]
    fetchExtras = async () => {
      await Promise.all(ids.map(load))
    }
    if (typeof track === 'number' && track > 0) {
      await fetchExtras()
      fetchExtras = undefined
    }
  }
  function atmosphere() {
    const buffer = samples.get(bed[0])
    if (!buffer || air || !started) return
    air = ctx.createBufferSource()
    air.buffer = buffer
    air.loop = true
    const level = ctx.createGain()
    level.gain.setValueAtTime(0, ctx.currentTime)
    level.gain.setTargetAtTime(bed[0] === 'transmitter-storm' ? 0.36 : 0.15, ctx.currentTime, 0.32)
    air.connect(level).connect(ambience)
    air.start()
  }
  let muted = false
  let effects = ctx.createGain()
  let rewards = ctx.createGain()
  effects.connect(world)
  rewards.connect(bus)
  let effectsLevel = 1
  function levels(music: number, effectsVolume: number) {
    const now = ctx.currentTime
    effectsLevel = Math.max(0, Math.min(1, effectsVolume))
    setLevel(soundtrack, Math.max(0, Math.min(1, music)), now)
    for (const node of [ambience, effects, rewards]) setLevel(node, effectsLevel, now)
  }
  const near = new Map<CrowdKey, number>(),
    distant = new Map<CrowdKey, number>()
  let stopTimer: ReturnType<typeof setTimeout> | undefined
  function finish() {
    const now = ctx.currentTime
    backing.gain.cancelScheduledValues(now)
    backing.gain.setTargetAtTime(0, now, 0.12)
    if (ctx instanceof AudioContext && stopTimer === undefined) {
      stopTimer = setTimeout(() => {
        stopTimer = undefined
        void ctx.suspend()
      }, outcomeTailSeconds * 1000)
    }
  }
  function start() {
    if (ctx instanceof AudioContext) void ctx.resume()
    const master = samples.get('riff')
    if (!master) throw new Error('Missing score')
    started = true
    if (bed === arenaBed) music.start(master, undefined, undefined, true)
    else music.start(master, samples.get(bed[1]), samples.get(bed[2]))
    if (fetchExtras) {
      void fetchExtras().then(atmosphere)
      fetchExtras = undefined
    }
    atmosphere()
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
  function emitter(g: Game, p: Game['player'], output = effects, floor = 0) {
    const dx = p.x - g.player.x,
      dz = p.z - g.player.z
    const distance = Math.hypot(dx, dz)
    const attenuation = Math.max(floor, 1 / (1 + Math.max(0, distance - 3) * 0.086))
    const pan = distance ? (dx * Math.cos(g.yaw) + dz * Math.sin(g.yaw)) / distance : 0
    return function hit(
      id: string,
      time: number,
      gain: number,
      rate: number,
      duration: number,
      delay = 0,
    ) {
      if (!samples.has(id)) return
      const source = ctx.createBufferSource(),
        volume = ctx.createGain(),
        location = ctx.createStereoPanner()
      if (distance) {
        volume.channelCount = 1
        volume.channelCountMode = 'explicit'
      }
      location.pan.value = pan * 0.78
      source.buffer = samples.get(id) ?? null
      source.playbackRate.value = rate * (0.96 + Math.random() * 0.08)
      const now = ctx.currentTime + delay
      volume.gain.setValueAtTime(0, now)
      volume.gain.linearRampToValueAtTime(gain * attenuation, now + 0.002)
      volume.gain.setTargetAtTime(0, now + duration * 0.62, duration * 0.08)
      source.connect(volume).connect(location).connect(output)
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
      0.38,
    )
    hit('boots', 6.609, 0.39 * quiet, 0.81 + 0.13 * run, 0.22, 0.022)
    hit('iron', 1.64, 0.088 * quiet, 0.89 + run * 0.2, 0.14, 0.058)
  }
  type Hit = ReturnType<typeof emitter>
  function stageCue(name: EventName, p: Source) {
    if (p.variant !== 'hammer' && p.variant !== 'split') return
    if (name === 'windup') return p.attack
    if (name === 'blast' && (p.hp ?? 0) > 0 && p.attack === 'smash') return 'drop'
    if (name === 'rails') return 'rails'
    if (name === 'slash') return p.attack === 'claw' ? 'swing' : 'volley'
  }
  function playStage(cue: NonNullable<ReturnType<typeof stageCue>>, hit: Hit) {
    switch (cue) {
      case 'smash':
        hit('iron', 1.62, 0.72, 0.63, 0.37)
        hit('scrape', 0.024, 0.67, 0.55, 0.56, 0.16)
        break
      case 'drop':
        hit('crash', 0.04, 0.61, 0.59, 0.46)
        hit('iron', 1.62, 0.45, 0.71, 0.41, 0.026)
        break
      case 'claw':
        hit('scrape', 0.024, 0.74, 0.69, 0.32)
        hit('iron', 1.62, 0.43, 0.83, 0.21, 0.061)
        break
      case 'swing':
        hit('crash', 0.041, 0.48, 0.87, 0.22)
        break
      case 'split':
        hit('iron', 0.408, 0.74, 1.53, 0.14)
        hit('iron', 0.575, 0.43, 2.24, 0.21, 0.18)
        break
      case 'rails':
        hit('shot', 0.064, 0.38, 1.47, 0.19)
        hit('iron', 1.64, 0.38, 2.15, 0.17, 0.019)
        break
      case 'spit':
        hit('iron', 0.408, 0.74, 1.53, 0.14)
        hit('scrape', 0.028, 0.43, 1.58, 0.35, 0.045)
        break
      case 'volley':
        hit('shot', 0.064, 0.48, 1.12, 0.22)
        break
    }
  }
  function crowdKey(name: EventName, p: Source, stage: boolean): CrowdKey {
    if (stage) return name === 'windup' ? 'stageWindup' : 'stageRelease'
    return name === 'windup' && (p.attack === 'hook' || p.attack === 'fuse') ? p.attack : name
  }
  function crowded(g: Game, name: EventName, p: Source, stage: boolean) {
    const interval = g.run && crowdIntervals[name]
    if (!interval || (name === 'slam' && p.kind === 'door')) return false
    const distance = Math.hypot(p.x - g.player.x, p.z - g.player.z)
    const warning = name === 'alert' || name === 'windup'
    if (distance > 29 && !warning && name !== 'blast' && name !== 'steel') return true
    const limits = distance > 10 && warning ? distant : near
    const now = ctx.currentTime
    const key = crowdKey(name, p, stage)
    if (now < (limits.get(key) ?? 0)) return true
    limits.set(key, now + interval)
    return false
  }
  function arrivalPoint(g: Game, run: NonNullable<Game['run']>) {
    return (
      g.foes.find(
        (f) => f.live && f.spawn > 0 && !f.age && (run.boss ? f.kind === 'press' : f.elite),
      ) ?? g.player
    )
  }
  function progressCue(name: EventName, hit: Hit, local: boolean) {
    switch (name) {
      case 'xp':
        hit('iron', 1.64, 0.19, 2.45, 0.092)
        break
      case 'rank':
        hit('iron', 0.16, 0.55, 1.31, 0.35)
        hit('iron', 1.64, 0.68, 2.06, 0.36, 0.12)
        break
      case 'reward':
        hit('scrape', 0.028, 0.52, 1.36, 0.27)
        hit('iron', 0.16, 0.72, 1.17, 0.51, 0.08)
        hit('iron', 1.64, 0.48, 1.64, 0.31, 0.23)
        break
      case 'amp':
        if (local) {
          hit('roar', 0.275, 0.46, 1.53, 0.47)
          hit('iron', 1.64, 0.48, 1.22, 0.26, 0.086)
          break
        }
        hit('switch-relay', 0.234, 0.93, 1.19, 0.53)
        hit('iron', 0.16, 0.67, 0.74, 0.44)
        hit('scrape', 0.02, 0.38, 0.77, 0.68, 0.067)
        break
    }
  }
  function pressAlert(hit: Hit, p: Source) {
    if (p.spawn) {
      hit('stamping-press', 0.1, 0.74, 0.92, 1.29)
      hit('roar', 0.275, 1.05, 0.69, 1.05)
      hit('iron', 0.408, 0.74, 0.77, 0.53, 0.096)
    } else if (p.attack === 'charge') {
      hit('crash', 0.041, 0.83, 0.67, 0.57)
      hit('scrape', 0.024, 0.78, 0.74, 0.61, 0.042)
      hit('iron', 1.64, 0.58, 0.88, 0.25, 0.29)
    } else if (p.attack === 'salvo' && !p.charge) {
      hit('iron', 0.408, 0.82, 1.89, 0.12)
      hit('shot', 0.064, 0.52, 1.15, 0.23, 0.045)
      hit('iron', 0.575, 0.84, 1.47, 0.13, 0.157)
    } else {
      hit('stamping-press', 0.1, 0.65, 1.1, 0.77)
      hit('iron', 0.408, 0.81, 0.85, 0.35)
      hit('iron', 1.64, 0.77, 0.96, 0.35, 0.19)
    }
  }
  function threatCue(
    name: EventName,
    hit: Hit,
    p: Source,
    arrival: Game['run'],
    bossDown?: boolean,
  ) {
    const press = p.kind === 'press'
    switch (name) {
      case 'alert':
        if (press || arrival?.boss) return pressAlert(hit, p)
        if (arrival) {
          hit('roar', 0.275, 0.92, 0.91, 0.86)
          hit('iron', 1.64, 0.61, 1.44, 0.29, 0.16)
        } else {
          hit('iron', 0.408, 0.82, 1.77, 0.12)
          hit('iron', 0.575, 0.72, 1.51, 0.16, 0.115)
        }
        break
      case 'blast':
        hit('crash', 0.04, press ? 1.08 : 0.61, press ? 0.52 : 0.76, press ? 1 : 0.46)
        hit('shot', 0.064, 0.45, 0.67, 0.41, 0.022)
        if (press && bossDown) hit('stamping-press', 0.1, 1.1, 0.74, 1.52, 0.12)
        break
    }
  }
  function gunshot(g: Game, hit: Hit) {
    const now = ctx.currentTime
    backing.gain.cancelScheduledValues(now)
    backing.gain.setValueAtTime(0.57, now)
    backing.gain.setTargetAtTime(1, now + 0.062, 0.076)
    if (g.weapon === 'jaw') {
      hit('shot', 0.064, 1.23, 1.22, 0.6)
      hit('shot', 0.068, 0.96, 0.61, 0.7, 0.013)
      hit('iron', 1.64, 0.33, 1.65, 0.14, 0.12)
      return
    }
    hit('shot', 0.064, 1.32, g.loaded ? 1.04 : 0.95, 0.86)
    hit('crash', 0.04, 0.48, g.loaded ? 0.71 : 0.64, 0.61, 0.028)
  }
  function eject(g: Game, hit: Hit) {
    if (g.weapon === 'jaw') {
      hit('iron', 1.804, 0.29, 2.12, 0.12)
      if (g.jawSpent > 1) hit('iron', 0.575, 0.34, 1.9, 0.07, 0.031)
      return
    }
    hit('scrape', 0.062, 0.32, 1.86, 0.092)
    hit('iron', 1.804, 0.45, 1.92, 0.11)
    if (g.spent === 2) hit('iron', 0.575, 0.48, 1.77, 0.08, 0.024)
  }
  function handling(g: Game, name: EventName, hit: Hit) {
    switch (name) {
      case 'eject':
        return eject(g, hit)
      case 'load':
        if (g.weapon === 'shotgun') {
          if (g.loaded === 1) hit('iron', 1.617, 0.66, 1.7, 0.055)
          else hit('iron', 0.575, 0.66, 1.58, 0.055)
          break
        }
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
      case 'snap':
        if (g.weapon === 'shotgun' && !g.draw) hit('iron', 1.619, 0.71, 0.95, 0.16)
        else hit('iron', 1.64, 0.55, 1.18, 0.27)
    }
  }
  function movementCue(g: Game, name: EventName, hit: Hit) {
    switch (name) {
      case 'brace':
        hit('knee-lock', 0.27, 0.91, 0.85, 0.39)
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
        hit('pressure-pack-reset', 0.26, 0.78, 0.86, 0.54, 0.07)
        break
      case 'dash':
      case 'slide':
        hit('boots', 0.25, 1.08, 0.77, 0.31)
        if (name === 'dash') hit('pneumatic-dash', 0.14, 0.68, 1.42, 0.4)
        else hit('grating-shuffle', 0.14, 1.36, 1.16, 0.52)
        hit('scrape', 0.021, 0.63, name === 'dash' ? 1.55 : 1, name === 'dash' ? 0.23 : 0.52)
        break
      case 'ram':
        hit('boots', 6.61, 1.35, 0.72, 0.46)
        break
      case 'slam':
        hit('crash', 0.057, 0.95, 0.71, 0.87)
        hit('iron', 0.16, 0.62, 0.9, 0.45, 0.085)
        break
    }
  }
  function damageCue(name: EventName, hit: Hit, attack?: Foe['attack'], elite?: boolean) {
    switch (name) {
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
        if (attack === 'smash') {
          hit('crash', 0.041, 0.72, 0.52, 0.48)
          hit('scrape', 0.024, 0.67, 0.72, 0.66, 0.072)
          break
        }
        if (attack === 'fuse' || attack === 'hook') {
          hit('scrape', 0.024, 0.58, attack === 'fuse' ? 2.2 : 0.91, 0.38)
          hit('iron', 1.64, 0.66, attack === 'fuse' ? 2.6 : 1.33, 0.24, 0.12)
          break
        }
        hit('roar', 0.315, 0.74, 1.22, 0.46)
        hit('iron', 1.64, 0.43, 1.93, 0.23)
        break
      case 'gib':
        if (elite) hit('iron', 0.16, 0.93, 1.26, 0.6, 0.18)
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
    }
  }
  type Source = Game['player'] &
    Partial<Pick<Foe, 'elite' | 'attack' | 'spawn' | 'charge' | 'variant' | 'hp'>> & {
      kind?: Foe['kind'] | 'door'
    }
  function emit(g: Game, ...[name, point]: Parameters<Emit>) {
    if (muted) return
    const arrival = name === 'alert' && point === g.player ? g.run : undefined
    const p: Source = arrival ? arrivalPoint(g, arrival) : point
    const press = p.kind === 'press'
    const priority = arrival || press || (p.elite && name === 'gib')
    const stage = stageCue(name, p)
    if (!priority && crowded(g, name, p, !!stage)) return
    if (stage) return playStage(stage, emitter(g, p))
    playCue(g, name, p, arrival)
  }
  function playCue(g: Game, name: EventName, p: Source, arrival: Game['run']) {
    const press = p.kind === 'press'
    const confirmation = name === 'rank' || name === 'reward' || name === 'amp'
    const hit = emitter(
      g,
      p,
      confirmation ? rewards : effects,
      press || arrival || name === 'alert' ? 0.68 : 0,
    )
    switch (name) {
      case 'xp':
      case 'rank':
      case 'reward':
      case 'amp':
        return progressCue(name, hit, p === g.player)
      case 'bolt':
        hit('shot', 0.064, 0.36, 1.82, 0.19)
        hit('iron', 1.64, 0.23, 1.38, 0.15, 0.043)
        break
      case 'arc':
        hit('scrape', 0.028, 0.38, 2.32, 0.19)
        hit('iron', 1.64, 0.38, 2.68, 0.11, 0.047)
        hit('scrape', 0.028, 0.31, 1.84, 0.19, 0.103)
        break
      case 'pulse':
        hit('crash', 0.041, 0.72, 0.58, 0.54)
        hit('iron', 0.16, 0.39, 0.61, 0.52, 0.044)
        break
      case 'saw':
        hit('scrape', 0.021, 0.44, 1.32, 0.21)
        break
      case 'steel':
        hit('iron', 0.408, 0.62, 1.57, 0.32)
        break
      case 'clatter':
        hit('iron', 1.804, 0.47, 1.28, 0.18)
        hit('scrape', 0.08, 0.27, 1.54, 0.064, 0.033)
        break
      case 'alert':
      case 'blast':
        return threatCue(name, hit, p, arrival, g.run?.bossDown)
      case 'shot':
        return gunshot(g, hit)
      case 'brace':
      case 'step':
      case 'jump':
      case 'land':
      case 'plant':
      case 'dash':
      case 'slide':
      case 'ram':
      case 'slam':
        if (name === 'slam' && p.kind === 'door') {
          hit('crash', 0.057, 0.91, 0.58, 0.92)
          hit('iron', 0.408, 0.74, 1.25, 0.38, 0.032)
          hit('iron', 1.804, 0.64, 0.91, 0.35, 0.155)
          return
        }
        return movementCue(g, name, hit)
      case 'slash':
      case 'miss':
      case 'fall':
      case 'growl':
      case 'windup':
      case 'gib':
      case 'blood':
      case 'hurt':
        return damageCue(name, hit, p.attack, p.elite)
      case 'lift':
      case 'power':
        if (name === 'power') {
          toll()
          hit('switch-relay', 0.234, 1.55, 1, 0.91)
          if (bed[3]) hit(bed[3], 0.1, 0.94, 1, 2.1, 0.21)
        } else hit('freight-lift', 0.38, 1.5, 1.13, 2.36)
        hit('scrape', 0.02, 0.92, 0.59, 1.7)
        hit('iron', 0.16, 1, 0.83, 1, 0.18)
        break
      case 'pickup':
        hit('iron', 1.64, 0.55, 1.83, 0.27)
        break
      case 'eject':
      case 'load':
      case 'strike':
      case 'open':
      case 'dry':
      case 'snap':
        return handling(g, name, hit)
    }
  }
  return {
    get ready() {
      return Promise.all(Object.entries(files).map(loadCore))
    },
    levels,
    prepare,
    draft,
    start,
    emit,
    finish,
    pause: () => (ctx instanceof AudioContext ? ctx.suspend() : Promise.resolve()),
    reset() {
      clearTimeout(stopTimer)
      stopTimer = undefined
      music.reset()
      near.clear()
      distant.clear()
      drafting = false
      world.gain.cancelScheduledValues(ctx.currentTime)
      world.gain.setValueAtTime(1, ctx.currentTime)
      started = false
      air?.stop()
      air = undefined
      backing.gain.cancelScheduledValues(ctx.currentTime)
      backing.gain.setValueAtTime(1, ctx.currentTime)
      effects.disconnect()
      effects = ctx.createGain()
      effects.gain.value = effectsLevel
      effects.connect(world)
      rewards.disconnect()
      rewards = ctx.createGain()
      rewards.gain.value = effectsLevel
      rewards.connect(bus)
    },
    mute() {
      muted = !muted
      bus.gain.value = muted ? 0 : 1
      return muted
    },
    update: music.update,
  }
}
