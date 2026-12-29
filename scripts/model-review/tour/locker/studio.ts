import {
  type AbstractMesh,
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
  Scene,
  StandardMaterial,
  Vector3 as V,
} from '@babylonjs/core'
import '@babylonjs/loaders/glTF/2.0/index.js'
import '@babylonjs/loaders/glTF/glTFFileLoader.js'

export const angles = { front: 0, right: Math.PI / 2, back: Math.PI, left: -Math.PI / 2 }

function bounds(meshes: AbstractMesh[]) {
  const min = new V(Infinity, Infinity, Infinity)
  const max = new V(-Infinity, -Infinity, -Infinity)
  for (const mesh of meshes) {
    if (!mesh.isVisible || !mesh.isEnabled() || !mesh.getTotalVertices()) continue
    mesh.computeWorldMatrix(true)
    const box = mesh.getBoundingInfo().boundingBox
    min.minimizeInPlace(box.minimumWorld)
    max.maximizeInPlace(box.maximumWorld)
  }
  const size = max.subtract(min)
  const span = size.length()
  if (!Number.isFinite(span) || span <= 0) throw new Error('Empty model')
  return { size, span, center: V.Center(min, max) }
}

export function framing(size: V, yaw: number, pitch: number, aspect: number, zoom: number) {
  const c = Math.cos(yaw)
  const s = Math.sin(yaw)
  const up = Math.sin(pitch)
  const level = Math.cos(pitch)
  const width = Math.abs(c) * size.x + Math.abs(s) * size.z
  const depth = Math.abs(s) * size.x + Math.abs(c) * size.z
  const height = level * size.y + Math.abs(up) * depth
  const half = (Math.max(height, width / aspect, size.length() * 0.05) * 0.54) / zoom
  return { c, s, up, level, half }
}

function contact(scene: Scene, center: V, size: V) {
  const ground = MeshBuilder.CreateGround(
    'Contact',
    {
      width: size.x * 1.5,
      height: Math.max(size.x, size.z) * 1.3,
    },
    scene,
  )
  ground.position.set(center.x, center.y - size.y / 2, center.z)
  const material = new StandardMaterial('Shade', scene)
  material.disableLighting = true
  material.disableDepthWrite = true
  material.diffuseColor = Color3.Black()
  const texture = new DynamicTexture('Falloff', 128, scene, false)
  const ctx = texture.getContext()
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  gradient.addColorStop(0, '#ffffffec')
  gradient.addColorStop(0.52, '#ffffff74')
  gradient.addColorStop(1, '#ffffff00')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 128, 128)
  texture.update()
  material.opacityTexture = texture
  ground.material = material
}

function lighting(scene: Scene, coated: boolean) {
  const sky = new HemisphericLight('House', V.Up(), scene)
  sky.intensity = 1.12
  sky.groundColor.set(0.42, 0.32, 0.28)
  const key = new DirectionalLight('Spot', V.Down(), scene)
  key.diffuse.set(1, 0.84, 0.67)
  key.intensity = 3.8
  const rim = new DirectionalLight('Rim', V.Down(), scene)
  rim.diffuse.set(0.49, 0.73, 1)
  rim.intensity = 5.5
  const fill = new DirectionalLight('Footlight', V.Up(), scene)
  fill.diffuse.set(1, 0.39, 0.16)
  fill.intensity = 1.6
  if (coated) {
    key.intensity = 1.15
    rim.intensity = 1.6
    fill.intensity = 0.6
  }
  return { key, rim, fill }
}

function ready(scene: Scene) {
  return new Promise<void>((resolve, reject) => {
    scene.onReadyTimeoutObservable.addOnce(() => reject(new Error('Studio timed out')))
    const close = scene.onDisposeObservable.addOnce(() => resolve())
    scene.executeWhenReady(() => {
      close.remove()
      resolve()
    })
  })
}

