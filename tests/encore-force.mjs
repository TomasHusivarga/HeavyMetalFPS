import assert from 'node:assert/strict'
import { test } from 'node:test'
import { neutral, newGame } from '../scripts/model-review/house/rules.ts'
import { fight } from '../scripts/model-review/survival/combat.ts'
import { beginEncore } from '../scripts/model-review/survival/director.ts'
import { local, terrain } from '../scripts/model-review/survival/land.ts'
import { pursuit } from '../scripts/model-review/survival/pursuit.ts'
import { cast, levelY } from '../scripts/model-review/survival/roster.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { gates } from '../scripts/model-review/survival/venues.ts'
import { shoot, support } from '../scripts/model-review/survival/weapons.ts'

function stage(kind = 'snare', weapon = 'shotgun') {
  const g = newGame(weapon, createRun({ seed: 123 }))
  const f = g.foes.find((actor) => actor.kind === kind)
  Object.assign(f, { live: true, hp: 25, x: 13, z: -22 })
  Object.assign(g, { player: { x: 13, z: -18 }, yaw: 0, pitch: 0, y: levelY(f) + 0.36, hp: 85 })
  const events = []
  const emit = (name, p, y) => events.push({ name, ...p, y })
  function nail() {
    g.run.cooldown.driver = 0
    support(g, 1 / 120, emit)
  }
  return { g, f, events, emit, nail }
}

test('a centered lethal shotgun blast throws armor and scores just once', () => {
  const { g, f, emit, events } = stage()
  shoot(g, false, emit)
  assert.ok(f.shattered)
  const hit = events.find((e) => e.name === 'gib')
  assert.ok(hit.shotgun && hit.shattered)
  assert.equal(g.run.shards.length, 6)
  assert.ok(g.run.shards.every((s) => s.z === hit.z && s.vz < 0))
  assert.equal(g.run.kills, 1)
  assert.equal(g.run.manual, 1)
  assert.equal(g.hp, 88)
  assert.equal(g.run.drops.filter((d) => d.kind === 'xp').length, 1)
  g.run.pack = 1
  g.run.spawnTimer = 30
  for (let i = 0; i < 30; i++) fight(g, neutral, false, 1 / 120, emit)
  assert.ok(!events.some((e) => e.name === 'clatter'))
  for (let i = 0; i < 390; i++) fight(g, neutral, false, 1 / 120, emit)
  assert.equal(events.filter((e) => e.name === 'clatter').length, 2)
  assert.equal(g.run.shards.length, 0)
  assert.equal(g.run.kills, 1)
  assert.equal(f.live, false)
})

test('distant, grazing, nonlethal and non-shotgun impacts leave the body intact', () => {
  for (const mode of ['distant', 'side', 'high', 'alive', 'jaw', 'melee', 'elite', 'heavy']) {
    const { g, f, emit } = stage(
      mode === 'heavy' ? 'kiln' : 'snare',
      mode === 'jaw' ? 'jaw' : 'shotgun',
    )
    if (mode === 'distant') g.player.z = -14
    if (mode === 'side') g.player.x += 0.55
    if (mode === 'high') g.y = levelY(f) + 1.32
    if (mode === 'alive') f.hp = 900
    if (mode === 'elite') f.elite = true
    if (mode === 'melee') g.player.z = -20.1
    shoot(g, mode === 'melee', emit)
    assert.equal(f.hp > 0, mode === 'alive', mode)
    assert.ok(!f.shattered, mode)
    assert.equal(g.run.shards.length, 0, mode)
  }
})

test('Encore starts clean even if the last blast is still airborne', () => {
  const { g, emit } = stage()
  shoot(g, false, emit)
  assert.ok(g.run.shards.length)
  g.result = 'won'
  g.run.boss = g.run.bossDown = true
  assert.ok(beginEncore(g))
  assert.equal(g.run.shards.length, 0)
})

