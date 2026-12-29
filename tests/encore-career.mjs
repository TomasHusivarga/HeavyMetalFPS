import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newGame } from '../scripts/model-review/house/rules.ts'
import { careerKey, earnings, openCareer, prices } from '../scripts/model-review/survival/career.ts'
import { beginEncore } from '../scripts/model-review/survival/director.ts'
import { collect, draft, pick } from '../scripts/model-review/survival/rewards.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'

test('An already fitted Road Steel patch starts the next run at full health', () => {
  const run = createRun()
  run.rank.plate = 1
  assert.equal(newGame('jaw', run).hp, 125)
  assert.equal(newGame('jaw', createRun()).hp, 100)
  assert.equal(newGame().hp, 100)
})

function shelf(value = null) {
  return () => ({
    getItem(key) {
      assert.equal(key, careerKey)
      return value
    },
    setItem(key, text) {
      assert.equal(key, careerKey)
      value = text
    },
  })
}
function complete(career, scrap = 40, result = 'dead') {
  const g = newGame('jaw', career.start(12))
  g.run.bank = scrap
  g.result = result
  return g
}

test('Finished runs bank once on death or victory. Pause, abandonment and House Lights earn nothing', () => {
  const storage = shelf()
  const career = openCareer(storage)
  const g = complete(career, 33, 'playing')
  assert.equal(career.bank(g), undefined)
  assert.equal(career.bank({ ...newGame(), result: 'won' }), undefined)
  assert.equal(openCareer(storage).data.scrap, 0)
  g.result = 'dead'
  g.run.peak = 13
  g.run.kills = 25
  assert.deepEqual(career.bank(g), { earned: 41, unlocked: [] })
  assert.equal(career.bank(g), undefined)
  const stored = openCareer(storage).data
  assert.equal(stored.scrap, 41)
  assert.equal(stored.best, 25)
  assert.equal(stored.chain, 13)
  assert.deepEqual(stored.skins, ['stock'])
})

test('All difficulties pay whole scrap fairly across encores, with one clear per initial set', () => {
  for (const [difficulty, total] of [
    ['road', 100],
    ['loud', 125],
    ['brutal', 165],
  ]) {
    const storage = shelf()
    const career = openCareer(storage)
    career.select({ difficulty, starter: 'saw' })
    const g = complete(career, 39, 'won')
    assert.equal(g.run.rank.saw, 1)
    assert.equal(g.run.rank.driver, 0)
    assert.deepEqual(career.bank(g), { earned: Math.floor((39 * total) / 100), unlocked: ['gold'] })
    assert.equal(earnings(g.run), 0)
    for (const [loops, bank, result] of [
      [1, 84, 'won'],
      [2, 100, 'dead'],
    ]) {
      Object.assign(g.run, { banked: false, loops, bank })
      g.result = result
      assert.deepEqual(career.bank(g).unlocked, [])
    }
    const { data } = openCareer(storage)
    assert.equal(data.clears, 1)
    assert.equal(data.encore, 1)
    assert.equal(data.scrap, total)
    assert.equal(data.difficulty, difficulty)
  }
})

test('A real vault unlocks its own finish, other treasure does not. Restart preserves the selection', () => {
  for (const [zone, paint] of [
    [1, 'wax'],
    [2, 'noise'],
    [3, 'water'],
    [4, 'wood'],
  ]) {
    const storage = shelf()
    const career = openCareer(storage)
    assert.equal(career.paint(paint), false)
    const g = newGame('jaw', career.start(4))
    const r = g.run
    const vault = r.cases.find((b) => b.zone === zone && b.hidden)
    Object.assign(g.player, { x: vault.x, z: vault.z })
    collect(g, false, 1 / 120, () => {})
    assert.equal(r.offer.type, 'vault')
    assert.ok(pick(g, 0))
    r.cases.find((b) => !b.hidden && b.zone === 1).opened = true
    g.result = 'dead'
    assert.deepEqual(career.bank(g).unlocked, [paint])
    assert.equal(career.paint(paint), true)
    assert.equal(career.paint('gold'), false)
    assert.equal(openCareer(storage).data.paint, paint)
  }
})

function power(g, amps) {
  for (const amp of amps) {
    Object.assign(g.player, { x: amp.x, z: amp.z })
    for (let i = 0; i < 1200; i++) collect(g, i === 0, 1 / 120, () => {})
    assert.ok(g.run.circuits.has(amp.zone))
    assert.equal(g.run.offer.type, 'amp')
    assert.ok(pick(g, 0))
  }
}

