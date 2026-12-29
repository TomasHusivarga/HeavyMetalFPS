import { Frustum, MaterialPluginBase, Matrix, type Scene, StandardMaterial } from '@babylonjs/core'
import type { Point } from '../house/map'
import type { Session } from '../house/rules'
import { workshop } from '../house/steel'
import { caseLids, caseOpeningSeconds } from './case-lid'
import { ironworks, type Vec } from './castings'
import { glints } from './glints'
import { altitude, terrain } from './land'
import { altars, barrels, caches } from './venues'

const steel = '#b4afab',
  rubber = '#221d23',
  brass = '#ffb453',
  gold = '#ffb326',
  electric = '#42baff'
const sides = [-1, 1]

function salvageBatches(scene: Scene) {
  const { mat } = workshop(scene)
  const body = mat('Tour hardware', '#ffffff')
  body.specularColor.set(0.62, 0.56, 0.5)
  body.specularPower = 62
  body.emissiveColor.set(0.09, 0.085, 0.08)
  const plate = scene.getMaterialByName('road cases')
  if (plate instanceof StandardMaterial) {
    body.diffuseTexture = plate.diffuseTexture
    body.bumpTexture = plate.bumpTexture
  }
  const lamp = mat('Pilot lights', '#ffffff', 1)
  const shop = ironworks(scene)
  const flush: (() => void)[] = []

  function batch(name: string, capacity: number) {
    const meshes = shop.finish(name)
    let matrices = new Float32Array(16 * capacity),
      count = 0
    for (const mesh of meshes) {
      mesh.alwaysSelectAsActiveMesh = true
      mesh.thinInstanceSetBuffer('matrix', matrices, 16, false)
      mesh.setEnabled(false)
    }
    flush.push(() => {
      for (const mesh of meshes) {
        if (mesh.isEnabled() !== !!count) mesh.setEnabled(count > 0)
        if (!count) continue
        mesh.thinInstanceCount = count
        mesh.thinInstanceBufferUpdated('matrix')
      }
      count = 0
    })
    return (p: Point, y: number, angle = 0, size = 1, grounded = false) => {
      const i = count++ * 16
      if (i === matrices.length) {
        const expanded = new Float32Array(i * 2)
        expanded.set(matrices)
        matrices = expanded
        for (const mesh of meshes) mesh.thinInstanceSetBuffer('matrix', matrices, 16, false)
      }
      const c = Math.cos(angle) * size,
        s = Math.sin(angle) * size
      const dx = grounded ? altitude(p.x + 0.5, p.z) - altitude(p.x - 0.5, p.z) : 0
      const dz = grounded ? altitude(p.x, p.z + 0.5) - altitude(p.x, p.z - 0.5) : 0
      matrices[i] = c
      matrices[i + 1] = c * dx - s * dz
      matrices[i + 2] = -s
      matrices[i + 5] = size
      matrices[i + 8] = s
      matrices[i + 9] = s * dx + c * dz
      matrices[i + 10] = c
      matrices[i + 12] = p.x
      matrices[i + 13] = y
      matrices[i + 14] = p.z
      matrices[i + 15] = 1
    }
  }

  return { body, lamp, shop, batch, flush }
}

type Batches = ReturnType<typeof salvageBatches>

