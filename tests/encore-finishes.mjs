import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import media from '../scripts/model-review/house/media.json' with { type: 'json' }
import { finishes, finishIds, finishParts } from '../scripts/model-review/survival/finishes.ts'

test('Jawbreaker unlocks retain the stock finish and seven distinct workshop swatches', () => {
  assert.deepEqual(finishIds, ['stock', 'wax', 'noise', 'water', 'wood', 'access', 'gold'])
  assert.deepEqual(finishes.stock.colors, { iron: '#433d40', edge: '#918980', chrome: '#867f79' })
  const palettes = finishIds.map((id) => finishes[id])
  const metals = new Set(Object.values(finishParts))
  for (const { name, colors, swatch, highlight } of palettes) {
    assert.ok(name.trim())
    assert.deepEqual(new Set(Object.keys(colors)), metals)
    for (const value of [swatch, ...Object.values(colors)]) assert.match(value, /^#[0-9a-f]{6}$/i)
    if (highlight !== undefined) assert.match(highlight, /^#[0-9a-f]{6}$/i)
  }
  assert.equal(new Set(palettes.map((p) => p.swatch)).size, palettes.length)
  for (const metal of metals)
    assert.equal(new Set(palettes.map((p) => p.colors[metal])).size, palettes.length, metal)
})

test('Jawbreaker paints only gun metal and keeps sights, teeth, gloves and cartridges intact', (t) => {
  const path = new URL(`../outputs/${media.cannon}`, import.meta.url)
  if (!existsSync(path)) return t.skip('Jawbreaker GLB missing in source-only checkout')
  const bytes = readFileSync(path)
  const glb = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
  const targets = {}
  for (const { name, mesh } of glb.nodes) {
    if (!/^(Frame|Hammer|Drum|Yoke)_(iron|edge)$|^Drum_chrome$/.test(name)) continue
    const primitives = glb.meshes[mesh].primitives
    assert.equal(primitives.length, 1, name)
    targets[name] = glb.materials[primitives[0].material].name
  }
  assert.deepEqual(finishParts, targets)
})
