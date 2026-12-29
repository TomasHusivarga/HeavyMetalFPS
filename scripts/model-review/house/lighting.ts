import {
  type AbstractMesh,
  BloomEffect,
  Constants,
  DirectionalLight,
  Effect,
  type Engine,
  type FreeCamera,
  Frustum,
  FxaaPostProcess,
  HemisphericLight,
  PostProcess,
  PostProcessRenderPipeline,
  type Scene,
  ShadowGenerator,
  SpotLight,
  StandardMaterial,
  Texture,
  Vector3 as V,
} from '@babylonjs/core'
import type { Game } from './rules'
import { foundryShader } from './scattering'
import { rgb } from './steel'

export function sunlight(scene: Scene) {
  const sky = new HemisphericLight('house', V.Up(), scene)
  sky.intensity = 0.56
  sky.diffuse = rgb('#bbcdff')
  sky.groundColor = rgb('#893e31')
  const key = new DirectionalLight('sun', new V(0.85, -0.54, 0.38).normalize(), scene)
  key.position = key.direction.scale(-78)
  key.shadowMinZ = 1
  key.shadowMaxZ = 166
  key.shadowFrustumSize = 65
  key.intensity = 1.84
  key.diffuse = rgb('#ffb473')
  const rim = new DirectionalLight('rim', new V(-0.42, -0.34, -1), scene)
  rim.intensity = 0.76
  rim.diffuse = rgb('#91acff')
  const spots = [-1, 1].map((s) => {
    const spot = new SpotLight(
      'stage',
      new V(4 * s, 10.22, -15),
      new V(-s * 0.22, -1, 0.72).normalize(),
      0.79,
      29,
      scene,
    )
    spot.diffuse = rgb('#69daff')
    spot.range = 19
    return spot
  })
  return (g: Game) => {
    for (const l of spots) l.intensity = g.power ? 8.2 : 4.1
  }
}

function localCasters(shadows: ShadowGenerator) {
  const map = shadows.getShadowMap()
  if (!map) return
  const planes = Frustum.GetPlanes(shadows.getTransformMatrix())
  const local: AbstractMesh[] = []
  map.getCustomRenderList = (_, meshes, count) => {
    if (!meshes) return null
    Frustum.GetPlanesToRef(shadows.getTransformMatrix(), planes)
    local.length = 0
    for (let i = 0; i < count; i++) {
      const mesh = meshes[i] as AbstractMesh
      if (!mesh.isEnabled() || !mesh.isVisible) continue
      if (mesh.alwaysSelectAsActiveMesh || mesh.hasThinInstances) {
        local.push(mesh)
        continue
      }
      if (!mesh.isWorldMatrixFrozen) mesh.computeWorldMatrix()
      if (mesh.isInFrustum(planes)) local.push(mesh)
    }
    return local
  }
}

function useSceneDepth(scene: Scene, pass: PostProcess, gl: WebGL2RenderingContext) {
  pass.onSizeChangedObservable.add(() => {
    const target = pass.inputTexture
    if (!target.depthStencilTexture) {
      const stencil = scene.getEngine().isStencilEnable
      const format = stencil
        ? Constants.TEXTUREFORMAT_DEPTH24_STENCIL8
        : Constants.TEXTUREFORMAT_DEPTH24
      target.createDepthStencilTexture(0, false, stencil, pass.samples, format)
      target.resolveMSAADepth = true
    }
  })
  // Keep the world depth for haze and contact shading. Reserve the nearest slices for the suit and gun.
  const foreground = (1 << 1) | (1 << 2)
  for (const group of [1, 2]) scene.setRenderingAutoClearDepthStencil(group, false)
  scene.onBeforeRenderingGroupObservable.add(({ renderingGroupId: id, renderingManager }) => {
    if (renderingManager !== scene.renderingManager) return
    if (id === 1) gl.depthRange(0.08, 0.16)
    if (id === 2) gl.depthRange(0, 0.08)
  }, foreground)
  scene.onAfterRenderingGroupObservable.add(({ renderingManager }) => {
    if (renderingManager === scene.renderingManager) gl.depthRange(0, 1)
  }, foreground)
}

export function atmosphere(scene: Scene, camera: FreeCamera, wide = false) {
  const engine = scene.getEngine()
  const caps = engine.getCaps()
  for (const m of scene.materials)
    if (m instanceof StandardMaterial && !m.disableLighting) m.maxSimultaneousLights = 8
  scene.shadowsEnabled = false
  if ((engine as Engine).webGLVersion < 2 || !caps.textureFloatRender) return () => {}
  let update: ReturnType<typeof effects> | undefined
  return (g: Game, simple = location.hash === '#lite') => {
    if (!simple) update ??= effects(scene, camera, wide)
    update?.(g, simple)
  }
}