function flightCases({ body, lamp, shop, batch }: Batches) {
  const { box, pipe } = shop
  box(body, 0, 0.62, 0, 2.1, 1.18, 1.24, '#9c4527', 1.8)
  box(body, 0, 0.13, 0, 2.18, 0.28, 1.29, rubber)
  box(body, 0, 1.24, 0, 2.23, 0.12, 1.32, brass)
  box(body, 0, 0.91, 0, 2.16, 0.17, 1.29, rubber)
  box(lamp, 0, 0.91, 0, 2.18, 0.105, 1.31, gold)
  box(body, 0, 0.28, 0, 2.2, 0.054, 1.32, steel)
  box(body, 0, 1.31, 0, 1.94, 0.032, 1.06, '#393539')
  for (const side of sides) {
    const x = 0.73 * side
    for (const z of [-0.24, 0.24]) {
      box(body, side * 1.08, 0.58, z, 0.095, 0.28, 0.12, steel)
    }
    pipe(body, [side * 1.14, 0.59, -0.29], [side * 1.14, 0.59, 0.29], 0.067, 0.067, rubber)
    box(body, x, 0.72, 0, 0.17, 1.25, 1.36, steel)
    box(body, x, 1.34, 0, 0.19, 0.04, 1.4, rubber)
    for (const face of sides) {
      box(body, side * 1.03, 0.68, face * 0.61, 0.17, 1.22, 0.16, '#ce853f')
      for (const y of [0.19, 1.19]) {
        pipe(
          body,
          [side * 1.02, y - 0.09, face * 0.6],
          [side * 1.02, y + 0.09, face * 0.6],
          0.145,
          0.145,
          steel,
          8,
        )
      }
      box(body, x, 0.83, face * 0.71, 0.26, 0.38, 0.09, rubber)
      box(body, x, 0.84, face * 0.765, 0.18, 0.26, 0.052, brass)
      box(lamp, x, 0.84, face * 0.805, 0.135, 0.18, 0.036, '#ffe382')
      pipe(body, [x, 0.37, 0.68 * face], [x, 0.37, 0.715 * face], 0.051, 0.051, rubber, 6)
    }
    const z = side * 0.61
    pipe(body, [0, 0.64, z], [0, 0.64, z + side * 0.06], 0.34, 0.31, brass, 8)
    pipe(body, [0, 0.64, z + side * 0.06], [0, 0.64, z + side * 0.09], 0.25, 0.25, rubber, 8)
    pipe(lamp, [0, 0.64, z + side * 0.09], [0, 0.64, z + side * 0.1], 0.235, 0.235, '#ffdc56', 4)
    pipe(body, [0, 0.64, side * 0.71], [0, 0.64, side * 0.73], 0.084, 0.067, rubber, 6)
    box(body, side * 0.26, 1.41, 0, 0.085, 0.24, 0.14, steel)
  }
  box(lamp, 0, 1.53, 0, 0.68, 0.14, 0.18, '#fff1aa')
  const chest = batch('Flight case', caches.length + 12)
  for (const side of sides) {
    pipe(body, [side * 0.73, 1.29, 0], [side * 0.73, 1.49, 0], 0.32, 0.28, brass, 8, false)
    const section = (x: number, y: number, z: number, radius: number) =>
      Array.from(
        { length: 8 },
        (_, i): Vec => [
          side * x + radius * Math.sin((i * Math.PI) / 4),
          y,
          side * z + radius * Math.cos((i * Math.PI) / 4),
        ],
      )
    const base = section(0.73, 1.49, 0, 0.28)
    const bend = section(1.09, 1.82, 0.14, 0.22)
    const hook = section(1.12, 2.18, 0.26, 0.135)
    const tip = section(0.89, 2.49, 0.34, 0.003)
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8
      shop.quad(lamp, base[i], base[j], bend[j], bend[i], '#ffad1c', 1, 1, 0.5)
      shop.quad(lamp, bend[i], bend[j], hook[j], hook[i], '#ffdb46', 1, 1, 0.83)
      shop.quad(lamp, hook[i], hook[j], tip[j], tip[i], '#fff4af', 1, 1, 0.88)
    }
  }
  const horns = batch('Elite trophy', 12)
  for (const n of [-1, 0, 1]) {
    const x = n * 0.44
    box(lamp, x, 1.31, 0, 0.17, 0.04, 1.24, '#ffdf67')
    for (const side of sides) box(lamp, x, 0.56, side * 0.645, 0.12, 0.58, 0.04, gold)
  }
  const vault = batch('Vault bullion', altars.length)
  return { chest, horns, vault }
}

function pyroDrum({ body, lamp, shop, batch }: Batches) {
  const { box, pipe } = shop
  pipe(body, [0, -0.055, 0], [0, 1.62, 0], 0.548, 0.548, '#d12111', 16)
  for (const y of [0.07, 0.41, 1.25, 1.6]) {
    pipe(
      body,
      [0, y - 0.06, 0],
      [0, y + 0.06, 0],
      0.59,
      0.59,
      y < 0.1 || y > 1.5 ? rubber : steel,
      16,
    )
  }
  for (const y of [0.51, 1.15])
    pipe(lamp, [0, y - 0.034, 0], [0, y + 0.034, 0], 0.554, 0.554, '#ff5816', 16, false)
  for (let i = 0; i < 4; i++) {
    shop.at(0, 0, 0, (i * Math.PI) / 2)
    box(body, 0, 0.83, 0.536, 0.42, 0.49, 0.055, rubber)
    for (const side of sides)
      pipe(
        lamp,
        [-0.14 * side, 0.666, 0.58],
        [0.14 * side, 0.997, 0.58],
        0.041,
        0.041,
        '#ffad29',
        5,
      )
  }
  shop.at(0, 0, 0)
  pipe(body, [0.27, 1.62, 0], [0.27, 1.71, 0], 0.102, 0.102, brass)
  return batch('Pyro fuel', barrels.length)
}

