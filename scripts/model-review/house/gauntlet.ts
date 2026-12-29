import {
  Color3,
  Material,
  Mesh,
  StandardMaterial,
  type TransformNode,
  Vector3 as V,
  VertexData,
} from '@babylonjs/core'
import type { Finish } from './armory'
import type { Bracer } from './roadie'

// Local millimetres, matching the shotgun's timber profiles.
type Section = [x: number, y: number, z: number, depth: number, width: number, shade?: number]

function layer(owner: TransformNode, coat: Finish, metal: boolean) {
  const positions: number[] = [],
    colors: number[] = [],
    uvs: number[] = [],
    indices: number[] = []
  function sweep(tint: string, axis: V, rows: Section[], power = 0.63, sides = 16) {
    const ink = Color3.FromHexString(tint)
    const centers = rows.map(([x, y, z]) => new V(x, y, z))
    const curve = (x: number) => Math.sign(x) * Math.abs(x) ** power
    let length = 0
    rows.forEach(([, , , depth, width, shade = 1], i) => {
      const start = positions.length / 3
      const center = centers[i]
      const before = centers[i - 1] ?? center
      const after = centers[i + 1] ?? center
      const normal = V.Cross(axis, after.subtract(before)).normalize()
      length += V.Distance(center, before)
      for (let j = 0; j < sides; j++) {
        const angle = (2 * Math.PI * j) / sides
        const p = center.add(normal.scale(depth * curve(Math.cos(angle))))
        p.addInPlace(axis.scale(width * curve(Math.sin(angle))))
        positions.push(p.x / 1000, p.y / 1000, p.z / 1000)
        colors.push(ink.r * shade, ink.g * shade, ink.b * shade, 1)
        uvs.push(Math.abs(j / sides - 0.5) * 2, length / 130)
        const a = start + j,
          b = start + ((j + 1) % sides)
        if (i) indices.push(a - sides, b - sides, a, b - sides, b, a)
      }
      if (i === 0) cap(start, sides, -1)
      if (i === rows.length - 1) cap(start, sides, 1)
    })
  }
  function cap(start: number, sides: number, step: number) {
    const first = step > 0 ? start : start + sides - 1
    for (let j = 1; j < sides - 1; j++)
      indices.push(first, first + j * step, first + (j + 1) * step)
  }
  function finish() {
    const scene = owner.getScene()
    const mesh = new Mesh(metal ? 'Roadie knuckle guards' : 'Roadie glove', scene)
    const data = new VertexData()
    const normals: number[] = []
    VertexData.ComputeNormals(positions, indices, normals, { useRightHandedSystem: true })
    data.positions = positions
    data.colors = colors
    data.normals = normals
    data.indices = indices
    data.uvs = uvs
    data.applyToMesh(mesh)
    mesh.sideOrientation = Material.CounterClockWiseSideOrientation
    const material = coat(new StandardMaterial(mesh.name, scene), metal)
    material.emissiveColor.set(0.009, 0.006, 0.006)
    mesh.material = material
    mesh.parent = owner
    mesh.renderingGroupId = 2
    mesh.isPickable = false
  }
  return { sweep, finish }
}

