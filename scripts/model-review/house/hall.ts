import {
  Color4,
  GlowLayer,
  Mesh,
  MeshBuilder,
  PointLight,
  Scene,
  Vector3 as V,
} from '@babylonjs/core'
import { sunlight } from './lighting'
import { fixed, gate, supplies } from './map'
import { type Game, guards } from './rules'
import { crest, rgb, workshop } from './steel'
import { bell, landscape } from './vista'
export async function hall(scene: Scene, canyon: string, atlas: string) {
  scene.clearColor = new Color4(0.05, 0.024, 0.029, 1)
  scene.fogMode = Scene.FOGMODE_EXP2
  scene.fogDensity = 0.0065
  scene.fogColor = rgb('#8a4030')
  const shop = workshop(scene)
  const { box, metal, mat, rod, label } = shop
  const surfaces = await landscape(scene, shop, canyon, atlas)
  const { deck: floor, steel, chain, bronze, bone, fang, ivory } = surfaces
  function lamp(x: number, y: number, z: number, color: string, power: number, range: number) {
    const l = new PointLight('lamp', new V(x, y, z), scene)
    l.diffuse = rgb(color)
    l.intensity = power
    l.range = range
    return l
  }
  const flash = lamp(0, 2, 0, '#ff9947', 0, 8)
  const light = sunlight(scene)
  const glow = new GlowLayer('halation', scene, { blurKernelSize: 38, mainTextureRatio: 0.4 })
  glow.intensity = 0.68
  const black = mat('rubber', '#121118'),
    iron = mat('steel', '#585762'),
    red = mat('oxide', '#8d2616')
  const fire = mat('fire', '#ff490b', 1.45),
    ice = mat('arc', '#72e9ff', 1.3),
    gold = mat('hazard', '#e88b22')
  const green = mat('live', '#39dc82', 0.97)
  box(floor, 0, -0.12, 0, 34, 0.24, 39).receiveShadows = true
  const bridge = steel
  box(bridge, 0, -0.52, 24.75, 8.95, 1.04, 10.5)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 11; i++) {
      box(chain, s * 3.48, 0.014, 19.8 + i, 0.68, 0.028, 0.94)
      box(gold, s * 2.08, 0.011, 19.8 + i, 0.095, 0.023, 0.6)
    }
    for (let z = 20; z < 31; z += 4) {
      box(bronze, 4.36 * s, 0.89, z, 0.43, 1.8, 0.43)
      box(fire, 4.36 * s, 1.81, z, 0.38, 0.32, 0.38)
      for (const y of [0.15, 1.64, 1.8, 1.98]) box(chain, 4.36 * s, y, z, 0.49, 0.066, 0.49)
      for (const sign of [-1, 1])
        box(black, 4.36 * s + sign * 0.17, 1.81, z + 0.195, 0.05, 0.33, 0.06)
      box(chain, 4.36 * s, 2.06, z, 0.27, 0.12, 0.27)
    }
  }
  function perimeter(x: number, z: number, w: number, d: number) {
    const side = w < d
    const width = side ? 0.15 : w,
      depth = side ? d : 0.15
    for (const y of [0.22, 0.94]) box(chain, x, y, z, width, 0.1, depth)
    const length = Math.max(w, d)
    for (let n = -length / 2 + 0.5; n <= length / 2; n += 2) {
      const px = side ? x : x + n,
        pz = side ? z + n : z
      box(steel, px, 0.54, pz, 0.19, 1.08, 0.19)
      if (Math.floor(n) % 4 === 0) box(fire, px, 1.1, pz, 0.2, 0.1, 0.2)
    }
  }
  function lights(s: number) {
    for (const z of [-15]) {
      for (let j = 0; j < 3; j++) {
        const x = s * (4 + j * 1.35)
        rod(black, new V(x, 10.9, z), new V(x, 10.3, z), 0.4)
        rod(ice, new V(x, 10.3, z), new V(x, 10.21, z), 0.34)
      }
    }
  }
  const cone = mat('paper cone', '#252126')
  cone.specularColor.set(0.04, 0.04, 0.05)
  const rim = mat('machined rim', '#82746a')
  const profile = [
    [0, 0.16],
    [0.14, 0.15],
    [0.22, 0.11],
    [0.255, 0.065],
    [0.29, 0.061],
    [0.57, 0.164],
    [0.61, 0.185],
    [0.65, 0.21],
    [0.69, 0.2],
    [0.73, 0.145],
    [0.74, 0.01],
  ].map(([radius, z]) => new V(radius, z, 0))
  function speakers({ x, z, w, h, d }: typeof gate) {
    const front = z + d / 2
    for (let y = 0.95; y < h - 0.5; y += 1.85)
      for (let dx = -w / 2 + 1; dx <= w / 2 - 0.8; dx += 2) {
        const cx = x + dx
        const driver = MeshBuilder.CreateLathe(
          'woofer',
          { shape: profile, tessellation: 40, sideOrientation: Mesh.DOUBLESIDE },
          scene,
        )
        driver.rotation.x = Math.PI / 2
        driver.position.set(cx, y, front + 0.01)
        driver.material = cone
        for (const [radius, depth, width, material] of [
          [0.81, 0.044, 0.08, black],
          [0.796, 0.09, 0.028, rim],
          [0.738, 0.1, 0.036, black],
          [0.247, 0.097, 0.012, iron],
        ] as const) {
          const path = Array.from({ length: 37 }, (_, i) => {
            const a = (i * Math.PI) / 18
            return new V(radius * Math.cos(a), radius * Math.sin(a), 0)
          })
          const ring = MeshBuilder.CreateTube(
            'speaker surround',
            { path, radius: width / 2, tessellation: 6 },
            scene,
          )
          ring.position.set(cx, y, front + depth)
          ring.material = material
        }
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4
          const px = cx + 0.85 * Math.cos(a),
            py = y + 0.85 * Math.sin(a)
          rod(rim, new V(px, py, front), new V(px, py, front + 0.052), 0.036)
        }
        box(chain, cx, y - 0.905, front + 0.028, 1.96, 0.053, 0.064)
      }
  }
  function structures(b: typeof gate) {
    const { x, z, w, h, d, kind } = b
    if (kind === 'wall') {
      perimeter(x, z, w, d)
      return
    }
    box(steel, x, h / 2, z, w, h, d)
    for (const y of [0.12, h - 0.12]) box(iron, x, y, z, w + 0.06, 0.14, d + 0.06)
    for (const k of [-1, 1]) box(black, x + k * (w / 2 - 0.11), h / 2, z, 0.2, h, d + 0.07)
    if (kind === 'tower') {
      speakers(b)
      for (const side of [-1, 1]) {
        const px = x + side * (w / 2 - 0.11)
        for (let i = 0; i < Math.floor(h); i++)
          box(ice, px, i + 0.46, z + d / 2 + 0.055, 0.053, 0.68, 0.032)
      }
    }
    if (kind === 'case' || kind === 'switch') reinforce(b)
    if (kind === 'barrier') barrier(x, z)
  }
  function reinforce({ x, z, w, d, h, kind }: typeof gate) {
    for (const side of [-1, 1]) {
      const px = x + side * w * (kind === 'switch' ? 0.42 : 0.32)
      box(chain, px, h / 2, z + d / 2 + 0.06, 0.117, h, 0.08)
      for (const y of [0.22, h - 0.22]) box(bronze, px, y, z + d / 2 + 0.105, 0.24, 0.22, 0.07)
    }
    for (const y of [0.27, h - 0.27]) box(chain, x, y, z + d / 2 + 0.055, w, 0.041, 0.046)
  }
  function barrier(x: number, z: number) {
    for (let i = -2; i <= 2; i++) {
      const h = 0.25 + 0.16 * Math.cos(i * 3) + 0.8 * (i === 2 * Math.sign(x) ? 1 : 0)
      fang(
        ivory,
        new V(x + i * 1.14, 1.05, z),
        new V(x + i, 1.52, z + 0.55),
        new V(x + i, 1.5 + h, z + 0.4),
        0.37,
      )
    }
    for (let i = -2; i <= 2; i++) box(bronze, x + i * 1.21, 0.71, z + 0.78, 0.97, 1.06, 0.11)
  }
  fixed.forEach(structures)
  const shutter = box(bone, 0, gate.h / 2, 5, 4, gate.h, 1.49)
  const warning = label('POWER', 0, 0.77, 5.77, 2.1)
  const lever = box(fire, 0, 1.45, -2.4, 1.05, 0.34, 0.2)
  label('BREAKER', 0, 2.1, -2.32, 1.4)
  for (const side of [-1, 1])
    label('⚡ POWER', side * 0.81, 1.4, -3, 1, '#ffb32b', (side * Math.PI) / 2)
  const stage = box(red, 0, 0.012, -16, 7.8, 0.024, 5.8)
  const platform = metal('lift', '#4a5355', 2)
  const strips = [-1, 1].flatMap((s) => [
    box(red, 3.8 * s, 0.04, -16, 0.09, 0.04, 5.75),
    box(red, 0, 0.04, -16 + s * 2.8, 7.65, 0.04, 0.09),
  ])
  const sealed = label('STAGE LIFT', 0, 1.37, -18.92, 6)
  const ready = label('▼ DESCEND', 0, 1.37, -18.9, 6, '#89ffac')
  function rigging(s: number) {
    for (const x of [3.8, 10.1]) {
      box(fire, s * x, 4.2, -13.93, 0.11, 8.4, 0.15)
      box(black, s * x, 4.2, -14.05, 0.35, 8.7, 0.32)
    }
    for (let i = 0; i < 15; i++) box(fire, s * 3.1, 0.14 + i * 0.11, -18.95, 0.18, 0.07, 0.15)
    box(chain, s * 3.1, 1.35, -18.95, 0.18, 0.39, 0.2)
    const anchor = new V(s * 13.9, 10.72, -8)
    const tower = new V(s * 26, 31, -23)
    const span = tower.subtract(anchor)
    const links = Math.round(span.length() / 0.99)
    rod(bronze, anchor.add(new V(0, -0.55, 0)), anchor.add(new V(0, 0.55, 0)), 0.38)
    for (let i = 0; i <= links; i++) {
      const t = i / links
      const link = MeshBuilder.CreateTorus(
        'suspension',
        { diameter: 1.04, thickness: 0.19, tessellation: 12 },
        scene,
      )
      link.material = chain
      link.scaling.z = 1.48
      link.position.copyFrom(anchor.add(span.scale(t)))
      link.position.y -= 1.42 * Math.sin(Math.PI * t)
      const tangent = span.clone()
      tangent.y -= 1.42 * Math.PI * Math.cos(Math.PI * t)
      link.lookAt(link.position.add(tangent))
      link.rotate(V.Forward(), ((i % 2) * Math.PI) / 2)
    }
    lights(s)
  }
  function trusses() {
    for (const z of [-15]) {
      for (const y of [11, 12]) box(iron, 0, y, z, 32, 0.16, 0.28)
      for (let x = -15; x < 16; x++)
        box(iron, x, 11.5, z, 0.1, 1.48, 0.13).rotation.z = x % 2 ? 0.79 : -0.79
    }
    for (const x of [-12, 12]) {
      label(x < 0 ? 'BREAKER  ▶' : '◀  BREAKER', x, 2.1, -10.93, 3.55)
    }
  }
  function banners(s: number) {
    const x = s * 12.2
    const fabric = box(red, x, 7.2, -8, 3.55, 7, 0.14)
    fabric.rotation.z = s * 0.07
    rod(chain, new V(x - 2, 10.72, -8), new V(x + 2, 10.72, -8), 0.12)
    const flag = shop.sign('tour standard', x, 7.67, -7.87, 3.35, 3.35, crest)
    flag.rotation.z = s * 0.07
    for (let j = 0; j < 20; j++) {
      const h = 0.25 + 0.65 * Math.sin(j * 3.72) ** 2 + 0.8 * (j / 20 - 0.5) ** 2
      box(red, x + (j - 9) * 0.175, 3.89 - h / 2, -8, 0.176, h, 0.09)
    }
    for (let z = 8; z < 18; z += 1.35) box(gold, 2.1 * s, 0.009, z, 0.094, 0.014, 0.74)
    for (let z = -10; z < 18; z += 2.45) box(chain, s * 15.25, 0.011, z, 1.25, 0.025, 2.32)
    for (let j = 0; j < 8; j++) {
      const x = s * (2.45 + j * 0.54)
      box(fire, x, 0.35, 5.855, 0.29, 0.037, 0.04)
    }
  }
  banners(-1)
  banners(1)
  rigging(-1)
  rigging(1)
  trusses()
  function batch() {
    const groups = new Map<string, Mesh[]>()
    for (const m of scene.meshes) {
      if (
        !(m instanceof Mesh) ||
        [...strips, shutter, warning, lever, stage, ready, sealed].includes(m) ||
        !m.material ||
        m.material.alpha < 1
      )
        continue
      const key = m.material.uniqueId.toString()
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key)?.push(m)
    }
    for (const list of groups.values()) if (list.length > 1) Mesh.MergeMeshes(list, true, true)
  }
  batch()
  const cinders = box(fire, 0, 0, 0, 0.022, 0.054, 0.022)
  const count = 390
  const matrices = new Float32Array(count * 16)
  for (let i = 0; i < count; i++) {
    const offset = i * 16
    matrices[offset] = matrices[offset + 5] = matrices[offset + 10] = matrices[offset + 15] = 1
  }
  cinders.thinInstanceSetBuffer('matrix', matrices, 16, false)
  cinders.alwaysSelectAsActiveMesh = true
  function drift(t: number) {
    for (let i = 0; i < count; i++) {
      const offset = i * 16
      const phase = t * (0.5 + 0.34 * Math.sin(i * 18)) + i * 91.7
      matrices[offset + 12] = (i % 2 ? 1 : -1) * (3 + ((i * 3.61) % 17)) + 1.4 * Math.sin(phase)
      matrices[offset + 13] = (phase % 15) - 2
      matrices[offset + 14] = ((i * 13.47) % 50) - 25 + Math.cos(phase * 0.75)
    }
    cinders.thinInstanceBufferUpdated('matrix')
  }
  const toll = bell(scene, shop, surfaces)
  const drops = supplies.map(([x, z, kind]) => {
    const root = new Mesh('pickup', scene)
    root.position.set(x, 0.5, z)
    const color = kind === 'health' ? green : kind === 'secret' ? fire : gold
    box(black, 0, 0, 0, 1, 0.62, 0.65, root)
    for (const side of [-1, 1]) {
      box(color, 0, 0, 0.34 * side, 0.5, 0.13, 0.04, root)
      if (kind === 'health') box(color, 0, 0, 0.34 * side, 0.13, 0.5, 0.04, root)
      else
        for (const n of [-1, 0, 1]) box(fire, n * 0.19, 0.07, 0.35 * side, 0.11, 0.39, 0.04, root)
      box(color, side * 0.44, 0, 0, 0.08, 0.68, 0.74, root)
    }
    return root
  })
  return (g: Game) => {
    drift(g.time + g.exit)
    light(g)
    toll(g.power, g.time + g.exit)
    shutter.position.y = g.power ? -gate.h / 2 + 0.045 : gate.h / 2
    warning.isVisible = !g.power
    lever.material = g.power ? green : fire
    ready.isVisible = g.power && !guards(g)
    sealed.isVisible = !ready.isVisible
    ready.position.y = 1.37 - Math.min(1, g.exit * 2) * 2.1
    stage.material = platform
    for (const strip of strips) strip.material = ready.isVisible ? green : fire
    flash.position.set(g.player.x + Math.sin(g.yaw), g.y, g.player.z - Math.cos(g.yaw))
    flash.intensity =
      g.weapon === 'jaw' ? Math.max(0, g.kick - 0.246) * 37 : Math.max(0, g.kick - 0.21) * 90
    drops.forEach((m, i) => {
      m.setEnabled(!g.items[i].taken)
      m.rotation.y = g.time * 1.8
      m.position.y = 0.53 + 0.075 * Math.sin(g.time * 3 + i)
    })
  }
}
