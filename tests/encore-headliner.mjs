import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inputState } from '../scripts/model-review/house/input.ts'
import { newGame, step } from '../scripts/model-review/house/rules.ts'
import { radiansPerPixel } from '../scripts/model-review/look.ts'
import { openCareer } from '../scripts/model-review/survival/career.ts'
import { pick } from '../scripts/model-review/survival/rewards.ts'
import { duration } from '../scripts/model-review/survival/run.ts'
import { livePilot, ticks } from './encore-route.mjs'
import { tour } from './encore-tour.mjs'

export { ticks }

const silent = () => {}

function move(controls, input) {
  const { forward = 0, side = 0, sprint, fire, dodge, jump, melee, use, equip } = input
  for (const [code, on] of Object.entries({
    KeyW: forward > 0,
    KeyS: forward < 0,
    KeyD: side > 0,
    KeyA: side < 0,
    ShiftLeft: sprint,
    Mouse0: fire,
  }))
    (on ? controls.press : controls.lift)(code)
  for (const [code, on] of Object.entries({
    KeyQ: dodge,
    Space: jump,
    KeyF: melee,
    KeyE: use,
    Digit1: equip === 'jaw',
    Digit2: equip === 'shotgun',
  }))
    if (on) {
      controls.press(code)
      controls.lift(code)
    }
}

export function drive(g, input, controls) {
  if (input.pick !== undefined) {
    assert.equal(g.run.offer?.cards[input.pick], input.card)
    assert.ok(pick(g, input.pick, silent))
    return 0
  }
  assert.ok(!g.run.offer)
  // Match window.drive's integer mouse events, including pitch clamping per sample.
  const { dx = 0, dy = 0 } = input
  const samples = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 96))
  for (let i = 1; i <= samples; i++) {
    const part = (d) => Math.round((d * i) / samples) - Math.round((d * (i - 1)) / samples)
    g.yaw += part(dx) * radiansPerPixel
    g.pitch = Math.max(-1.55, Math.min(1.32, g.pitch - part(dy) * radiansPerPixel))
  }
  move(controls, input)
  let count = 0
  for (; count < ticks && !g.run.offer && g.result === 'playing'; count++) {
    step(g, controls.read(false), 1 / 120, silent)
    controls.equipped(g.weapon)
  }
  controls.lift('Mouse0')
  if (g.run.offer) controls.clear()
  return count
}

export function headliner() {
  const { frames, marks, stats: circuit } = tour()
  const save = new Map()
  const store = () => ({
    getItem: (key) => save.get(key) ?? null,
    setItem: (key, value) => save.set(key, value),
  })
  const career = openCareer(store)
  assert.deepEqual(career.data.skins, ['stock'])
  assert.equal(career.data.patch, null)
  const run = career.start(circuit.seed)
  assert.equal(run.difficulty, 'loud')
  assert.equal(run.starter, 'driver')
  const g = newGame('jaw', run)
  const controls = inputState()
  let steps = 0
  for (const input of frames) steps += drive(g, input, controls)
  assert.equal(g.result, 'playing')
  assert.equal(g.time, circuit.seconds)
  assert.equal(g.hp, circuit.hp)
  assert.equal(run.hidden, 4)
  assert.equal(run.circuits.size, 4)
  assert.equal(career.bank(g), undefined)
  assert.equal(save.size, 0)

  const pilot = livePilot()
  const maxFrames = ((duration + 120) * 120) / ticks
  while (g.result === 'playing' && frames.length < maxFrames) {
    const input = pilot(g)
    frames.push(input)
    steps += drive(g, input, controls)
  }
  const stats = {
    seed: run.seed,
    starter: run.starter,
    difficulty: run.difficulty,
    result: g.result,
    steps,
    seconds: g.time,
    hp: g.hp,
    offers: frames.filter((f) => f.pick !== undefined).length,
    kills: run.kills,
    manual: run.manual,
    level: run.level,
    bank: run.bank,
    vaults: run.hidden,
    circuits: [...run.circuits],
    bossDown: run.bossDown,
  }
  assert.equal(g.result, 'won', JSON.stringify(stats))
  assert.ok(run.bossDown && run.manual > 0)
  assert.equal(run.loops, 0)
  const { unlocked } = career.bank(g)
  assert.deepEqual(unlocked.slice(-2), ['gold', 'access'])
  assert.equal(career.bank(g), undefined)
  const restored = openCareer(store)
  assert.equal(restored.data.clears, 1)
  assert.ok(restored.paint('access'))
  assert.equal(openCareer(store).data.paint, 'access')
  return { frames, marks, stats }
}

if (import.meta.main) {
  test('All Access survives reload after four vaults, four amps and the Last Press on Loud', () => {
    headliner()
  })
}