export function studio(canvas: HTMLCanvasElement) {
  const engine = new Engine(canvas, true, {
    alpha: true,
    audioEngine: false,
    loseContextOnDispose: true,
  })
  let active: Scene | undefined
  let yaw = 0
  let pitch = 0
  let zoom = 1
  let draw = () => {}
  const observer = new ResizeObserver(() => {
    engine.resize()
    draw()
  })
  observer.observe(canvas)

  function reset(angle: number) {
    yaw = angle
    pitch = 0.095
    zoom = 1
    draw()
  }

  async function load(
    url: string,
    gun: boolean,
    prepare?: (scene: Scene, meshes: AbstractMesh[]) => Promise<void>,
  ) {
    draw = () => {}
    active?.dispose()
    const scene = new Scene(engine)
    active = scene
    scene.useRightHandedSystem = true
    scene.clearColor = new Color4(0, 0, 0, 0)
    scene.skipPointerMovePicking = true
    scene.animationsEnabled = false
    const camera = new FreeCamera('Inspection', new V(0, 0, 10), scene)
    camera.mode = Camera.ORTHOGRAPHIC_CAMERA
    reset(gun ? angles.right - 0.14 : 0.28)
    engine.resize()
    try {
      // Replacement finishes do not need an environment lookup that can outlive the preview.
      const asset = await ImportMeshAsync(url, scene, {
        pluginExtension: '.glb',
        pluginOptions: { gltf: { skipMaterials: !!prepare } },
      })
      if (active !== scene) return false
      for (const group of asset.animationGroups) group.stop()
      if (prepare) await prepare(scene, asset.meshes)
      if (active !== scene) return false
      const { size, span, center } = bounds(asset.meshes)
      camera.minZ = span * 0.01
      camera.maxZ = span * 5
      if (!gun) contact(scene, center, size)
      const { key, rim, fill } = lighting(scene, !!prepare)
      scene.activeCamera = camera
      draw = () => {
        const aspect = engine.getRenderWidth() / engine.getRenderHeight()
        const { c, s, up, level, half } = framing(size, yaw, pitch, aspect, zoom)
        camera.orthoTop = half
        camera.orthoBottom = -half
        camera.orthoRight = half * aspect
        camera.orthoLeft = -half * aspect
        camera.position
          .set(s * level, up, c * level)
          .scaleInPlace(span * 2)
          .addInPlace(center)
        camera.setTarget(center)
        key.direction.set(c * 0.7 - s, -0.85, -s * 0.7 - c).normalize()
        rim.direction.set(s - c * 0.8, -0.42, c + s * 0.8).normalize()
        fill.direction.set(-s - c, 0.4, s - c).normalize()
        scene.render()
      }
      draw()
      await ready(scene)
      if (active !== scene) return false
      draw()
      return true
    } catch (error) {
      if (active !== scene) return false
      draw = () => {}
      active = undefined
      scene.dispose()
      throw error
    }
  }

  let x = 0
  let y = 0
  canvas.onpointerdown = (event) => {
    if (!event.isPrimary || event.button !== 0) return
    canvas.setPointerCapture(event.pointerId)
    x = event.clientX
    y = event.clientY
  }
  canvas.onpointermove = (event) => {
    if (!canvas.hasPointerCapture(event.pointerId) || !event.isPrimary) return
    viewer.orbit(event.clientX - x, event.clientY - y)
    x = event.clientX
    y = event.clientY
  }
  canvas.onwheel = (event) => {
    event.preventDefault()
    viewer.magnify(Math.exp(-Math.sign(event.deltaY) * 0.09))
  }
  const viewer = {
    async redraw() {
      const scene = active
      if (!scene) return
      draw()
      if (scene.isReady()) return
      await ready(scene)
      if (scene === active) draw()
    },
    load,
    reset,
    orbit(dx: number, dy: number) {
      yaw -= dx * 0.009
      pitch = Math.max(-1.35, Math.min(1.35, pitch + dy * 0.008))
      draw()
    },
    magnify(factor: number) {
      zoom = Math.max(0.6, Math.min(3, zoom * factor))
      draw()
    },
    dispose() {
      observer.disconnect()
      canvas.onpointermove = canvas.onpointerdown = canvas.onwheel = null
      active = undefined
      draw = () => {}
      engine.dispose()
    },
  }
  return viewer
}
