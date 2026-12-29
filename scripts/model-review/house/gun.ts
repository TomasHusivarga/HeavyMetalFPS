import {
  type FreeCamera,
  ImportMeshAsync,
  Mesh,
  PBRMaterial,
  type Scene,
  type TransformNode,
  Vector3 as V,
} from '@babylonjs/core'
import type { Finish } from './armory'
import { loadingHand, supportHand, triggerHand } from './gauntlet.ts'
import { inductor } from './inductor.ts'
import { muzzleBlast, smokeTrail } from './muzzle.ts'
import type { Bracer } from './roadie'
import { weight } from './roadie-motion.ts'
import { doubleReload, type Game, hullEject, shellSeats } from './rules.ts'

function ease(a: number, b: number, t: number) {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)))
  return x * x * (3 - 2 * x)
}

export async function barrels(scene: Scene, data: string) {
  const model = await ImportMeshAsync(data, scene, { pluginExtension: '.glb' })
  const root = model.meshes[0]
  root.rotationQuaternion = null
  root.rotation.y = Math.PI
  for (const mesh of model.meshes) {
    mesh.renderingGroupId = 2
    mesh.isPickable = false
  }
  function part(id: string) {
    const node = model.transformNodes.find((node) => node.name === id)
    if (!node) throw new Error('Missing double barrel part ' + id)
    node.rotationQuaternion = null
    return node
  }
  const action = ['R', 'L'].map((side) => {
    const shell = part('Shell.' + side)
    return { shell, seat: shell.position.clone(), hammer: part('Hammer.' + side) }
  })
  return { root, meshes: model.meshes, action, breech: part('Breech') }
}

function finishSteel(scene: Scene, model: Awaited<ReturnType<typeof barrels>>) {
  const reflection = scene.getTextureByName('stage reflections')
  scene.getLightByName('Welder rim')?.includedOnlyMeshes.push(...model.meshes)
  for (const m of new Set(model.meshes.map((mesh) => mesh.material))) {
    if (!(m instanceof PBRMaterial)) continue
    m.maxSimultaneousLights = 9
    m.enableSpecularAntiAliasing = true
    m.usePhysicalLightFalloff = false
    m.roughness = (m.roughness ?? 0.4) * 0.9
    m.reflectionTexture = reflection
    m.environmentIntensity = m.name === 'Antique brass' || m.name === 'Polished nickel' ? 6.4 : 4.9
    if (m.albedoTexture) m.albedoTexture.anisotropicFilteringLevel = 8
    if (m.name === 'Vermilion') m.emissiveColor.set(0.15, 0.005, 0.001)
  }
}

function seatDepth(t: number, countdown: number, i: number) {
  return 0.135 * (1 - ease(0.543, 0.666, t)) + 0.053 * ease(0, 0.105, countdown - shellSeats[i])
}
function cartridge(shell: TransformNode, seat: V, g: Game, i: number, t: number, approach: number) {
  const spent = i >= g.loaded && i < g.loaded + g.spent
  const side = Math.sign(seat.x)
  shell.position.copyFrom(seat)
  shell.rotation.setAll(0)
  if (i < g.loaded) {
    shell.setEnabled(true)
    return
  }
  const age = hullEject - g.reload
  if (spent && (!g.reload || age < 0.17)) {
    shell.setEnabled(true)
    if (!g.reload) return
    const travel = Math.max(0, age)
    const free = Math.max(0, travel - 0.042)
    shell.position.z -= 0.046 * ease(-0.1, 0, age) + travel * (2.68 - travel * 3.2)
    shell.position.y += travel * (0.4 - travel * 3.3)
    shell.position.x += free * side * (0.8 + i * 0.24)
    shell.rotation.set(free * 14, side * 6 * free, free * 11)
    return
  }
  if (
    g.reload <= shellSeats[i] ||
    t < 0.47 ||
    (!g.run?.relics.has('feed') && g.reserve <= i - g.loaded)
  ) {
    shell.setEnabled(false)
    return
  }
  shell.setEnabled(true)
  shell.position.z -= seatDepth(t, g.reload, i)
  shell.position.x += 0.44 * approach
  shell.position.y -= 0.35 * approach
}