function ampFrame({ body, shop }: Batches) {
  const { box, pipe, quad } = shop
  pipe(body, [0, 0, 0], [0, 0.18, 0], 1.53, 1.46, rubber, 16)
  box(body, 0, 0.82, 0, 2.12, 1.28, 0.76, '#482528', 1.4)
  const rim: Vec[] = [
    [-1.06, 0.18, 0.47],
    [1.06, 0.18, 0.47],
    [1.18, 0.3, 0.47],
    [1.18, 1.42, 0.47],
    [1.06, 1.505, 0.47],
    [-1.06, 1.505, 0.47],
    [-1.18, 1.42, 0.47],
    [-1.18, 0.3, 0.47],
  ]
  const lip = rim.map(
    ([x, y]): Vec => [x - Math.sign(x) * 0.075, y < 0.8 ? y + 0.055 : y - 0.055, 0.555],
  )
  const seat = lip.map(([x, y]): Vec => [x * 0.95, 0.86 + (y - 0.86) * 0.94, 0.37])
  for (let i = 0; i < rim.length; i++) {
    const j = (i + 1) % rim.length
    const [x, y, z] = rim[i]
    const [u, v] = rim[j]
    quad(body, [x, y, -z], [u, v, -z], rim[j], rim[i], i % 2 ? steel : '#682c21', 1, 0.7)
  }
  for (const yaw of [0, Math.PI]) {
    shop.at(0, 0, 0, yaw)
    for (const [x, z, length] of [
      [-1.024, 0.21, 0.23],
      [-0.977, 0.32, 0.12],
      [0.951, 0.11, 0.33],
    ]) {
      quad(
        body,
        [x, 1.507, z + length],
        [x + 0.044, 1.507, z + length],
        [x + 0.081, 1.507, z],
        [x + 0.073, 1.507, z + 0.036],
        steel,
        0.032,
        0.18,
        0.65,
      )
    }
    for (let i = 0; i < rim.length; i++) {
      const j = (i + 1) % rim.length
      quad(body, rim[i], rim[j], lip[j], lip[i], i % 2 ? brass : steel, 1, 0.08, 0.55)
      quad(body, lip[i], lip[j], seat[j], seat[i], '#554644', 1, 0.13)
    }
  }
  shop.at(0, 0, 0)
}

