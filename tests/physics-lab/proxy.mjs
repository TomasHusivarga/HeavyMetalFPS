import * as B from '@babylonjs/core'
import Havok from '@babylonjs/havok'

window.test = async () => {
  const V = B.Vector3
  const scene = new B.Scene(new B.NullEngine())
  scene.useRightHandedSystem = true
  const plugin = new B.HavokPlugin(true, await Havok({ locateFile: () => '/havok.wasm' }))
  scene.enablePhysics(new V(0, -9.81, 0), plugin)
  const floor = new B.TransformNode('floor', scene)
  floor.position.y = -0.1
  const ground = new B.PhysicsAggregate(
    floor,
    B.PhysicsShapeType.BOX,
    { extents: new V(80, 0.2, 80), mass: 0 },
    scene,
  )
  function trial(push) {
    const root = new B.TransformNode('root', scene)
    const skeleton = new B.Skeleton('test', 'test', scene)
    const names = ['hips', 'chest', 'head']
    let parent = null
    for (const name of names) {
      parent = new B.Bone(name, skeleton, parent, B.Matrix.Translation(0, parent ? 0.42 : 1.5, 0))
      parent.length = 0.42
    }
    const doll = new B.Ragdoll(
      skeleton,
      root,
      names.map((bone) => ({
        bone,
        size: 0.39,
        mass: 2,
        min: -40,
        max: 40,
        rotationAxis: B.Axis.Z,
      })),
    )
    const links = names.map((_, i) => doll.getAggregate(i).body)
    const step = () => {
      plugin.executeStep(1 / 60, [ground.body, ...links])
      scene.onBeforeRenderObservable.notifyObservers(scene)
    }
    step()
    const start = links[0].transformNode.position.clone()
    doll.ragdoll()
    const hit = links[1]
    hit.applyImpulse(new V(push, 0, 0), hit.transformNode.position.clone())
    let span = 0,
      flight = 0
    for (let i = 0; i < 240; i++) {
      step()
      if (i === 11)
        flight = links.reduce((sum, b) => sum + b.transformNode.position.x, 0) / 3 - start.x
      span = Math.max(
        span,
        V.Distance(links[0].transformNode.position, links[2].transformNode.position),
      )
    }
    const end = links[0].transformNode.position.clone()
    doll.dispose()
    skeleton.dispose()
    root.dispose()
    return {
      flight,
      x: end.x - start.x,
      y: end.y,
      span,
      remaining: scene.getPhysicsEngine().getBodies().length,
    }
  }
  const runs = [trial(0), trial(12), trial(-12)]
  scene.dispose()
  return runs
}
