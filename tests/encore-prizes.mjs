import assert from 'node:assert/strict'
import { test } from 'node:test'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { shoot } from '../scripts/model-review/survival/weapons.ts'

const quiet = () => {}

function suit(id, weapon = 'jaw') {
  const run = createRun(),
    g = newGame(weapon, run)
  Object.assign(run, { pack: 1, spawnTimer: 30 })
  run.cooldown.driver = 30
  if (id) run.stages.find((a) => a.id === id).claimed = true
  g.pitch = -0.145
  const spawn = (x, z, hp = 300, kind = 'snare') => {
    const f = g.foes.find((o) => !o.live && o.kind === kind)
    Object.assign(f, { x, z, hp, max: hp, live: true, awake: true, stun: 20 })
    return f
  }
  return { g, spawn }
}
function move(g, ticks, keys = {}) {
  for (let i = 0; i < ticks; i++) step(g, { ...neutral, ...keys }, 1 / 120, quiet)
}

test('Stage Dive hits on landing only, keeps its cooldown through jumping and respects a solid wall', () => {
  const { g, spawn } = suit('hammer')
  g.player = { x: 20, z: 15 }
  const close = spawn(19, 12)
  const behind = spawn(27.5, 15)
  const far = spawn(10, 11)
  move(g, 1, { jump: true })
  assert.ok(g.feet > 0)
  for (let i = 0; i < 100 && g.feet; i++) {
    assert.equal(close.hp, 300)
    move(g, 1)
  }
  assert.equal(g.feet, 0)
  assert.equal(close.hp, 188)
  assert.equal(behind.hp, 300)
  assert.equal(far.hp, 300)
  assert.ok(g.run.dive > 2.9)
  assert.ok(g.run.fx.some((f) => f.kind === 'dive'))
  move(g, 98, { jump: true })
  assert.equal(close.hp, 188)
  move(g, 270)
  move(g, 1, { jump: true })
  move(g, 80)
  assert.equal(close.hp, 76)
})
test('Stage Dive does not trigger on the end of a ground Rush or a jump in an ordinary run', () => {
  for (const id of ['', 'hammer']) {
    const { g, spawn } = suit(id)
    const f = spawn(-3, 24)
    move(g, 1, id ? { dodge: true, forward: 1 } : { jump: true })
    move(g, 110)
    assert.equal(f.hp, 300)
    assert.equal(g.run.dive, 0)
  }
})
for (const [first, second] of [
  [10, 300],
  [300, 10],
  [300, 300],
]) {
  test(`Stage Dive flags a lethal hit across the whole landing (${first}, ${second} HP)`, () => {
    const { g, spawn } = suit('hammer')
    const left = spawn(-3, 27, first)
    const right = spawn(3, 27, second)
    Object.assign(g, { feet: 0.02, vy: -4 })
    move(g, 1)
    assert.equal(g.feet, 0)
    assert.equal(left.hp, Math.max(first - 112, 0))
    assert.equal(right.hp, Math.max(second - 112, 0))
    const kills = [first, second].filter((hp) => hp <= 112).length
    assert.equal(g.run.manual, kills)
    assert.ok(g.hit > 0)
    assert.equal(g.kill, kills > 0)
  })
}

test('a survivor in Stage Dive cannot mask a gun kill on the landing tick', () => {
  const { g, spawn } = suit('hammer')
  const target = spawn(0, 17, 10)
  const survivor = spawn(3, 27)
  Object.assign(g, { feet: 0.02, vy: -4 })
  move(g, 1, { fire: true })
  assert.equal(g.feet, 0)
  assert.equal(target.hp, 0)
  assert.equal(target.killer, 'gun')
  assert.equal(survivor.hp, 188)
  assert.equal(g.run.manual, 1)
  assert.ok(g.hit > 0 && g.kill)
})

for (const weapon of ['jaw', 'shotgun'])
  test(
    weapon +
      ' forks once from the first target even through a kill, ignores melee and never crosses cover',
    () => {
      const { g, spawn } = suit('split', weapon)
      g.run.rank.slugs = 2
      const origin = spawn(0, 18, 1)
      spawn(0, 14, 1000)
      const left = spawn(-3, 18)
      const right = spawn(3, 18)
      const far = spawn(7, 18)
      const waking = spawn(0, 17)
      waking.spawn = 1
      shoot(g, false, quiet)
      const links = g.run.fx.filter((f) => f.kind === 'arc')
      assert.equal(origin.hp, 0)
      assert.equal(links.length, 2)
      assert.ok(links.every((p) => p.x === origin.x && p.z === origin.z))
      assert.ok(left.hp < 300 && right.hp < 300)
      assert.equal(far.hp, 300)
      assert.equal(waking.hp, 300)
      assert.equal(g.run.autoDamage, 0)
      const second = suit('split', weapon)
      second.g.player = { x: 20, z: 22 }
      const target = second.spawn(20, 15)
      const behind = second.spawn(27.5, 15)
      shoot(second.g, false, quiet)
      assert.ok(target.hp < 300)
      assert.equal(behind.hp, 300)
      second.g.player = { x: 20, z: 17 }
      const side = second.spawn(17, 15)
      shoot(second.g, true, quiet)
      assert.equal(side.hp, 300)
    },
  )
test('Fork Shot never triggers before the Split Rail kill or off the shot that wins it', () => {
  const { g, spawn } = suit('')
  const boss = spawn(0, 18, 40, 'reliquary')
  const side = spawn(4, 18)
  Object.assign(boss, { variant: 'split', elite: true })
  g.run.stages.find((a) => a.id === 'split').slot = boss.id
  g.pitch = -0.05
  shoot(g, false, quiet)
  assert.equal(boss.hp, 0)
  assert.equal(side.hp, 300)
})
