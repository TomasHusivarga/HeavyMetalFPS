import {
  MeshBuilder as B,
  Mesh,
  type StandardMaterial,
  Vector3 as V,
  Vector2,
} from '@babylonjs/core'
import type { SetDressing } from '../types'

type Rib = [number, number, number, number]

export const set: SetDressing = (scene, shop) => {
  const { mat, metal, box } = shop
  const iron = metal('Mass forge', '#666779', 2)
  const plate = metal('Mass armor', '#a2998a', 1)
  const black = mat('Coal', '#19171e')
  const recess = mat('Throat', '#08050b')
  const steel = mat('Burnished edge', '#aaa89f')
  const brass = mat('Worn brass', '#ad6834')
  const sinew = mat('Striated muscle', '#ae2025')
  const wound = mat('Clotted blood', '#5a0b19')
  const fire = mat('Kiln', '#ff461d', 0.83)
  const flash = mat('Arc lamps', '#abddff', 0.5)
  steel.specularColor.set(0.65, 0.62, 0.57)
  sinew.specularPower = 36
  const sides = [-1, 1]
  const { PI, sin, cos } = Math

  function batch(name: string, build: () => void) {
    const start = scene.meshes.length
    build()
    const groups = new Map<StandardMaterial, Mesh[]>()
    for (const mesh of scene.meshes.slice(start) as Mesh[]) {
      const m = mesh.material as StandardMaterial
      const group = groups.get(m)
      if (group) group.push(mesh)
      else groups.set(m, [mesh])
    }
    return Array.from(groups, ([m, meshes]) => {
      const result = Mesh.MergeMeshes(meshes, true, true)
      if (!result) throw new Error(`Could not merge ${name} ${m.name}`)
      result.name = `${name} ${m.name}`
      result.isPickable = false
      return result
    })
  }

  function disc(
    m: StandardMaterial,
    x: number,
    y: number,
    z: number,
    r: number,
    d: number,
    n = 24,
    front = r,
  ) {
    const part = B.CreateCylinder(
      m.name,
      {
        height: d,
        diameterBottom: r * 2,
        diameterTop: front * 2,
        tessellation: n,
      },
      scene,
    )
    part.material = m
    part.rotation.x = PI / 2
    part.position.set(x, y, z)
    return part
  }

  function rib(m: StandardMaterial, sign: number, points: Rib[], n = 10) {
    const tube = B.CreateTube(
      m.name,
      {
        path: points.map(([x, y, z]) => new V(sign * x, y, z)),
        radiusFunction: (i) => points[i][3],
        tessellation: n,
        cap: Mesh.CAP_ALL,
      },
      scene,
    )
    tube.material = m
    return tube
  }

  function wheel() {
    disc(black, 0, 0, -0.75, 3.18, 1.65, 48)
    disc(iron, 0, 0, 0, 3.25, 0.45, 48, 3.09)
    disc(brass, 0, 0, 0.24, 2.96, 0.08, 48)
    disc(recess, 0, 0, 0.3, 2.82, 0.09, 48)
    disc(plate, 0, 0, 0.5, 1.38, 0.73, 16, 1.19)
    disc(black, 0, 0, 0.9, 0.94, 0.17, 16)
    disc(brass, 0, 0, 1.02, 0.75, 0.28, 8, 0.67)
    disc(iron, 0, 0, 1.19, 0.51, 0.16, 6)
    for (let i = 0; i < 24; i++) {
      const a = (i * PI) / 12
      const x = cos(a),
        y = sin(a)
      box(i < 2 ? sinew : plate, 3.39 * x, 3.39 * y, 0, 0.62, 0.44, 0.42).rotation.z = a
      disc(black, 3.31 * x, 3.31 * y, 0.22, 0.1, 0.05, 6)
      if (i % 3) continue
      box(iron, 2 * x, 2 * y, 0.43, 1.74, 0.54, 0.38).rotation.z = a
      box(steel, 2 * x, 2 * y, 0.64, 1.64, 0.08, 0.06).rotation.z = a
      disc(brass, 2.52 * x, 2.52 * y, 0.69, 0.18, 0.12, 6)
      disc(steel, 1.06 * x, 1.06 * y, 0.89, 0.09, 0.13, 6)
    }
  }

  const drums = sides.map((s) => {
    const parts = batch('Windlass', wheel)
    for (const part of parts) part.position.set(s * 8.15, 7, -27.7)
    return parts
  })
  const pitch = 1.42
  const chain = batch('Drive links', () => {
    const path: V[] = []
    for (const end of sides) {
      for (let j = 0; j <= 10; j++) {
        const a = (j * PI) / 10
        path.push(new V(end * 0.52 * cos(a), end * (0.38 + 0.52 * sin(a)), 0))
      }
    }
    path.push(path[0])
    for (const s of sides) {
      for (let i = -2; i < 9; i++) {
        const link = B.CreateTube('Shackle', { path, radius: 0.19, tessellation: 10 }, scene)
        link.rotation.y = s * (i % 2 ? -0.95 : 0.62)
        link.position.set(s * 4.65, i * pitch, -28.65)
        link.material = i % 2 ? plate : steel
      }
    }
  })

  const cloth = mat('Processional silk', '#ffffff')
  cloth.backFaceCulling = false
  cloth.specularColor.set(0.06, 0.02, 0.02)
  cloth.diffuseTexture = shop.paint('Scourge', 256, 1024, (c) => {
    c.fillStyle = '#b61524'
    c.fillRect(0, 0, 256, 1024)
    c.fillStyle = '#4d0916'
    c.fillRect(12, 0, 232, 1024)
    c.fillStyle = '#a21321'
    c.fillRect(17, 0, 222, 1024)
    c.translate(128, 300)
    c.strokeStyle = c.fillStyle = '#e6b580'
    c.lineWidth = 9
    c.beginPath()
    c.arc(0, 0, 75, 0, 2 * PI)
    c.stroke()
    for (const s of sides) {
      c.scale(s, 1)
      c.beginPath()
      c.moveTo(0, 295)
      c.lineTo(32, 40)
      c.lineTo(100, -85)
      c.lineTo(15, -13)
      c.lineTo(0, -162)
      c.fill()
      c.scale(s, 1)
    }
    c.fillStyle = '#620912'
    c.fillRect(-6, -9, 12, 93)
    for (let i = 0; i < 4200; i++) {
      c.fillStyle = i % 2 ? '#16040538' : '#fbc19519'
      c.fillRect(126 * sin(i * 91.427), 510 * cos(i * 63.34) + 212, 2, 2 + (i % 13))
    }
  })

  function pennant(s: number) {
    const pathArray: V[][] = []
    const uvs: Vector2[] = []
    for (let i = 0; i <= 64; i++) {
      const u = i / 64
      const path: V[] = []
      for (let j = 0; j <= 10; j++) {
        const v = j / 10
        const tear =
          4 * Math.abs(u - 0.55) +
          1.4 * Math.abs(sin(i * 0.19 + s)) +
          0.44 * sin(i * 24) +
          (i % 13 === 2 ? 2 : 0)
        const drop = v * 10.4 - tear * v ** 8
        path.push(
          new V(
            s * 12.98 + (u - 0.5) * 3.23 - 0.25 * s * v * v,
            23.3 - drop,
            -28.15 + 0.16 * sin(u * 22 + v * 1.6) + 0.4 * sin(v * PI) + 0.05 * cos(51 * u),
          ),
        )
        uvs.push(new Vector2(u, 1 - drop / 10.4))
      }
      pathArray.push(path)
    }
    const banner = B.CreateRibbon('Swallowtail', { pathArray, uvs }, scene)
    banner.material = cloth
    box(brass, 13 * s, 23.35, -28.15, 3.8, 0.25, 0.32)
    for (const t of sides) box(iron, 13 * s + t * 0.65, 23.35, -29, 0.24, 0.3, 1.9)
  }

  function cathedral() {
    const ember = mat('Rose glass', '#b8291c', 0.63)
    disc(iron, 0, 23, -37.4, 5.6, 1.6, 48)
    disc(brass, 0, 23, -36.52, 5.15, 0.26, 48)
    disc(recess, 0, 23, -36.36, 5, 0.26, 48)
    disc(ember, 0, 23, -36.22, 4.52, 0.16, 48)
    for (let i = 0; i < 16; i++) {
      const a = (i * PI) / 8
      box(black, 2.4 * cos(a), 23 + 2.4 * sin(a), -36.04, 4.8, 0.21, 0.29).rotation.z = a
      disc(black, 3.69 * cos(a), 23 + 3.69 * sin(a), -36, 0.66, 0.3, 16)
      disc(ember, 3.69 * cos(a), 23 + 3.69 * sin(a), -35.8, 0.45, 0.16, 16)
    }
    disc(black, 0, 23, -35.92, 1.89, 0.49)
    disc(brass, 0, 23, -35.6, 1.53, 0.27)
    disc(recess, 0, 23, -35.43, 1.25, 0.22)
    disc(fire, 0, 23, -35.26, 0.7, 0.24)
  }
  function organ(s: number) {
    for (let i = 0; i < 6; i++) {
      const x = 6.75 + i * 0.87
      const h = 25.3 - i * 1.23
      rib(iron, s, [
        [x, 12, -36, 0.42],
        [x, h, -36, 0.42],
        [x, h + 2, -36, 0.02],
      ])
      rib(brass, s, [
        [x, h - 1.25, -36, 0.47],
        [x, h - 1, -36, 0.47],
      ])
      box(recess, s * x, h - 2.95, -35.61, 0.32, 2.9, 0.12)
    }
    for (const inset of [0, 0.75]) {
      rib(
        inset ? brass : iron,
        s,
        [
          [6.52 - inset, 14, -35, 0.48],
          [6.52 - inset, 22, -35, 0.48],
          [5.67 - inset, 25.89 - inset, -35, 0.43],
          [3.17, 28.54 - inset, -35, 0.35],
          [0, 30.53 - inset, -35, 0.26],
        ],
        8,
      )
    }
  }
  function truss(s: number) {
    for (const z of [-38, -30]) {
      for (const t of sides) box(iron, s * 6.5, 21 + t * 0.57, z, 13, 0.18, 0.26)
      for (let i = 0; i < 10; i++)
        box(plate, s * (0.65 + i * 1.3), 21, z, 0.14, 1.76, 0.15).rotation.z = i % 2 ? 0.85 : -0.85
      for (const t of sides) box(iron, 13 * s + t * 0.65, 12.6, z, 0.26, 22, 0.32)
      for (let i = 0; i < 11; i++) {
        box(plate, 13 * s, 2.62 + 2 * i, z, 0.14, 2.42, 0.21).rotation.z = 0.58 * (-1) ** i
        box(black, 13 * s, 3.62 + 2 * i, z, 1.6, 0.22, 0.52)
      }
    }
  }
  function spire(s: number) {
    for (const y of [14.2, 18.3, 23.57]) {
      box(iron, 13 * s, y, -34, 1.83, 0.26, 8.48)
      for (let i = 0; i < 5; i++)
        box(plate, 13.63 * s, y - 0.95, -30.8 - i * 1.6, 0.16, 2.57, 0.18).rotation.x =
          i % 2 ? 0.7 : -0.7
    }
    for (let i = 0; i < 3; i++) {
      const x = 12.21 + i * 0.78
      rib(iron, s, [
        [x, 23.58, -30, 0.42],
        [x, 25, -30, 0.28],
        [x, i === 1 ? 28.2 : 26.3, -30, 0.01],
      ])
    }
  }
  function speakers(s: number) {
    box(iron, 13 * s, 2.08, -28.81, 2.97, 0.32, 2.14)
    for (const t of sides) box(iron, 13 * s + t * 1.26, 8, -29.42, 0.18, 12.04, 1.47)
    for (let i = 0; i < 6; i++) {
      const y = 3.12 + i * 1.97
      box(black, 13 * s, y, -28.81, 2.83, 1.9, 1.96)
      for (const t of sides) {
        disc(iron, 13 * s + t * 0.66, y, -27.79, 0.61, 0.13)
        disc(recess, 13 * s + t * 0.66, y, -27.7, 0.52, 0.16, 24, 0.42)
        disc(black, 13 * s + t * 0.66, y, -27.58, 0.23, 0.14, 16, 0.15)
      }
      box(iron, 13 * s, y - 0.83, -27.79, 2.7, 0.09, 0.11)
    }
    for (let i = 0; i < 4; i++) {
      const x = s * (6.75 + i * 1.05)
      disc(black, x, 12, -29.1, 0.49, 2.1)
      disc(flash, x, 12, -28, 0.33, 0.14)
    }
  }

  function maw() {
    const heat = mat('Furnace lining', '#8e170f', 0.53)
    const tendon = mat('Wet sinew', '#de4631')
    tendon.specularColor.set(0.55, 0.22, 0.16)
    disc(heat, 0, 8.75, -30.41, 2.52, 0.19, 32)
    disc(recess, 0, 8.75, -30.24, 2.27, 0.19, 32)
    disc(wound, 0, 8.75, -30.11, 1.94, 0.18, 32)
    disc(heat, 0, 8.75, -30, 1.71, 0.12, 32)
    for (let i = -5; i <= 5; i++) {
      box(recess, 0.32 * i, 8.72, -29.85, 0.18, 3.98, 0.17)
    }
    rib(
      iron,
      1,
      [
        [0, 13.07, -26.91, 0.03],
        [0, 14.14, -27.1, 0.63],
        [0, 16.9, -28.3, 1.21],
        [0, 18.79, -30, 0.91],
        [0, 21.8, -30.5, 0.05],
      ],
      8,
    )
    rib(
      brass,
      1,
      [
        [0, 13.42, -26.65, 0.02],
        [0, 14.38, -26.45, 0.11],
        [0, 17.34, -27.16, 0.21],
        [0, 20.66, -30, 0.015],
      ],
      6,
    )
    for (const s of sides) {
      rib(recess, s, [
        [0.17, 13.34, -26.97, 0.13],
        [0.61, 13.7, -27, 0.22],
        [0.4, 14.41, -27.13, 0.045],
      ])
      rib(iron, s, [
        [4.65, 11.31, -28.65, 0.99],
        [4.65, 14.9, -28.65, 1.11],
        [4.65, 16.24, -29.3, 1],
      ])
      rib(brass, s, [
        [4.65, 11.28, -28.65, 1.08],
        [4.65, 11.58, -28.65, 1.09],
      ])
      rib(
        plate,
        s,
        [
          [3.42, 10.2, -28.1, 0.03],
          [4.42, 12.4, -28.1, 0.56],
          [5.15, 14.24, -28.43, 0.94],
          [6.79, 15.4, -29.11, 0.08],
        ],
        8,
      )
      for (let i = 0; i < 4; i++) {
        disc(brass, s * (4.44 + i * 0.24), 12.49 + 0.52 * i, -27.49, 0.1, 0.18, 6)
        const x = 2.53 + i * 0.27
        rib(i % 2 ? wound : sinew, s, [
          [x - 0.7, 5.04, -29.3, 0.32],
          [x + 0.1, 6.6, -29.47, 0.26],
          [x + 0.36, 8.46, -29.52, 0.19],
          [x + 0.14, 10.13, -29.04, 0.27],
          [x - 0.53, 12.1, -28.86, 0.49],
        ])
        rib(
          tendon,
          s,
          [
            [x - 0.31, 5.67, -29, 0.04],
            [x + 0.11, 6.7, -29.21, 0.07],
            [x + 0.4, 8.52, -29.36, 0.04],
            [x + 0.16, 10.13, -28.79, 0.07],
            [x - 0.33, 11.7, -28.44, 0.03],
          ],
          6,
        )
      }
      rib(
        plate,
        s,
        [
          [0, 3.34, -28.52, 0.82],
          [2.12, 3.51, -28.63, 0.8],
          [3.16, 4.59, -28.6, 0.58],
          [3.77, 6.65, -28.61, 0.05],
        ],
        8,
      )
      for (let i = 0; i < 4; i++) {
        const x = 0.41 + i * 0.61
        rib(
          iron,
          s,
          [
            [x, 4.18, -28, 0.31],
            [x, 3.62, -27.58, 0.27],
            [x * 0.84, 2 + i * 0.21, -27.56, 0.01],
          ],
          7,
        )
        disc(brass, s * x, 3.62, -27.31, 0.12, 0.09, 6)
      }
      for (let i = 0; i < 3; i++) {
        const d = i * 0.32
        rib(
          iron,
          s,
          [
            [5.62 + d, 17.05 + d * 0.22, -30.84, 1.87 - d * 0.15],
            [5.81 + d, 17.12 + d * 0.22, -30.81, 1.85 - d * 0.15],
          ],
          14,
        )
      }
      for (let i = 0; i < 6; i++) {
        const x = 0.58 + i * 0.77
        rib(
          plate,
          s,
          [
            [x, 16 + x * 0.34, -28.83, 0.34],
            [x * 0.93, 17.46 + x * 0.21, -29.03, 0.4],
            [x * 0.76, 19.86 - x * 0.28, -30.12, 0.07],
          ],
          7,
        )
        disc(brass, s * x, 15.48 + x * 0.34, -27.16 - x * 0.15, 0.105, 0.19, 6)
      }
    }
  }

  function footing(s: number) {
    disc(iron, s * 8.15, 7, -29.46, 2.31, 0.68, 32)
    box(iron, s * 4.65, 2.4, -28.65, 2.51, 0.86, 2.32)
    box(recess, s * 4.65, 2.9, -28.65, 1.98, 0.1, 1.85)
    for (const t of sides) {
      disc(plate, s * 4.65 + t * 0.93, 2.87, -28.65, 0.3, 1.93, 12)
      disc(brass, s * 4.65 + t * 0.93, 2.87, -27.65, 0.2, 0.14, 6)
    }
    for (let i = 0; i < 5; i++) {
      const x = s * (1.46 + 2.94 * i)
      box(black, x, 1.04, -25.58, 2.81, 0.99, 0.18)
      box(plate, x, 1.08, -25.45, 2.68, 0.74, 0.12)
      for (const t of sides) {
        disc(iron, x + t * 1.14, 1.11, -25.34, 0.12, 0.13, 6)
        box(steel, x + t * 1.21, 1.88, -26.44, 0.22, 0.24, 2.06)
      }
      box(recess, x, 1.06, -25.36, 1.74, 0.48, 0.09)
      for (let j = -3; j <= 3; j++) {
        box(brass, x + j * 0.21, 1.06, -25.28, 0.09, 0.49, 0.09).rotation.z = s * 0.46
      }
    }
  }

  batch('Black Mass', () => {
    cathedral()
    box(iron, 0, 0.38, -34, 29.6, 2.4, 16.8)
    box(black, 0, 1.65, -34, 29.8, 0.32, 17)
    box(plate, 0, 1.88, -34, 29.6, 0.16, 16.8)
    box(black, 0, 10.1, -38, 23, 18, 7)
    disc(recess, 0, 9.6, -33, 6.7, 3.8, 36)
    disc(wound, 0, 9.3, -31, 4.94, 0.4, 32)
    disc(recess, 0, 9.3, -30.7, 4.37, 0.35, 32)
    maw()
    for (const s of sides) {
      pennant(s)
      organ(s)
      truss(s)
      spire(s)
      speakers(s)
      footing(s)
      box(iron, s * 8.15, 8, -32.4, 5.3, 13, 5)
      disc(black, s * 8.15, 7, -29.8, 3.76, 0.62, 48)
      box(black, s * 4.65, 2.35, -28.65, 2.2, 1, 1.94)
      box(brass, s * 4.65, 2.78, -28.65, 2.36, 0.18, 2.1)
      rib(iron, s, [
        [0, 4, -28.9, 1.3],
        [2.5, 4.4, -29, 1.1],
        [3.65, 6, -29.3, 0.64],
        [3.7, 9, -29.65, 0.28],
      ])
      rib(sinew, s, [
        [0, 4.8, -28.45, 0.63],
        [2.2, 5, -28.6, 0.71],
        [3.23, 6, -29, 0.53],
        [3.65, 10, -29.7, 0.15],
      ])
      rib(plate, s, [
        [0, 13.4, -28.3, 1.2],
        [2.45, 13, -28.7, 1.4],
        [4.4, 12.1, -29.6, 1],
        [5, 10, -30, 0.12],
      ])
      rib(wound, s, [
        [0, 12.6, -28, 0.52],
        [2, 12.35, -28.3, 0.59],
        [3.43, 11.7, -28.7, 0.6],
        [3.6, 9, -29, 0.32],
      ])
      for (let i = 0; i < 5; i++) {
        const x = 0.38 + i * 0.68
        const y = 12.4 - x * x * 0.087
        const length = i === 3 ? 3.65 : 1.52 + 0.2 * sin(i * 7)
        rib(
          steel,
          s,
          [
            [x, y, -28, 0.39],
            [x, y - 0.64, -27.8, 0.3],
            [x * 0.96, y - length, -28.17, 0.012],
          ],
          7,
        )
        rib(
          plate,
          s,
          [
            [x, 4.9 + x * 0.22, -28.3, 0.35],
            [x, 5.62 + x * 0.22, -28, 0.23],
            [x * 0.88, 6.42 + x * 0.22 + Number(i === 4), -28, 0.01],
          ],
          7,
        )
      }
      rib(black, s, [
        [0, 16, -32, 3.8],
        [3.5, 16, -31.6, 3.22],
        [5.6, 15.1, -31.5, 2.4],
        [6, 12.4, -31, 1.4],
      ])
      rib(recess, s, [
        [0.35, 14.1, -28.8, 0.53],
        [2, 14.7, -28.9, 1.31],
        [4.7, 15.62, -29.7, 1.22],
      ])
      rib(fire, s, [
        [0.85, 14.22, -27.64, 0.02],
        [2.18, 14.61, -27.51, 0.23],
        [3.96, 15.36, -28.1, 0.025],
      ])
      rib(iron, s, [
        [0, 15.3, -28, 1],
        [2, 16, -28.26, 1.1],
        [4.72, 17.1, -28.9, 1.23],
        [6.62, 16, -29.4, 0.25],
      ])
      rib(plate, s, [
        [0, 14.88, -27.21, 0.31],
        [2, 15.47, -27.36, 0.28],
        [4.86, 16.58, -27.94, 0.33],
        [6.41, 16.1, -29, 0.03],
      ])
      rib(
        plate,
        s,
        [
          [4.8, 16.85, -31, 1.85],
          [7, 17.4, -30.6, 1.53],
          [8.46, 18.86, -30, 1.16],
          [8.96, 21.16, -29, 0.78],
          [8.42, 23, -28, 0.46],
          [7.22, 24.7, -27.3, 0.025],
        ],
        14,
      )
      for (let i = 0; i < 5; i++) {
        const x = i * 1.04 + 0.52
        rib(iron, s, [
          [x, 17, -31, 0.87],
          [x * 1.15, 19, -31.25, 0.61],
          [x * 1.45, 23 - i * 0.83, -30.5, 0.025],
        ])
      }
    }
  })
  let stopped: number | undefined
  return (game) => {
    if (!game.power) stopped = undefined
    else stopped ??= game.time
    const time = stopped ?? game.time
    const travel = time * 2.3
    for (const mesh of chain) mesh.position.y = travel % (2 * pitch)
    for (let i = 0; i < drums.length; i++) {
      for (const mesh of drums[i]) mesh.rotation.z = (-sides[i] * travel) / 3.5
    }
    const intensity = game.power ? 0.11 : 0.32 + 0.57 * Math.max(0, cos(time * 3.2)) ** 14
    flash.diffuseColor.scaleToRef(intensity, flash.emissiveColor)
  }
}
