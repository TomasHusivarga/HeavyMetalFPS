import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { test } from 'node:test'

test('A simulation may not import a view or form a runtime cycle', (t) => {
  const base = resolve('.runtime/disposable')
  mkdirSync(base, { recursive: true })
  const cwd = mkdtempSync(join(base, 'duel-imports-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const save = (path, text) => writeFileSync(join(cwd, path), text)
  save('.keep', '')
  mkdirSync(join(cwd, 'demo/simulation'), { recursive: true })
  save('demo/main.ts', "import './simulation/game.ts'")
  save('demo/simulation/game.ts', "import './rules.ts'")
  save('demo/view.ts', "document.title = 'playing'")
  const bundle = () =>
    spawnSync(process.execPath, [resolve('scripts/bundle-duel.mjs')], { cwd, encoding: 'utf8' })
  save('demo/simulation/rules.ts', 'export const speed = 3')
  const valid = bundle()
  assert.equal(valid.status, 0, valid.stderr)
  for (const [path, reason] of [
    ['../view.ts', /Simulation imported/],
    ['./game.ts', /Circular dependency/],
  ]) {
    save('demo/simulation/rules.ts', `import '${path}'`)
    const result = bundle()
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, reason)
  }
})
