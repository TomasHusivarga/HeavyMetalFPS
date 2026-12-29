import { Engine, FreeCamera, Scene, Vector3 as V } from '@babylonjs/core'
import { isLookSpike, radiansPerPixel } from '../look'
import { horde } from '../survival/actors'
import { bursts } from '../survival/bursts'
import { chart } from '../survival/chart'
import { beginEncore } from '../survival/director'
import { selection } from '../survival/draft'
import { festival } from '../survival/environment'
import { readout } from '../survival/readout'
import { pick, reroll } from '../survival/rewards'
import { cast } from '../survival/roster'
import { encoreDuration, formatTime } from '../survival/run'
import { salvage } from '../survival/salvage'
import { threats } from '../survival/threats'
import { type Mode, navigation } from '../tour/menu'
import { optionsMenu, preferences, viewAngle } from '../tour/preferences'
import { armory } from './armory'
import { binary } from './assets'
import { weapon } from './gun'
import { hall } from './hall'
import { instruments } from './hud'
import { impacts } from './impact'
import { jawbreaker, recoil } from './jawbreaker'
import { atmosphere } from './lighting'
import { liftDrop } from './map'
import { mix } from './mix'
import { spawn } from './razors'
import { roadie } from './roadie'
import { suit, weight } from './roadie-motion'
import { type Emit, type Game, newGame, step, survival } from './rules'

declare global {
  interface Window {
    house: Record<string, string>
  }
}
const canvas = document.querySelector('canvas') as HTMLCanvasElement
const button = document.querySelector('#play') as HTMLButtonElement
const restart = document.querySelector('#restart') as HTMLButtonElement
const dragButton = document.querySelector('#drag-look') as HTMLButtonElement
const find = (id: string) => document.getElementById(id) as HTMLElement
const veil = find('veil'),
  hud = find('hud')
let equip: Game['weapon'] | undefined
let aiming = false
let g = newGame('jaw')
let state: 'title' | 'capturing' | 'play' | 'draft' | 'map' | 'stopped' = 'title'
let dragLook = false
let captureAttempt = 0
let held = false,
  tapped = false,
  reload = false,
  melee = false,
  interact = false,
  dodge = false,
  jump = false
const keys = new Set<string>()
const instrumentsView = instruments()
const runView = readout()
const map = chart()
const draft = selection(choose, shuffle)
let emit: Emit
let rest = 0
let mode: Mode = 'survival'

function display() {
  instrumentsView(g)
  runView(g)
  map.update(g)
}

function release() {
  held = tapped = reload = melee = interact = dodge = jump = false
  keys.clear()
  equip = undefined
  aiming = false
  rest = 0
  if (document.pointerLockElement) document.exitPointerLock()
}

function panel() {
  state = 'stopped'
  release()
  draft.close()
  map.hide()
  hud.hidden = true
  nav.stopped(g)
  dragButton.hidden = true
  const encore = !!g.run && g.result === 'won'
  button.hidden = g.result !== 'playing' && !encore
  button.textContent = encore ? 'Encore  ·  ' + formatTime(encoreDuration) : 'Resume'
  if (g.result === 'playing') void sound.pause()
  else sound.finish()
}

function resume() {
  state = 'play'
  sound.draft(false)
  display()
  hud.hidden = false
  canvas.focus({ preventScroll: true })
}

function captureFailed() {
  if (state !== 'capturing') return
  display()
  panel()
  button.textContent = 'Retry mouse'
  find('story').textContent =
    'Mouse capture unavailable.\nHold Aim and drag to turn, or retry mouse capture.'
  dragButton.hidden = false
}

function play() {
  sound.start()
  veil.hidden = true
  map.hide()
  if (g.run?.offer) return offer()
  if (dragLook) return resume()
  state = 'capturing'
  const attempt = ++captureAttempt
  if (!canvas.requestPointerLock) return captureFailed()
  canvas.focus({ preventScroll: true })
  try {
    canvas.requestPointerLock()?.catch(() => {
      if (attempt === captureAttempt) captureFailed()
    })
  } catch {
    captureFailed()
  }
}

