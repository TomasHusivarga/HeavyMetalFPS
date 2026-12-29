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
import type { Game } from '../house/rules'
import { articulation } from './articulation'
import { sideStages } from './b-sides'
import { wreckage } from './fragments'
import { terrain } from './land'
import { airborne, cast, groundContact, kinds, type Species } from './roster'
import { shadowBatch } from './shadow-batch'
import { equipment } from './variants'

function poseNode(source: Mesh, kind: Species): TransformNode {
  if (kind !== 'razorwire' && kind !== 'snare') return source
  // Multi-material glTF meshes have an extra primitive node below the rigid shell.
  let shell: TransformNode = source
  if (/_primitive\d+$/.test(source.name) && source.parent instanceof TransformNode) {
    if (!source._localMatrix.isIdentity()) return source
    shell = source.parent
  }
  return shell.parent instanceof TransformNode && shell._localMatrix.isIdentity()
    ? shell.parent
    : shell
}

function batch(
  scene: Scene,
  source: Mesh,
  kind: Species,
  lights: DirectionalLight[],
  data: Float32Array,
) {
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
  rendered.thinInstanceSetBuffer('matrix', data, 16, false)
  rendered.setEnabled(false)
  return (used: number) => {
    if (rendered.isEnabled() !== !!used) rendered.setEnabled(used !== 0)
    if (!used) return
    rendered.thinInstanceCount = used
    rendered.thinInstanceBufferUpdated('matrix')
  }
}

async function species(
  scene: Scene,
  id: Species,
  url: string,
  lights: DirectionalLight[],
  gear: ReturnType<typeof equipment>,
  shadows: ReturnType<typeof shadowBatch>,
) {
  const asset = await LoadAssetContainerAsync(url, scene, { pluginExtension: '.glb' })
  const base = asset.meshes[0]
  if (!base) throw new Error(`Empty model ${id}`)
  const root = new TransformNode(`Mount ${id}`, scene)
  base.parent = root
  const min = new V(Infinity, Infinity, Infinity),
    max = new V(-Infinity, -Infinity, -Infinity)
  const buffers = new Map<TransformNode, Float32Array>()
  const parts = asset.meshes
    .filter((m): m is Mesh => m instanceof Mesh && !!m.getTotalVertices())
    .map((m) => {
      m.computeWorldMatrix(true)
      const bounds = m.getBoundingInfo().boundingBox
      min.minimizeInPlace(bounds.minimumWorld)
      max.maximizeInPlace(bounds.maximumWorld)
      const node = poseNode(m, id)
      let data = buffers.get(node)
      if (!data) {
        data = new Float32Array(16 * cast[id].count)
        buffers.set(node, data)
      }
      return batch(scene, m, id, lights, data)
    })
  const poses = Array.from(buffers, ([node, data]) => ({ node, data }))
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
  const diameter = cast[id].r * 2
  // Keep a full body's reach beyond the bind pose for swings, falls and mounted gear.
  const reach = cast[id].h * (1 + V.Distance(min, max) / (max.y - min.y))
  const bounds = BoundingSphere.CreateFromCenterAndRadius(V.Zero(), reach)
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
      for (const { node, data } of poses) node.getWorldMatrix().copyToArray(data, used * 16)
      dress?.(f)
      shadows.add(f.x, y, f.z, f.angle, diameter, opacity * (1 - f.fall ** 4))
      used++
    }
    return used
  }
  return (g: Game, preview: boolean, planes?: Plane[]) => {
    const used = preview ? 0 : drawVisible(g, planes)
    if (used || last) for (const sync of parts) sync(used)
    last = used
  }
}

function battleLight(lights: DirectionalLight[], eye: V) {
  const [key, rim] = lights
  let weight = 0
  let axis = 1
  for (const stage of sideStages) {
    const d = (stage.deck.x - eye.x) ** 2 + (stage.deck.z - eye.z) ** 2
    if (d >= 32 ** 2) continue
    const t = Math.min(1, (32 - Math.sqrt(d)) / 13)
    weight = t * t * (3 - 2 * t)
    axis = stage.id === 'hammer' ? 1 : -1
    break
  }
  key.diffuse.set(1, 0.79 + 0.15 * weight, 0.69 + 0.19 * weight)
  key.intensity = 2.15 + weight * 3.65
  rim.intensity = 3.64 + weight * 5.2
  key.direction.set(
    0.61 + weight * (axis * 0.72 - 0.61),
    -0.77 + 0.49 * weight,
    -0.44 - 0.26 * weight,
  )
  rim.direction.set(
    -0.66 + weight * (0.66 - axis * 0.82),
    -0.3 + 0.06 * weight,
    0.77 - 0.19 * weight,
  )
}

export async function horde(scene: Scene, urls: Record<string, string>) {
  const lights = [
    new DirectionalLight('Battle key', new V(0.61, -0.77, -0.44), scene),
    new DirectionalLight('Battle rim', new V(-0.66, -0.3, 0.77), scene),
  ]
  lights[1].diffuse.set(0.41, 0.69, 1)
  for (const light of lights) {
    light.renderPriority = 10
    light.specular.set(0.66, 0.62, 0.57)
  }
  const gear = equipment(scene, lights)
  const shadows = shadowBatch(scene)
  const fragments = wreckage(scene)
  const planes = Frustum.GetPlanes(Matrix.Identity())
  const show = await Promise.all(
    kinds
      .filter((id) => id !== 'razor')
      .map((id) => species(scene, id, urls[id], lights, gear, shadows)),
  )
  return (g: Game, preview = false) => {
    const camera = scene.activeCamera
    if (camera) {
      camera.getViewMatrix()
      battleLight(lights, camera.globalPosition)
      camera.getProjectionMatrix()
      Frustum.GetPlanesToRef(
        camera.getTransformationMatrix(),
        planes,
        scene.getEngine().isNDCHalfZRange,
      )
    }
    for (const update of show) update(g, preview, camera ? planes : undefined)
    shadows.sync()
    gear.sync()
    fragments(g, preview)
  }
}
