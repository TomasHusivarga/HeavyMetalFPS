import assert from 'node:assert/strict'
import { test } from 'node:test'
import { battlefield } from '../scripts/model-review/survival/field.ts'
import { local, terrain } from '../scripts/model-review/survival/land.ts'
import { cast, enemySlot, levelY } from '../scripts/model-review/survival/roster.ts'
import { studImpact } from '../scripts/model-review/survival/stud.ts'
import { barrels, gates } from '../scripts/model-review/survival/venues.ts'

const victim = (x, z, kind = 'razor') => enemySlot({ x, z }, 0, kind)
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, `${a} != ${b}`)

test('Each sealed vault catches a bolt from the nave until the door breaks', () => {
  const field = battlefield()
  for (const gate of gates) {
    const along = (distance) => {
      const step = local(gate.face, 0, -distance)
      return { x: gate.x + step.x, z: gate.z + step.z }
    }
    const from = along(7)
    const f = enemySlot(along(2.5), 0, 'snare')
    const fire = () => studImpact(field, f, from, terrain(from) + 2.38)
    const hit = fire()
    assert.equal(hit.wall, gate)
    close(hit.distance, 2)
    close(hit.x, along(0.5).x)
    close(hit.z, along(0.5).z)
    close(hit.y, levelY(f) + ((levelY(f) - terrain(from) - 2.38) * 2) / 4.5)
    assert.deepEqual(hit.body, along(0.5 + cast.snare.r))
    assert.ok(field.open(hit.body, cast.snare.r))
    field.breach(gate.secret)
    assert.equal(fire(), undefined)
  }
})

test('Diagonal contact keeps the whole body in front of the cabinet on the original shot line', () => {
  const field = battlefield()
  const f = victim(12, -22, 'razorwire')
  f.age = 0.4
  const hit = studImpact(field, f, { x: 9, z: -16 }, 2.38)
  assert.equal(hit.wall.kind, 'amp')
  close(hit.x, 13)
  close(hit.z, -24)
  close(hit.y, levelY(f) + (levelY(f) - 2.38) / 3)
  close(hit.body.z, -24 + cast.razorwire.r)
  close(hit.body.x, 13 - cast.razorwire.r / 2)
  assert.ok(field.open(hit.body, cast.razorwire.r))
})

test('Low hits stick to solid stage hardware while the open truss above stays clear', () => {
  const field = battlefield()
  const shot = (x, z, dx, dz, y = 1.17) => {
    const f = victim(x, z)
    const muzzle = { x: x - dx * 9, z: z - dz * 9 }
    return studImpact(field, f, muzzle, terrain(f) + y, terrain(f) + y)
  }
  assert.equal(shot(11, 8.2, 0, -1)?.wall.kind, 'crate')
  assert.equal(shot(11, 8.2, 0, -1, 2.25), undefined)
  assert.equal(shot(24, 10.7, 0, 1)?.wall.kind, 'pylon')
  assert.equal(shot(24, 10.7, 0, 1, 2.15), undefined)
  assert.equal(shot(27, 34, 1, 0)?.wall.kind, 'generator')
  assert.equal(shot(4, 158, 0, 1)?.wall.kind, 'rail')
  assert.equal(shot(31, -113, 0, -1)?.wall.kind, 'foundation')
  assert.equal(shot(29, -5, 1, 0), undefined)
  assert.equal(shot(29, -5, 1, 0, 2.36)?.wall.kind, 'trailer')
})

test('Live drums stop low incoming bolts while high bolts pass over them', () => {
  const props = { barrels: barrels.map((p) => ({ ...p, lit: true })) }
  const field = battlefield(props)
  const from = { x: -28.8, z: -108 }
  const fire = (kind) => studImpact(field, victim(-24.8, -98, kind), from, 8.38)
  assert.equal(fire('razor'), undefined)
  assert.equal(fire('razorwire').wall.kind, 'panel')
  props.barrels.find((b) => b.x === -26 && b.z === -101).lit = false
  assert.equal(fire('razor').wall.kind, 'panel')
})

test('A breach clears the approach to the rear wall without changing its anchor', () => {
  const field = battlefield()
  const from = { x: -31, z: -115 }
  const f = victim(-31, -126)
  assert.equal(studImpact(field, f, from, 8.38), undefined)
  field.breach(0)
  const hit = studImpact(field, f, from, 8.38)
  assert.equal(hit.wall.kind, 'panel')
  close(hit.z, -128)
  close(hit.body.z, -128 + cast.razor.r)
})

test('Reject a body overhanging a panel edge and a rising shot above the cabinet', () => {
  const field = battlefield()
  const from = { x: 6.15, z: -16 }
  assert.equal(studImpact(field, victim(9.15, -22), from, 2.38), undefined)
  const f = victim(15, 27, 'razorwire')
  const muzzle = { x: 15, z: 26.2 }
  assert.equal(studImpact(field, f, muzzle, 0.3), undefined)
  assert.equal(studImpact(field, f, muzzle, 2.38).wall.kind, 'amp')
})

test('Reject unsupported bodies, corners, shallow angles, excessive travel and blocked shots', () => {
  const field = battlefield()
  const from = { x: 13, z: -14 }
  const f = victim(13, -22)
  assert.ok(studImpact(field, f, from, 2.38))
  for (const target of [
    { ...f, elite: true },
    { ...f, variant: 'fuse', kind: 'razorwire' },
    { ...f, kind: 'kiln' },
    { ...f, z: -19 },
    { ...f, z: -23.8 },
  ])
    assert.equal(studImpact(field, target, from, 2.38), undefined)
  assert.equal(studImpact(field, f, f, 2.38), undefined)
  assert.equal(studImpact(field, f, { x: 13, z: -21 }, 2.38), undefined)
  assert.equal(studImpact(field, f, { x: 13, z: -33 }, 2.38), undefined)
  assert.equal(studImpact(field, victim(9.6, -22), { x: 9.6, z: -15 }, 2.38), undefined)
  assert.equal(studImpact(field, victim(11, -23), { x: 3, z: -19 }, 2.38), undefined)
})
