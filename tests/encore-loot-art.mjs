import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { build } from 'esbuild'

const program = await build({
  stdin: {
    resolveDir: resolve('scripts/model-review'),
    contents: `
      export { NullEngine, Scene } from '@babylonjs/core'
      export { salvage } from './survival/salvage'
    `,
  },
  bundle: true,
  format: 'cjs',
  platform: 'node',
  write: false,
  minify: true,
})
const mod = {}
new Function('module', 'exports', program.outputFiles[0].text)(mod, {})
const { NullEngine, Scene, salvage } = mod.exports
const engine = new NullEngine()
const scene = new Scene(engine)
scene.useRightHandedSystem = true
salvage(scene)

function pickup(name, budget, batches = 2) {
  const parts = scene.meshes.filter((m) => m.name.startsWith(name))
  assert.equal(parts.length, batches, name)
  const triangles = parts.reduce((sum, mesh) => sum + mesh.getTotalIndices() / 3, 0)
  assert.ok(triangles <= budget, `${name} uses ${triangles} triangles`)
  return parts.find((m) => m.material.disableLighting)
}

const crystal = pickup('XP crystal', 48, 1)
const points = crystal.getVerticesData('position')
const indices = crystal.getIndices()
const edges = new Map()
const vertex = (i) =>
  points
    .slice(i * 3, i * 3 + 3)
    .map((x) => Math.round(x * 1e6))
    .join(',')
for (let i = 0; i < indices.length; i += 3) {
  const face = Array.from(indices.slice(i, i + 3), vertex)
  assert.equal(new Set(face).size, 3, 'Collapsed crystal facet')
  for (let j = 0; j < 3; j++) {
    const a = face[j]
    const b = face[(j + 1) % 3]
    const key = [a, b].sort().join('/')
    edges.set(key, (edges.get(key) ?? 0) + (a < b ? 1 : -1))
  }
}
for (const [edge, balance] of edges) assert.equal(balance, 0, `Open or reversed edge ${edge}`)

const lights = pickup('Speed strip', 720).getVerticesData('position')
for (const x of [-0.197, 0, 0.197]) {
  const lit = []
  for (let i = 0; i < lights.length; i += 3) {
    if (lights[i + 1] > 0.1 && Math.abs(lights[i] - x) < 0.085) lit.push(lights[i + 2])
  }
  assert.ok(Math.max(...lit) > 0.05 && Math.min(...lit) < -0.05, `Missing luminous round at ${x}`)
}
pickup('Repair pack', 400)
pickup('Scrap token', 400)
pickup('Grave magnet', 400)
engine.dispose()
