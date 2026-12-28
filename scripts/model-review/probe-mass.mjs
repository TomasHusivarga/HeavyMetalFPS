import { Engine, ImportMeshAsync, Scene, Vector3 as V } from '@babylonjs/core'
import '@babylonjs/loaders/glTF/2.0/index.js'
import '@babylonjs/loaders/glTF/glTFFileLoader.js'
import { animateMass } from './mass-motion.ts'

const e = new Engine(document.createElement('canvas'), true)
window.checkStride = async (data, fps) => {
  const s = new Scene(e)
  s.useRightHandedSystem = true
  const a = await ImportMeshAsync(
    Uint8Array.from(atob(data), (c) => c.charCodeAt(0)),
    s,
    { pluginExtension: '.glb' },
  )
  const rig = a.skeletons[0]
  const root = a.meshes[0]
  root.position.set(1.6, 0, -2)
  root.position.setAll(0)
  const tips = ['L', 'R'].map((side, i) => {
    const node = rig.bones.find((b) => b.name === `Scythe${side}`).getTransformNode()
    const local = V.TransformCoordinates(
      new V(i ? -2.83 : 2.83, 0.009, 3.405),
      node.computeWorldMatrix(true).clone().invert(),
    )
    return () => V.TransformCoordinates(local, node.computeWorldMatrix(true)).y
  })
  const hips = rig.bones.find((b) => b.name === 'Hips').getTransformNode()
  root.position.set(1.6, 0, -2)
  const result = measure(animateMass(root, rig), root, fps, tips, hips)
  s.dispose()
  return result
}
function measure(m, root, fps, tips, hips) {
  const prev = []
  const ankleHeight = Array(4).fill(0.375)
  return [0, 1, 2, 0].map((mode) => {
    m.setMode(mode)
    let blade = 10,
      low = 10,
      drift = 0,
      heightError = 0,
      steps = 0,
      air = 0
    for (let i = 0; i < 8 * fps; i++) {
      m.step(1 / fps)
      root.computeWorldMatrix(true)
      blade = Math.min(blade, ...tips.map((tip) => tip()))
      low = Math.min(low, hips.computeWorldMatrix(true).getTranslation().y)
      if (m.contact.every((f) => !f.planted)) air++
      for (const [k, f] of m.contact.entries()) {
        const p = f.foot.computeWorldMatrix(true).getTranslation()
        if (!f.planted) {
          prev[k] = null
          continue
        }
        if (!prev[k]) {
          steps++
          prev[k] = p
        }
        drift = Math.max(drift, V.Distance(prev[k], p))
        heightError = Math.max(heightError, Math.abs(p.y - ankleHeight[k]))
      }
    }
    return {
      mode,
      blade,
      low,
      steps,
      drift,
      heightError,
      air,
      standing: prev.every(Boolean),
      position: root.position.asArray(),
    }
  })
}
