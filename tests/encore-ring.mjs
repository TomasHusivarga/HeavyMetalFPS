import assert from 'node:assert/strict'
import { test } from 'node:test'
import { suit } from '../scripts/model-review/house/roadie-motion.ts'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'
import { local } from '../scripts/model-review/survival/land.ts'
import { collect, hint, pick } from '../scripts/model-review/survival/rewards.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { gates } from '../scripts/model-review/survival/venues.ts'

const silent = () => {}
const tick = 1 / 120

function hall(gate) {
  const g = newGame('jaw', createRun({ seed: 123 }))
  const amp = g.run.amps.find((a) => a.zone === gate.zone)
  function stand(depth) {
    const offset = local(gate.zone, 0, depth)
    g.player = { x: amp.x + offset.x, z: amp.z + offset.z }
    assert.ok(g.run.field.open(g.player, suit.radius))
  }
  function rush() {
    g.yaw = Math.atan2(gate.x - g.player.x, g.player.z - gate.z)
    for (let i = 0; i < 24 && g.run.field.solid(gate); i++)
      step(g, { ...neutral, forward: 1, dodge: i === 0 }, tick, silent)
    assert.ok(!g.run.field.solid(gate))
  }
  return { g, amp, stand, rush }
}

for (const gate of gates) {
  test(`Hall ${gate.zone}: charging takes priority over Rush until completion`, () => {
    const { g, stand, rush } = hall(gate)
    stand(-2.2)
    collect(g, true, 1, silent)
    stand(6)
    collect(g, false, 4, silent)
    assert.match(hint(g), /Stay in the ring.*50%/)
    collect(g, false, 5, silent)
    assert.equal(g.run.offer?.type, 'amp')
    assert.ok(pick(g, 0))
    assert.match(hint(g), /Rush/)
    rush()
    assert.equal(hint(g), '')
  })

  test(`Hall ${gate.zone}: Rush comes first before activation, then Crank after breach`, () => {
    const { g, stand, rush } = hall(gate)
    stand(6)
    assert.match(hint(g), /Rush/)
    rush()
    stand(6)
    assert.match(hint(g), /Crank/)
    collect(g, true, 1, silent)
    assert.match(hint(g), /Stay in the ring.*10%/)
  })
}

for (const radius of [7.99, 8, 8.01]) {
  test(`Pump House at ${radius} m: scheduled pack matches charge and cue`, () => {
    const { g, amp, stand } = hall(gates.find((gate) => gate.zone === 3))
    stand(-2.2)
    collect(g, true, 1, silent)
    stand(-radius)
    Object.assign(g.run, { elapsed: 14, pack: 4, spawnTimer: tick })
    step(g, neutral, tick, silent)
    const inside = radius <= 8
    assert.equal(amp.charge > 0.1, inside)
    assert.equal(hint(g).includes('Stay in the ring'), inside)
    assert.equal(g.run.pack, 5)
    assert.equal(g.foes.filter((f) => f.live).length, inside ? 6 : 3)
    assert.equal(g.run.spawnTimer < 3, inside)
    if (!inside) {
      stand(-8)
      step(g, neutral, tick, silent)
      assert.ok(amp.charge > 0.1)
      assert.match(hint(g), /Stay in the ring/)
      assert.equal(g.run.pack, 5)
    }
  })
}
