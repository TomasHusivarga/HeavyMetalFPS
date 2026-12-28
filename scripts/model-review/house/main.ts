import { Engine, FreeCamera, Scene, Vector3 as V } from '@babylonjs/core'
import { isLookSpike, radiansPerPixel } from '../look'
import { armory } from './armory'
import { weapon } from './gun'
import { hall } from './hall'
import { impacts } from './impact'
import { jawbreaker, recoil } from './jawbreaker'
import { atmosphere } from './lighting'
import { liftDrop } from './map'
import { mix } from './mix'
import { spawn } from './razors'
import { type Emit, type Game, newGame, objective, prompt, step } from './rules'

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
  interact = false,
  jump = false
const keys = new Set<string>()
function panel() {
  playing = false
  held = tapped = interact = jump = false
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
function display() {
  find('current').textContent = g.weapon === 'jaw' ? '01  JAWBREAKER' : '02  SHOTGUN'
  find('hp').textContent = String(g.hp)
  find('count').textContent = String(g.loaded)
  find('reserve').textContent = `/ ${g.reserve}`
  find('job').hidden = !!g.exit
  find('job').textContent = objective(g)
  find('cue').textContent = g.exit
    ? ''
    : prompt(g) || (g.reload ? 'Reloading' : !g.loaded && !g.reserve ? 'F  /  Bash' : '')
  find('note').textContent = g.message ? g.notice : ''
  find('damage').style.opacity = String(g.hurt * 1.6)
  find('reticle').style.borderColor = g.hit ? (g.kill ? '#ff3d18' : '#ffb457') : 'ivory'
  find('reticle').style.transform = `translate(-50%,-50%) scale(${1 + g.kick * 2})`
  find('echo').style.opacity = String(
    Math.min(1, Math.max(0, Math.min((g.exit - 0.22) * 7, (1.48 - g.exit) * 3))),
  )
}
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
    display()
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
    if (e.code === 'Escape') pause()
    if (e.code === 'Digit1') equip = 'jaw'
    if (e.code === 'Digit2') equip = 'shotgun'
    if (e.code === 'KeyE') interact = true
    if (e.code === 'Space') jump = true
    if (e.code === 'KeyM') {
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
    g.pitch = Math.max(-1.32, Math.min(1.32, g.pitch - e.movementY * radiansPerPixel))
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
      equip,
      aim: aiming,
      fire: held || tapped,
      melee: keys.has('KeyF'),
      reload: keys.has('KeyR'),
      use: interact,
    },
    dt,
    emit,
  )
  if (g.weapon === equip) equip = undefined
  tapped = interact = jump = false
}
async function start() {
  const engine = new Engine(canvas, true)
  window.onresize = () => engine.resize()
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const camera = new FreeCamera('eyes', new V(0, 1.64, 15), scene)
  camera.minZ = 0.025
  camera.maxZ = 270
  camera.fov = 1.12
  const { model, cannon, canyon, material, panels, arch, crowd, ...files } = window.house
  const room = await hall(scene, canyon, material, panels, arch, crowd),
    finish = armory(scene),
    gun = weapon(scene, camera, finish),
    jaw = await jawbreaker(scene, camera, cannon, finish),
    fx = impacts(scene)
  window.house = {}
  const sound = mix(files)
  const cast = await spawn(
    scene,
    Uint8Array.from(atob(model), (c) => c.charCodeAt(0)),
  )
  const air = atmosphere(scene, camera)
  await sound.ready
  const emit: Emit = (...e) => {
    fx.emit(g, ...e)
    sound.emit(g, ...e)
  }

  let rest = 0
  controls(sound, () => {
    rest = 0
    fx.reset()
  })
  function render(dt: number) {
    room(g)
    cast(g, dt)
    gun(g)
    jaw(g)
    camera.fov = 1.12 - 0.23 * g.aim
    fx.update(dt, g.exit)
    camera.position.set(
      g.player.x,
      g.y + 0.026 * Math.sin(g.pace * 3.7) - liftDrop(g.exit),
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
    if (!playing) return
    const dt = Math.min(0.08, engine.getDeltaTime() / 1000)
    rest += dt
    while (rest >= 1 / 120 - 1e-8) {
      advance(1 / 120, emit)
      rest -= 1 / 120
    }
    sound.update(g)
    display()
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
