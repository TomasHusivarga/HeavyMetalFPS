import {
  BoneIKController,
  Engine,
  ImportMeshAsync,
  Scene,
  TransformNode,
  Vector3 as V,
} from '@babylonjs/core'
import '@babylonjs/loaders/glTF/2.0/index.js'
import '@babylonjs/loaders/glTF/glTFFileLoader.js'

const engine = new Engine(document.createElement('canvas'), true)
window.checkLegs = async (data, boss) => {
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const model = await ImportMeshAsync(
    Uint8Array.from(atob(data), (c) => c.charCodeAt(0)),
    scene,
    { pluginExtension: '.glb' },
  )
  const rig = model.skeletons[0],
    mesh = model.meshes.find((m) => m.name === (boss ? 'Carapace' : 'Pit Razor'))
  mesh.computeWorldMatrix(true)
  rig.prepare(true)
  rig.computeAbsoluteMatrices(true)
  const report = []
  for (const bone of rig.bones.filter((bone) => bone.name.includes('Foot'))) {
    const shin = bone.getParent()
    const target = new TransformNode('goal', scene),
      pole = new TransformNode('knee', scene)
    const initial = bone.getAbsolutePosition(mesh).clone()
    pole.position = shin.getAbsolutePosition(mesh).clone()
    target.position = initial.add(new V(0, 0.15, 0.1))
    const ik = new BoneIKController(mesh, shin, { targetMesh: target, poleTargetMesh: pole })
    target.computeWorldMatrix(true)
    pole.computeWorldMatrix(true)
    ik.update()
    rig.prepare(true)
    rig.computeAbsoluteMatrices(true)
    const distance = V.Distance(target.position, bone.getAbsolutePosition(mesh))
    report.push({ foot: bone.name, distance })
  }
  const leaves = rig.bones
    .filter((bone) => !bone.children.length && !bone.length)
    .map((bone) => bone.name)
  scene.dispose()
  return { report, leaves }
}