export function supportHand(owner: TransformNode, coat: Finish, left: Bracer) {
  const hide = layer(owner, coat, false)
  const plate = layer(owner, coat, true)
  const across = V.Right(),
    along = new V(0, 0, 1)
  const black = '#332b2e',
    oxblood = '#762521',
    iron = '#514b4c',
    brass = '#d99442'
  hide.sweep(black, along, [
    [-147, -88, -240, 42, 42],
    [-115, -72, -276, 54, 59],
    [-87, -57, -306, 48, 77],
    [-65, -53, -322, 38, 84],
    [-34, -54, -332, 29, 86],
    [6, -53, -338, 25, 82],
    [29, -51, -340, 20, 71],
  ])
  for (const [z, w, tip, reach] of [
    [-404, 21, 33, 113],
    [-360, 22, 43, 118],
    [-316, 21, 36, 115],
    [-276, 18, 19, 108],
  ]) {
    hide.sweep(black, along, [
      [0, -52, z, 22, w],
      [36, -49, z, 23, w],
      [50, -46, z, 19, w - 2, 0.48],
      [57, -44, z, 21, w],
      [78, -36, z, 22, w],
      [95, -19, z, 21, w],
      [102, -3, z, 18, w - 2, 0.46],
      [104, 4, z, 21, w],
      [reach, tip, z, 19, w - 1],
      [reach, tip + 7, z, 16, w - 3],
      [reach - 1, tip + 11, z, 11, w - 7],
    ])
    plate.sweep(
      iron,
      along,
      [
        [67, -63, z, 4, w - 6, 1.65],
        [73, -61, z, 7, w - 2],
        [94, -50, z, 8, w - 1],
        [113, -29, z, 7, w - 2],
        [116, -21, z, 4, w - 6, 1.65],
      ],
      0.4,
    )
    plate.sweep(
      oxblood,
      along,
      [
        [120, 1, z, 5, w - 5],
        [124, 6, z, 7, w - 2],
        [reach + 16, tip, z, 6, w - 3],
        [reach + 14, tip + 5, z, 4, w - 6, 1.45],
      ],
      0.48,
    )
    plate.sweep(
      brass,
      along,
      [
        [95, -49, z, 7, 7],
        [102, -55, z, 7, 7],
        [106, -58, z, 3, 3],
      ],
      1,
      8,
    )
  }

  hide.sweep(black, across, [
    [-107, -58, -247, 37, 39],
    [-106, -33, -278, 39, 38],
    [-110, -7, -304, 34, 30],
    [-113, 10, -324, 30, 27],
    [-117, 21, -347, 24, 23, 0.5],
    [-121, 28, -355, 26, 25],
    [-123, 38, -387, 24, 23],
    [-123, 40, -397, 21, 21],
    [-123, 40, -404, 14, 14],
  ])
  plate.sweep(
    oxblood,
    across,
    [
      [-135, -24, -252, 22, 10, 1.5],
      [-136, -20, -260, 33, 15],
      [-139, 1, -294, 37, 16],
      [-139, 15, -320, 30, 13],
      [-136, 19, -330, 22, 8, 1.5],
    ],
    0.43,
  )
  plate.sweep(
    iron,
    across,
    [
      [-121, 48, -355, 4, 17, 1.7],
      [-124, 52, -361, 7, 22],
      [-125, 59, -386, 7, 22],
      [-125, 59, -395, 4, 15, 1.6],
    ],
    0.48,
  )
  for (const [y, z] of [
    [-21, -275],
    [15, -302],
  ]) {
    plate.sweep(
      iron,
      along,
      [
        [-147, y, z, 12, 12],
        [-156, y, z, 12, 12],
        [-158, y, z, 10, 10, 1.6],
      ],
      1,
      12,
    )
    plate.sweep(
      brass,
      along,
      [
        [-158, y, z, 8, 8],
        [-161, y, z, 8, 8],
        [-169, y, z, 2, 2],
      ],
      1,
      8,
    )
  }
  const forearm = new V(-0.17, -0.125, 0.29)
  const cross = V.Cross(forearm, new V(0.9, 0.44, 0)).normalize()
  hide.sweep(
    black,
    cross,
    [
      [-234, -159, -74, 54, 54],
      [-279, -192, 2, 79, 79],
      [-302, -209, 42, 72, 72, 0.58],
      [-312, -217, 58, 84, 84],
      [-323, -226, 77, 84, 84],
      [-328, -230, 86, 74, 74, 0.5],
      [-334, -234, 95, 86, 86],
      [-346, -244, 115, 86, 86],
      [-352, -249, 124, 77, 77, 0.5],
      [-357, -254, 133, 89, 89],
      [-371, -267, 155, 89, 89],
      [-425, -337, 270, 99, 99],
      [-481, -428, 448, 106, 106],
    ],
    1,
  )
  plate.sweep(
    oxblood,
    cross,
    [
      [-368, -263, 150, 88, 88],
      [-375, -270, 163, 99, 99],
      [-409, -308, 225, 106, 106],
      [-414, -316, 237, 96, 96],
    ],
    0.78,
  )
  plate.sweep(
    brass,
    cross,
    [
      [-374, -269, 162, 97, 97],
      [-376, -271, 165, 101, 101, 1.48],
      [-379, -274, 171, 102, 102],
      [-381, -276, 174, 98, 98],
    ],
    0.78,
  )
  hide.finish()
  plate.finish()
  left(owner, new V(-0.129, -0.082, -0.254), forearm, 0.48)
}

