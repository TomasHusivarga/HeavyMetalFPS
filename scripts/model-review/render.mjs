import {
  Camera,
  Color3,
  Color4,
  DirectionalLight,
  DynamicTexture,
  Engine,
  FreeCamera,
  HemisphericLight,
  ImportMeshAsync,
  MeshBuilder,
  PointLight,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  Vector3 as V,
} from '@babylonjs/core'
import { makeDynamics } from './dynamics.mjs'
import '@babylonjs/loaders/glTF/2.0/index.js'
import '@babylonjs/loaders/glTF/glTFFileLoader.js'

const canvas = document.querySelector('canvas')
const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true })
const boss = window.boss
const pitchDefault = Math.atan(boss ? 3.2 / 24 : 0.85 / 16)
const radius = boss ? 12.1 : 5.6
engine.setSize(boss ? 1200 : 1080, boss ? 900 : 1080)
const scene = new Scene(engine)
scene.useRightHandedSystem = true
scene.clearColor = new Color4(0.047, 0.046, 0.044, 1)
const camera = new FreeCamera('Inspection', new V(0, 1, 6), scene)
camera.mode = Camera.ORTHOGRAPHIC_CAMERA
camera.minZ = 0.03
camera.maxZ = 30
const focus = boss ? new V(0, 2.35, 0.375) : new V(0, 3.12 * 0.35, 0)
const half = boss ? 4.675 : (7.24 * 0.35) / 2
camera.orthoLeft = camera.orthoBottom = -half
camera.orthoRight = camera.orthoTop = half
if (boss) {
  camera.orthoBottom *= 0.75
  camera.orthoTop *= 0.75
  for (const [y, z] of [
    [1.55, 1.395],
    [2.235, 2.42],
  ]) {
    const fire = new PointLight('Fire', new V(0, y, z), scene)
    fire.diffuse = new Color3(1, 0.085, 0.012)
    fire.range = 0.86
    fire.radius = 0.11
    fire.intensity = 0.32
  }
}
const rigs = boss
  ? [
      [-5, 9, 8, 2, [0.78, 0.9, 1]],
      [4, 4, 2, 0.86, [0.8, 0.88, 1]],
      [5, -4, 6, 4, [0.38, 0.68, 1]],
      [-8, -2, 1.6, 1.65, [1, 0.38, 0.16]],
    ]
  : [
      [-4, 5, 6, 2.1, [1, 0.92, 0.86]],
      [4, 4, 2, 1.04, [0.82, 0.9, 1]],
      [2, -4, 4, 2.3, [1, 0.9, 0.8]],
      [-3, -3, 2, 1.32, [0.85, 0.9, 1]],
    ]
