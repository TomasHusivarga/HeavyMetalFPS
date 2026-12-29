import {
  DirectionalLight,
  Frustum,
  GlowLayer,
  LoadAssetContainerAsync,
  Matrix,
  Mesh,
  type PBRMaterial,
  Quaternion as Q,
  type Scene,
  Vector3 as V,
} from '@babylonjs/core'
import '@babylonjs/loaders/glTF/2.0/index.js'
import '@babylonjs/loaders/glTF/glTFFileLoader.js'
import { groundShade } from './ground-shade'
import { elevation, liftDrop, onLift, spawns } from './map'
import { combatPose } from './razor-combat'
import type { Game } from './rules'

const bodyReach = 4
// Include the sun's projected silhouette even on the downhill ramp into the Undertow.
const shadowReach = 15

export async function spawn(scene: Scene, data: Uint8Array, count = spawns.length) {
  const asset = await LoadAssetContainerAsync(data, scene, { pluginExtension: '.glb' })
  const actorLights = [
    new DirectionalLight('silver', new V(0.6, -0.75, -0.7), scene),
    new DirectionalLight('edge', new V(-0.6, -0.3, 0.7), scene),
  ]
  actorLights[0].intensity = 5.2
  actorLights[1].intensity = 6.7
  actorLights[1].diffuse.set(0.4, 0.68, 1)
  for (const l of actorLights) {
    l.specular.set(0.41, 0.39, 0.36)
    l.renderPriority = 11
  }
  function prepare(m: Mesh) {
    m.makeGeometryUnique()
    const skin = m.material as PBRMaterial
    for (const l of actorLights) l.includedOnlyMeshes.push(m)
    for (const l of scene.lights) if (l.name.toLowerCase() === 'stage') l.excludedMeshes.push(m)
    skin.maxSimultaneousLights = 8
    skin.enableSpecularAntiAliasing = true
    for (const layer of scene.effectLayers) if (layer instanceof GlowLayer) layer.addExcludedMesh(m)
    skin.emissiveColor.set(0, 0, 0)
    skin.metallic = m.name === 'Mane' ? 0.08 : 0.29
    skin.metallicF0Factor = m.name === 'Mane' ? 0.24 : 0.36
    skin.albedoColor.set(1.02, 1.4, 1.39)
  }
  const actors = Array.from({ length: count }, () => {
    const copies = asset.instantiateModelsToScene((n) => n, false, { doNotInstantiate: true })
    const root = copies.rootNodes[0] as Mesh
    const meshes = root
      .getChildMeshes()
      .filter((m): m is Mesh => m instanceof Mesh && m.getTotalVertices() > 0)
    meshes.forEach(prepare)
    const rig = copies.skeletons[0]
    const pose = combatPose(rig, meshes)
    const patch = groundShade(scene, 2.38, 1.53)
    let settled: Game['foes'][number] | undefined
    function update(f: Game['foes'][number], dt: number, drop: number, preview: boolean) {
      const show = f.live && !f.spawn && !preview && !(f.hp <= 0 && f.shattered)
      root.setEnabled(show)
      const floor = elevation(f) - drop
      patch(f.x, floor, f.z, show ? 0.82 : 0, f.angle)
      if (!show) return
      root.position.set(f.x, floor, f.z)
      if (settled === f) return
      root.rotationQuaternion = Q.RotationAxis(V.Up(), f.angle)
      if (f.fall && !f.pin) {
        const slope =
          (elevation({ x: f.x, z: f.z - 0.6 }) - elevation({ x: f.x, z: f.z + 0.6 })) / 1.2
        const lean = Math.min(1, f.fall / 0.69)
        const pitch = Math.atan(slope) * lean * lean * (3 - 2 * lean)
        root.rotationQuaternion = Q.RotationAxis(V.Right(), pitch).multiply(root.rotationQuaternion)
      }
      settled = f.fall === 1 ? f : undefined
      pose.update(f, dt)
    }
    return { root, update, upload: pose.upload }
  })
  const planes = Frustum.GetPlanes(Matrix.Identity())
  let arena = false
  // The Roadie camera is placed after actor updates, so defer only the vertex uploads.
  scene.onBeforeRenderObservable.add(() => {
    if (!arena) return
    const camera = scene.activeCamera
    if (camera) {
      camera.getViewMatrix()
      camera.getProjectionMatrix()
      Frustum.GetPlanesToRef(
        camera.getTransformationMatrix(),
        planes,
        scene.getEngine().isNDCHalfZRange,
      )
    }
    const reach = scene.shadowsEnabled ? shadowReach : bodyReach
    for (const { root, upload } of actors) {
      if (!root.isEnabled()) continue
      if (camera && planes.some((plane) => plane.dotCoordinate(root.position) < -reach)) continue
      upload()
    }
  })
  return (g: Game, dt: number, preview = false) => {
    arena = !!g.run && !preview
    actors.forEach(({ root, update, upload }, i) => {
      const f = g.foes[i]
      update(f, dt, onLift(f) ? liftDrop(g.exit) : 0, preview)
      if (!arena && root.isEnabled()) upload()
    })
  }
}
