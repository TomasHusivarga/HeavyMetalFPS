import assert from 'node:assert/strict'
import { test } from 'node:test'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'
import { suit } from '../scripts/model-review/house/roadie-motion.ts'

function march(input) {
  const g = newGame('jaw')
  g.foes = []
  g.player = { x: -12, z: 15 }
  const events = []
  // The transversal lane crosses the dock. Turn in place before testing the other axis.
  if (input.forward) g.yaw = Math.PI / 2
  for (let i = 0; i < 240; i++)
    step(g, { ...neutral, ...input }, 1 / 120, (e) => {
      if (e === 'step') events.push(i / 120)
    })
  return { events, position: g.player, rate: 1 / (events.at(-1) - events.at(-2)) }
}
test('heavy footfalls stay deliberate in every direction without slowing the player', () => {
  const walk = march({ forward: 1 })
  const strafe = march({ side: 1 })
  const sprint = march({ forward: 1, sprint: true })
  console.log('Footfalls per second', walk.rate, strafe.rate, sprint.rate)
  assert.ok(Math.abs(walk.position.x + 12 - 2 * suit.walk) < 1e-5)
  assert.ok(Math.abs(strafe.position.x - walk.position.x) < 1e-5)
  assert.ok(walk.rate > 2 && walk.rate < 2.8)
  assert.ok(strafe.rate > 2 && strafe.rate < 3.15)
  assert.ok(sprint.rate > walk.rate && sprint.rate < 3.65)
})
test('holding into a blocked path and leaving the floor produce no phantom steps', () => {
  const g = newGame()
  g.foes = []
  g.player = { x: 0, z: 30 - suit.radius }
  let contacts = 0
  const count = (e) => {
    if (e === 'step') contacts++
  }
  for (let i = 0; i < 120; i++) step(g, { ...neutral, forward: -1 }, 1 / 120, count)
  assert.equal(contacts, 0)
  for (let i = 0; i < 53; i++) step(g, { ...neutral, forward: 1, jump: i === 0 }, 1 / 120, count)
  assert.equal(contacts, 0)
})