export function loadingHand(owner: TransformNode, coat: Finish, left: Bracer) {
  const hide = layer(owner, coat, false)
  const plate = layer(owner, coat, true)
  const leather = '#5a4241'
  const steel = '#604f48'
  const red = '#8f291c'
  const up = V.Up()
  const along = new V(0, 0, 1)
  hide.sweep(leather, along, [
    [-218, -96, 65, 41, 38],
    [-196, -64, 51, 54, 49],
    [-172, -27, 34, 62, 47],
    [-148, -5, 24, 72, 41],
    [-113, 9, 23, 70, 34],
    [-92, 14, 24, 56, 28],
  ])
  plate.sweep(red, along, [
    [-205, -66, 98, 27, 6],
    [-181, -45, 86, 42, 10],
    [-142, -9, 74, 57, 9],
    [-121, 0, 67, 48, 4, 1.52],
  ])
  for (const [x, y, z] of [
    [-176, -17, 95],
    [-145, -36, 84],
  ])
    plate.sweep(
      '#c98538',
      V.Right(),
      [
        [x, y, z - 8, 11, 11],
        [x, y, z + 1, 11, 11],
        [x, y, z + 5, 7, 7, 1.54],
      ],
      1,
      10,
    )
  for (const [y, end, base] of [
    [52, 65, 21],
    [14, 58, 21],
    [-23, -24, 18],
    [-56, -35, 16],
  ]) {
    const span = end + 59
    hide.sweep(leather, up, [
      [-117, y - 9, 38, 27, base],
      [-89, y - 5, 32, 27, base],
      [-72, y, 28, 21, base - 2, 0.6],
      [-59, y, 27, 22, base],
      [end - span * 0.56, y, 24, 18, base - 3],
      [end - span * 0.32, y, 22, 14, base - 4, 0.45],
      [end - span * 0.2, y, 21, 17, base - 2],
      [end, y, 21, 14, base - 5],
      [end + 7, y, 21, 7, base - 8],
    ])
    plate.sweep(steel, up, [
      [-109, y - 9, 58, 4, base - 4, 1.5],
      [-102, y - 7, 62, 6, base - 4],
      [-84, y - 3, 58, 7, base - 4],
      [-78, y, 53, 4, base - 4],
    ])
    if (end > 0)
      plate.sweep(red, up, [
        [-66, y, 46, 3, base - 6],
        [-58, y, 51, 6, base - 4],
        [-35, y, 48, 7, base - 4],
        [-22, y, 43, 4, base - 6],
      ])
  }
  hide.sweep(leather, along, [
    [-160, 7, -5, 29, 25],
    [-138, 34, -12, 32, 27],
    [-107, 55, -24, 24, 26],
    [-70, 58, -26, 20, 21, 0.64],
    [-36, 52, -26, 23, 20],
    [-23, 47, -25, 16, 15],
  ])
  hide.finish()
  plate.finish()
  left(owner, new V(-0.2, -0.083, 0.059), new V(-0.207, -0.256, 0.134), 0.48)
}

