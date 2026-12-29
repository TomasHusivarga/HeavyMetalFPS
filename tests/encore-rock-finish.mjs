import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { weatherRock } from '../scripts/model-review/survival/geology.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Scene, StandardMaterial } = game('@babylonjs/core')

test('stone bedding retains contrast at road distance on a shared pair of tiles', (t) => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  const rock = new StandardMaterial('rock', scene)
  const ice = new StandardMaterial('ice', scene)
  const tiles = []
  const create = engine.createRawTexture.bind(engine)
  engine.createRawTexture = (data, ...args) => {
    tiles.push(data)
    return create(data, ...args)
  }
  weatherRock(rock, ice)
  assert.equal(tiles.length, 2)
  assert.equal(rock.diffuseTexture, ice.diffuseTexture)
  assert.equal(rock.bumpTexture, ice.bumpTexture)
  for (const tile of tiles) assert.equal(tile.length, 512 * 512 * 4)

  // A 4.5 m repeat spans about 64 pixels beyond the Drop Hammer.
  const levels = []
  for (let y = 0; y < 512; y += 8)
    for (let x = 0; x < 512; x += 8) {
      let sum = 0
      for (let v = y; v < y + 8; v++)
        for (let u = x; u < x + 8; u++) sum += tiles[0][(v * 512 + u) * 4 + 1]
      levels.push(sum / 64)
    }
  let along = 0
  let across = 0
  for (let i = 0; i < levels.length; i++) {
    along += Math.abs(levels[i] - levels[i % 64 === 63 ? i - 63 : i + 1])
    across += Math.abs(levels[i] - levels[(i + 64) % levels.length])
  }
  assert.ok(across / levels.length >= 16, 'Beds lose contrast beyond the hammer')
  assert.ok(across > 1.35 * along, `Weak bedding direction after minification (${across / along})`)
})
