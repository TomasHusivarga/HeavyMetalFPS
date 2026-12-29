import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { build } from 'esbuild'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Scene, StandardMaterial, Ray, Vector3 } = game('@babylonjs/core')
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

function checkWheels(meshes, b, s, finishes) {
  const profile = []
  for (const mesh of meshes) {
    assert.ok(finishes.includes(mesh.material.name))
    const positions = mesh.getVerticesData('position')
    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i] - b.x
      const y = positions[i + 1] - b.y
      const z = positions[i + 2] - b.z
      assert.ok(Math.abs(x) <= b.w / 2 && Math.abs(z) <= b.d / 2 && y >= -0.06 && y <= b.h)
      if (mesh.material === s.coal && y < 0.06) profile.push([x, z])
    }
  }
  for (const side of [-1, 1]) {
    const facing = (a, b, c) => Vector3.Cross(b.subtract(a), c.subtract(a)).x * side > 0
    for (const z of [-6.322, -4.622, 4.622, 6.322]) {
      assert.ok(profile.some(([x, p]) => x * side > 2 && Math.abs(p - z) < 0.05))
      const surface = (radius, angle = 0) => {
        const ray = new Ray(
          new Vector3(
            b.x + side * 4,
            b.y + 0.77 + radius * Math.sin(angle),
            b.z + z + radius * Math.cos(angle),
          ),
          new Vector3(-side, 0, 0),
          1.22,
        )
        return meshes
          .map((mesh) => mesh.intersects(ray, false, facing))
          .filter((hit) => hit.hit)
          .sort((a, b) => a.distance - b.distance)[0]
      }
      const lip = surface(0.48)
      assert.equal(lip.pickedMesh.material.name, 'steel')
      assert.ok(surface(0.78).distance > surface(0.65).distance + 0.03, 'rounded shoulder')
      const dish = surface(0.29, Math.PI / 6)
      assert.equal(dish.pickedMesh.material.name, 'chain')
      assert.ok(dish.distance > lip.distance + 0.06, 'recessed wheel dish')
      assert.equal(surface(0).pickedMesh.material.name, 'steel')
      for (let i = 0; i < 6; i++) {
        const lug = surface(0.285, (i * Math.PI) / 3)
        assert.equal(lug.pickedMesh.material.name, 'bronze')
        assert.ok(lug.distance < 1.09)
      }
    }
  }
}
function checkBacking(meshes, b, side) {
  for (const z of [-6, -4, -2, 0, 2, 4, 6]) {
    const skyline = new Ray(
      new Vector3(b.x + side * 4, b.y + b.h - 0.03, b.z + z),
      new Vector3(-side, 0, 0),
      1.22,
    )
    assert.equal(
      meshes.some((mesh) => mesh.intersects(skyline).hit),
      b.x < 0 ? z >= -2 : z % 4 === 0,
      'offset hoist roof or separated power housings',
    )
  }
  for (const y of [2, 2.74, 4.3, b.h - 0.15]) {
    for (let z = -7.5; z <= 7.5; z += 0.5) {
      const ray = new Ray(
        new Vector3(b.x + side * 4, b.y + y, b.z + z),
        new Vector3(-side, 0, 0),
        1.22,
      )
      assert.ok(
        meshes.some((mesh) => mesh.intersects(ray).hit),
        'missing stud backing',
      )
    }
  }
}
function checkRim(meshes, b, s, side) {
  const rim = meshes.find((m) => m.material === s.bronze).getVerticesData('position')
  const points = []
  for (let i = 0; i < rim.length; i += 3) {
    if ((rim[i] - b.x) * side > 2.8 && rim[i + 1] > 2) points.push([rim[i + 1], rim[i + 2] - b.z])
  }
  const [y, z, radius] = b.x < 0 ? [3.32, -3.4, 1.12] : [3.65, -2, 1.58]
  for (let j = 0; j < 16; j++) {
    const a = (j * Math.PI) / 8
    assert.ok(
      points.some(
        ([v, u]) => Math.hypot(v - y - radius * Math.sin(a), u - z - radius * Math.cos(a)) < 0.015,
      ),
      'missing spool flange or fan shroud',
    )
  }
}
test('Pit trucks retain wheeled cover and distinct machinery on both approaches', (t) => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const finishes = ['cargo', 'steel', 'chain', 'coal', 'lamp', 'bronze', 'grate']
  const s = Object.fromEntries(finishes.map((name) => [name, new StandardMaterial(name, scene)]))
  const trucks = solids.filter((b) => b.kind === 'trailer' && b.zone === 0)
  assert.deepEqual(
    trucks.map((b) => b.x),
    [-34, 34],
  )
  solids.splice(0, solids.length, ...trucks)
  const k = ironworks(scene)
  fittings(k, s, scene)
  const batches = k.finish('Pit')
  for (const b of trucks) {
    const meshes = batches.filter((m) => m.name.startsWith(`Pit ${Math.floor(b.x / 48)}:-1:`))
    assert.equal(meshes.length, 6)
    const triangles = meshes.reduce((sum, m) => sum + m.getTotalIndices() / 3, 0)
    t.diagnostic(`${b.x} m: ${triangles} triangles in ${meshes.length} batches`)
    const original = b.x < 0 ? 3908 : 3564
    assert.ok(triangles <= original + 2000)
    checkWheels(meshes, b, s, finishes)
    for (const side of [-1, 1]) {
      checkBacking(meshes, b, side)
      checkRim(meshes, b, s, side)
    }
  }
})
