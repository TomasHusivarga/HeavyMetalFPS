import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { loadingHand, supportHand, triggerHand } from '../scripts/model-review/house/gauntlet.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { Material, NullEngine, Ray, Scene, TransformNode, Vector3 } = game('@babylonjs/core')

test('the shotgun shows the outside of all three gloves and their guards', (t) => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  for (const assemble of [supportHand, loadingHand, triggerHand]) {
    const owner = new TransformNode(assemble.name, scene)
    assemble(
      owner,
      (m) => m,
      (part) => part,
    )
    const parts = owner.getChildMeshes()
    assert.equal(parts.length, 2)
    for (const mesh of parts) {
      const positions = mesh.getVerticesData('position')
      const indices = mesh.getIndices()
      let volume = 0
      for (let i = 0; i < indices.length; i += 3) {
        const a = Vector3.FromArray(positions, indices[i] * 3)
        const b = Vector3.FromArray(positions, indices[i + 1] * 3)
        const c = Vector3.FromArray(positions, indices[i + 2] * 3)
        volume += Vector3.Dot(a, Vector3.Cross(b, c))
      }
      const side =
        volume > 0 ? Material.CounterClockWiseSideOrientation : Material.ClockWiseSideOrientation
      assert.equal(mesh.sideOrientation, side, assemble.name + ' culls the outside of ' + mesh.name)
    }
  }
})

test('the support hand holds the foregrip through the break action and clears both barrels', (t) => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const hinge = new TransformNode('Breech', scene)
  hinge.position.set(0.18, -0.22, -0.59)
  let wrist
  supportHand(
    hinge,
    (material) => material,
    (owner, position) => {
      wrist = new TransformNode('Left cuff', scene)
      wrist.parent = owner
      wrist.position.copyFrom(position)
      return wrist
    },
  )
  const parts = hinge.getChildMeshes()
  assert.equal(parts.length, 2)
  for (const mesh of parts) {
    assert.equal(mesh.renderingGroupId, 2)
    assert.equal(mesh.isPickable, false)
    const p = mesh.getVerticesData('position')
    for (let i = 0; i < p.length; i += 3) {
      const gap = Math.hypot(Math.abs(p[i]) - 0.053, p[i + 1] - 0.063) - 0.048
      assert.ok(gap >= 0, `${mesh.name} entered a barrel by ${-gap * 1000} mm`)
    }
  }
  for (const angle of [0, -0.39, -0.78]) {
    hinge.rotation.x = angle
    const frame = hinge.computeWorldMatrix(true)
    for (const mesh of parts) mesh.computeWorldMatrix(true)
    function contact(z, direction, expected) {
      const from = Vector3.TransformCoordinates(new Vector3(0, 0.008, z), frame)
      const ray = new Ray(from, Vector3.TransformNormal(direction, frame))
      const hit = ray.intersectsMeshes(parts)[0]
      assert.ok(hit && Math.abs(hit.distance - expected) < 0.007, `Gap at ${z}, ${hit?.distance}`)
    }
    for (const z of [-0.404, -0.36, -0.316, -0.276]) {
      contact(z, Vector3.Down(), 0.037)
      contact(z, Vector3.Right(), 0.084)
    }
    contact(-0.318, Vector3.Left(), 0.084)
    wrist.computeWorldMatrix(true)
    assert.ok(parts.some((mesh) => mesh.intersectsPoint(wrist.getAbsolutePosition())))
    const bore = new Ray(
      Vector3.TransformCoordinates(new Vector3(-0.174, -0.249, 0.135), frame),
      Vector3.TransformNormal(Vector3.Left(), frame),
    )
    const sleeve = bore.intersectsMeshes(parts)[0]
    assert.ok(sleeve && sleeve.distance < 0.19, 'Forearm ends at the cuff when looking down')
  }
})

test('the firing hand wraps the stock and reaches the trigger inside the guard', (t) => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const receiver = new TransformNode('Receiver', scene)
  let wrist
  triggerHand(
    receiver,
    (material) => material,
    (owner, position, direction) => {
      assert.equal(owner, receiver)
      assert.ok(direction.x > 0 && direction.y < 0 && direction.z > 0)
      wrist = position
      return owner
    },
  )
  const parts = receiver.getChildMeshes()
  assert.equal(parts.length, 2)
  for (const mesh of parts) {
    mesh.computeWorldMatrix(true)
    assert.equal(mesh.renderingGroupId, 2)
    assert.equal(mesh.isPickable, false)
    const box = mesh.getBoundingInfo().boundingBox
    assert.ok(box.maximum.y < 0.055, 'keep the sight line clear')
    assert.ok(box.minimum.z > -0.08 && box.maximum.z < 0.31)
  }
  function contact(x, y, z, direction, expected) {
    const from = new Vector3(x, y, z).scale(0.001)
    const hit = new Ray(from, direction).intersectsMeshes(parts)[0]
    assert.ok(hit && Math.abs(hit.distance * 1000 - expected) < 6, `${z}: ${hit?.distance}`)
  }
  contact(-10, -110, 0, new Vector3(0, 0, -1), 6)
  contact(0, -152, -26, Vector3.Up(), 24)
  contact(0, -80, -26, Vector3.Down(), 13)
  contact(0, -65, 191, Vector3.Up(), 58)
  contact(0, -65, 191, Vector3.Right(), 62)
  for (const [z, y, radius] of [
    [138, -35, 62],
    [180, -58, 60],
    [222, -81, 55],
  ])
    contact(0, y, z, Vector3.Down(), radius)
  for (const direction of [Vector3.Left(), Vector3.Right()]) {
    const hit = new Ray(wrist, direction).intersectsMeshes(parts)[0]
    assert.ok(hit && hit.distance > 0.018)
  }
})

test('the loading fingers reach both brass rims without passing through their primers', (t) => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const glove = new TransformNode('Loading glove', scene)
  loadingHand(
    glove,
    (m) => m,
    (owner) => owner,
  )
  glove.position.set(0.006, 0.086, 0.054)
  glove.rotation.set(-0.095, 0, -0.025)
  const parts = glove.getChildMeshes()
  for (const mesh of parts) mesh.computeWorldMatrix(true)
  const outward = new Vector3(0, 0, 1)
  for (const x of [-0.053, 0.053]) {
    const rim = new Ray(new Vector3(x, 0.093, 0.056), outward).intersectsMeshes(parts)[0]
    assert.ok(rim && rim.distance < 0.006, 'Gap at brass rim')
    const primer = new Ray(new Vector3(x, 0.063, 0.032), outward).intersectsMeshes(parts)[0]
    assert.ok(!primer || primer.distance >= 0.024, 'Finger inside shell')
  }
})
