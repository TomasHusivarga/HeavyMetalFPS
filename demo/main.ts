import { createAudio } from './audio.ts'
import { type Cue, createDuel } from './simulation/duel.ts'
import { box, title } from './view/drawing.ts'
import { createView } from './view/scene.ts'

declare const media: { sprites: string[]; sounds: Partial<Record<Cue, string>> }

const canvas = document.querySelector('canvas')
if (!canvas) throw new Error('Missing canvas')
const ctx = canvas.getContext('2d')
if (!ctx) throw new Error('Canvas 2D unavailable')
const sprites = media.sprites.map((url) => {
  const image = new Image()
  image.src = url
  return image
})

const audio = createAudio(media.sounds)
const duel = createDuel({ sound: audio.sound, onFinish: () => document.exitPointerLock?.() })
let loaded = false
const start = () => {
  if (!loaded || duel.phase === 'dying') return
  duel.start()
  canvas.focus()
  canvas.requestPointerLock?.()?.catch(() => {})
}
function pause() {
  duel.pause()
  if (document.pointerLockElement) document.exitPointerLock()
}
canvas.onclick = () => (duel.phase === 'playing' ? duel.shoot() : start())
document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === canvas || e.buttons === 1) duel.turn(e.movementX * 0.00235)
})
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement) pause()
})
window.addEventListener('blur', pause)
window.addEventListener('keyup', (e) => duel.release(e.code))
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') e.preventDefault()
  if (e.repeat) return
  if (e.code === 'KeyM') audio.toggle()
  if (e.code === 'Escape') return pause()
  if (e.code === 'Enter' && duel.phase !== 'playing') return start()
  if (duel.phase !== 'playing') return
  duel.press(e.code)
  if (e.code === 'KeyR') duel.reload()
})
const draw = createView(ctx, sprites)
box(ctx, 0, 0, 1280, 720, '#100d13')
title(ctx, 'LOADING  /  PIT RAZOR', 640, 365, 36, '#ff682c')
Promise.all(sprites.map((s) => s.decode())).then(() => {
  loaded = true
  let last = performance.now()
  function tick(now: number) {
    duel.advance((now - last) / 1000)
    last = now
    draw(duel.snapshot(), audio.muted)
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
})
