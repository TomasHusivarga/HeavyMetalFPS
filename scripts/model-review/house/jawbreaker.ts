import {
  type FreeCamera,
  ImportMeshAsync,
  Mesh,
  MeshBuilder,
  type Scene,
  type StandardMaterial,
  TransformNode,
  Vector3 as V,
} from '@babylonjs/core'
import type { Finish } from './armory'
import type { Bracer } from './roadie'
import { type Game, jawCycle, jawReload } from './rules'
import { workshop } from './steel'

function ease(a: number, b: number, t: number) {
  const f = Math.min(1, Math.max(0, (t - a) / (b - a)))
  return f * f * (3 - 2 * f)
}
function finish(scene: Scene, meshes: TransformNode[], coat: Finish) {
  const { mat } = workshop(scene)
  const colors: Record<string, string> = {
    iron: '#433d40',
    edge: '#918980',
    chrome: '#867f79',
    dark: '#1f1921',
    leather: '#342933',
    red: '#7d1918',
    fire: '#ff3007',
    brass: '#e19a40',
    hide: '#42393b',
  }
  const finishes = new Map<string, StandardMaterial>()
  for (const [id, color] of Object.entries(colors)) {
    const f = mat(`Jaw ${id}`, color, id === 'fire' ? 2 : 0)
    if (id !== 'fire' && id !== 'dark')
      coat(f, ['iron', 'edge', 'chrome', 'brass', 'hide'].includes(id))
    finishes.set(id, f)
  }
  for (const m of meshes) {
    if (!(m instanceof Mesh) || !m.material) continue
    m.material = finishes.get(m.material.name) ?? m.material
    m.renderingGroupId = 2
    m.isPickable = false
  }
  return finishes.get('fire')
}
function smokeTrail(scene: Scene, parent: Mesh) {
  const { paint, mat } = workshop(scene)
  const mist = mat('powder', '#a58b7e', 0.7)
  mist.disableDepthWrite = true
  mist.opacityTexture = paint('mist', 128, 128, (c) => {
    for (let i = 0; i < 80; i++) {
      const x = 42 + Math.random() * 44,
        y = 42 + Math.random() * 44
      const gradient = c.createRadialGradient(x, y, 0, x, y, 10 + Math.random() * 30)
      gradient.addColorStop(0, '#ffffff28')
      gradient.addColorStop(1, '#ffffff00')
      c.fillStyle = gradient
      c.fillRect(0, 0, 128, 128)
    }
  })
  const puffs = Array.from({ length: 4 }, () => {
    const puff = MeshBuilder.CreatePlane(
      'mist',
      { size: 0.15, sideOrientation: Mesh.DOUBLESIDE },
      scene,
    )
    puff.renderingGroupId = 2
    puff.material = mist
    puff.parent = parent
    return puff
  })
  return (age: number) => {
    mist.alpha = 0.22 * (1 - ease(0.06, 0.31, age))
    puffs.forEach((p, i) => {
      const t = Math.max(0, age - 0.025 * i)
      p.isVisible = t > 0 && age < 0.31
      p.position.set(t * 0.17 * Math.cos(i * 2), 0.126 + t * 0.43, -0.43 - t * 0.2)
      p.rotation.z = i * 3 + t * 4
      p.scaling.setAll(0.18 + t * 5)
    })
  }
}
function flash(scene: Scene, parent: Mesh) {
  const { mat } = workshop(scene)
  const center = mat('blast', '#ffdc90', 2),
    tip = mat('tongue', '#ff6207', 1.8)
  const root = new Mesh('blast', scene)
  root.parent = parent
  root.position.set(0, 0.126, -0.42)
  for (let i = 0; i < 13; i++) {
    const p = MeshBuilder.CreateCylinder(
      'flare',
      { diameterTop: 0, diameterBottom: 0.03, height: 0.065, tessellation: 6 },
      scene,
    )
    p.parent = root
    p.material = i % 3 ? tip : center
    p.renderingGroupId = 2
    const a = i * 2.4
    p.position.set(0.03 * Math.sin(a), 0.03 * Math.cos(a), -0.043)
    p.scaling.set(0.37, i % 3 ? 1.4 + Math.sin(i) * 0.85 : 1.55, 1.3)
    p.rotation.z = -a
    p.rotation.x = -0.52
  }
  return root
}
export function recoil(g: Game) {
  if (g.weapon === 'shotgun') return 0.89 * g.kick ** 2
  const t = 0.31 - g.kick
  return (0.017 + 0.012 * (1 - g.aim)) * (0.5 + 0.5 * ease(0, 0.04, t)) * (1 - ease(0.04, 0.25, t))
}
export async function jawbreaker(
  scene: Scene,
  camera: FreeCamera,
  data: string,
  coat: Finish,
  right: Bracer,
  left: Bracer,
) {
  const model = await ImportMeshAsync(
    Uint8Array.from(atob(data), (c) => c.charCodeAt(0)),
    scene,
    { pluginExtension: '.glb' },
  )
  const root = model.meshes[0] as Mesh
  root.parent = camera
  root.rotationQuaternion = null
  const node = (name: string) => {
    const part = model.transformNodes.find((t) => t.name === name)
    if (!part) throw new Error(`Missing Jawbreaker part ${name}`)
    part.rotationQuaternion = null
    return part
  }
  const drum = node('Drum'),
    hinge = node('Yoke'),
    hammer = node('Hammer'),
    loader = node('Loader')
  const rounds = Array.from({ length: 6 }, (_, i) => node(`Round${i}`))
  const guide = new TransformNode('loader path', scene)
  guide.parent = hinge
  guide.position.copyFrom(drum.position)
  loader.parent = guide
  const cartridges = model.meshes.find((m) => m.name === 'Loader_brass')
  const cuff = right(node('Grasp'), new V(0.058, -0.032, 0.062), new V(0.067, -0.073, 0.276), 0.498)
  left(loader, new V(-0.068, -0.033, 0.089), new V(-0.168, -0.15, 0.15), 0.41)
  const eyes = finish(scene, model.meshes, coat)
  const spark = flash(scene, root)
  const smoke = smokeTrail(scene, root)
  const original = rounds.map((r) => r.position.clone())
  root.scaling.setAll(0.88)
  for (const m of model.meshes) m.renderingGroupId = 2
  return (g: Game, preview = false) => {
    root.setEnabled(g.weapon === 'jaw' && !preview)
    if (g.weapon !== 'jaw' || preview) return
    const age = 0.31 - g.kick
    const t = g.reload ? jawReload - g.reload : 0
    if (cartridges) cartridges.isVisible = t < 1.16
    const aim = ease(0, 1, g.aim)
    const lift = ease(0, 0.24, t) - ease(1.19, jawReload, t)
    const open = ease(0.17, 0.39, t) - ease(1.28, 1.41, t)
    const turn = ease(0.02, 0.17, age)
    const kick =
      (0.13 + 0.87 * ease(0, 0.068, age)) * (1 - ease(0.093, 0.3, age)) * (1 - 0.38 * aim)
    const settle =
      g.shots && !g.draw && !g.bash && g.cool > 0
        ? Math.sin(Math.PI * ease(0.29, jawCycle, jawCycle - g.cool))
        : 0
    const down = ease(0.94, 1.52, -g.pitch) * (1 - aim) * (1 - lift)
    const walk = (1 - aim) * (1 - lift)
    const lower = ease(0, 0.26, g.draw)
    const bash = Math.sin((Math.PI * g.bash) / 0.44)
    const landing = Math.sin((g.motion.landing * Math.PI) / 0.25)
    const rush = Math.sin((g.motion.dash * Math.PI) / 0.2)
    cuff.position.z = 0.062 - 0.017 * kick + 0.006 * landing
    root.position.set(
      (0.214 + 0.147 * down) * (1 - aim) -
        0.048 * lift -
        0.04 * kick +
        0.009 * walk * Math.sin(g.pace * 1.85),
      -0.156 +
        0.036 * (1 - aim) * (1 - lift) +
        0.023 * down -
        0.017 * landing -
        0.036 * rush -
        0.016 * g.motion.sprint * walk +
        0.002 * aim +
        0.026 * lift +
        0.015 * kick -
        0.25 * lower +
        0.004 * walk * Math.cos(g.pace * 3.7) +
        0.002 * Math.sin(g.time * 3),
      -0.528 + 0.164 * aim + 0.026 * kick - 0.11 * lift - 0.15 * bash,
    )
    root.rotation.set(
      0.011 * (1 - aim) + 0.73 * kick - 0.047 * settle + 0.48 * lift - 0.55 * lower,
      (0.222 - 0.084 * down) * (1 - aim) + 0.28 * lift + 0.065 * kick + 0.6 * bash,
      (-0.124 - 0.175 * rush) * (1 - aim) - 0.115 * kick + 0.19 * lift - 0.12 * open,
    )
    hinge.rotation.z = 1.28 * open
    hinge.position.x = -0.043 * open
    drum.rotation.z =
      -hinge.rotation.z + ((g.shots - (1 - turn) * (g.shots > 0 ? 1 : 0)) * Math.PI) / 3
    hammer.rotation.x = 0.52 * (ease(0.015, 0.09, age) - ease(0.13, 0.25, age))
    loader.setEnabled(t > 0.47 && t < 1.38)
    const reach = 1 - ease(0.51, 1.1, t) + ease(1.135, 1.34, t)
    guide.rotation.z = -hinge.rotation.z
    loader.position.set(
      -reach * 0.37,
      -0.23 * reach,
      0.062 + 0.087 * reach + 0.046 * Math.sin(Math.PI * reach),
    )
    rounds.forEach((round, i) => {
      const toss = Math.max(0, Math.min(0.24, t - 0.41 - i * 0.007))
      const ejecting = t > 0.41 && t < 0.71
      round.setEnabled(t < 0.41 || ejecting || (t >= 1.16 && i < g.loaded))
      round.position.copyFrom(original[i])
      round.rotation.x = 0
      if (ejecting) {
        const angle = -(drum.rotation.z + hinge.rotation.z)
        const x = -toss * (0.65 + i * 0.17),
          y = toss * (0.46 + i * 0.05) - 7 * toss * toss
        round.position.x += x * Math.cos(angle) - y * Math.sin(angle)
        round.position.y += x * Math.sin(angle) + y * Math.cos(angle)
        round.position.z += toss * 0.81
        round.rotation.x = toss * (8 + i)
      }
    })
    smoke(age)
    spark.setEnabled(age < 0.052)
    spark.scaling.setAll(1.38 - 1.2 * ease(0.02, 0.071, age))
    spark.rotation.z = g.shots * 4 + age * 38
    if (eyes) eyes.emissiveColor.set(1 + 0.85 * kick, 0.024 + 0.26 * kick, 0.002)
  }
}