const segments = 40
function backline(batches: Batches) {
  const { body, lamp, shop, batch } = batches
  const { box, pipe, ring } = shop
  ampFrame(batches)
  for (const yaw of [0, Math.PI]) {
    shop.at(0, 0, 0, yaw)
    box(body, 0, 1.35, 0.417, 2.05, 0.19, 0.11, '#d58a45', 1.2)
    box(body, 0, 1.35, 0.478, 0.43, 0.136, 0.032, rubber)
    for (const col of sides) {
      const x = col * 0.52
      const driver = (z: number): Vec => [x, 0.76, z]
      pipe(body, driver(0.375), driver(0.48), 0.493, 0.47, steel, 20, false)
      pipe(body, driver(0.48), driver(0.5), 0.47, 0.39, '#584d46', 20, false)
      pipe(body, driver(0.5), driver(0.39), 0.39, 0.155, '#363540', 20, false)
      pipe(body, driver(0.389), driver(0.505), 0.16, 0.116, brass, 12)
      for (const row of [-3, -2, -1, 1, 2, 3]) {
        const dy = row * 0.116
        const width = 2 * Math.sqrt(0.469 ** 2 - dy ** 2)
        box(body, x, 0.76 + dy, 0.512, width, 0.033, 0.066, '#857976', 0.8)
      }
      for (const offset of [0.35, 0.59, 0.83]) {
        const knob = col * offset
        pipe(body, [knob, 1.35, 0.47], [knob, 1.35, 0.54], 0.079, 0.062, rubber)
        box(body, knob, 1.38, 0.542, 0.018, 0.058, 0.012, '#fff0bd')
      }
    }
  }
  shop.at(0, 0, 0)
  for (const side of sides) {
    box(body, side * 0.74, 1.507, 0, 0.42, 0.008, 0.61, rubber)
    for (let i = -2; i <= 2; i++)
      box(body, side * 0.74, 1.515, i * 0.106, 0.36, 0.012, 0.052, steel)
  }
  pipe(body, [0, 1.5, 0], [0, 1.515, 0], 0.448, 0.425, rubber, 24)
  pipe(body, [0, 1.514, 0], [0, 1.533, 0], 0.265, 0.225, brass, 16)
  box(body, 0, 1.534, 0, 0.045, 0.011, 0.29, rubber)
  const consoleBase = batch('Backline', altars.length)
  for (const side of sides) {
    for (let i = -2; i <= 2; i++)
      box(lamp, i * 0.072, 1.35, side * 0.5, 0.048, 0.082, 0.016, electric)
    for (const col of sides) {
      const driver = (z: number): Vec => [col * 0.52, 0.76, side * z]
      pipe(lamp, driver(0.494), driver(0.505), 0.46, 0.407, electric, 24, false)
      pipe(lamp, driver(0.504), driver(0.518), 0.096, 0.09, '#c7ffff', 12)
    }
  }
  ring(lamp, 0, 0.18, 0, 1.44, 0.05, electric, 24, true)
  const ready = batch('Amp driver lights', altars.length)
  for (let i = 0; i < segments; i++) {
    shop.at(0, 0, 0, (i * Math.PI * 2) / segments)
    box(lamp, 0, 0.045, 8, 1.08, 0.04, 0.11, '#406fde')
  }
  shop.at(0, 0, 0)
  const radius = batch('Hold perimeter', altars.length)
  box(lamp, 0, 0.083, 8, 1.08, 0.05, 0.22, '#76fcff')
  box(lamp, 0, 0.202, 1.36, 0.166, 0.057, 0.105, '#76fcff')
  box(lamp, 0, 1.525, 0.346, 0.041, 0.025, 0.092, '#76fcff')
  const meter = batch('Charge', segments * altars.length)
  return { consoleBase, ready, radius, meter }
}

class Crystal extends MaterialPluginBase {
  constructor(material: StandardMaterial) {
    super(material, 'Crystal', 200, {}, true, true)
  }
  getClassName() {
    return 'Crystal'
  }
  getCustomCode(stage: string): Record<string, string> {
    const vars = 'varying vec3 gemPoint; varying vec2 gemRight;'
    return stage === 'vertex'
      ? {
          CUSTOM_VERTEX_DEFINITIONS: vars,
          CUSTOM_VERTEX_MAIN_END:
            'gemPoint=position*vec3(6.,4.,6.);gemRight=normalize(finalWorld[0].xz);',
        }
      : {
          CUSTOM_FRAGMENT_DEFINITIONS: vars,
          CUSTOM_FRAGMENT_BEFORE_FOG: `
vec3 n=faceforward(normalW,-viewDirectionW,normalW);
vec3 entering=refract(-viewDirectionW,n,.61);
vec3 bend=vec3(dot(entering.xz,gemRight),entering.y*.66,dot(entering.xz,vec2(-gemRight.y,gemRight.x)));
vec3 inward=normalize(bend);
float distanceBack=max(0.,-2.*dot(inward,gemPoint));
vec3 farWall=gemPoint+inward*distanceBack;
float azimuth=atan(farWall.z,farWall.x+.0001)*.95493;
float breakLine=abs(fract(azimuth)-.5);
float split=abs(fract(azimuth*.5+.32*farWall.y)-.5);
float wedge=smoothstep(.22,.235,split+.19*farWall.y);
float rim=1.-clamp(dot(viewDirectionW,n),0.,1.);
float belt=1.-smoothstep(.0,.095,abs(gemPoint.y-.135));
float inclusion=smoothstep(.436,.5,breakLine);
float fire=pow(max(0.,dot(reflect(-viewDirectionW,n),normalize(vec3(-.26,.81,.39)))),16.);
float front=atan(gemPoint.z,gemPoint.x+.0001)*.95493;
float edge=smoothstep(.452,.498,abs(fract(front+.5+.31*gemPoint.y)-.5));
vec3 deep=mix(vec3(.014,.047,.209),vec3(.008,.44,.74),clamp(.06+.81*wedge+.17*farWall.y,0.,1.));
vec3 transmitted=deep+.35*color.rgb+vec3(.012,.22,.33)*smoothstep(.87,1.96,distanceBack);
vec3 caustic=vec3(.39,.84,1.)*(.36*inclusion+.44*edge+.7*rim*rim+.95*fire+.24*belt);
vec3 fireLine=vec3(.34,.18,.39)*smoothstep(.421,.5,split)*(.51+.49*farWall.z);
color.rgb=transmitted+caustic+fireLine;
`,
        }
  }
}

