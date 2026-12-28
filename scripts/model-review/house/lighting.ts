import {
  DirectionalLight,
  Effect,
  type Engine,
  type FreeCamera,
  HemisphericLight,
  PostProcess,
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
  sky.intensity = 0.59
  sky.diffuse = rgb('#bbcdff')
  sky.groundColor = rgb('#893e31')
  const key = new DirectionalLight('sun', new V(0.85, -0.54, 0.38).normalize(), scene)
  key.position = key.direction.scale(-78)
  key.shadowMinZ = 1
  key.shadowMaxZ = 166
  key.shadowFrustumSize = 79
  key.intensity = 2.15
  key.diffuse = rgb('#ffb473')
  const rim = new DirectionalLight('rim', new V(-0.42, -0.34, -1), scene)
  rim.intensity = 0.96
  rim.diffuse = rgb('#91acff')
  const spots = [-1, 1].map((s) => {
    const spot = new SpotLight(
      'stage',
      new V(4 * s, 10.22, -15),
      new V(-s * 0.32, -1, -0.04).normalize(),
      0.89,
      42,
      scene,
    )
    spot.diffuse = rgb('#69daff')
    spot.range = 16
    return spot
  })
  return (g: Game) => {
    for (const l of spots) l.intensity = g.power ? 5.2 : 0.85
  }
}

export function atmosphere(scene: Scene, camera: FreeCamera) {
  const engine = scene.getEngine()
  const caps = engine.getCaps()
  for (const m of scene.materials)
    if (m instanceof StandardMaterial && !m.disableLighting) m.maxSimultaneousLights = 6
  if (location.hash === '#lite' || (engine as Engine).webGLVersion < 2 || !caps.textureFloatRender)
    return () => {}
  const sun = scene.getLightByName('sun') as DirectionalLight
  const shadows = new ShadowGenerator(2048, sun)
  shadows.usePoissonSampling = true
  shadows.bias = 0.00024
  shadows.normalBias = 0.027
  shadows.setDarkness(0.2)
  for (const m of scene.meshes) {
    if (
      m.name === 'spatter' ||
      m.renderingGroupId ||
      m.infiniteDistance ||
      !m.material ||
      m.material.alpha < 1 ||
      !m.getTotalVertices()
    )
      continue
    m.receiveShadows = true
    shadows.addShadowCaster(m, false)
  }
  const depth = scene.enableDepthRenderer(camera, false, true, Texture.NEAREST_SAMPLINGMODE, true)
  Effect.ShadersStore.foundryFragmentShader = foundryShader
  const pass = new PostProcess(
    'Foundry',
    'foundry',
    ['eye', 'rotation', 'frustum', 'sunMatrix', 'power', 'clock'],
    ['depthMap', 'sunMap'],
    1,
    camera,
    Texture.BILINEAR_SAMPLINGMODE,
    engine,
  )
  pass.samples = Math.min(4, caps.maxMSAASamples)
  let clock = 0,
    power = 0
  pass.onApply = (e) => {
    const projection = camera.getProjectionMatrix().m
    e.setTexture('depthMap', depth.getDepthMap())
    e.setTexture('sunMap', shadows.getShadowMap())
    e.setMatrix('sunMatrix', shadows.getTransformMatrix())
    e.setMatrix('rotation', camera.getWorldMatrix())
    e.setVector3('eye', camera.position)
    e.setFloat2('frustum', 1 / projection[0], 1 / projection[5])
    e.setFloat('clock', clock)
    e.setFloat('power', power)
  }
  return (g: Game) => {
    clock = g.time + g.exit
    power = Number(g.power)
  }
}
