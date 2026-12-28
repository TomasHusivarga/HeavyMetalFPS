import {
  Engine,
  FreeCamera,
  ImportMeshAsync,
  type PBRMaterial,
  Scene,
  Vector3 as V,
} from '@babylonjs/core'
import { isLookSpike, radiansPerPixel } from './look'
import { animateMass } from './mass-motion'
import { animateRazor } from './razor-motion'
import '@babylonjs/loaders/glTF/2.0/index.js'
import '@babylonjs/loaders/glTF/glTFFileLoader.js'
import { makeDynamics } from './dynamics.mjs'
import { marker, stage } from './stage'

declare global {
  interface Window {
    assets: string[]
  }
}
function element<K extends keyof HTMLElementTagNameMap>(tag: K) {
  const node = document.querySelector(tag)
  if (!node) throw new Error(`Missing ${tag}`)
  return node
}
const canvas = element('canvas')
const loading = element('output')
const hud = element('aside')
const title = element('h1')
const actors = [
  { name: 'Pit Razor', x: -3.8, z: 2.25, radius: 1.45, distance: 3.65, height: 1.05 },
  { name: 'The Black Mass Unbound', x: 1.6, z: -2, radius: 5.15, distance: 9.85, height: 1.88 },
]
const obstacles = [
  [actors[0].x, actors[0].z, 1.34],
  [actors[1].x, actors[1].z, 2.65],
  [actors[1].x, actors[1].z + 1.85, 1.36],
  ...[-1, 1].flatMap((side) => [
    [1.6 + side * 2.7, 0.45, 1.03],
    [1.6 + side * 3.13, 1.54, 0.72],
  ]),
]
function slide(p: V) {
  for (let pass = 0; pass < 2; pass++) {
    for (const [x, z, r] of obstacles) {
      const dx = p.x - x,
        dz = p.z - z
      const d = Math.hypot(dx, dz)
      if (d < r && d > 0) {
        p.x = x + (dx * r) / d
        p.z = z + (dz * r) / d
      }
    }
  }
}
function toggleFullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen()
  else void document.documentElement.requestFullscreen().catch(() => {})
}
function controls(
  camera: FreeCamera,
  gust: () => void,
  razor: ReturnType<typeof animateRazor>,
  mass: ReturnType<typeof animateMass>,
) {
  const subjects = [razor, mass]
  const modes = [0, 0]
  let selected = 0
  const local = obstacles.slice(1).map(([x, z]) => [x - actors[1].x, z - actors[1].z])
  const keys = new Set<string>()
  let yaw = 0,
    pitch = 0
  let vx = 0,
    vz = 0,
    lift = 0,
    vy = 0,
    eye = 1.7
  const target = new V()
  function stop() {
    keys.clear()
    vx = vz = 0
  }
  let follow = false,
    viewIndex = 0
  const angles = [-0.76, -Math.PI / 2, Math.PI, 0, Math.PI / 2]
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('nav button'))
  const selectors = Array.from(document.querySelectorAll<HTMLButtonElement>('footer button'))
  function refresh() {
    buttons.slice(0, 3).forEach((b, j) => {
      b.setAttribute('aria-pressed', String(modes[selected] === j))
    })
    selectors.forEach((b, i) => {
      b.setAttribute('aria-pressed', String(i === selected))
    })
  }
  function inspect() {
    const actor = subjects[selected]
    const yawView = actor.heading + angles[viewIndex]
    const d = (selected ? 9.85 : 3.95) * Math.max(1, 1.72 / (canvas.width / canvas.height))
    const p = actor.root.position
    camera.position.set(
      p.x + Math.sin(yawView) * d,
      selected ? 2.45 : 1.34,
      p.z + Math.cos(yawView) * d,
    )
    yaw = -yawView
    pitch = Math.atan2(actors[selected].height - camera.position.y, d)
    camera.setTarget(target.set(p.x, actors[selected].height, p.z))
  }
  function preset(index: number) {
    stop()
    lift = vy = 0
    eye = 1.7
    selected = index === 1 ? 1 : 0
    viewIndex = selected ? 3 : 0
    follow = index !== 2 && !document.pointerLockElement
    title.textContent = actors[index]?.name ?? 'Proving ground'
    refresh()
    if (index !== 2) {
      inspect()
      return
    }
    yaw = 0
    const distance = 9.45 * Math.max(1, 1.72 / (canvas.width / canvas.height))
    camera.position.set(-0.5, 1.7, distance)
    pitch = Math.atan2(-0.06, distance)
  }
  selectors.forEach((b, i) => {
    b.onclick = () => {
      preset(i)
      b.blur()
    }
  })
  function action(i: number) {
    if (i < 3) {
      subjects[selected].setMode(i)
      modes[selected] = i
      refresh()
    } else if (i === 3) viewIndex = (viewIndex + 1) % angles.length
    if (!document.pointerLockElement) {
      follow = true
      title.textContent = actors[selected].name
      stop()
    }
  }
  buttons.forEach((b, i) => {
    b.onclick = () => {
      action(i)
      b.blur()
    }
  })
  preset(2)
  window.onkeydown = (e) => {
    if (
      [
        'KeyW',
        'KeyS',
        'KeyA',
        'KeyD',
        'Space',
        'KeyC',
        'ArrowLeft',
        'ArrowRight',
        'ArrowUp',
        'ArrowDown',
      ].includes(e.code)
    )
      follow = false
    if (e.code === 'Space') e.preventDefault()
    keys.add(e.code)
    if (e.repeat) return
    if (['Digit1', 'Digit2', 'Digit3'].includes(e.code)) preset(Number(e.code.slice(-1)) - 1)
    if (e.code === 'Space' && lift === 0 && eye > 1.55) vy = 5.1
    const mode = ['Digit4', 'Digit5', 'Digit6', 'KeyV'].indexOf(e.code)
    if (mode >= 0) action(mode)
    if (e.code === 'KeyG') gust()
    if (e.code === 'KeyH') hud.hidden = !hud.hidden
    if (e.code === 'KeyF') toggleFullscreen()
  }
  window.onkeyup = (e) => keys.delete(e.code)
  window.onblur = stop
  document.onpointerlockchange = () => {
    document.body.classList.toggle('playing', document.pointerLockElement === canvas)
    if (!document.pointerLockElement) stop()
  }
  canvas.onclick = async () => {
    if (!document.pointerLockElement) {
      try {
        await canvas.requestPointerLock()
      } catch {
        element('strong').textContent = 'Drag to look'
      }
    }
  }
  canvas.onpointerdown = (e) => {
    follow = false
    if (!document.pointerLockElement) canvas.setPointerCapture(e.pointerId)
  }
  document.onmousemove = (e) => {
    if (document.pointerLockElement !== canvas && !(e.buttons & 1)) return
    if (isLookSpike(e)) return
    yaw += e.movementX * radiansPerPixel
    pitch -= e.movementY * radiansPerPixel
  }
  const axis = (a: string, b: string) => Number(keys.has(a)) - Number(keys.has(b))
  return (dt: number) => {
    obstacles[0][0] = razor.root.position.x
    obstacles[0][1] = razor.root.position.z
    const c = Math.cos(mass.heading),
      s = Math.sin(mass.heading)
    local.forEach(([x, z], i) => {
      obstacles[i + 1][0] = mass.root.position.x + c * x + s * z
      obstacles[i + 1][1] = mass.root.position.z + c * z - s * x
    })
    if (follow) {
      camera.fov = 0.81
      inspect()
      return selected
    }
    yaw += axis('ArrowRight', 'ArrowLeft') * dt * 1.9
    pitch = Math.max(-1.43, Math.min(1.43, pitch + axis('ArrowUp', 'ArrowDown') * dt * 1.4))
    const forward = axis('KeyW', 'KeyS'),
      side = axis('KeyD', 'KeyA')
    const crouch = keys.has('KeyC') || keys.has('ControlLeft')
    const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight')
    const speed = (crouch ? 1.95 : sprint ? 7.5 : 4.15) / Math.max(1, Math.hypot(side, forward))
    const p = camera.position
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw)
    const factor = 1 - Math.exp(-dt * (lift > 0 ? 5 : 21))
    vx += ((sin * forward + cos * side) * speed - vx) * factor
    vz += ((sin * side - cos * forward) * speed - vz) * factor
    p.x += dt * vx
    p.z += dt * vz
    slide(p)
    eye += ((crouch ? 1.04 : 1.7) - eye) * (1 - Math.exp(-dt * 17))
    lift = Math.max(0, lift + vy * dt - 9 * dt * dt)
    vy = lift > 0 ? vy - 18 * dt : 0
    p.y = eye + lift
    const fov = document.pointerLockElement === canvas ? 1.13 : 0.81
    camera.fov += (fov - camera.fov) * (1 - Math.exp(-dt * 14))
    p.x = Math.min(29, Math.max(-22, p.x))
    p.z = Math.min(29, Math.max(-22, p.z))
    camera.setTarget(target.set(p.x + sin, p.y + Math.tan(pitch), p.z - cos))
    return -1
  }
}
async function loadModel(i: number) {
  const source = window.assets[i]
  if (source.length < 256 && source.split('?')[0].endsWith('.glb')) {
    const response = await fetch(source)
    if (!response.ok) throw new Error(`Unable to load ${actors[i].name}`)
    return new Uint8Array(await response.arrayBuffer())
  }
  const data = atob(source)
  const bytes = new Uint8Array(data.length)
  for (let k = 0; k < data.length; k++) bytes[k] = data.charCodeAt(k)
  return bytes
}
async function start() {
  const engine = new Engine(canvas, true)
  window.onresize = () => engine.resize()
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const camera = new FreeCamera('Player', new V(0, 1.7, 8.6), scene)
  camera.minZ = 0.035
  camera.maxZ = 85
  camera.fov = 0.81
  const shadows = stage(scene)
  const models = await Promise.all(
    actors.map(async ({ x, z, radius }, i) => {
      const bytes = await loadModel(i)
      const result = await ImportMeshAsync(bytes, scene, { pluginExtension: '.glb' })
      result.meshes[0].position.set(x, 0, z)
      const meshes = result.meshes.filter((m) => m.getTotalVertices())
      for (const mesh of meshes) {
        const mat = mesh.material as PBRMaterial
        mat.maxSimultaneousLights = 8
        if (i === 1) {
          mat.albedoColor.set(0.82, 0.92, 1.05)
          mat.metallic = 0.98
          mat.metallicF0Factor = 0.42
          mat.backFaceCulling = false
        } else if (mesh.name === 'Mane') mat.metallicF0Factor = 0.24
        else {
          mat.metallic = 0.79
          mat.metallicF0Factor = 0.36
          mat.albedoColor.set(1.02, 1.4, 1.39)
        }
        mesh.receiveShadows = true
        shadows.addShadowCaster(mesh)
      }
      const lighting = marker(scene, x, z, radius, i === 1, meshes)
      return { meshes, lighting, root: result.meshes[0], rig: result.skeletons[0] }
    }),
  )
  window.assets = []
  const sim = makeDynamics(models[1].meshes)
  const razor = animateRazor(models[0].root, models[0].rig, models[0].meshes)
  const mass = animateMass(models[1].root, models[1].rig)
  const update = controls(
    camera,
    () => {
      sim.gust()
      razor.gust()
    },
    razor,
    mass,
  )
  update(0)
  scene.render()
  await scene.whenReadyAsync()
  scene.render()
  loading.hidden = true
  engine.runRenderLoop(() => {
    const dt = Math.min(0.067, engine.getDeltaTime() / 1000)
    razor.step(dt)
    models[0].lighting?.(razor.root.position, razor.heading)
    mass.step(dt)
    models[1].lighting?.(mass.root.position, mass.heading)
    const inspecting = update(dt)
    models[0].root.setEnabled(inspecting !== 1)
    models[1].root.setEnabled(inspecting !== 0)
    if (inspecting !== 0) sim.step(dt, mass.speed, mass.impact)
    scene.render()
  })
}
start().catch((e) => {
  loading.textContent = `Showcase failed to load. ${e.message}`
  console.error(e)
})