function offer() {
  if (!g.run?.offer) return
  state = 'draft'
  release()
  sound.draft(true)
  draft.show(g.run)
}

function choose(index: number) {
  if (state !== 'draft' || !survival(g) || !pick(g, index, emit)) return
  display()
  if (g.run.offer) return draft.show(g.run)
  draft.close()
  play()
}

function shuffle() {
  if (state !== 'draft' || !g.run) return
  if (reroll(g.run, g)) draft.show(g.run)
  else draft.exhausted()
}

function viewMap() {
  if (state === 'map') return play()
  if (!survival(g)) return
  state = 'map'
  release()
  hud.hidden = true
  void sound.pause()
  map.show(g)
  find('close-chart').focus({ preventScroll: true })
}

function menuKey(e: KeyboardEvent) {
  if (state === 'map' && (e.code === 'Tab' || e.code === 'Escape')) {
    e.preventDefault()
    if (!e.repeat) viewMap()
  }
  if (state !== 'draft' || e.repeat) return
  if (e.code === 'Escape') {
    e.preventDefault()
    panel()
  } else if (e.code === 'KeyR') shuffle()
  else if (/^Digit[123]$/.test(e.code)) choose(Number(e.code.slice(-1)) - 1)
}

function freshGame() {
  return newGame('jaw', mode === 'survival' ? nav.career.start(Date.now() >>> 0) : undefined)
}

function controls(reset: () => void) {
  function pause() {
    if (state === 'play' || state === 'capturing') panel()
  }
  function begin() {
    dragLook = false
    g = freshGame()
    reset()
    sound.reset()
    play()
  }
  button.onclick = () => {
    if (state === 'title') return begin()
    if (state !== 'stopped') return
    dragLook = false
    if (g.result !== 'playing') {
      if (!beginEncore(g)) return
      reset()
      sound.reset()
    }
    play()
  }
  restart.onclick = begin
  dragButton.onclick = () => {
    if (state !== 'stopped' || g.result !== 'playing' || dragButton.hidden) return
    dragLook = true
    play()
  }
  find('close-chart').onclick = play
  document.onpointerlockchange = () => {
    if (document.pointerLockElement === canvas) {
      if (state === 'capturing') resume()
      else if (state !== 'play') document.exitPointerLock()
    } else if (state === 'play' && !dragLook) pause()
  }
  document.onpointerlockerror = captureFailed
  window.onblur = () => {
    if (state === 'draft' || state === 'map') panel()
    else pause()
  }
  window.onkeydown = (e) => {
    if (state === 'capturing' && e.code === 'Escape') return pause()
    if (state !== 'play') return menuKey(e)
    if (e.code === 'Tab') {
      e.preventDefault()
      if (!e.repeat) viewMap()
      return
    }
    if (e.repeat && !keys.has(e.code)) return
    keys.add(e.code)
    if (e.repeat) return
    switch (e.code) {
      case 'Escape':
        return pause()
      case 'Digit1':
        equip = 'jaw'
        break
      case 'Digit2':
        equip = 'shotgun'
        break
      case 'KeyE':
        interact = true
        break
      case 'Space':
        jump = true
        break
      case 'KeyQ':
        dodge = true
        break
      case 'KeyR':
        reload = true
        break
      case 'KeyF':
        melee = true
        break
      case 'KeyM':
        g.notice = sound.mute() ? 'Audio off' : 'Audio on'
        g.message = 1
    }
  }
  window.onkeyup = (e) => keys.delete(e.code)
  canvas.onmousedown = (e) => {
    if (state === 'play' && e.button === 2) aiming = true
    if (state === 'play' && e.button === 0) held = tapped = true
  }
  window.onmouseup = (e) => {
    if (e.button === 2) aiming = false
    if (e.button === 0) held = false
  }
  document.onmousemove = (e) => {
    if (state !== 'play' || g.exit || (dragLook && !aiming)) return
    if (isLookSpike(e)) return
    const scale = Math.min(
      radiansPerPixel * (preferences.sensitivity / 100),
      Math.PI / 4 / Math.hypot(e.movementX, e.movementY),
    )
    const pitch = e.movementY * scale * (preferences.invert ? 1 : -1)
    g.yaw += e.movementX * scale
    g.pitch = Math.max(-1.55, Math.min(1.32, g.pitch + pitch))
  }
  canvas.oncontextmenu = (e) => e.preventDefault()
}
function advance(dt: number) {
  const axis = (a: string, b: string) => Number(keys.has(a)) - Number(keys.has(b))
  if (!g.exit) g.yaw += axis('ArrowRight', 'ArrowLeft') * dt * 2
  step(
    g,
    {
      forward: axis('KeyW', 'KeyS'),
      side: axis('KeyD', 'KeyA'),
      sprint: keys.has('ShiftLeft'),
      crouch: keys.has('KeyC'),
      jump,
      dodge,
      equip,
      aim: aiming && !(dragLook && keys.has('ShiftLeft')),
      fire: held || tapped,
      melee: melee || keys.has('KeyF'),
      reload: reload || keys.has('KeyR'),
      use: interact,
    },
    dt,
    emit,
  )
  if (g.weapon === equip) equip = undefined
  tapped = reload = melee = interact = dodge = jump = false
}
const {
  model,
  cannon,
  roadie: roadieBody,
  canyon,
  material,
  panels,
  arch,
  crowd,
  ...files
} = window.house
window.house = {}
const engine = new Engine(canvas, true)
const sound = mix(files)
const nav = navigation(changeTrack, roadieBody, cannon, material)
let razor: Promise<Uint8Array> | undefined
let resized = false
let fieldOfView = 1.12
const loading = find('loading')
const status = find('load-status')
const meter = loading.querySelector('progress') as HTMLProgressElement

