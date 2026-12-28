import assert from 'node:assert/strict'
import { walls } from '../scripts/model-review/house/map.ts'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'

const bad = []
for (let x = -15; x <= 15; x += 2)
  for (let z = -18; z <= 28; z += 2) {
    if (z > 18 && Math.abs(x) > 3) continue
    if (
      walls(true).some(
        (b) => Math.abs(x - b.x) < b.w / 2 + 0.4 && Math.abs(z - b.z) < b.d / 2 + 0.4,
      )
    )
      continue
    for (const id of [3, 4, 5, 6]) {
      const g = newGame()
      g.player = { x, z }
      g.power = true
      const f = g.foes[id]
      f.live = f.awake = true
      g.foes = [f]
      for (let k = 0; k < 650 && !f.charge; k++) step(g, neutral, 1 / 60, () => {})
      if (!f.charge) bad.push([x, z, id, f.x, f.z, f.goal])
    }
  }
assert.equal(bad.length, 0, JSON.stringify(bad.slice(0, 3)))
