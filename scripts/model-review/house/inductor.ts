import type { TransformNode } from '@babylonjs/core'
import { ironworks, type Vec } from '../survival/castings.ts'
import type { Finish } from './armory'
import { workshop } from './steel.ts'

function winding(parent: TransformNode, weapon: 'jaw' | 'shotgun', coat: Finish) {
  const scene = parent.getScene()
  const { mat } = workshop(scene)
  const metal = coat(mat('Fork Shot brasswork', '#ffffff'), true)
  const hot = mat('Fork Shot dielectric', '#ffffff', 1)
  const { box, cable, pipe, finish } = ironworks(scene)
  const brass = '#d29960',
    iron = '#282430',
    patina = '#48605b',
    cyan = '#35deff'

  box(metal, 19, 0, 0, 26, 19, 53, iron)
  for (const z of [-20, 20]) {
    box(metal, 20, 0, z, 21, 22, 9, patina)
    pipe(metal, [20, 11, z], [20, 14, z], 4, 3, brass, 6)
  }
  const band = (a: number, b: number, r: number, end: number, tint: string) =>
    pipe(metal, [0, 0, a], [0, 0, b], r, end, tint, 12, false)
  pipe(metal, [0, 0, -30], [0, 0, 30], 13, 13, iron, 12)
  for (const z of [-24, -12, 0, 12]) {
    band(z, z + 3, 13, 17, '#64342d')
    band(z + 3, z + 5, 17, 17, '#efbc87')
    band(z + 5, z + 9, 17, 16, brass)
    band(z + 9, z + 12, 16, 13, '#653724')
  }
  for (const s of [-1, 1]) {
    pipe(metal, [0, 0, s * 24], [0, 0, s * 29], 19, 19, patina, 12)
    pipe(metal, [0, 0, s * 29], [0, 0, s * 31], 19, 17, '#d6c6ae', 12)
    cable(metal, [-10, s * 13, -26], [-10, s * 13, 26], -s * 6, 2, '#351b18', 7)
    pipe(metal, [-10, s * 10, 30], [-10, s * 10, 33], 3, 2.5, brass, 6)
    const heel: Vec = [-9, s * 22, -42]
    const hook: Vec = [-15, s * 17, -76]
    pipe(metal, [0, s * 9, -27], heel, 8, 7, patina, 6)
    pipe(metal, heel, hook, 7, 5, brass, 6)
    pipe(hot, hook, [-17, s * 8, -82], 4, 2, cyan)
  }
  pipe(hot, [0, 0, 31], [0, 0, 34], 13, 12, cyan, 12)
  pipe(metal, [0, 0, 34], [0, 0, 37], 9, 8, iron, 8)
  pipe(metal, [0, 0, 37], [0, 0, 39], 5, 4, brass, 6)
  pipe(hot, [-17, 8, -82], [-19, -1, -85], 1.5, 1, '#d7ffff', 5)
  pipe(hot, [-19, -1, -85], [-17, -8, -82], 1, 1.5, '#d7ffff', 5)

  const meshes = finish('Fork Shot', false)
  for (const mesh of meshes) {
    const uv = mesh.getVerticesData('uv')
    if (mesh.material === metal && uv) {
      for (let i = 0; i < uv.length; i++) uv[i] *= 0.06
      mesh.setVerticesData('uv', uv)
    }
    mesh.parent = parent
    mesh.scaling.setAll(0.001)
    if (weapon === 'jaw') mesh.position.set(-0.058, 0.128, -0.25)
    else mesh.position.set(-0.113, 0.109, -0.137)
    mesh.renderingGroupId = 2
    mesh.receiveShadows = false
  }
  return meshes
}

export function inductor(parent: TransformNode, weapon: 'jaw' | 'shotgun', coat: Finish) {
  let parts: ReturnType<typeof winding> | undefined
  let visible = false
  return (earned: boolean) => {
    if (earned === visible) return
    visible = earned
    parts ??= winding(parent, weapon, coat)
    for (const mesh of parts) mesh.setEnabled(earned)
  }
}