function handling(scene: Scene, grip: Mesh, coat: Finish, left: Bracer) {
  const forehand = new Mesh('front grip', scene)
  forehand.parent = grip
  supportHand(forehand, coat, left)
  const loader = new Mesh('loading glove', scene)
  loader.parent = grip
  loadingHand(loader, coat, left)
  return (t: number, remaining: number) => {
    const reach = ease(0.165, 0.354, t) * ease(0.028, 0.231, remaining)
    forehand.setEnabled(reach < 1)
    forehand.position.set(-0.234 * reach, -0.47 * reach, 0.12 * reach)
    forehand.rotation.z = -0.49 * reach
    const approach = 1 - ease(0.47, 0.569, t)
    const release = ease(0.801, 0.897, t)
    loader.setEnabled(t > 0.47 && t < 0.923)
    loader.position.set(
      -0.44 * (approach + release) + 0.006,
      0.086 - 0.35 * (approach + release),
      0.054 + seatDepth(t, remaining, 1) + 0.094 * release,
    )
    loader.rotation.set(-0.095 + 0.11 * release, 0.32 * release, -0.025 + 0.15 * release)
    return approach
  }
}

export function weapon(
  scene: Scene,
  camera: FreeCamera,
  coat: Finish,
  left: Bracer,
  right: Bracer,
  model: Awaited<ReturnType<typeof barrels>>,
) {
  const root = new Mesh('stock', scene)
  root.parent = camera
  root.scaling.setAll(0.91)
  model.root.parent = root
  finishSteel(scene, model)
  triggerHand(root, coat, right)
  const grip = new Mesh('fore-end', scene)
  grip.parent = model.breech
  grip.rotation.y = Math.PI
  const fork = inductor(grip, 'shotgun', coat)
  const hands = handling(scene, grip, coat, left)
  const port = new Mesh('firing barrel', scene)
  port.parent = grip
  const muzzle = new V(0, 0.063, -0.703)
  const flare = muzzleBlast(scene, port, muzzle, 0.58)
  const smoke = smokeTrail(scene, port, muzzle, true)
  return (g: Game) => {
    root.setEnabled(g.weapon === 'shotgun')
    if (g.weapon !== 'shotgun') return
    fork(!!g.run?.stages.some((a) => a.id === 'split' && a.claimed))
    const stance = weight(g)
    const age = 0.31 - g.kick
    const kick = (0.4 + 0.6 * ease(0, 0.043, age)) * (1 - ease(0.043, 0.26, age)) ** 1.65
    const t = g.reload ? doubleReload - g.reload : 0
    const lift = ease(0, 0.27, t) * ease(0, 0.29, g.reload)
    const down = ease(0.94, 1.52, -g.pitch) * (1 - lift)
    const open = ease(0.049, 0.284, t) * ease(0.034, 0.285, g.reload)
    const bash = Math.sin((Math.PI * g.bash) / 0.44)
    const side = g.loaded ? 1 : -1
    root.position.set(
      0.189 + 0.182 * down + stance.across * (1 - lift) - 0.165 * lift + 0.008 * kick * side,
      -0.251 +
        0.097 * down -
        g.draw -
        stance.drop * (1 - lift) +
        0.003 * Math.sin(g.time * 3) -
        0.041 * lift,
      -0.428 + 0.079 * kick - 0.15 * bash - stance.reach * (1 - lift) - 0.036 * lift,
    )
    root.rotation.set(
      0.054 + 0.103 * down + 0.29 * kick + 0.475 * lift - 0.07 * bash,
      0.163 - 0.073 * down + 0.44 * bash + 0.086 * lift,
      -0.07 - 0.295 * lift + 0.057 * kick * side - stance.roll * (1 - lift),
    )
    model.breech.rotation.x = 0.78 * open
    const approach = hands(t, g.reload)
    model.action.forEach(({ shell, seat, hammer }, i) => {
      const dropped = i >= g.loaded && i < g.loaded + g.spent
      hammer.rotation.x = dropped ? 0.48 * (1 - ease(0.045, 0.23, t)) : 0
      cartridge(shell, seat, g, i, t, approach)
    })
    port.position.x = side * 0.053
    flare(age, g.time * 5)
    smoke(g.reload || g.draw ? 0 : age)
  }
}
