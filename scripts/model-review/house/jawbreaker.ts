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
import { type FinishId, finishes, finishParts } from '../survival/finishes'
import type { Finish } from './armory'
import { binary } from './assets'
import { muzzleBlast } from './muzzle'
import type { Bracer } from './roadie'
import { weight } from './roadie-motion'
import { type Game, jawCycle, jawReload } from './rules'
import { rgb, workshop } from './steel'

function ease(a: number, b: number, t: number) {
  const f = Math.min(1, Math.max(0, (t - a) / (b - a)))
  return f * f * (3 - 2 * f)
}
export function finish(scene: Scene, meshes: TransformNode[], coat: Finish) {
  const { mat } = workshop(scene)
  const colors: Record<string, string> = {
    ...finishes.stock.colors,
    dark: '#1f1921',
    leather: '#342933',
    red: '#7d1918',
    fire: '#ff3007',
    brass: '#e19a40',
    hide: '#42393b',
  }
  const materials = new Map<string, StandardMaterial>()
  for (const [id, color] of Object.entries(colors)) {
    const f = mat(`Jaw ${id}`, color, id === 'fire' ? 2 : 0)
    if (id !== 'fire' && id !== 'dark')
      coat(f, ['iron', 'edge', 'chrome', 'brass', 'hide'].includes(id))
    materials.set(id, f)
  }
  // The gloves, teeth and cartridges share metal slots with the gun in the GLB.
  const metal = (id: keyof typeof finishes.stock.colors) =>
    coat(mat(`Jaw metal ${id}`, finishes.stock.colors[id]), true)
  const gun = { iron: metal('iron'), edge: metal('edge'), chrome: metal('chrome') }
  for (const m of meshes) {
    if (!(m instanceof Mesh) || !m.material) continue
    const part = finishParts[m.name]
    m.material = part ? gun[part] : (materials.get(m.material.name) ?? m.material)
    m.renderingGroupId = 2
    m.isPickable = false
  }
  let current: FinishId = 'stock'
  function paint(id: FinishId) {
    if (id === current) return
    const { colors, highlight } = finishes[id]
    for (const part of ['iron', 'edge', 'chrome'] as const) {
      const m = gun[part]
      m.diffuseColor.copyFrom(rgb(colors[part]))
      coat(m, true)
      if (highlight) m.specularColor.copyFrom(rgb(highlight))
    }
    current = id
  }
  return { eyes: materials.get('fire'), paint }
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
export function recoil(g: Game) {
  if (g.weapon === 'shotgun') return 0.89 * g.kick ** 2
  const t = 0.31 - g.kick
  const peak = 0.044 - 0.024 * g.aim
  return (
    peak *
    ((0.56 + 0.44 * ease(0, 0.026, t)) * (1 - ease(0.026, 0.19, t)) -
      0.064 * Math.sin(Math.PI * ease(0.19, 0.29, t)))
  )
}
export async function jawbreaker(
  scene: Scene,
  camera: FreeCamera,
  data: string,
  coat: Finish,
  right: Bracer,
  left: Bracer,
) {
  const model = await ImportMeshAsync(await binary(data), scene, { pluginExtension: '.glb' })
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
  const { eyes, paint: apply } = finish(scene, model.meshes, coat)
  const spark = muzzleBlast(scene, root, new V(0, 0.126, -0.42), 0.355)
  const smoke = smokeTrail(scene, root)
  const original = rounds.map((r) => r.position.clone())
  root.scaling.setAll(0.88)
  for (const m of model.meshes) m.renderingGroupId = 2
  return (g: Game, preview = false, paint: FinishId = 'stock') => {
    root.setEnabled(g.weapon === 'jaw' && !preview)
    if (g.weapon !== 'jaw' || preview) return
    apply(g.run ? paint : 'stock')
    const age = 0.31 - g.kick
    const t = g.reload ? jawReload - g.reload : 0
    if (cartridges) cartridges.isVisible = t < 1.16
    const aim = ease(0, 1, g.aim)
    const lift = ease(0, 0.24, t) - ease(1.19, jawReload, t)
    const open = ease(0.17, 0.39, t) - ease(1.28, 1.41, t)
    const turn = ease(0.02, 0.17, age)
    const drive =
      (0.32 + 0.68 * ease(0, 0.026, age)) * (1 - ease(0.032, 0.194, age)) * (1 - 0.5 * aim)
    const kick =
      (0.1 + 0.9 * (1 - (1 - Math.min(1, age / 0.077)) ** 2)) *
      (1 - ease(0.076, 0.299, age)) *
      (1 - 0.41 * aim)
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
    const stance = weight(g)
    const held = (1 - aim) * (1 - lift) * (1 - down)
    const steady = walk * (1 - lower) * (1 - bash)
    cuff.position.z = 0.062 - 0.009 * drive + 0.006 * landing
    root.position.set(
      (0.214 + 0.147 * down) * (1 - aim) -
        0.036 * held -
        0.048 * lift -
        0.029 * kick +
        0.008 * drive +
        steady * stance.across,
      -0.156 +
        0.036 * walk -
        0.061 * held +
        0.023 * down -
        0.017 * landing -
        0.036 * rush -
        0.016 * g.motion.sprint * walk +
        0.002 * aim +
        0.026 * lift +
        0.022 * kick -
        0.006 * drive -
        0.25 * lower -
        steady * stance.drop +
        0.0015 * Math.sin(g.time * 3),
      -0.528 +
        0.133 * held +
        0.164 * aim +
        0.063 * drive +
        0.011 * kick -
        0.11 * lift -
        0.15 * bash -
        steady * stance.reach,
    )
    root.rotation.set(
      0.011 * (1 - aim) +
        0.057 * held +
        0.797 * kick -
        0.054 * settle +
        0.48 * lift -
        0.55 * lower -
        0.52 * steady * stance.drop,
      (0.222 - 0.084 * down) * (1 - aim) + 0.28 * lift + 0.055 * kick + 0.6 * bash,
      (-0.105 - 0.175 * rush) * (1 - aim) -
        0.118 * kick +
        0.19 * lift -
        0.12 * open -
        steady * stance.roll,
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
    spark(age, g.shots * 4, aim)
    if (eyes) eyes.emissiveColor.set(1 + 0.85 * kick, 0.024 + 0.26 * kick, 0.002)
  }
}