function crystal({ lamp: light, shop, batch }: Batches) {
  const lamp = light.clone('Cut crystal')
  new Crystal(lamp)
  function facet(i: number, y: number, r: number): Vec {
    const angle = (i * Math.PI) / 3
    return [r * Math.sin(angle), y, r * Math.cos(angle)]
  }
  const facets = ['#47edff', '#0862ca', '#96ffff', '#119be4', '#61faff', '#1370d9']
  const crown = (i: number) => facet(i + 0.35, 0.144, 0.099)
  const base = (i: number) => facet(i - 0.35, -0.084, 0.111)
  for (const [i, tint] of facets.entries()) {
    const left = facet(i, 0.018, 0.163),
      right = facet(i + 1, 0.018, 0.163)
    const a = facet(i, 0.048, 0.158),
      b = facet(i + 1, 0.048, 0.158)
    shop.quad(lamp, base(i), base(i + 1), right, left, tint, 1, 1, 0.48)
    shop.quad(lamp, left, right, b, a, i % 2 ? '#9cffff' : '#f1ffff', 1, 1, 0.84)
    shop.quad(lamp, a, b, crown(i + 1), crown(i), facets[(i + 1) % 6], 1, 1, 0.78)
    if (i % 2) continue
    shop.quad(lamp, [0, 0.25, 0], crown(i), crown(i + 1), crown(i + 2), tint, 1, 1, 1.28)
    shop.quad(lamp, [0, -0.255, 0], base(i + 2), base(i + 1), base(i), '#129de0', 1, 1, 0.24)
  }
  return batch('XP crystal', 150)
}

function speedStrip({ body, lamp, shop, batch }: Batches) {
  const { box, pipe } = shop
  for (let i = -1; i <= 1; i++) {
    const x = 0.197 * i
    pipe(body, [x, -0.3, 0], [x, -0.274, 0], 0.088, 0.096, steel)
    pipe(body, [x, -0.274, 0], [x, -0.252, 0], 0.079, 0.079, rubber, 8, false)
    pipe(body, [x, -0.252, 0], [x, -0.229, 0], 0.079, 0.093, '#ffe095', 8, false)
    pipe(body, [x, -0.229, 0], [x, 0.086, 0], 0.093, 0.089, brass, 8, false)
    pipe(body, [x, 0.086, 0], [x, 0.126, 0], 0.089, 0.07, '#64575b', 8, false)
    pipe(body, [x, 0.126, 0], [x, 0.144, 0], 0.07, 0.071, '#ffe095', 8, false)
    pipe(lamp, [x, 0.144, 0], [x, 0.204, 0], 0.071, 0.071, '#c8fa57', 8, false)
    pipe(body, [x, 0.204, 0], [x, 0.223, 0], 0.071, 0.063, brass, 8, false)
    pipe(body, [x, 0.223, 0], [x, 0.257, 0], 0.063, 0.055, '#ba572d', 8, false)
    pipe(body, [x, 0.257, 0], [x, 0.326, 0], 0.055, 0.014, '#ff8953')
    box(lamp, i * 0.11, -0.07, 0, 0.087, 0.042, 0.268, '#bcff58')
  }
  box(body, 0, -0.07, 0, 0.63, 0.14, 0.208, rubber, 0.75)
  box(body, 0, -0.07, 0, 0.37, 0.092, 0.254, rubber)
  for (const side of sides) {
    const x = side * 0.236
    box(body, 0, -0.07, side * 0.108, 0.57, 0.126, 0.03, steel, 0.8)
    box(body, x, -0.07, 0, 0.074, 0.157, 0.26, brass, 0.7)
    pipe(body, [x, -0.07, -0.139], [x, -0.07, 0.139], 0.032, 0.032, rubber, 4)
  }
  return batch('Speed strip', 32)
}

