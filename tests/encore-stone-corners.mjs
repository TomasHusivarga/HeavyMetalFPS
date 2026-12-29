import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { build } from 'esbuild'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Ray, Scene, StandardMaterial, Vector3 } = game('@babylonjs/core')
const { outputFiles } = await build({
  stdin: {
    resolveDir: resolve('scripts/model-review'),
    contents: `
      export { fittings } from './survival/props'
      export { solids } from './survival/venues'
      export { ironworks } from './survival/castings'
    `,
  },
  external: ['@babylonjs/core'],
  bundle: true,
  format: 'cjs',
  platform: 'node',
  write: false,
})
const mod = {}
new Function('module', 'exports', 'require', outputFiles[0].text)(mod, {}, game)
const { fittings, solids, ironworks } = mod.exports

test('stone corners cover the lower body through the joint in the full festival layout', (t) => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const metal = new StandardMaterial('metal', scene)
  const rock = new StandardMaterial('rock', scene)
  const pale = new StandardMaterial('ice', scene)
  const surfaces = new Proxy({ rock, pale }, { get: (s, key) => s[key] ?? metal })
  const k = ironworks(scene)
  fittings(k, surfaces, scene)
  const batches = k.finish('Festival')
  const outcrops = solids.filter((b) => b.kind === 'outcrop')
  assert.ok(outcrops.length)
  for (const b of outcrops) {
    const material = b.zone === 2 ? pale : rock
    const cell = `Festival ${Math.floor(b.x / 48)}:${Math.floor(b.z / 48)}:`
    const mesh = batches.find((m) => m.material === material && m.name.startsWith(cell))
    for (const [x, z] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const direction = new Vector3(-x, 0, -z)
      const depth = x ? b.w : b.d
      const facing = (a, b, c) =>
        Vector3.Dot(Vector3.Cross(b.subtract(a), c.subtract(a)), direction) < 0
      for (const offset of [-0.32, 0.32]) {
        for (const height of [1.2, b.h * 0.36, b.h * 0.43]) {
          const origin = new Vector3(
            b.x + b.w * (x + z * offset),
            b.y + height,
            b.z + b.d * (z + x * offset),
          )
          const ray = new Ray(origin, direction, depth * 0.7)
          assert.ok(
            mesh.intersects(ray, false, facing).hit,
            `Exposed corner at ${b.x},${b.z} facing ${x},${z} offset ${offset} height ${height}`,
          )
        }
      }
    }
  }
})
