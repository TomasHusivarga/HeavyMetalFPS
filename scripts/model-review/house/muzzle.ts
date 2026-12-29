import {
  Constants,
  Mesh,
  MeshBuilder,
  type Scene,
  StandardMaterial,
  type Vector3,
} from '@babylonjs/core'
import { workshop } from './steel.ts'

export function muzzleBlast(scene: Scene, parent: Mesh, at: Vector3, diameter: number) {
  const { paint } = workshop(scene)
  const texture = paint('Powder flare', 256, 256, (c) => {
    function flame(x: number, y: number, r: number, alpha: number) {
      const f = c.createRadialGradient(x, y, 0, x, y, r)
      f.addColorStop(0, '#fffae5')
      f.addColorStop(0.21, '#ffdc82')
      f.addColorStop(0.45, '#ff7b18b5')
      f.addColorStop(0.72, '#e5320a48')
      f.addColorStop(1, '#b1220b00')
      c.fillStyle = f
      c.globalAlpha = alpha
      c.fillRect(x - r, y - r, 2 * r, 2 * r)
    }
    flame(128, 128, 127, 0.56)
    c.translate(128, 128)
    for (let i = 0; i < 9; i++) {
      c.rotate(2.4)
      c.save()
      c.scale(0.105 + 0.067 * Math.sin(i * 3.71), 0.68 + 0.26 * Math.cos(i * 17))
      flame(0, -54, 66, 0.96)
      c.restore()
    }
    for (let i = 0; i < 68; i++) {
      const radius = 18 + 43 * (1 + Math.sin(i * 15)) * 0.5
      const x = Math.cos(2.41 * i) * radius
      const y = Math.sin(2.41 * i) * radius
      flame(x, y, 10 + 11 * (1 + Math.cos(i * 4)), 0.26 + 0.2 * Math.sin(i))
    }
    flame(0, 0, 59, 1)
    flame(0, 0, 29, 1)
  })
  const material = new StandardMaterial('Incandescence', scene)
  material.disableLighting = true
  material.emissiveTexture = texture
  material.opacityTexture = texture
  material.alphaMode = Constants.ALPHA_ADD
  material.disableDepthWrite = true
  const root = new Mesh('blast', scene)
  root.parent = parent
  root.position.copyFrom(at)
  for (const [d, z] of [
    [1, -0.016],
    [0.53, -0.115],
  ]) {
    const jet = MeshBuilder.CreatePlane(
      'Expanding gas',
      { size: diameter * d, sideOrientation: Mesh.DOUBLESIDE },
      scene,
    )
    jet.renderingGroupId = 2
    jet.parent = root
    jet.material = material
    jet.position.z = z
    jet.rotation.z = 7 * z
  }
  return (age: number, spin: number, aim = 0) => {
    root.setEnabled(age < 0.058)
    if (age >= 0.058) return
    const decay = Math.min(1, Math.max(0, (age - 0.012) / 0.046))
    root.scaling.setAll((1 - 0.42 * decay) * (1 - 0.32 * aim))
    root.rotation.z = spin + age * 18
    material.alpha = (1 - decay ** 1.5) * (1 - 0.32 * aim)
  }
}

export function smokeTrail(scene: Scene, parent: Mesh, at: Vector3, shotgun = false) {
  const { paint, mat } = workshop(scene)
  const mist = mat('powder', '#a58b7e', 0.7)
  mist.disableDepthWrite = true
  mist.opacityTexture =
    scene.getTextureByName('Powder mist') ??
    paint('Powder mist', 128, 128, (c) => {
      for (let i = 0; i < 80; i++) {
        const x = 42 + Math.random() * 44,
          y = 42 + Math.random() * 44
        const gradient = c.createRadialGradient(x, y, 0, x, y, 10 + Math.random() * 30)
        gradient.addColorStop(0, '#ffffff28')
        gradient.addColorStop(1, '#ffffff00')
        c.fillStyle = gradient
        c.fillRect(0, 0, 128, 128)
      }
    })
  const end = shotgun ? 0.25 : 0.31
  const puffs = Array.from({ length: shotgun ? 2 : 4 }, () => {
    const puff = MeshBuilder.CreatePlane(
      'mist',
      { size: 0.15, sideOrientation: Mesh.DOUBLESIDE },
      scene,
    )
    puff.renderingGroupId = 2
    puff.material = mist
    puff.isVisible = false
    puff.isPickable = false
    puff.parent = parent
    return puff
  })
  let active = false
  return (age: number) => {
    if (age <= 0 || age >= end) {
      if (active) for (const puff of puffs) puff.isVisible = false
      active = false
      return
    }
    active = true
    const fade = Math.min(1, Math.max(0, (age - 0.06) / (end - 0.06)))
    mist.alpha = 0.22 * (1 - fade * fade * (3 - 2 * fade))
    puffs.forEach((p, i) => {
      const t = Math.max(0, age - 0.025 * i)
      p.isVisible = t > 0
      if (!p.isVisible) return
      const drift = shotgun ? 0.39 - 0.17 * i : 0.17 * Math.cos(i * 2)
      p.position.set(at.x + t * drift, at.y + t * (shotgun ? 0.66 : 0.43), at.z - t * 0.2)
      p.rotation.z = i * 3 + t * 4
      p.scaling.setAll(0.18 + t * 5)
    })
  }
}
