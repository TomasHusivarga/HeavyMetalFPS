import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { build } from 'esbuild'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Scene, StandardMaterial } = game('@babylonjs/core')
const { outputFiles } = await build({
  entryPoints: ['scripts/model-review/house/vista.ts'],
  external: ['@babylonjs/core'],
  bundle: true,
  format: 'cjs',
  platform: 'node',
  write: false,
})
class Sheet {
  async decode() {}
}
const mod = {}
new Function('module', 'exports', 'require', 'Image', outputFiles[0].text)(mod, {}, game, Sheet)

test('both basalt flanks present outward lighting normals to the House Lights deck', async (t) => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const shop = {
    mat: (name) => new StandardMaterial(name, scene),
    paint: () => ({
      getSize: () => ({ width: 1, height: 1 }),
      getContext: () => ({ getImageData: () => ({ data: new Uint8Array(4) }) }),
      dispose() {},
    }),
    box() {},
    rod() {},
  }
  const { rock } = await mod.exports.landscape(scene, shop, 'AA==', '', '')
  const basalt = scene.meshes.find((m) => m.material === rock)
  const p = basalt.getVerticesData('position')
  const n = basalt.getVerticesData('normal')
  for (const side of [-1, 1]) {
    let visible = 0
    let outward = 0
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i] * side
      if (x < 20 || x > 26 || p[i + 1] < 0 || Math.abs(p[i + 2] + 19) > 6) continue
      visible++
      if (n[i] * side < 0) outward++
    }
    assert.ok(visible > 0, 'missing flank above the deck')
    assert.ok(outward > visible * 0.9, `side ${side}: ${outward}/${visible} normals face the deck`)
  }
})
