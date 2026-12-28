import {
  type AbstractMesh,
  Color3,
  Color4,
  DirectionalLight,
  DynamicTexture,
  HemisphericLight,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  PointLight,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  Texture,
  Vector3 as V,
} from '@babylonjs/core'

function deck(scene: Scene) {
  const floor = MeshBuilder.CreateGround('Steel', { width: 96, height: 96 }, scene)
  const mat = new PBRMaterial('Blackened steel', scene)
  const texture = new DynamicTexture('Plates', 1024, scene, true)
  const ctx = texture.getContext() as CanvasRenderingContext2D
  let seed = 233
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  ctx.fillStyle = '#414046'
  ctx.fillRect(0, 0, 1024, 1024)
  for (let i = 0; i < 120000; i++) {
    const x = random() * 1024,
      y = random() * 1024
    ctx.fillStyle = random() > 0.5 ? '#15141940' : '#887d7733'
    ctx.fillRect(x, y, 1 + random() ** 6 * 24, random() * 2)
  }
  for (let x = 0; x < 1024; x += 512)
    for (let y = 0; y < 1024; y += 512) {
      ctx.strokeStyle = '#686364'
      ctx.lineWidth = 2
      ctx.strokeRect(x + 4, y + 4, 504, 504)
      ctx.strokeStyle = '#1d1c20'
      ctx.lineWidth = 5
      ctx.strokeRect(x, y, 512, 512)
      for (const i of [19, 493])
        for (const j of [19, 493]) {
          ctx.beginPath()
          ctx.arc(x + i, y + j, 5, 0, Math.PI * 2)
          ctx.fillStyle = '#17171c'
          ctx.fill()
        }
    }
  texture.update()
  texture.wrapU = texture.wrapV = Texture.WRAP_ADDRESSMODE
  texture.uScale = texture.vScale = 24
  mat.albedoTexture = texture
  mat.albedoColor.set(0.42, 0.46, 0.51)
  mat.roughness = 0.82
  mat.metallic = 0.26
  mat.maxSimultaneousLights = 8
  floor.material = mat
  floor.receiveShadows = true
}
export function stage(scene: Scene) {
  scene.clearColor = new Color4(0.035, 0.035, 0.05, 1)
  scene.fogMode = Scene.FOGMODE_LINEAR
  scene.fogStart = 11
  scene.fogEnd = 34
  scene.fogColor = new Color3(0.095, 0.093, 0.125)
  scene.imageProcessingConfiguration.exposure = 1.17
  scene.imageProcessingConfiguration.contrast = 1.1
  const dome = MeshBuilder.CreateSphere(
    'Haze',
    { diameter: 80, sideOrientation: Mesh.BACKSIDE },
    scene,
  )
  const haze = new StandardMaterial('Horizon', scene)
  const sky = new DynamicTexture('Dusk', { width: 16, height: 512 }, scene, false)
  const ctx = sky.getContext()
  const g = ctx.createLinearGradient(0, 0, 0, 512)
  for (const [stop, color] of [
    [0, '#050508'],
    [0.38, '#0a0c13'],
    [0.46, '#222635'],
    [0.49, '#312933'],
    [0.5, '#181820'],
    [1, '#181820'],
  ] as const)
    g.addColorStop(stop, color)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 16, 512)
  sky.update()
  haze.disableLighting = true
  haze.emissiveTexture = sky
  dome.material = haze
  dome.infiniteDistance = true
  dome.applyFog = false
  deck(scene)
  const fill = new HemisphericLight('Fill', V.Up(), scene)
  fill.intensity = 0.6
  fill.groundColor.set(0.28, 0.2, 0.19)
  function lamp(name: string, position: V, color: string, intensity: number) {
    const light = new DirectionalLight(name, position.negate().normalize(), scene)
    light.position = position
    light.diffuse = Color3.FromHexString(color)
    light.specular = light.diffuse.scale(0.32)
    light.intensity = intensity
    return light
  }
  const key = lamp('Key', new V(-6, 11, 8), '#fff2e4', 3.3)
  lamp('Rim', new V(6, 5, -7), '#65b4ff', 4.4)
  lamp('Furnace', new V(-8, 2, -5), '#ff4517', 3.7)
  lamp('Bounce', new V(6, 3, 7), '#b2ceff', 1.25)
  key.shadowMinZ = 0.1
  key.shadowMaxZ = 37
  key.shadowFrustumSize = 31
  const shadows = new ShadowGenerator(2048, key)
  shadows.usePercentageCloserFiltering = true
  shadows.normalBias = 0.004
  shadows.bias = 0.00025
  shadows.darkness = 0.09
  return shadows
}