test('All Access follows Last Press on a four-amp win and stays earned across restarts', () => {
  const storage = shelf()
  const career = openCareer(storage)
  const g = newGame('jaw', career.start(12))
  power(g, g.run.amps)
  assert.equal(career.bank(g), undefined)
  assert.equal(career.paint('access'), false)
  g.result = 'won'
  assert.deepEqual(career.bank(g).unlocked, ['gold', 'access'])
  assert.equal(career.bank(g), undefined)
  assert.ok(career.paint('access'))
  const fresh = openCareer(storage)
  assert.equal(fresh.data.paint, 'access')
  const replay = newGame('jaw', fresh.start(13))
  power(replay, replay.run.amps)
  replay.result = 'won'
  assert.deepEqual(fresh.bank(replay).unlocked, [])
})

test('An old career needs all four amps in one run, including any Encores', () => {
  const storage = shelf(
    JSON.stringify({ skins: ['stock', 'wood', 'gold'], paint: 'wood', clears: 1 }),
  )
  const career = openCareer(storage)
  assert.equal(career.data.paint, 'wood')
  assert.equal(career.paint('access'), false)
  const lost = newGame('jaw', career.start(12))
  power(lost, lost.run.amps)
  lost.result = 'dead'
  assert.deepEqual(career.bank(lost).unlocked, [])
  const g = newGame('jaw', career.start(13))
  power(g, g.run.amps.slice(0, 3))
  Object.assign(g.run, { boss: true, bossDown: true, finale: 0 })
  g.result = 'won'
  assert.deepEqual(career.bank(g).unlocked, [])
  assert.ok(beginEncore(g))
  power(g, g.run.amps.slice(3))
  assert.equal(career.paint('access'), false)
  g.result = 'won'
  assert.deepEqual(career.bank(g).unlocked, ['access'])
  const { data } = openCareer(storage)
  assert.equal(data.clears, 2)
  assert.equal(data.paint, 'wood')
  assert.deepEqual(data.skins, ['stock', 'wood', 'access', 'gold'])
})

test('Earned patches are permanent, optional and mutually exclusive, and count toward five mod slots', () => {
  const storage = shelf()
  const career = openCareer(storage)
  assert.equal(career.equip('plate'), false)
  career.bank(complete(career, 200))
  assert.equal(career.equip('plate'), true)
  assert.equal(career.data.scrap, 250 - prices.plate)
  assert.ok(career.equip('magnet'))
  assert.equal(career.data.scrap, 0)
  assert.equal(career.equip('rush'), false)
  const fresh = openCareer(storage)
  assert.equal(fresh.start(2).rank.magnet, 1)
  assert.equal(fresh.start(2).rank.plate, 0)
  assert.ok(fresh.equip('plate'))
  const g = newGame('jaw', fresh.start(3))
  assert.equal(g.hp, 125)
  assert.equal(g.run.rank.magnet, 0)
  Object.assign(g.run.rank, { rush: 3, leech: 3, tempo: 3, slugs: 3 })
  for (let i = 0; i < 50; i++) {
    g.run.queue.push('level')
    draft(g.run, g)
    assert.ok(!g.run.offer.cards.some((c) => c === 'loader' || c === 'magnet'))
    g.run.offer = null
  }
  assert.equal(fresh.equip(null), true)
  assert.equal(openCareer(storage).start(4).rank.plate, 0)
  assert.equal(g.run.rank.plate, 1)
})

test('Invalid saves grant no unowned patch, unknown starter, unlocked paint or invalid currency', () => {
  for (const value of [
    'not json',
    'null',
    '[]',
    JSON.stringify({
      scrap: -22,
      starter: '__proto__',
      difficulty: ['brutal'],
      owned: ['not-a-patch'],
      patch: 'plate',
      paint: 'gold',
      skins: 'gold',
      clears: '42',
    }),
  ]) {
    const career = openCareer(shelf(value))
    assert.deepEqual(career.data, openCareer(shelf()).data)
    assert.equal(career.start(11).difficulty, 'loud')
  }
})

test('Restricted storage retains purchases in-session and other tabs preserve fresh earnings', () => {
  const deny = () => {
    throw new Error('no access')
  }
  for (const access of [
    deny,
    () => ({ getItem: deny }),
    () => ({ getItem: () => null, setItem: deny }),
  ]) {
    const career = openCareer(access)
    career.bank(complete(career, 16))
    assert.equal(career.persistent, false)
    assert.equal(career.equip('magnet'), true)
    assert.equal(career.start(6).rank.magnet, 1)
  }
  const storage = shelf()
  const a = openCareer(storage),
    b = openCareer(storage)
  a.bank(complete(a, 16))
  b.select({ starter: 'quake', difficulty: 'brutal' })
  assert.equal(b.data.scrap, 20)
  assert.ok(a.equip('magnet'))
  assert.equal(a.start(4).starter, 'quake')
  assert.equal(b.start(8).rank.magnet, 1)
})