export function triggerHand(owner: TransformNode, coat: Finish, right: Bracer) {
  const hide = layer(owner, coat, false)
  const plate = layer(owner, coat, true)
  const along = new V(0, 0, 1)
  const black = '#332b2e',
    oxblood = '#762521',
    iron = '#514b4c',
    brass = '#d99442'
  hide.sweep(black, V.Right(), [
    [107, -75, 79, 24, 16],
    [105, -66, 113, 46, 26],
    [97, -68, 153, 55, 30],
    [94, -83, 191, 60, 33],
    [98, -99, 229, 55, 36],
    [112, -106, 261, 46, 39],
    [126, -114, 284, 37, 33],
  ])
  hide.sweep(black, V.Up(), [
    [103, -84, 111, 21, 21],
    [95, -97, 74, 22, 21],
    [84, -106, 26, 19, 20],
    [77, -109, 11, 17, 17, 0.48],
    [72, -110, 2, 20, 19],
    [51, -111, -18, 19, 19],
    [28, -111, -26, 17, 17, 0.55],
    [18, -111, -27, 19, 18],
    [-11, -110, -24, 18, 17],
    [-24, -109, -19, 14, 14],
    [-30, -108, -16, 8, 9],
  ])
  plate.sweep(iron, V.Up(), [
    [122, -88, 98, 4, 12, 1.5],
    [120, -94, 85, 7, 18],
    [106, -105, 34, 7, 16],
    [101, -107, 25, 4, 12, 1.5],
  ])
  for (const [z, y, w, reach] of [
    [138, -97, 22, 86],
    [180, -118, 21, 80],
    [222, -136, 18, 72],
  ]) {
    hide.sweep(black, along, [
      [98, y + 34, z, 22, w],
      [82, y + 7, z, 25, w],
      [59, y - 10, z, 20, w - 2, 0.55],
      [48, y - 15, z, 22, w],
      [5, y - 21, z, 21, w],
      [-35, y - 18, z, 19, w - 2, 0.5],
      [-46, y - 14, z, 21, w],
      [-reach + 7, y + 6, z, 20, w],
      [-reach, y + 32, z, 18, w - 1],
      [-reach, y + 41, z, 13, w - 5],
    ])
    plate.sweep(oxblood, along, [
      [126, y + 44, z, 4, w - 6, 1.6],
      [125, y + 37, z, 8, w - 2],
      [113, y + 4, z, 9, w - 1],
      [90, y - 21, z, 8, w - 2],
      [81, y - 25, z, 4, w - 6, 1.5],
    ])
    plate.sweep(
      brass,
      along,
      [
        [112, y + 2, z, 8, 8],
        [121, y - 4, z, 7, 7],
        [126, y - 7, z, 2, 2],
      ],
      1,
      8,
    )
  }
  hide.sweep(black, along, [
    [103, -82, 234, 33, 39],
    [88, -48, 221, 33, 38],
    [69, -19, 209, 29, 34],
    [46, 2, 199, 25, 30],
    [18, 14, 193, 21, 26, 0.55],
    [6, 16, 191, 23, 26],
    [-28, 16, 182, 22, 24],
    [-51, 10, 172, 20, 22],
    [-66, 0, 161, 17, 19],
    [-71, -7, 157, 12, 13],
  ])
  plate.sweep(oxblood, along, [
    [119, -49, 219, 5, 23, 1.5],
    [115, -37, 215, 8, 32],
    [91, 0, 205, 9, 30],
    [60, 24, 199, 7, 25],
    [48, 28, 197, 4, 19, 1.6],
  ])
  plate.sweep(iron, along, [
    [5, 36, 191, 4, 16, 1.6],
    [-3, 38, 188, 6, 21],
    [-35, 37, 180, 6, 20],
    [-57, 28, 169, 5, 16, 1.5],
  ])
  hide.finish()
  plate.finish()
  right(owner, new V(0.114, -0.107, 0.264), new V(0.153, -0.148, 0.29), 0.48)
}