export function marker(
  scene: Scene,
  x: number,
  z: number,
  radius: number,
  hot: boolean,
  meshes: AbstractMesh[],
  root: AbstractMesh,
) {
  if (hot) {
    const shade = new DynamicTexture('Contact', 512, scene, true)
    const ctx = shade.getContext() as CanvasRenderingContext2D
    const scale = 256 / radius
    const pos = new V()
    ctx.fillStyle = 'rgba(0,0,0,.09)'
    for (const mesh of meshes) {
      const world = mesh.computeWorldMatrix(true)
      const data = mesh.getVerticesData('position')
      if (!data) continue
      for (let i = 0; i < data.length; i += 9) {
        V.TransformCoordinatesFromFloatsToRef(data[i], data[i + 1], data[i + 2], world, pos)
        if (pos.y > 0.25) continue
        ctx.beginPath()
        ctx.arc(256 + (pos.x - x) * scale, 256 - (pos.z - z) * scale, 0.092 * scale, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.filter = 'blur(4px)'
    ctx.drawImage(ctx.canvas, 0, 0)
    shade.hasAlpha = true
    shade.update()
    const patch = MeshBuilder.CreateGround(
      'Contact',
      { width: radius * 2, height: radius * 2 },
      scene,
    )
    patch.position.set(x, 0.003, z)
    const shadow = new StandardMaterial('Contact', scene)
    shadow.disableLighting = true
    shadow.opacityTexture = shade
    shadow.alpha = 0.55
    patch.material = shadow
    patch.setParent(root)
  }
  const color = hot ? '#ff5119' : '#77caff'
  const ink = new StandardMaterial('Inlay', scene)
  ink.disableLighting = true
  ink.emissiveColor = Color3.FromHexString(color).scale(0.76)
  for (let i = 0; i < 8; i++) {
    const path = Array.from({ length: 41 }, (_, j) => {
      const a = ((i + j / 43) * Math.PI) / 4
      return new V(x + radius * Math.cos(a), 0.002, z + radius * Math.sin(a))
    })
    MeshBuilder.CreateTube('Inlay', { path, radius: 0.009, tessellation: 5 }, scene).material = ink
  }
  const lamp = new PointLight('Backlight', new V(x, 1.3, z - radius * 0.66), scene)
  lamp.diffuse = Color3.FromHexString(color)
  lamp.intensity = hot ? 19 : 8
  lamp.range = radius * 2.7
  lamp.radius = 0.55
  if (!hot) {
    const front = new PointLight('Razor key', new V(x + 1.4, 2.4, z + 1.7), scene)
    front.diffuse.set(1, 0.83, 0.68)
    front.intensity = 6
    front.range = 4
    front.radius = 0.35
    const contacts = ['FootL', 'FootR'].map((name) => {
      const foot = meshes[0].skeleton?.bones.find((b) => b.name === name)?.getTransformNode()
      if (!foot) throw new Error('Missing ankle')
      const rest = foot.computeWorldMatrix(true).getTranslation().y
      const patch = MeshBuilder.CreateGround('Footprint', { width: 0.74, height: 0.82 }, scene)
      const texture = new DynamicTexture('Penumbra', 128, scene, true)
      const ctx = texture.getContext()
      const g = ctx.createRadialGradient(64, 64, 12, 64, 64, 64)
      g.addColorStop(0, '#000')
      g.addColorStop(1, '#0000')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, 128, 128)
      texture.hasAlpha = true
      texture.update()
      const shadow = new StandardMaterial('Ground contact', scene)
      shadow.disableLighting = true
      shadow.opacityTexture = texture
      patch.material = shadow
      return { foot, rest, shadow, patch }
    })
    return (position: V, yaw: number) => {
      const sin = Math.sin(yaw),
        cos = Math.cos(yaw)
      lamp.position.set(position.x - sin, 1.3, position.z - cos)
      front.position.set(
        position.x + 1.4 * cos + 1.7 * sin,
        2.4,
        position.z + 1.7 * cos - 1.4 * sin,
      )
      for (const { foot, rest, shadow, patch } of contacts) {
        const p = foot.computeWorldMatrix(true).getTranslation()
        patch.position.set(p.x, 0.004, p.z)
        shadow.alpha = 0.62 * Math.max(0, Math.min(1, 1 - (p.y - rest) * 3.2))
      }
    }
  }
}
