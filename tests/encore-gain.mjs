import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newGame } from '../scripts/model-review/house/rules.ts'
import { hit } from '../scripts/model-review/survival/damage.ts'
import { selection } from '../scripts/model-review/survival/draft.ts'
import { pick } from '../scripts/model-review/survival/rewards.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'

const none = () => {}

function offerGain(g) {
  g.run.offer = { type: 'level', cards: ['gain', 'cache'], next: false }
}

test('Gain Stage adds six points through pick 40, then one per pick to guns and rigs', () => {
  const g = newGame('jaw', createRun({ seed: 123 }))
  const press = g.foes.at(-1)
  Object.assign(press, { live: true, spawn: 0, hp: 10000 })
  for (const [count, damage] of [
    [0, 100],
    [1, 106],
    [39, 334],
    [40, 340],
    [41, 341],
    [100, 400],
  ]) {
    for (let i = g.run.boost; i < count; i++) {
      offerGain(g)
      assert.ok(pick(g, 0))
    }
    for (const source of ['gun', 'support']) {
      const before = press.hp
      hit(g, press, 100, source, none)
      assert.equal(before - press.hp, damage, `${source} after ${count} picks`)
    }
  }
})

test('The Gain Stage card shows the next increase on consecutive picks', (t) => {
  const g = newGame('jaw', createRun({ seed: 123 }))
  g.run.boost = 39
  let buttons
  const cards = {
    replaceChildren: (...items) => {
      buttons = items
    },
    querySelector: () => null,
  }
  globalThis.document = {
    querySelector: () => ({ open: true }),
    getElementById: (id) => (id === 'cards' ? cards : {}),
    createElement: () => ({ dataset: {}, classList: { toggle: none } }),
  }
  t.after(() => {
    delete globalThis.document
  })
  const view = selection((index) => pick(g, index), none)
  for (const bonus of [6, 1, 1]) {
    offerGain(g)
    view.show(g.run)
    assert.ok(buttons[0].innerHTML.includes(`+${bonus}%`), `pick ${g.run.boost + 1}`)
    buttons[0].onclick()
  }
  assert.equal(g.run.boost, 42)
})
