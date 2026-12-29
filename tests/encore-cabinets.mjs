import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { build } from 'esbuild'

const program = await build({
  stdin: {
    resolveDir: resolve('scripts/model-review'),
    contents: `
      export { NullEngine, Scene, StandardMaterial, Vector3 } from '@babylonjs/core'
      export { ironworks } from './survival/castings'
      export { fittings } from './survival/props'
      export { solids } from './survival/venues'
      export { preferences } from './tour/preferences'
      export { burst } from './survival/damage'
      export { createRun } from './survival/run'
      export { newGame } from './house/rules'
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
const {
  NullEngine,
  Scene,
  StandardMaterial,
  Vector3,
  ironworks,
  fittings,
  solids,
  preferences,
  burst,
  createRun,
  newGame,
} = mod.exports
const engine = new NullEngine()
const scene = new Scene(engine)
scene.useRightHandedSystem = true
const stacks = solids.filter((s) => s.kind === 'amp')
assert.equal(stacks.length, 6)
solids.splice(0, solids.length, ...stacks)
const finish = new StandardMaterial('metal', scene)
const surfaces = new Proxy({}, { get: () => finish })
const frames = ironworks(scene)
const draw = fittings(frames, surfaces, scene)
assert.equal(scene.meshes.length, 1, 'one shared driver mesh')
const [mesh] = scene.meshes
const mounts = mesh.thinInstanceGetWorldMatrices()
assert.equal(mounts.length, 40)
const positions = () => [...mesh.getVerticesData('position')]
const rest = positions()
const radius = Math.max(...rest.filter((_, i) => i % 3 === 0))
const outer = rest.findIndex((v, i) => i % 3 === 0 && v === radius)
const center = rest.findIndex((v, i) => i % 3 === 0 && !v && !rest[i + 1])
assert.ok(outer >= 0 && center >= 0)
assert.ok(mesh.getVerticesData('normal')[center + 2] > 0.99)
assert.ok(Math.min(...rest.filter((_, i) => i % 3 === 2)) < rest[center + 2] - 0.15)
const g = newGame('jaw', createRun())
g.kick = 0.28
draw(g)
const attack = positions()
assert.ok(attack[center + 2] > rest[center + 2])
preferences.reduced = true
g.kick = 0
draw(g)
const frozen = positions()
assert.deepEqual(frozen, attack)
burst(g, 'ring', g.player, 0, 6, 0.4)
g.run.fx[0].time = 0.03
draw(g)
assert.deepEqual(positions(), frozen)
preferences.reduced = false
g.kick = 0.28
draw(g)
const peak = positions()
assert.ok(peak[center + 2] > attack[center + 2])
g.kick = 0
g.run.fx[0].time = 0.1
draw(g)
const rebound = positions()
assert.ok(rebound[center + 2] < rest[center + 2])
for (const state of [peak, rebound]) {
  assert.equal(state[outer + 2], rest[outer + 2])
  for (const mount of mounts) {
    const { x, y, z } = mount.getTranslation()
    const b = stacks.find(
      (b) => Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) <= b.d / 2 + 0.001,
    )
    assert.ok(b)
    const side = Math.sign(z - b.z)
    for (let i = 0; i < state.length; i += 3) {
      const p = Vector3.TransformCoordinates(Vector3.FromArray(state, i), mount)
      const depth = side * (p.z - z)
      assert.ok(depth > -0.14 && depth <= 0.2, 'clear of baffle and inside rim')
      assert.ok(Math.abs(p.x - b.x) < b.w / 2 && p.y > b.y && p.y < b.y + b.h)
      if (i === center) assert.equal(Math.sign(depth - rest[i + 2]), state === peak ? 1 : -1)
    }
    assert.ok(y > b.y)
  }
}
g.run.fx.length = 0
draw(g)
assert.deepEqual(positions(), rest)
const geometry = frames.finish('Baffles').map((part) => part.getVerticesData('position'))
for (const matrix of mounts) {
  const rim = Vector3.TransformCoordinates(new Vector3(1.024, 0, 0.145), matrix)
  assert.ok(
    geometry.some((vertices) =>
      vertices.some(
        (x, i) =>
          i % 3 === 0 &&
          Math.abs(x - rim.x) < 0.001 &&
          Math.abs(vertices[i + 1] - rim.y) < 0.001 &&
          Math.abs(vertices[i + 2] - rim.z) < 0.001,
      ),
    ),
    'Each driver needs a matching surround',
  )
}
engine.dispose()
