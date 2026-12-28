import { Engine, FreeCamera, Scene, Vector3 as V } from '@babylonjs/core'
import { isLookSpike, radiansPerPixel } from '../look'
import { armory } from './armory'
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
import { suit } from './roadie-motion'
import { type Emit, type Game, newGame, step } from './rules'

declare global {
  interface Window {
    house: Record<string, string>
  }
}
const canvas = document.querySelector('canvas') as HTMLCanvasElement
const button = document.querySelector('#play') as HTMLButtonElement
const restart = document.querySelector('#restart') as HTMLButtonElement
const find = (id: string) => document.getElementById(id) as HTMLElement
const title = document.querySelector('h1') as HTMLElement
const veil = find('veil'),
  hud = find('hud')
let equip: Game['weapon'] | undefined
let aiming = false
let g = newGame('jaw'),
  playing = false,
  held = false,
  tapped = false,
  reload = false,
  melee = false,
  interact = false,
  dodge = false,
  jump = false
const keys = new Set<string>()
function panel() {
  playing = false
  held = tapped = reload = melee = interact = dodge = jump = false
  keys.clear()
  equip = undefined
  aiming = false
  if (document.pointerLockElement) document.exitPointerLock()
  veil.hidden = false
  hud.hidden = true
  const won = g.result === 'won',
    pause = g.result === 'playing'
  title.textContent = pause ? 'Paused' : won ? 'Track clear' : 'You died'
  find('story').textContent = pause
    ? 'The hall is waiting.'
    : `${won ? 'Below the stage, someone is counting you in.' : 'The crowd calls for an encore.'}\n\n${g.foes.filter((f) => f.hp <= 0).length} / 7 killed     •     ${Math.floor(g.time)}s     •     Secret ${Number(g.secret)} / 1`
  button.hidden = !pause
  button.textContent = 'Resume'
  restart.hidden = false
}
const display = instruments()
function controls(sound: ReturnType<typeof mix>, reset: () => void) {
  function pause() {
    if (playing) {
      panel()
      void sound.pause()
    }
  }
  function play() {
    sound.start()
    playing = true
    veil.hidden = true
    hud.hidden = false
    canvas.focus()
    canvas.requestPointerLock()?.catch(() => {})
  }
  button.onclick = play
  restart.onclick = () => {
    g = newGame('jaw')
    reset()
    sound.reset()
    display(g)
    play()
  }
  document.onpointerlockchange = () => {
    if (!document.pointerLockElement) pause()
  }
  window.onblur = pause
  window.onkeydown = (e) => {
    if (!playing) return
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
    if (playing && e.button === 2) aiming = true
    if (playing && e.button === 0) held = tapped = true
  }
  window.onmouseup = (e) => {
    if (e.button === 2) aiming = false
    if (e.button === 0) held = false
  }
  document.onmousemove = (e) => {
    if (!playing || g.exit || (!document.pointerLockElement && !(e.buttons & 2))) return
    if (isLookSpike(e)) return
    g.yaw += e.movementX * radiansPerPixel
    g.pitch = Math.max(-1.55, Math.min(1.32, g.pitch - e.movementY * radiansPerPixel))
  }
  canvas.oncontextmenu = (e) => e.preventDefault()
}
function advance(dt: number, emit: Emit) {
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
      aim: aiming,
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
async function razorBytes(source: string) {
  if (!source.startsWith('Pit-Razor.glb?v='))
    return Uint8Array.from(atob(source), (c) => c.charCodeAt(0))
  const response = await fetch(source)
  if (!response.ok) throw new Error('Pit Razor failed to load. Reload the page.')
  return new Uint8Array(await response.arrayBuffer())
}
async function start() {
  const engine = new Engine(canvas, true)
  let resized = false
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
  camera.maxZ = 270
  camera.fov = 1.12
  const { model, cannon, roadieBody, canyon, material, panels, arch, crowd, ...files } =
    window.house
  const [room, razor] = await Promise.all([
    hall(scene, canyon, material, panels, arch, crowd),
    razorBytes(model),
  ])
  const finish = await armory(scene, material),
    hero = await roadie(scene, roadieBody),
    gun = weapon(scene, camera, finish, hero.left),
    jaw = await jawbreaker(scene, camera, cannon, finish, hero.right, hero.left),
    fx = impacts(scene)
  window.house = {}
  const sound = mix(files)
  const cast = await spawn(scene, razor)
  const air = atmosphere(scene, camera)
  await sound.ready
  const emit: Emit = (...e) => {
    fx.emit(g, ...e)
    sound.emit(g, ...e)
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  let intro = 0,
    frameAge = 0
  let rest = 0
  controls(sound, () => {
    rest = 0
    fx.reset()
  })
  function render(dt: number) {
    resized = false
    const preview = !playing && !g.time
    room(g)
    cast(g, dt, preview)
    gun(g)
    jaw(g, preview)
    camera.fov = preview
      ? Math.max(0.94, 1.3 / Math.max(1, engine.getAspectRatio(camera)))
      : 1.12 - 0.23 * g.aim
    fx.update(dt, g.exit)
    camera.position.set(
      g.player.x,
      g.y -
        liftDrop(g.exit) -
        (reduced
          ? 0
          : 0.034 *
              Math.cos(g.motion.stride * Math.PI * 2) *
              Math.min(1, Math.hypot(g.motion.velocity.x, g.motion.velocity.z) / suit.walk) *
              (1 - g.aim) +
            0.092 * Math.sin((Math.PI * g.motion.landing) / 0.25) +
            0.085 * Math.sin((Math.PI * g.motion.dash) / suit.burst)),
      g.player.z,
    )
    const turn = Math.min(1, g.exit * 1.35)
    const reveal = turn * turn * (3 - 2 * turn)
    const pitch = playing
      ? (g.pitch + recoil(g) + 0.047 * g.hurt) * (1 - reveal) +
        (0.05 - 0.38 * Math.max(0, Math.min(1, g.exit - 1.42))) * reveal
      : 0.23
    const yaw = playing
      ? g.yaw - reveal * Math.atan2(Math.sin(g.yaw - Math.PI), Math.cos(g.yaw - Math.PI))
      : -0.12
    hero.pose(g, dt, preview, yaw, intro)
    if (preview) {
      camera.position.set(0, 1.35, 29.3)
      camera.setTarget(new V(0, 1.53, 25.44))
    } else
      camera.setTarget(camera.position.add(new V(Math.sin(yaw), Math.tan(pitch), -Math.cos(yaw))))
    air(g)
    scene.render()
  }
  render(0.016)
  await scene.whenReadyAsync()
  render(0.016)
  button.disabled = false
  button.textContent = 'Enter the pit'
  engine.runRenderLoop(() => {
    const dt = Math.min(0.08, engine.getDeltaTime() / 1000)
    if (!playing) {
      if (!g.time && !document.hidden) {
        frameAge += dt
        if (resized || (!reduced && intro < 5.35 && frameAge >= 1 / 30 - 1e-8)) {
          intro += Math.min(frameAge, 0.08)
          render(dt)
          frameAge = 0
        }
      }
      return
    }
    rest += dt
    while (rest >= 1 / 120 - 1e-8) {
      advance(1 / 120, emit)
      rest -= 1 / 120
    }
    sound.update(g)
    display(g)
    render(dt)
    if (g.result !== 'playing') {
      panel()
      void sound.pause()
    }
  })
}
start().catch((e) => {
  button.textContent = 'Load failed'
  find('story').textContent = String(e)
  console.error(e)
})
