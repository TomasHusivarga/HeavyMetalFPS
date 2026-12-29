import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { weapon } from '../scripts/model-review/house/gun.ts'
import { smokeTrail } from '../scripts/model-review/house/muzzle.ts'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { Mesh, NullEngine, Scene, Vector3 } = game('@babylonjs/core')

test('powder follows each firing port and clears before cycling', (t) => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  engine.createCanvas = (width, height) => ({
    width,
    height,
    getContext: () => ({
      createRadialGradient: () => ({ addColorStop() {} }),
      translate() {},
      rotate() {},
      save() {},
      restore() {},
      scale() {},
      fillRect() {},
    }),
  })
  const scene = new Scene(engine)
  const root = new Mesh('receiver', scene)
  const breech = new Mesh('hinge', scene)
  breech.parent = root
  const pass = (x) => x
  const draw = weapon(scene, new Mesh('eye', scene), pass, pass, pass, {
    root,
    breech,
    meshes: [],
    action: [],
  })
  const g = newGame()
  const tick = (input = neutral) => step(g, input, 1 / 120, () => {})
  const powder = scene.meshes.filter((m) => m.name === 'mist')
  const visible = () => powder.filter((p) => p.isVisible && p.isEnabled())
  draw(g)
  assert.equal(visible().length, 0)
  for (const side of [1, -1]) {
    tick({ ...neutral, fire: true })
    draw(g)
    const blast = scene.getMeshByName('blast')
    assert.ok(blast.isEnabled())
    assert.equal(blast.parent.position.x, side * 0.053)
    for (let frame = 1; frame <= 39; frame++) {
      tick()
      draw(g)
      if (frame === 1) {
        const [puff] = visible()
        assert.equal(puff.parent, blast.parent)
        assert.ok(Vector3.Distance(puff.position, blast.position) < 0.01)
      }
      if (frame === 12) {
        assert.equal(visible().length, 2)
        assert.ok(!blast.isEnabled())
        const [puff] = visible()
        assert.ok(puff.position.y > blast.position.y + 0.05)
        const frozen = puff.position.clone()
        draw(g)
        assert.deepEqual(puff.position, frozen)
        draw({ ...g, weapon: 'jaw' })
        assert.equal(visible().length, 0)
        draw({ ...g, reload: 1 })
        assert.equal(visible().length, 0)
      }
      if (frame === 25) assert.ok(visible()[0].material.alpha < 0.05)
      if (frame >= 30) assert.equal(visible().length, 0)
    }
  }
  const jaw = new Mesh('jaw', scene)
  const smoke = smokeTrail(scene, jaw, new Vector3(0, 0.126, -0.43))
  smoke(0.26)
  const wisps = jaw.getChildMeshes()
  assert.equal(wisps.filter((m) => m.isVisible).length, 4)
  assert.equal(wisps[0].material.opacityTexture, powder[0].material.opacityTexture)
  smoke(0.31)
  assert.ok(wisps.every((m) => !m.isVisible))
})
