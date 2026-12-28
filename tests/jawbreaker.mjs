import assert from 'node:assert/strict'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'

const g = newGame('jaw')
const events = []
function run(frames, keys = {}) {
  for (let n = 0; n < frames; n++) step(g, { ...neutral, ...keys }, 1 / 120, (e) => events.push(e))
}
assert.equal(g.loaded, 6)
run(1, { fire: true })
assert.equal(g.loaded, 5)
run(48, { fire: true })
assert.equal(g.loaded, 5)
run(6, { fire: true })
assert.equal(g.loaded, 4)
assert.equal(events.filter((e) => e === 'shot').length, 2)
run(54)
run(1, { reload: true })
run(30, { equip: 'shotgun' })
assert.equal(g.weapon, 'jaw')
assert.equal(g.loaded, 4)
run(165)
assert.deepEqual([g.loaded, g.reserve], [6, 22])
assert.equal(events.filter((e) => e === 'load').length, 1)
run(1, { equip: 'shotgun' })
assert.deepEqual([g.loaded, g.reserve], [2, 8])
run(45)
run(1, { fire: true })
assert.equal(g.loaded, 1)
run(50)
run(1, { equip: 'jaw' })
assert.deepEqual([g.loaded, g.reserve], [6, 22])
run(45)
run(1, { equip: 'shotgun' })
assert.equal(g.loaded, 1)

for (const [pitch, hp] of [
  [Math.atan2(1.64 - 2.74, 8), 40],
  [Math.atan2(1.96 - 2.74, 8), -28],
  [0, 100],
]) {
  const check = newGame('jaw')
  check.pitch = pitch
  step(check, { ...neutral, fire: true }, 1 / 120, () => {})
  assert.equal(check.foes[0].hp, hp)
}
const last = newGame('jaw')
last.loaded = 1
last.reserve = 2
for (let n = 0; n < 250; n++) step(last, { ...neutral, fire: n === 0 }, 1 / 120, () => {})
assert.deepEqual([last.loaded, last.reserve], [2, 0])
