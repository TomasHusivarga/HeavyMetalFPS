import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inputState } from '../scripts/model-review/house/input.ts'
import { neutral, newGame, prompt } from '../scripts/model-review/house/rules.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { gates } from '../scripts/model-review/survival/venues.ts'
import {
  action,
  applyBindings,
  bindingLabel,
  changeBinding,
  defaultBindings,
} from '../scripts/model-review/tour/bindings.ts'

test('default actions match both games and reserve turning and menu keys', () => {
  const keys =
    'KeyW KeyS KeyA KeyD ShiftLeft KeyC Space KeyQ Digit1 Digit2 KeyE KeyR KeyF Tab KeyM Mouse0 Mouse2'
  assert.deepEqual(
    keys.split(' ').map(action),
    'forward back left right sprint crouch jump rush jaw shotgun use reload bash map mute fire aim'.split(
      ' ',
    ),
  )
  assert.equal(action('ShiftRight'), 'sprint')
  for (const key of ['Escape', 'ArrowLeft', 'ArrowRight', 'toString']) {
    assert.equal(action(key), undefined)
  }
})

test('draft swaps preserve both actions and apply as a snapshot', () => {
  const draft = defaultBindings()
  assert.equal(changeBinding(draft, 'fire', 'KeyE'), 'use')
  assert.equal(changeBinding(draft, 'reload', 'ShiftRight'), 'sprint')
  assert.equal(changeBinding(draft, 'map', 'Mouse1'), undefined)
  assert.equal(action('Mouse0'), 'fire')
  applyBindings(JSON.parse(JSON.stringify(draft)))
  changeBinding(draft, 'fire', 'KeyG')
  assert.equal(action('Mouse0'), 'use')
  assert.equal(action('KeyE'), 'fire')
  assert.equal(action('ShiftLeft'), 'reload')
  assert.equal(action('ShiftRight'), 'reload')
  assert.equal(action('KeyR'), 'sprint')
  assert.equal(action('Mouse1'), 'map')
  assert.equal(action('Tab'), undefined)
  assert.equal(bindingLabel('fire'), 'E')
  assert.equal(bindingLabel('use'), 'LMB')
  applyBindings(defaultBindings())
  assert.equal(action('Tab'), 'map')
})

test('old, corrupt, reserved and conflicting saves cannot strand an action', () => {
  const valid = { ...defaultBindings(), fire: 'KeyG' }
  for (const value of [
    null,
    undefined,
    { fire: 'KeyG' },
    ...[
      'Escape',
      'ArrowLeft',
      'ShiftRight',
      'KeyR',
      'Mouse3',
      'MetaLeft',
      'AltRight',
      'F5',
      '<img>',
      ['KeyJ'],
    ].map((use) => ({ ...valid, use })),
  ]) {
    applyBindings(valid)
    assert.equal(action('KeyG'), 'fire')
    applyBindings(value)
    assert.equal(action('Mouse0'), 'fire')
    assert.equal(action('KeyE'), 'use')
  }
})

test('reserved input leaves an edited draft intact', () => {
  const draft = defaultBindings()
  changeBinding(draft, 'use', 'Numpad7')
  for (const key of ['Escape', 'ArrowRight', 'F11', 'ControlLeft', 'Mouse4', '']) {
    changeBinding(draft, 'use', key)
  }
  applyBindings(draft)
  assert.equal(action('Numpad7'), 'use')
  assert.equal(bindingLabel('use'), 'Num 7')
  applyBindings(defaultBindings())
})

test('A tap lasts one step and a held trigger survives until release or pause', () => {
  const input = inputState()
  applyBindings({ ...defaultBindings(), fire: 'KeyG', use: 'Mouse0', rush: 'Mouse1' })
  for (const code of ['KeyG', 'Mouse0', 'Mouse1', 'Space']) {
    input.press(code)
    input.lift(code)
  }
  const expected = { ...neutral, aim: false, dodge: false, equip: undefined }
  assert.deepEqual(input.read(false), {
    ...expected,
    fire: true,
    use: true,
    dodge: true,
    jump: true,
  })
  assert.deepEqual(input.read(false), expected)
  for (const code of ['KeyG', 'KeyA', 'KeyW', 'Mouse2', 'ShiftRight', 'ShiftLeft'])
    input.press(code)
  input.lift('ShiftLeft')
  assert.deepEqual(input.read(true), {
    ...expected,
    sprint: true,
    forward: 1,
    side: -1,
    fire: true,
  })
  assert.equal(input.read(false).aim, true)
  input.lift('ShiftRight')
  assert.equal(input.read(true).aim, true)
  assert.equal(input.read(false).fire, true)
  input.clear()
  assert.deepEqual(input.read(false), expected)
  applyBindings(defaultBindings())
})

test('Circuit and vault directions use the selected bindings', () => {
  const g = newGame('jaw', createRun())
  const hint = () => prompt(g, 'LMB', 'Shift')
  g.player = { ...g.run.amps[0] }
  assert.match(hint(), /\[ LMB \].*amp/)
  const gate = gates[0]
  g.player = { x: gate.x, z: gate.z + 2 }
  assert.match(hint(), /\[ Shift \].*cracked steel/)
  g.run.field.breach(gate.secret)
  assert.doesNotMatch(hint(), /cracked steel/)
})
