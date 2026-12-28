import { Quaternion as Q, type Skeleton, Vector3 as V } from '@babylonjs/core'
export const rotated = (v: V, q: Q) => v.rotateByQuaternionToRef(q, new V())
export const rotation = (a: V, b: V) =>
  Q.FromUnitVectorsToRef(a.normalizeToNew(), b.normalizeToNew(), new Q())
export function joint(rig: Skeleton, name: string) {
  const node = rig.bones.find((b) => b.name === name)?.getTransformNode()
  if (!node?.rotationQuaternion) throw new Error(`Missing joint ${name}`)
  node.computeWorldMatrix(true)
  const rest = node.absoluteRotationQuaternion.clone()
  const local = node.rotationQuaternion.clone()
  const parent = rest.multiply(local.conjugate())
  return {
    node,
    position: node.getAbsolutePosition().clone(),
    pose(delta: Q, parentDelta: Q) {
      node.rotationQuaternion = parent
        .conjugate()
        .multiply(parentDelta.conjugate())
        .multiply(delta)
        .multiply(rest)
    },
  }
}