function drops(batches: Batches) {
  const { body, lamp, shop, batch } = batches
  const { box, pipe } = shop
  const shard = crystal(batches)
  const rounds = speedStrip(batches)
  box(body, 0, 0, 0, 0.71, 0.48, 0.39, '#ff2735', 1)
  box(body, 0, 0.33, 0, 0.32, 0.048, 0.105, steel)
  box(body, 0, 0.33, 0, 0.216, 0.063, 0.117, rubber, 0.6)
  box(body, 0, -0.23, 0, 0.74, 0.08, 0.42, rubber)
  box(body, 0, 0.235, 0, 0.74, 0.05, 0.42, '#dbad78')
  box(body, 0, 0, 0, 0.738, 0.335, 0.334, '#7e1926')
  for (const side of sides) {
    box(body, side * 0.135, 0.283, 0, 0.054, 0.091, 0.09, steel)
    box(body, 0, 0, side * 0.199, 0.143, 0.415, 0.026, '#721124')
    box(lamp, 0, 0, side * 0.21, 0.115, 0.39, 0.04, '#fff6d8')
    box(lamp, 0, 0, side * 0.205, 0.39, 0.115, 0.04, '#fff6d8')
    box(body, side * 0.31, 0, 0, 0.11, 0.565, 0.44, '#be4643')
    for (const y of [-0.229, 0.229]) box(body, side * 0.31, y, 0, 0.13, 0.096, 0.46, rubber, 0.8)
    box(body, side * 0.228, 0.2, 0, 0.075, 0.155, 0.452, steel)
    box(body, side * 0.228, 0.173, 0, 0.05, 0.068, 0.471, brass)
    box(lamp, side * 0.32, 0, 0, 0.043, 0.45, 0.45, '#ff2533')
    pipe(body, [side * 0.31, -0.229, -0.235], [side * 0.31, -0.229, 0.235], 0.034, 0.034, steel, 4)
    box(lamp, side * 0.37, 0, 0, 0.014, 0.087, 0.29, '#fff6d8')
    box(lamp, side * 0.369, 0, 0, 0.012, 0.29, 0.087, '#fff6d8')
  }
  const kit = batch('Repair pack', 16)
  pipe(body, [0, 0, -0.052], [0, 0, 0.052], 0.32, 0.32, '#9e5724', 12)
  pipe(lamp, [0, 0, -0.016], [0, 0, 0.016], 0.328, 0.328, gold, 12, false)
  pipe(body, [0, 0, -0.14], [0, 0, 0.14], 0.063, 0.063, brass, 6)
  for (const side of sides) {
    pipe(body, [0, 0, side * 0.052], [0, 0, side * 0.079], 0.32, 0.297, '#ffda83', 12, false)
    pipe(body, [0, 0, side * 0.079], [0, 0, side * 0.094], 0.297, 0.25, '#513018', 12)
    pipe(lamp, [0, 0, side * 0.094], [0, 0, side * 0.11], 0.202, 0.19, '#ffce43', 6)
    pipe(body, [0, 0, side * 0.11], [0, 0, side * 0.124], 0.115, 0.101, '#542c14', 6)
    for (const y of [-0.167, 0.167]) {
      const x = side * 0.167
      pipe(body, [x, y, -0.105], [x, y, 0.105], 0.03, 0.03, brass, 4)
    }
  }
  const coin = batch('Scrap token', 16)
  for (const side of sides) {
    const x = side * 0.245
    box(body, x, 0.02, 0, 0.18, 0.51, 0.18, '#8e4ba7')
    box(body, x, 0.28, 0, 0.19, 0.135, 0.19, steel)
    box(body, x, 0.337, 0, 0.202, 0.047, 0.202, rubber)
    pipe(body, [x, 0.36, 0], [x, 0.406, 0], 0.106, 0.086, steel, 6)
    pipe(lamp, [x, 0.406, 0], [x, 0.413, 0], 0.067, 0.061, '#f4aaff', 4)
    box(body, x, -0.164, 0, 0.212, 0.08, 0.212, brass)
    box(body, x, 0.19, 0, 0.209, 0.07, 0.209, brass)
    for (const y of [-0.08, 0.025, 0.13]) box(lamp, x, y, 0, 0.194, 0.044, 0.194, '#d675ff')
    box(body, side * 0.331, 0.015, 0, 0.031, 0.306, 0.065, '#cf8546')
    pipe(body, [x, -0.18, 0], [side * 0.11, -0.36, 0], 0.104, 0.104, '#a97ac5')
  }
  box(body, 0, -0.36, 0, 0.32, 0.159, 0.18, steel)
  box(body, 0, -0.36, 0, 0.254, 0.116, 0.19, rubber)
  box(lamp, 0, -0.36, 0, 0.22, 0.074, 0.194, '#cf64ff')
  const magnet = batch('Grave magnet', 8)
  return { xp: shard, med: kit, ammo: rounds, gold: coin, magnet }
}

