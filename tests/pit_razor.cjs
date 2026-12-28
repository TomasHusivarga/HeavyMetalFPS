const { test } = require('node:test')
const assert = require('node:assert/strict')
const { createDuel } = require('../demo/simulation/duel.ts')

function duel(options) {
  const game = createDuel(options)
  game.start()
  return game
}
function tick(game, count) {
  for (let i = 0; i < count; i++) game.advance(1 / 120)
}
function windup(game) {
  for (let i = 0; i < 360; i++) {
    if (game.snapshot().enemy.attack) return
    tick(game, 1)
  }
  assert.fail('No wind-up within three seconds')
}

test('A missed shot consumes a shell and reload blocks fire until latched', () => {
  const game = duel()
  game.turn(Math.PI)
  game.shoot()
  tick(game, 60)
  game.reload()
  game.shoot()
  assert.equal(game.snapshot().player.shells, 1)
  assert.equal(game.snapshot().enemy.hp, 100)
  tick(game, 124)
  game.shoot()
  assert.equal(game.snapshot().player.shells, 1)
  tick(game, 1)
  assert.equal(game.snapshot().player.shells, 2)
})
test('A sidestep during wind-up avoids a committed swing', () => {
  for (const dodge of [true, false]) {
    const game = duel()
    windup(game)
    if (dodge) game.press('KeyD')
    tick(game, 60)
    assert.equal(game.snapshot().player.hp, dodge ? 100 : 75)
  }
})
test('A point blank blast interrupts a swing and ends the duel once', () => {
  let finishes = 0
  const game = duel({
    onFinish: () => {
      finishes++
    },
  })
  windup(game)
  game.shoot()
  game.start()
  assert.equal(game.phase, 'dying')
  tick(game, 120)
  assert.equal(game.phase, 'won')
  assert.equal(game.snapshot().player.hp, 100)
  assert.equal(finishes, 1)
  game.start()
  assert.equal(game.snapshot().enemy.hp, 100)
  assert.equal(game.snapshot().particles.length, 0)
})
test('Pausing freezes a pending attack and clears held inputs', () => {
  const game = duel()
  windup(game)
  game.press('Space')
  game.pause()
  const before = structuredClone(game.snapshot())
  game.shoot()
  game.turn(1)
  tick(game, 90)
  assert.deepEqual(game.snapshot(), before)
  game.start()
  tick(game, 60)
  assert.equal(game.snapshot().player.hp, 75)
  assert.equal(game.snapshot().player.shells, 2)
})
test('Firing during recoil cannot create duplicate hits or sounds', () => {
  const cues = []
  const game = duel({ sound: (name) => cues.push(name) })
  game.shoot()
  game.shoot()
  assert.equal(game.snapshot().enemy.hp, 55)
  assert.equal(game.snapshot().particles.length, 34)
  assert.deepEqual(cues, ['roar', 'shot', 'crash'])
})
test('Empty weapon reloads automatically and sessions never share inputs', () => {
  const game = duel()
  const other = duel()
  game.turn(Math.PI)
  game.press('Space')
  tick(game, 99)
  game.release('Space')
  assert.equal(game.snapshot().player.shells, 0)
  assert.ok(game.snapshot().player.reload > 0)
  tick(game, 126)
  assert.equal(game.snapshot().player.shells, 2)
  tick(other, 99)
  assert.equal(other.snapshot().player.shells, 2)
  assert.equal(other.snapshot().enemy.hp, 100)
})
test('Movement and melee damage agree at 30, 60 and 120 Hz', () => {
  for (const hz of [30, 60, 120]) {
    const moving = duel()
    moving.press('KeyW')
    moving.press('KeyD')
    const idle = duel()
    for (let i = 0; i < hz * 3; i++) {
      if (i < hz) moving.advance(1 / hz)
      idle.advance(1 / hz)
    }
    const { x, z } = moving.snapshot().player
    assert.ok(Math.abs(Math.hypot(x, z + 5) - 5) < 1e-8)
    assert.equal(idle.snapshot().player.hp, 75)
  }
})
test('Long frames are capped, walls stop movement and defeat resets cleanly', () => {
  const game = duel()
  game.advance(10)
  assert.ok(Math.abs(game.snapshot().time - 0.09) < 1e-8)
  game.press('KeyS')
  tick(game, 200)
  assert.equal(game.snapshot().player.z, -9.38)
  tick(game, 1200)
  assert.equal(game.phase, 'lost')
  game.start()
  assert.equal(game.snapshot().player.hp, 100)
  assert.equal(game.snapshot().player.z, -5)
})