function effects(scene: Scene, camera: FreeCamera, wide: boolean) {
  const engine = scene.getEngine()
  const caps = engine.getCaps()
  const sun = scene.getLightByName('sun') as DirectionalLight
  const spots = scene.lights.filter(
    (l): l is SpotLight => l.name === 'Stage' && l instanceof SpotLight,
  )
  const shadows = sunlightShadows(scene, sun, wide)
  const gl = wide && caps.depthTextureExtension && engine.getRenderingCanvas()?.getContext('webgl2')
  const depth = gl
    ? null
    : scene.enableDepthRenderer(camera, false, true, Texture.NEAREST_SAMPLINGMODE, true)
  const shader = wide ? 'hinterland' : 'foundry'
  Effect.ShadersStore[shader + 'FragmentShader'] =
    (wide ? '#define TOUR_GROUNDS\n' : '') + (gl ? '#define WORLD_DEPTH\n' : '') + foundryShader
  const pass = new PostProcess(
    'Foundry',
    shader,
    [
      'eye',
      'rotation',
      'frustum',
      'sunMatrix',
      'power',
      'clock',
      'shafts',
      'weather',
      'spotA',
      'spotB',
      'aim',
      'mistColor',
      'clipRange',
    ],
    ['depthMap', 'sunMap'],
    1,
    camera,
    Texture.BILINEAR_SAMPLINGMODE,
    engine,
  )
  pass.samples = Math.min(wide ? 2 : 4, caps.maxMSAASamples)
  if (gl) useSceneDepth(scene, pass, gl)
  if (wide) {
    const bloom = new BloomEffect(scene, 0.5, 0.24, 42)
    bloom.threshold = 0.8
    const pipeline = new PostProcessRenderPipeline(engine, 'Stage light')
    pipeline.addEffect(bloom)
    const manager = scene.postProcessRenderPipelineManager
    manager.addPipeline(pipeline)
    manager.attachCamerasToRenderPipeline(pipeline.name, camera)
    new FxaaPostProcess('Final antialiasing', 1, camera)
  }
  let clock = 0,
    power = 0
  pass.onApply = (e) => {
    const projection = camera.getProjectionMatrix().m
    if (depth) e.setTexture('depthMap', depth.getDepthMap())
    else {
      e._bindTexture('depthMap', pass.inputTexture.depthStencilTexture)
      e.setFloat2('clipRange', camera.minZ, 1 - camera.minZ / camera.maxZ)
    }
    e.setTexture('sunMap', shadows.getShadowMap())
    e.setMatrix('sunMatrix', shadows.getTransformMatrix())
    e.setMatrix('rotation', camera.getWorldMatrix())
    e.setVector3('eye', camera.position)
    e.setFloat2('frustum', 1 / projection[0], 1 / projection[5])
    e.setFloat('clock', clock)
    e.setFloat('power', power)
    if (wide) {
      e.setColor3('shafts', sun.diffuse)
      e.setColor3('weather', scene.fogColor)
      const [a, b] = spots
      if (a && b) {
        e.setVector3('spotA', a.position)
        e.setVector3('spotB', b.position)
        const p = a.direction,
          q = b.direction
        e.setFloat4('aim', -p.x / p.y, -p.z / p.y, -q.x / q.y, -q.z / q.y)
        const tint = a.diffuse
        const pit = a.angle < Math.PI / 4
        const venue = a.angle > Math.PI / 2
        const energy = a.intensity * (venue ? 0.014 : 0.03158)
        e.setFloat4(
          'mistColor',
          tint.r * (pit ? 0.52 : 1) * energy,
          tint.g * energy,
          tint.b * energy,
          Number(venue),
        )
      }
    }
  }
  return (g: Game, simple: boolean) => {
    if (scene.shadowsEnabled === simple) {
      scene.shadowsEnabled = scene.postProcessesEnabled = !simple
      if (depth) depth.enabled = !simple
    }
    clock = g.time + g.exit
    power = Number(g.power)
  }
}

function sunlightShadows(scene: Scene, sun: DirectionalLight, wide: boolean) {
  const shadows = new ShadowGenerator(2048, sun)
  shadows.usePoissonSampling = true
  shadows.bias = 0.00088
  shadows.normalBias = 0.054
  shadows.setDarkness(wide ? 0.19 : 0.29)
  if (wide) shadows.frustumEdgeFalloff = 0.48
  for (const m of scene.meshes) {
    if (
      m.name === 'spatter' ||
      m.name === 'shard' ||
      m.name === 'Slug dent' ||
      (wide &&
        (m.name.startsWith('Horizon') ||
          m.name.startsWith('Loot') ||
          m.name.startsWith('Signal'))) ||
      m.renderingGroupId ||
      m.infiniteDistance ||
      !m.material ||
      m.material.alpha < 1 ||
      !m.getTotalVertices()
    )
      continue
    m.receiveShadows = true
    if (!['road', 'Deck span', 'lift'].includes(m.material.name)) shadows.addShadowCaster(m, false)
  }
  if (wide) localCasters(shadows)
  return shadows
}