export function salvage(scene: Scene) {
  const batches = salvageBatches(scene)
  const { chest, horns, vault } = flightCases(batches)
  const lids = caseLids(scene, batches)
  const drum = pyroDrum(batches)
  const { consoleBase, ready, radius, meter } = backline(batches)
  const pickups = drops(batches)
  const spill = glints(scene)
  const planes = Frustum.GetPlanes(Matrix.Identity())
  function visible(p: Point, y: number, radius: number) {
    for (const plane of planes) {
      const n = plane.normal
      if (p.x * n.x + y * n.y + p.z * n.z + plane.d < -radius) return false
    }
    return true
  }
  function fuel(r: Session['run']) {
    for (const b of r.barrels) {
      if (!b.lit) continue
      const y = terrain(b)
      if (visible(b, y + 0.8, 1.3)) drum(b, y, 0, 1, true)
    }
  }
  function flightCase(b: Session['run']['cases'][number], time: number) {
    if (b.opened) {
      if (b.openedAt === undefined) return
      const age = time - b.openedAt
      if (age < caseOpeningSeconds && visible(b, terrain(b) + 1, 2.4)) lids.render(b, age)
      return
    }
    const y = terrain(b)
    if (!visible(b, y + 1, 2.1)) return
    const yaw = b.zone ? -(b.zone - 1) * Math.PI * 0.5 : 0
    chest(b, y, yaw, 1, true)
    if (b.elite) horns(b, y, yaw, 1, true)
    if (b.hidden) vault(b, y, yaw, 1, true)
  }
  function amplifier(a: Session['run']['amps'][number], player: Point) {
    const y = terrain(a),
      yaw = -(a.zone - 1) * Math.PI * 0.5
    const inView = visible(a, y + 0.8, 1.9)
    if (inView) consoleBase(a, y, yaw)
    if (a.done) return
    if (inView) ready(a, y, yaw)
    if (!visible(a, y, 8.3)) return
    spill.amplifier(a, player, a.charge)
    if (a.active || (player.x - a.x) ** 2 + (player.z - a.z) ** 2 < 18 ** 2) radius(a, y)
    const charged = Math.floor(a.charge * segments)
    for (let i = 0; i < charged; i++) meter(a, y, yaw + (i * Math.PI * 2) / segments)
  }
  function loot(item: Session['run']['drops'][number], player: Point) {
    const xp = item.kind === 'xp'
    const range = xp ? 132 : 188
    if ((item.x - player.x) ** 2 + (item.z - player.z) ** 2 > range ** 2) return
    const base = terrain(item) + (xp ? 0.51 : 1.31) + (item.pull ? 0.52 : 0)
    if (!visible(item, base, 0.7)) return
    const yaw = item.age * 2.7
    const y = base + 0.08 * Math.sin(item.age * 4.4)
    pickups[item.kind](item, y, yaw, xp && item.value > 4 ? 1.32 : 1)
    spill.add(item, player, y)
  }

  // Cull against the final camera for this frame, including after a sudden turn.
  let pending: Session | undefined
  scene.onBeforeRenderObservable.add(() => {
    const camera = scene.activeCamera
    if (!pending || !camera) return
    camera.getViewMatrix()
    camera.getProjectionMatrix()
    Frustum.GetPlanesToRef(
      camera.getTransformationMatrix(),
      planes,
      scene.getEngine().isNDCHalfZRange,
    )
    const { run, player } = pending
    fuel(run)
    for (const b of run.cases) flightCase(b, pending.time)
    lids.sync()
    for (const a of run.amps) amplifier(a, player)
    for (const item of run.drops) loot(item, player)
    pending = undefined
    for (const sync of batches.flush) sync()
    spill.sync()
  })
  return (g: Session) => {
    pending = g
  }
}
