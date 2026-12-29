import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newGame } from '../scripts/model-review/house/rules.ts'
import {
  isRig,
  maxHealth,
  relics,
  supports,
  upgrades,
} from '../scripts/model-review/survival/gear.ts'
import { collect, draft, hint, pick, reroll } from '../scripts/model-review/survival/rewards.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { gates } from '../scripts/model-review/survival/venues.ts'

const none = () => {}
function capped(weapon = 'jaw') {
  const g = newGame(weapon, createRun({ seed: 123 }))
  Object.assign(g.run.rank, {
    driver: 4,
    saw: 4,
    coil: 4,
    plate: 3,
    magnet: 3,
    slugs: 3,
    loader: 3,
    leech: 3,
  })
  for (const id of relics) g.run.relics.add(id)
  g.hp = maxHealth(g.run.rank)
  g.reserve = weapon === 'jaw' ? 96 : 36
  g.spare.reserve = weapon === 'jaw' ? 36 : 96
  return g
}

test('Capped runs offer only useful bonuses across queued levels, cases, vaults and amps', () => {
  for (const weapon of ['jaw', 'shotgun']) {
    const g = capped(weapon)
    const r = g.run
    r.queue.push('level', 'treasure', 'vault', 'amp')
    collect(g, false, 1 / 120, none)
    assert.deepEqual(r.offer.cards.toSorted(), ['aegis', 'cache', 'gain'])
    assert.ok(pick(g, r.offer.cards.indexOf('aegis')))
    for (const type of ['treasure', 'vault', 'amp']) {
      assert.equal(r.offer.type, type)
      assert.deepEqual(r.offer.cards.toSorted(), ['cache', 'gain'])
      assert.equal(reroll(r, g), false)
      assert.ok(pick(g, r.offer.cards.indexOf(type === 'amp' ? 'cache' : 'gain')))
    }
    assert.equal(r.boost, 2)
    assert.equal(r.shield, 10)
    assert.equal(r.bank, 25)
    assert.equal(r.magnets, 1)
    assert.equal(r.rerolls, 2)
    assert.equal(r.offer, null)
  }
})

test('A repair remains useful with a spent spare gun even on unlimited reserves', () => {
  for (const weapon of ['jaw', 'shotgun']) {
    const g = capped(weapon)
    g.spare.loaded = 0
    g.run.shield = 10
    g.run.queue.push('level', 'level')
    collect(g, false, 1 / 120, none)
    assert.ok(pick(g, g.run.offer.cards.indexOf('repair')))
    assert.equal(g.spare.loaded, weapon === 'jaw' ? 2 : 6)
    assert.ok(!g.run.offer.cards.includes('repair'))
  }
})

test('Two remaining upgrades allow a bonus reroll while preserving the guaranteed evolution and relic', () => {
  const g = capped()
  const r = g.run
  r.rank.driver = 3
  r.relics.delete('chain')
  r.queue.push('vault')
  collect(g, false, 1 / 120, none)
  assert.deepEqual(r.offer.cards, ['driver', 'chain', 'gain'])
  assert.ok(reroll(r, g))
  assert.deepEqual(r.offer.cards.slice(0, 2), ['driver', 'chain'])
  assert.ok(['aegis', 'cache'].includes(r.offer.cards[2]))
  assert.equal(r.rerolls, 1)
})

test('A vault reroll can replace an ordinary rig upgrade with a fresh suit mod', () => {
  const g = capped()
  const r = g.run
  r.rank.driver = 2
  r.rank.loader = 1
  r.relics.delete('chain')
  r.relics.delete('encore')
  r.queue.push('vault')
  collect(g, false, 1 / 120, none)
  assert.deepEqual(r.offer.cards.toSorted(), ['chain', 'driver', 'encore'])
  assert.ok(reroll(r, g))
  assert.deepEqual(r.offer.cards.toSorted(), ['chain', 'encore', 'loader'])
})

test('Each starter reaches three evolved rigs and five suit mods with continued bonus picks', () => {
  for (const starter of supports) {
    const r = createRun({ starter, seed: 123 })
    const g = newGame('jaw', r)
    for (let i = 0; i < 20; i++) r.queue.push('level', 'treasure', 'vault', 'amp')
    collect(g, false, 1 / 120, none)
    for (let i = 0; i < 80; i++) {
      const { cards } = r.offer
      assert.equal(new Set(cards).size, cards.length)
      assert.ok(cards.length >= 2 && cards.length <= 3)
      assert.ok(pick(g, 0))
    }
    const equipped = upgrades.filter((key) => r.rank[key])
    assert.deepEqual(
      equipped.filter(isRig).map((key) => r.rank[key]),
      [4, 4, 4],
    )
    assert.deepEqual(
      equipped.filter((key) => !isRig(key)).map((key) => r.rank[key]),
      [3, 3, 3, 3, 3],
    )
    assert.equal(r.relics.size, 4)
    assert.equal(r.boost, 50)
    assert.equal(r.offer, null)
  }
})

test('An exhausted reroll leaves subsequent loot randomness untouched', () => {
  const rolls = []
  for (const attempt of [false, true]) {
    const r = capped().run
    r.rank.driver = r.rank.coil = r.rank.saw = 3
    r.queue.push('treasure')
    draft(r)
    if (attempt) assert.equal(reroll(r), false)
    assert.equal(r.rerolls, 2)
    rolls.push(r.random())
  }
  assert.equal(rolls[0], rolls[1])
})

test('The amp prompt includes the exact activation boundary and disappears beyond it', () => {
  const g = newGame('jaw', createRun())
  const amp = g.run.amps[0]
  g.player = { x: amp.x, z: amp.z + 8.01 }
  assert.equal(hint(g), '')
  collect(g, true, 1 / 120, none)
  assert.equal(amp.active, false)
  g.player.z = amp.z + 8
  assert.match(hint(g), /Crank/)
  collect(g, true, 1 / 120, none)
  assert.equal(amp.active, true)
  assert.match(hint(g), /Stay in the ring.*0%/)
  collect(g, false, 1, none)
  assert.match(hint(g), /Stay in the ring.*10%/)
  g.player.z = amp.z + 8.01
  assert.equal(hint(g), '')
  const charge = amp.charge
  collect(g, false, 1, none)
  assert.equal(amp.charge, charge)
})

test('The vault prompt starts within a single straight rush of each door', () => {
  const g = newGame('jaw', createRun())
  for (const gate of gates) {
    const amp = g.run.amps[gate.secret]
    const axis = gate.w < gate.d ? 'x' : 'z'
    g.player = { x: gate.x, z: gate.z }
    const direction = Math.sign(amp[axis] - gate[axis])
    g.player[axis] += direction * 4.02
    assert.doesNotMatch(hint(g), /Rush/)
    g.player[axis] = gate[axis] + direction * 3.8
    assert.match(hint(g), /Rush/)
  }
})
