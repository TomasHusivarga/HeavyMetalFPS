import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newGame } from '../scripts/model-review/house/rules.ts'
import { collect } from '../scripts/model-review/survival/rewards.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { gates } from '../scripts/model-review/survival/venues.ts'
import { available, waypoint } from '../scripts/model-review/survival/waypoint.ts'

const silent = () => {}

test('Map pins follow the facing direction and can be replaced, cleared or left unset', () => {
  const run = createRun()
  const g = newGame('jaw', run)
  const pin = waypoint()
  assert.equal(pin.bearing(g), undefined)
  const amp = run.amps[1]
  pin.toggle(run, amp)
  g.player = { x: amp.x - 12, z: amp.z }
  for (const [yaw, expected] of [
    [0, 90],
    [90, 0],
    [180, -90],
    [-90, 180],
    [450, 0],
  ]) {
    g.yaw = (yaw * Math.PI) / 180
    const { angle, meters } = pin.bearing(g)
    assert.equal(meters, 12)
    assert.ok(Math.cos(angle - (expected * Math.PI) / 180) > 0.99999)
  }
  g.player = { x: amp.x, z: amp.z + 24 }
  g.yaw = 0
  assert.deepEqual(pin.bearing(g), { meters: 24, angle: 0, kind: 'Amp' })
  const box = run.cases.find((c) => !c.hidden)
  pin.toggle(run, box)
  assert.equal(pin.bearing(g).kind, 'Case')
  pin.toggle(run, box)
  assert.equal(pin.current(run), undefined)
  pin.toggle(run, amp)
  assert.equal(pin.bearing(newGame('jaw', createRun())), undefined)
  assert.equal(pin.bearing(g), undefined)
  pin.toggle(run, box)
  assert.equal(pin.bearing(newGame()), undefined)
})

test('Only breached vaults can be pinned, and collection removes a treasure pin', () => {
  for (const gate of gates) {
    const run = createRun()
    const g = newGame('jaw', run)
    const pin = waypoint()
    const box = run.cases.find((c) => c.hidden && c.zone === gate.zone)
    pin.toggle(run, box)
    assert.equal(pin.current(run), undefined)
    run.field.breach(gate.secret)
    assert.deepEqual(
      run.cases.filter((c) => c.hidden && available(run, c)),
      [box],
    )
    pin.toggle(run, box)
    assert.equal(pin.current(run), box)
    g.player = { x: box.x, z: box.z }
    collect(g, false, 1 / 120, silent)
    assert.ok(box.opened)
    assert.equal(pin.bearing(g), undefined)
    assert.equal(available(run, box), false)
  }
})

test('A charging amp stays pinned until its circuit is live', () => {
  const run = createRun()
  const g = newGame('jaw', run)
  const amp = run.amps[0]
  const pin = waypoint()
  pin.toggle(run, amp)
  g.player = { x: amp.x, z: amp.z }
  for (let frame = 0; frame < 599; frame++) collect(g, frame === 0, 1 / 60, silent)
  assert.equal(pin.current(run), amp)
  collect(g, false, 1 / 60, silent)
  assert.ok(run.circuits.has(amp.zone))
  assert.equal(pin.bearing(g), undefined)
  pin.toggle(run, amp)
  assert.equal(pin.current(run), undefined)
})

test('B-side pins guide a challenge, disappear on use and cannot follow a claimed stage to a new run', () => {
  const g = newGame('jaw', createRun())
  const pin = waypoint()
  for (const s of g.run.stages) {
    pin.toggle(g.run, s)
    g.player = { x: s.x, z: s.z + 12 }
    assert.deepEqual(pin.bearing(g), { angle: 0, meters: 12, kind: s.name })
    s.slot = 9
    assert.equal(pin.bearing(g), undefined)
    s.slot = -1
    assert.equal(pin.current(g.run), undefined)
    pin.toggle(g.run, s)
    s.claimed = true
    assert.equal(pin.bearing(g), undefined)
    pin.toggle(g.run, s)
    assert.equal(pin.bearing(g), undefined)
  }
  const fresh = createRun()
  pin.toggle(fresh, fresh.stages[0])
  assert.equal(pin.current(createRun()), undefined)
})

test('Unstarted B-sides go off the route for the Last Press and reopen on Encore', () => {
  const run = createRun()
  const pin = waypoint()
  const [site] = run.stages
  pin.toggle(run, site)
  assert.equal(pin.current(run), site)
  run.boss = true
  assert.equal(available(run, site), false)
  assert.equal(pin.current(run), undefined)
  assert.ok(available(run, run.amps[0]))
  run.boss = false
  run.endless = true
  assert.ok(available(run, site))
  assert.equal(pin.current(run), undefined)
})
