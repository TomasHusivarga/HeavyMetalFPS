import {
  DirectionalLight,
  GlowLayer,
  LoadAssetContainerAsync,
  Mesh,
  MeshBuilder,
  type PBRMaterial,
  Quaternion as Q,
  type Scene,
  Vector3 as V,
} from '@babylonjs/core'
import '@babylonjs/loaders/glTF/2.0/index.js'
import '@babylonjs/loaders/glTF/glTFFileLoader.js'
import { animateRazor } from '../razor-motion'
import { elevation, liftDrop, onLift, spawns } from './map'
import type { Game } from './rules'
import { workshop } from './steel'

export async function spawn(scene: Scene, data: Uint8Array) {
  const asset = await LoadAssetContainerAsync(data, scene, { pluginExtension: '.glb' })
  const { mat } = workshop(scene)
  const dark = mat('contact', '#070306', 1)
  dark.alpha = 0.32
  const actorLights = [
    new DirectionalLight('silver', new V(0.6, -0.75, -0.7), scene),
    new DirectionalLight('edge', new V(-0.6, -0.3, 0.7), scene),
  ]
  actorLights[0].intensity = 4.2
  actorLights[1].intensity = 5.5
  actorLights[1].diffuse.set(0.4, 0.68, 1)
  for (const l of actorLights) l.specular.set(0.3, 0.3, 0.3)
  function prepare(m: Mesh) {
    m.makeGeometryUnique()
    const skin = m.material as PBRMaterial
    for (const l of actorLights) l.includedOnlyMeshes.push(m)
    for (const l of scene.lights) if (l.name === 'stage') l.excludedMeshes.push(m)
    skin.maxSimultaneousLights = 6
    for (const layer of scene.effectLayers) if (layer instanceof GlowLayer) layer.addExcludedMesh(m)
    skin.emissiveColor.set(0, 0, 0)
    skin.metallic = m.name === 'Mane' ? 0.08 : 0.55
    skin.metallicF0Factor = m.name === 'Mane' ? 0.24 : 0.36
    skin.albedoColor.set(1.02, 1.4, 1.39)
  }
  const actors = spawns.map(() => {
    const copies = asset.instantiateModelsToScene((n) => n, false, { doNotInstantiate: true })
    const root = copies.rootNodes[0] as Mesh
    const meshes = root
      .getChildMeshes()
      .filter((m): m is Mesh => m instanceof Mesh && m.getTotalVertices() > 0)
    meshes.forEach(prepare)
    const rig = copies.skeletons[0]
    const motion = animateRazor(root, rig, meshes)
    const arms = ['ArmL', 'ArmR'].map((n) =>
      rig.bones.find((b) => b.name === n)?.getTransformNode(),
    )
    const patch = MeshBuilder.CreateDisc(
      'shade',
      { radius: 0.86, tessellation: 24, sideOrientation: Mesh.DOUBLESIDE },
      scene,
    )
    patch.rotation.x = Math.PI / 2
    patch.material = dark
    const last = arms.map((a) => a?.rotationQuaternion?.clone())
    function swing(f: Game['foes'][number]): number {
      const draw = Math.sin((Math.PI * f.charge) / 0.54)
      const chop = Math.max(0, (f.recovery - 0.56) / 0.32)
      for (const arm of arms)
        if (arm?.rotationQuaternion) {
          arm.rotationQuaternion.multiplyInPlace(
            Q.RotationAxis(V.Right(), 1.42 * draw - 1.6 * chop),
          )
        }
      return 0.32 * chop - 0.18 * draw
    }
    let fall = 0,
      settled = false
    return (f: Game['foes'][number], dt: number, drop: number) => {
      fall = f.hp > 0 ? 0 : Math.min(1, fall + dt * 1.95)
      root.setEnabled(f.live)
      patch.isVisible = f.live
      if (!f.live) return
      patch.position.set(f.x, 0.024 - drop, f.z)
      if (settled && fall === 1 && !f.stun && Math.hypot(f.push.x, f.push.z) < 0.06) {
        root.position.y = 0.21 - drop
        return
      }
      settled = fall === 1
      motion.setMode(f.speed > 3 ? 2 : f.speed ? 1 : 0)
      root.position.setAll(0)
      root.rotationQuaternion = Q.Identity()
      arms.forEach((a, i) => {
        if (a && last[i]) a.rotationQuaternion = last[i].clone()
      })
      if (f.hp > 0) motion.step(dt)
      arms.forEach((a, i) => {
        last[i] = a?.rotationQuaternion?.clone()
      })
      const lean = swing(f)
      root.position.set(f.x, 0.14 * Math.sin(Math.PI * fall) + 0.21 * fall - drop, f.z)
      root.rotationQuaternion = Q.RotationYawPitchRoll(
        f.angle,
        -fall * 1.52 - f.stun * 0.78 + lean,
        fall * 0.34,
      )
    }
  })
  return (g: Game, dt: number) =>
    actors.forEach((act, i) => {
      const f = g.foes[i]
      act(f, dt, onLift(f) ? liftDrop(g.exit) : -elevation(f))
    })
}