const lights = rigs.map(([x, y, z, intensity, tint], i) => {
  const lamp = new DirectionalLight(`Studio ${i}`, new V(-x, -z, -y).normalize(), scene)
  lamp.intensity = intensity * [1.43, 1.12, 1.16, 1.97][i]
  lamp.diffuse = new Color3(...tint)
  lamp.specular = lamp.diffuse.scale(boss ? 0.46 : 0.32)
  return lamp
})
const sky = new HemisphericLight('Sky', V.Up(), scene)
sky.intensity = 0.55
sky.groundColor = new Color3(0.24, 0.22, 0.21)
const floor = MeshBuilder.CreateGround(
  'Floor',
  { width: boss ? 28 : 10, height: boss ? 28 : 10 },
  scene,
)
floor.material = new StandardMaterial('Ground', scene)
floor.material.diffuseColor = new Color3(0.095, 0.095, 0.102)
if (boss) {
  floor.material.diffuseColor.set(0.022, 0.024, 0.031)
  floor.material.maxSimultaneousLights = 7
  scene.clearColor.set(0.009, 0.011, 0.015, 1)
  sky.intensity = 0.33
}
floor.material.specularColor = Color3.Black()
floor.receiveShadows = true
const fade = new DynamicTexture('Falloff', 1024, scene, true)
const ctx = fade.getContext()
const grad = ctx.createRadialGradient(512, 512, 40, 512, 512, 510)
grad.addColorStop(0, '#fff')
grad.addColorStop(0.24, '#ffffffdd')
grad.addColorStop(0.56, '#ffffff44')
grad.addColorStop(1, '#ffffff00')
ctx.fillStyle = grad
ctx.fillRect(0, 0, 1024, 1024)
fade.hasAlpha = true
fade.update()
floor.material.opacityTexture = fade
const lamp = lights[0]
lamp.shadowMinZ = 0.1
lamp.shadowMaxZ = boss ? 19 : 10
lamp.shadowFrustumSize = boss ? 12 : 3.4
const shadows = new ShadowGenerator(2048, lamp)
shadows.usePercentageCloserFiltering = true
shadows.bias = 0.0004
shadows.normalBias = 0.003
shadows.darkness = 0.19
scene.imageProcessingConfiguration.exposure = 1.18
scene.imageProcessingConfiguration.contrast = 1.12
function view(angle = 0, elevation = pitchDefault) {
  const yaw = (angle * Math.PI) / 180
  const axis = new V(Math.sin(yaw), 0, Math.cos(yaw))
  const side = new V(Math.cos(yaw), 0, -Math.sin(yaw))
  const center = boss ? focus.subtract(side.scale(1.41 * Math.SQRT2 * axis.x * axis.z ** 2)) : focus
  camera.position = center
    .add(axis.scale(radius * Math.cos(elevation)))
    .add(V.Up().scale(radius * Math.sin(elevation)))
  camera.setTarget(center)
  lights.forEach((light, i) => {
    const [x, y, z] = rigs[i]
    const offset = side.scale(x).add(axis.scale(y)).add(V.Up().scale(z)).normalize()
    light.direction = offset.scale(-1)
    light.position = center.add(offset.scale(boss ? 10 : 4))
  })
  scene.render()
}
async function start() {
  const file = Uint8Array.from(atob(window.model), (c) => c.charCodeAt(0))
  const result = await ImportMeshAsync(file, scene, { pluginExtension: '.glb' })
  const meshes = result.meshes.filter((m) => m.getTotalVertices())
  for (const mesh of meshes) {
    mesh.material.maxSimultaneousLights = boss ? 7 : 5
    const mat = mesh.material
    if (boss) {
      mat.albedoColor.set(0.82, 0.92, 1.05)
      mat.metallic = 0.98
      mat.metallicF0Factor = 0.42
      mat.backFaceCulling = false
    } else if (mesh.name === 'Mane') {
      mat.metallicF0Factor = 0.24
    } else {
      mat.metallic = 0.79
      mat.metallicF0Factor = 0.36
      mat.ambientTextureStrength = 1
      mat.albedoColor.set(1.02, 1.4, 1.39)
    }
    mesh.receiveShadows = true
    shadows.addShadowCaster(mesh)
  }
  view()
  await scene.whenReadyAsync()
  view()
  window.review = {
    view,
    scene,
    meshes,
    engine,
    floor,
    simulation: boss ? makeDynamics(meshes) : null,
    stats: {
      triangles: meshes.reduce((n, m) => n + m.getTotalIndices() / 3, 0),
      bones: result.skeletons[0].bones.length,
      meshes: meshes.length,
    },
  }
}
function controls() {
  const controls = document.querySelector('nav')
  const ref = document.querySelector('img')
  const labels = Object.keys(window.refs)
  const status = document.querySelector('output')
  const panels = document.querySelector('main')
  const zoom = document.querySelector('input')
  let index = 0,
    angle = 0,
    pitch = 0,
    drag,
    x = 0,
    y = 0
  function scale() {
    const transform = `translate(${x}%, ${y}%) scale(${zoom.value})`
    canvas.style.transform = ref.style.transform = transform
  }
  function select(n) {
    index = (n + 8) % 8
    angle = index * 45
    pitch = pitchDefault
    ref.src = `data:image/png;base64,${window.refs[labels[index]]}`
    ref.alt = `Blender • ${labels[index]}`
    Array.from(controls.children).forEach((el, k) => {
      el.setAttribute('aria-pressed', String(index === k))
    })
    status.textContent = 'Matched view'
    view(angle, pitch)
  }
  labels.forEach((name, n) => {
    const button = document.createElement('button')
    button.textContent = name.replace('-', ' ')
    button.onclick = () => select(n)
    controls.append(button)
  })
  zoom.oninput = () => {
    x = y = 0
    scale()
  }
  document.querySelector('#reset').onclick = () => {
    zoom.value = 1
    x = y = 0
    scale()
    select(index)
  }
  document.querySelector('#wire').onclick = (e) => {
    const active = e.target.getAttribute('aria-pressed') !== 'true'
    e.target.setAttribute('aria-pressed', String(active))
    for (const mesh of window.review.meshes) mesh.material.wireframe = active
    view(angle, pitch)
  }
  document.addEventListener('keydown', (e) => {
    if (e.target === zoom) return
    if (e.key === 'ArrowLeft') select(index - 1)
    if (e.key === 'ArrowRight') select(index + 1)
  })
  panels.onpointerdown = (e) => {
    const pan = e.target === ref || e.shiftKey
    if (e.target !== canvas && e.target !== ref) return
    drag = {
      pan,
      sx: e.clientX,
      sy: e.clientY,
      x,
      y,
      angle,
      pitch,
      w: e.target.parentNode.clientWidth,
    }
    panels.setPointerCapture(e.pointerId)
  }
  panels.onpointermove = (e) => {
    if (!drag) return
    const dx = (e.clientX - drag.sx) / drag.w,
      dy = (e.clientY - drag.sy) / drag.w
    if (drag.pan) {
      const limit = 50 * (zoom.value - 1)
      const clamp = (v) => Math.min(limit, Math.max(-limit, v))
      x = clamp(drag.x + dx * 100)
      y = clamp(drag.y + dy * 100)
      scale()
    } else {
      angle = drag.angle - dx * 245
      pitch = Math.max(-1.3, Math.min(1.3, drag.pitch + dy * 2))
      status.textContent = 'Free orbit'
      view(angle, pitch)
    }
  }
  panels.onlostpointercapture = () => {
    drag = null
  }
  if (boss) {
    const sim = window.review.simulation
    const toggle = document.querySelector('#simulate')
    let frame, last
    function tick(now) {
      sim.step(Math.min(0.067, (now - last) / 1000))
      last = now
      view(angle, pitch)
      frame = requestAnimationFrame(tick)
    }
    function play(active) {
      cancelAnimationFrame(frame)
      toggle.setAttribute('aria-pressed', String(active))
      if (active) {
        last = performance.now()
        frame = requestAnimationFrame(tick)
      }
    }
    toggle.onclick = () => play(toggle.getAttribute('aria-pressed') !== 'true')
    document.querySelector('#gust').onclick = () => {
      sim.gust()
      play(true)
    }
    document.querySelector('#rest').onclick = () => {
      play(false)
      sim.reset()
      view(angle, pitch)
    }
    play(!matchMedia('(prefers-reduced-motion: reduce)').matches)
  }
  select(0)
  document.querySelector('#loading').hidden = true
}
start()
  .then(controls)
  .catch((e) => {
    document.body.textContent = e.message
    console.error(e.stack)
  })
