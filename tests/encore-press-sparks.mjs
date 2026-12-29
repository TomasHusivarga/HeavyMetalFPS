import assert from 'node:assert/strict'
import { test } from 'node:test'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'
import { hit } from '../scripts/model-review/survival/damage.ts'
import { beginEncore } from '../scripts/model-review/survival/director.ts'
import { altitude } from '../scripts/model-review/survival/land.ts'
import { pressSparks } from '../scripts/model-review/survival/press-sparks.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'

function frame(g, reduced = false) {
  const lines = []
  pressSparks(g, reduced, (...line) => lines.push(line))
  return lines
}

test('Press vents fail before impact, then sparks skim a slope until shutdown', () => {
  const g = newGame('jaw', createRun())
  g.run.boss = true
  const press = g.foes.at(-1)
  Object.assign(press, { live: true, x: 54, z: 0, hp: 1, angle: 0 })
  assert.deepEqual(frame(g), [])
  hit(g, press, 1, 'gun', () => {})
  let peak = 0
  let lowPeak = 0
  let contact = false
  for (let i = 1; i <= 194; i++) {
    step(g, neutral, 1 / 120, (name) => {
      if (name === 'fall') contact = true
    })
    const lines = frame(g)
    peak = Math.max(peak, lines.length)
    lowPeak = Math.max(lowPeak, frame(g, true).length)
    if (i === 54 || i === 132 || i === 186) {
      assert.ok(lines.length > 0)
      assert.deepEqual(frame(g), lines)
    }
    if (i === 54) assert.ok(lines.every(([x, y, z]) => x < press.x && y > altitude(x, z) + 1))
    for (const [x, y, z, u, v, w] of lines) {
      assert.ok(y > altitude(x, z) && v > altitude(u, w))
    }
    if (contact && i < 160) assert.ok(lines.some(([x, y, z]) => y - altitude(x, z) < 0.1))
  }
  assert.ok(contact && peak <= 50 && lowPeak > 0 && lowPeak < peak / 2)
  assert.deepEqual(frame(g), [])
  assert.ok(beginEncore(g))
  assert.deepEqual(frame(g), [])
})
