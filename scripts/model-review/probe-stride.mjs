import { Engine, ImportMeshAsync, Scene, Vector3 as V } from '@babylonjs/core'
import '@babylonjs/loaders/glTF/2.0/index.js'
import '@babylonjs/loaders/glTF/glTFFileLoader.js'
import { animateRazor } from './razor-motion.ts'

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
  root.position.set(-3.8, 0, 2.25)
  const m = animateRazor(
    root,
    rig,
    a.meshes.filter((m) => m.getTotalVertices()),
  )
  const probes = a.meshes.filter((mesh) => mesh.getTotalVertices()).map(probeMotion)
  const result = measure(m, root, fps)
  m.gust()
  for (let i = 0; i < fps * 0.32; i++) m.step(1 / fps)
  for (const check of probes) check()
  s.dispose()
  return result
}
function probeMotion(mesh) {
  const base = mesh.getVerticesData('position').slice()
  const mane = mesh.name === 'Mane'
  const uv = mesh.getVerticesData(mane ? 'uv' : 'uv2')
  return () => {
    const changed = mesh.getVerticesData('position')
    const moving = new Set()
    for (let i = 0; i < uv.length / 2; i++) {
      const id = Math.round(uv[i * 2] * 256)
      const distance = Math.hypot(...[0, 1, 2].map((k) => changed[i * 3 + k] - base[i * 3 + k]))
      if (!Number.isFinite(distance) || ((!id || uv[i * 2 + 1] < 0.15) && distance > 1e-6))
        throw new Error('Unstable attachment')
      if (distance > 0.001 && id) moving.add(id)
    }
    if (moving.size !== (mane ? 48 : 26))
      throw new Error(`Inactive groups ${mesh.name} ${moving.size}`)
  }
}
function measure(m, root, fps) {
  const prev = []
  const ankleHeight = [0.318, 0.242]
  return [0, 1, 2, 0].map((mode) => {
    m.setMode(mode)
    let drift = 0,
      heightError = 0,
      steps = 0,
      air = 0
    for (let i = 0; i < 4 * fps; i++) {
      m.step(1 / fps)
      root.computeWorldMatrix(true)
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
      steps,
      drift,
      heightError,
      air,
      standing: prev.every(Boolean),
      position: root.position.asArray(),
    }
  })
}
