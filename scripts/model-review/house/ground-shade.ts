import {
  MeshBuilder,
  Quaternion as Q,
  type Scene,
  type StandardMaterial,
  Vector3 as V,
} from '@babylonjs/core'
import { elevation } from './map'
import { workshop } from './steel'

export function contactMesh(scene: Scene, w: number, d: number) {
  let ink = scene.getMaterialByName('contact') as StandardMaterial | null
  if (!ink) {
    const { paint, mat } = workshop(scene)
    ink = mat('contact', '#080305', 1)
    ink.opacityTexture = paint('soft edge', 128, 128, (c) => {
      const gradient = c.createRadialGradient(64, 64, 3, 64, 64, 63)
      gradient.addColorStop(0, '#ffffffcd')
      gradient.addColorStop(0.48, '#ffffff85')
      gradient.addColorStop(1, '#ffffff00')
      c.fillStyle = gradient
      c.fillRect(0, 0, 128, 128)
    })
    ink.disableDepthWrite = true
  }
  const shade = MeshBuilder.CreateGround('Soft contact', { width: w, height: d }, scene)
  shade.material = ink
  shade.isPickable = false
  shade.isVisible = false
  return shade
}

export function contactPose(position: V, orientation: Q) {
  const up = V.Up(),
    normal = new V(),
    yaw = new Q()
  return (x: number, y: number, z: number, angle: number) => {
    const incline = (elevation({ x, z: z + 0.15 }) - elevation({ x, z: z - 0.15 })) / 0.3
    const across = (elevation({ x: x + 0.15, z }) - elevation({ x: x - 0.15, z })) / 0.3
    Q.FromUnitVectorsToRef(up, normal.set(-across, 1, -incline).normalize(), orientation)
    Q.RotationAxisToRef(up, angle, yaw)
    orientation.multiplyInPlace(yaw)
    position.set(x, y + 0.032, z)
  }
}

export function groundShade(scene: Scene, w: number, d: number) {
  const shade = contactMesh(scene, w, d)
  shade.rotationQuaternion = new Q()
  const place = contactPose(shade.position, shade.rotationQuaternion)
  return (x: number, y: number, z: number, weight: number, angle = 0) => {
    shade.isVisible = weight > 0
    if (!shade.isVisible) return
    place(x, y, z, angle)
    shade.visibility = weight
  }
}