for (const kind of ['snare', 'razorwire', 'razor'])
  test(
    'Driver carries ' +
      kind +
      ' to the wall on its actual shoulder line and holds it through a strafe',
    () => {
      for (const hz of [30, 120]) {
        const { g, f, nail, events, emit } = stage(kind)
        g.player.z = -14
        const height = levelY(f)
        nail()
        assert.equal(f.hp, 0)
        assert.ok(f.pin)
        const bolt = g.run.fx.find((e) => e.kind === 'bolt')
        if (kind !== 'razorwire')
          assert.ok(bolt.end >= height + 0.18, 'The spike should strike the rib cage')
        const pin = f.pin
        const range = Math.hypot(f.x - bolt.x, f.z - bolt.z)
        assert.ok(Math.abs(pin.dx - (f.x - bolt.x) / range) < 1e-6)
        assert.ok(Math.abs(pin.dz - (f.z - bolt.z) / range) < 1e-6)
        assert.equal(pin.z, -24)
        assert.equal(pin.height, height)
        assert.equal(g.run.kills, 1)
        assert.equal(g.run.manual, 0)
        assert.ok(!events.some((e) => e.name === 'steel'))
        const last = () => events.filter((e) => e.name === 'steel')
        g.player.x += 4
        g.yaw = 2
        for (let i = 0; i < hz; i++) {
          pursuit(g, 1 / hz, emit)
          assert.ok(f.live && f.fall < 1)
          if (pin.age < pin.duration) {
            assert.ok(f.z < -22 && f.z > pin.body.z)
            assert.equal(last().length, 0)
          } else {
            assert.equal(f.x, pin.body.x)
            assert.equal(f.z, pin.body.z)
            assert.equal(last().length, 1)
            const travel = Math.hypot(f.x - pin.start.x, f.z - pin.start.z)
            assert.ok(Math.abs(pin.height - height - travel * pin.slope) < 1e-6)
            assert.ok(Math.abs(pin.y - bolt.end - pin.distance * pin.slope) < 1e-6)
          }
        }
        assert.equal(last()[0].y, pin.y)
        assert.equal(last()[0].z, pin.z)
        assert.ok(!events.some((e) => e.name === 'fall'))
        for (let i = 0; i < hz * 0.45; i++) pursuit(g, 1 / hz, emit)
        assert.ok(!f.live)
        assert.equal(last().length, 1)
        assert.equal(g.run.kills, 1)
      }
    },
  )

test('breaking the supporting vault door releases the pin, with no late clang', () => {
  for (const ticks of [1, 26]) {
    const { g, f, nail, emit, events } = stage()
    const door = gates[0]
    const point = (d) => {
      const o = local(door.face, 0, -d)
      return { x: door.x + o.x, z: door.z + o.z }
    }
    Object.assign(f, point(2.5))
    g.player = point(7)
    g.y = terrain(f) + cast.snare.y + 0.36
    nail()
    assert.equal(f.pin?.wall, door)
    for (let i = 0; i < ticks; i++) pursuit(g, 1 / 120, emit)
    assert.ok(g.run.field.breach(door.secret))
    pursuit(g, 1 / 120, emit)
    assert.equal(f.pin, undefined)
    for (let i = 0; i < 180; i++) pursuit(g, 1 / 120, emit)
    assert.equal(events.filter((e) => e.name === 'steel').length, Number(ticks > 1))
    assert.ok(!f.live)
    assert.equal(g.run.kills, 1)
  }
})

test('a live target, open ground and a shot that would bury the body never pin', () => {
  for (const mode of ['alive', 'open', 'steep']) {
    const { g, f, nail } = stage()
    if (mode === 'alive') f.hp = 95
    if (mode === 'open') {
      f.z = -17
      g.player.z = -12
    }
    if (mode === 'steep') g.y = 3.12
    nail()
    assert.equal(f.hp > 0, mode === 'alive')
    assert.equal(f.pin, undefined)
  }
})
