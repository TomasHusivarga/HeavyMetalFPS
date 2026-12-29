import {
  BoundingSphere,
  DirectionalLight,
  Frustum,
  LoadAssetContainerAsync,
  Matrix,
  Mesh,
  type PBRMaterial,
  type Plane,
  type Scene,
  TransformNode,
  Vector3 as V,
} from '@babylonjs/core'
import '@babylonjs/loaders/glTF/2.0/index.js'
import '@babylonjs/loaders/glTF/glTFFileLoader.js'
import { groundShade } from '../house/ground-shade'
import type { Game } from '../house/rules'
import { articulation } from './articulation'
import { wreckage } from './fragments'
import { terrain } from './land'
import { airborne, cast, groundContact, kinds, type Species } from './roster'
import { equipment } from './variants'

function batch(scene: Scene, source: Mesh, kind: Species, lights: DirectionalLight[]) {
  const rendered = new Mesh(`${kind} / ${source.name}`, scene)
  const geometry = source.geometry
  if (!geometry) throw new Error(`Missing geometry for ${source.name}`)
  geometry.applyToMesh(rendered)
  rendered.material = source.material
  rendered.sideOrientation = source.sideOrientation
  rendered.isPickable = false
  rendered.receiveShadows = true
  rendered.alwaysSelectAsActiveMesh = true
  rendered.useVertexColors = true
  const skin = source.material as PBRMaterial
  skin.maxSimultaneousLights = 7
  skin.enableSpecularAntiAliasing = true
  for (const l of lights) l.includedOnlyMeshes.push(rendered)
  for (const l of scene.lights) if (l.name === 'Stage') l.excludedMeshes.push(rendered)
  const data = new Float32Array(16 * cast[kind].count)
  rendered.thinInstanceSetBuffer('matrix', data, 16, false)
  rendered.setEnabled(false)
  return {
    add(i: number) {
      source.getWorldMatrix().copyToArray(data, i * 16)
    },
    sync(used: number) {
      if (rendered.isEnabled() !== !!used) rendered.setEnabled(used !== 0)
      if (!used) return
      rendered.thinInstanceCount = used
      rendered.thinInstanceBufferUpdated('matrix')
    },
  }
}

async function species(
  scene: Scene,
  id: Species,
  url: string,
  lights: DirectionalLight[],
  gear: ReturnType<typeof equipment>,
) {
  const asset = await LoadAssetContainerAsync(url, scene, { pluginExtension: '.glb' })
  const base = asset.meshes[0]
  if (!base) throw new Error(`Empty model ${id}`)
  const root = new TransformNode(`Mount ${id}`, scene)
  base.parent = root
  const min = new V(Infinity, Infinity, Infinity),
    max = new V(-Infinity, -Infinity, -Infinity)
  const parts = asset.meshes
    .filter((m): m is Mesh => m instanceof Mesh && !!m.getTotalVertices())
    .map((m) => {
      m.computeWorldMatrix(true)
      const bounds = m.getBoundingInfo().boundingBox
      min.minimizeInPlace(bounds.minimumWorld)
      max.maximizeInPlace(bounds.maximumWorld)
      return batch(scene, m, id, lights)
    })
  const furnace =
    id === 'press'
      ? asset.materials.map((m) => {
          const skin = m as PBRMaterial
          return { skin, power: skin.emissiveIntensity }
        })
      : undefined
  const pose = articulation(root, id, max.y - min.y)
  // Clear the initial quaternion change so the first invalidation reaches the children.
  root.computeWorldMatrix(true)
  const dress = gear.mount(root, id)
  const radius = cast[id].r * 2
  // Keep a full body's reach beyond the bind pose for swings, falls and mounted gear.
  const reach = cast[id].h * (1 + V.Distance(min, max) / (max.y - min.y))
  const bounds = BoundingSphere.CreateFromCenterAndRadius(V.Zero(), reach)
  const darken = Array.from({ length: cast[id].count }, () =>
    groundShade(scene, radius * 1.7, radius * 1.22),
  )
  let last = 0
  scene.onDisposeObservable.addOnce(() => asset.dispose())
  const opacity = airborne(id) ? 0.51 : 0.89
  function drawVisible(g: Game, planes?: Plane[]) {
    let used = 0
    for (const f of g.foes) {
      if (!f.live || f.spawn > 0 || f.kind !== id || f.fall >= 1 || f.shattered) continue
      const y = terrain(f)
      bounds.centerWorld.set(f.x, y + cast[id].y, f.z)
      if (planes && !bounds.isInFrustum(planes)) continue
      if (furnace) {
        const heat = Math.max(0, 1 - f.fall / groundContact)
        for (const { skin, power } of furnace) skin.emissiveIntensity = power * heat
      }
      pose(f)
      // Multiple actors share this rig within one render. Invalidate once per pose.
      root.markAsDirty()
      for (const part of parts) part.add(used)
      dress?.(f)
      darken[used](f.x, y, f.z, opacity * (1 - f.fall ** 4), f.angle)
      used++
    }
    return used
  }
  return (g: Game, preview: boolean, planes?: Plane[]) => {
    const used = preview ? 0 : drawVisible(g, planes)
    for (let j = used; j < last; j++) darken[j](0, 0, 0, 0)
    if (used || last) for (const part of parts) part.sync(used)
    last = used
  }
}

export async function horde(scene: Scene, urls: Record<string, string>) {
  const lights = [
    new DirectionalLight('Battle key', new V(0.61, -0.77, -0.44), scene),
    new DirectionalLight('Battle rim', new V(-0.66, -0.3, 0.77), scene),
  ]
  lights[0].diffuse.set(1, 0.79, 0.69)
  lights[0].intensity = 2.15
  lights[1].diffuse.set(0.41, 0.69, 1)
  lights[1].intensity = 3.64
  for (const light of lights) {
    light.renderPriority = 10
    light.specular.set(0.66, 0.62, 0.57)
  }
  const gear = equipment(scene, lights)
  const fragments = wreckage(scene)
  const planes = Frustum.GetPlanes(Matrix.Identity())
  const show = await Promise.all(
    kinds.filter((id) => id !== 'razor').map((id) => species(scene, id, urls[id], lights, gear)),
  )
  return (g: Game, preview = false) => {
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
    for (const update of show) update(g, preview, camera ? planes : undefined)
    gear.sync()
    fragments(g, preview)
  }
}