function configure() {
  engine.setHardwareScalingLevel(100 / preferences.scale)
  sound.levels(preferences.music / 100, preferences.effects / 100)
  fieldOfView = viewAngle(preferences.fov)
  resized = true
}

function changeTrack(next: Mode) {
  state = 'title'
  dragLook = false
  dragButton.hidden = true
  release()
  hud.hidden = true
  engine.stopRenderLoop()
  for (const scene of [...engine.scenes]) scene.dispose()
  sound.reset()
  mode = next
  g = freshGame()
  button.disabled = true
  button.hidden = false
  button.textContent = 'Loading…'
  loading.hidden = false
  status.textContent = 'Loading stage and crew'
  meter.value = 1
  restart.hidden = true
  nav.select(mode)
  start().catch((e) => {
    loading.hidden = true
    button.disabled = false
    button.textContent = 'Retry'
    button.onclick = () => changeTrack(next)
    find('story').textContent = 'The stage failed to load. Retry or switch modes.'
    nav.ready()
    console.error(e)
  })
}
async function start() {
  window.onresize = () => {
    engine.resize()
    resized = true
  }
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  scene.preventDefaultOnPointerDown = false
  scene.preventDefaultOnPointerUp = false
  scene.skipPointerMovePicking = scene.skipPointerDownPicking = scene.skipPointerUpPicking = true
  const camera = new FreeCamera('eyes', new V(0, suit.eye, 15), scene)
  camera.minZ = 0.025
  const arena = mode === 'survival'
  camera.maxZ = arena ? 512 : 270
  camera.fov = 1.12
  razor ??= binary(model).catch((error) => {
    razor = undefined
    throw error
  })
  async function completed<T>(task: Promise<T>) {
    const result = await task
    if (!scene.isDisposed) meter.value++
    return result
  }
  const [room, bytes, monsters, finish, hero] = await Promise.all([
    completed(
      arena
        ? festival(scene, canyon, material, panels, arch)
        : hall(scene, canyon, material, panels, arch, crowd),
    ),
    completed(razor),
    completed(arena ? horde(scene, window.rack) : Promise.resolve(undefined)),
    completed(armory(scene, material)),
    completed(roadie(scene, roadieBody)),
    completed(Promise.all([sound.ready, sound.prepare(arena ? 'survival' : 0, window.rack)])),
  ])
  status.textContent = 'Fitting the Roadie'
  const gun = weapon(scene, camera, finish, hero.left)
  const [jaw, razors] = await Promise.all([
    jawbreaker(scene, camera, cannon, finish, hero.right, hero.left),
    spawn(scene, bytes, arena ? cast.razor.count : undefined),
  ])
  const fx = impacts(scene)
  const cues = arena ? [salvage(scene), threats(scene), bursts(scene)] : []
  const air = atmosphere(scene, camera, arena)
  status.textContent = 'Lighting the stage'
  meter.value++
  emit = (...e) => {
    fx.emit(g, ...e)
    sound.emit(g, ...e)
  }

  let intro = 0,
    frameAge = 0
  controls(() => {
    rest = 0
    fx.reset()
  })
  function framePlayer(preview: boolean) {
    if (preview) {
      camera.position.set(0, 1.35, 29.3)
      camera.setTarget(new V(0, 1.53, 25.44))
      return -0.12
    }
    const reduced = preferences.reduced
    camera.position.set(
      g.player.x,
      g.y -
        liftDrop(g.exit) -
        (reduced
          ? 0
          : weight(g).height +
            0.092 * Math.sin((Math.PI * g.motion.landing) / 0.25) +
            0.085 * Math.sin((Math.PI * g.motion.dash) / suit.burst)),
      g.player.z,
    )
    const turn = Math.min(1, g.exit * 1.35)
    const reveal = turn * turn * (3 - 2 * turn)
    const pitch =
      (g.pitch + recoil(g) * (reduced ? 0.32 : 1) + (reduced ? 0 : 0.047 * g.hurt)) * (1 - reveal) +
      (0.05 - 0.38 * Math.max(0, Math.min(1, g.exit - 1.42))) * reveal
    const endYaw = Math.PI
    const yaw = g.yaw - reveal * Math.atan2(Math.sin(g.yaw - endYaw), Math.cos(g.yaw - endYaw))
    camera.setTarget(camera.position.add(new V(Math.sin(yaw), Math.tan(pitch), -Math.cos(yaw))))
    return yaw
  }
  function render(dt: number) {
    resized = false
    const preview = state === 'title'
    room(g)
    razors(g, dt, preview)
    gun(g)
    jaw(g, preview, nav.career.data.paint)
    camera.fov = preview
      ? Math.max(0.94, 1.3 / Math.max(1, engine.getAspectRatio(camera)))
      : fieldOfView - 0.23 * g.aim
    fx.update(dt, g.exit)
    hero.pose(g, dt, preview, framePlayer(preview), intro)
    if (!preview && survival(g)) for (const draw of cues) draw(g)
    monsters?.(g, preview)
    air(g, preferences.simple)
    scene.render()
  }
  render(0.016)
  await scene.whenReadyAsync()
  render(0.016)
  meter.value = meter.max
  loading.hidden = true
  button.disabled = false
  button.textContent = arena ? 'Start run' : 'Enter the pit'
  nav.ready()
  function idle(dt: number) {
    if (document.hidden) return
    if (resized) return render(0)
    if (state !== 'title' || preferences.reduced || intro >= 5.35) return
    frameAge += dt
    if (frameAge < 1 / 30 - 1e-8) return
    intro += Math.min(frameAge, 0.08)
    render(dt)
    frameAge = 0
  }
  engine.runRenderLoop(() => {
    const dt = Math.min(0.08, engine.getDeltaTime() / 1000)
    if (state !== 'play') return idle(dt)
    rest += dt
    while (rest >= 1 / 120 - 1e-8 && !g.run?.offer && g.result === 'playing') {
      advance(1 / 120)
      rest -= 1 / 120
    }
    sound.update(g)
    display()
    render(dt)
    if (g.result !== 'playing') panel()
    else if (g.run?.offer) offer()
  })
}
const legacy = location.hash.startsWith('#house:')
if (legacy)
  history.replaceState(null, '', location.pathname + location.search + location.hash.slice(7))
optionsMenu(configure)
changeTrack(legacy ? 'house' : 'survival')
