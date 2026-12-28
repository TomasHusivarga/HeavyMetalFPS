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
import { elevation, fixed, gate, lift, liftDrop, liftX, liftZ, supplies } from './map'
import { pyrotechnics } from './pyro'
import { type Game, guards } from './rules'
import { drape, fittings, ghosts, stageFront, tourPass, wings } from './stage'
import { crest, rgb, workshop } from './steel'
import { bell, landscape } from './vista'
export async function hall(
  scene: Scene,
  canyon: string,
  atlas: string,
  panels: string,
  arch: string,
  crowd: string,
) {
  scene.clearColor = new Color4(0.05, 0.024, 0.029, 1)
  scene.fogMode = Scene.FOGMODE_EXP2
  scene.fogDensity = 0.0065
  scene.fogColor = rgb('#8a4030')
  const shop = workshop(scene)
  const { box, metal, mat, rod, label } = shop
  const surfaces = await landscape(scene, shop, canyon, atlas, panels)
  const { deck: floor, steel, chain, bronze, caseSkin, cargo, grate } = surfaces
  stageFront(scene, shop, surfaces, arch)
  wings(shop, surfaces)
  function lamp(x: number, y: number, z: number, color: string, power: number, range: number) {
    const l = new PointLight('lamp', new V(x, y, z), scene)
    l.diffuse = rgb(color)
    l.intensity = power
    l.range = range
    return l
  }
  const flash = lamp(0, 2, 0, '#ff9947', 0, 8)
  const light = sunlight(scene)
  const apron = lamp(13, 4.4, 1, '#39caff', 2.4, 8)
  lamp(-12, 4, 0, '#ff922e', 2.9, 9)
  const glow = new GlowLayer('halation', scene, { blurKernelSize: 38, mainTextureRatio: 0.4 })
  glow.intensity = 0.68
  const black = mat('rubber', '#121118'),
    iron = mat('steel', '#585762'),
    red = mat('oxide', '#8d2616')
  const fire = mat('fire', '#ff490b', 1.45),
    ice = mat('arc', '#72e9ff', 1.3),
    gold = mat('hazard', '#e88b22')
  const green = mat('live', '#39dc82', 0.97)
  function deck(left: number, right: number, back: number, front: number) {
    const tile = box(
      floor,
      (left + right) / 2,
      -0.12,
      (back + front) / 2,
      right - left,
      0.24,
      front - back,
    )
    tile.receiveShadows = true
    const pos = tile.getVerticesData('position'),
      uv = tile.getVerticesData('uv')
    if (!pos || !uv) throw new Error('Missing deck vertices')
    for (let i = 0; i < pos.length / 3; i++) {
      uv[2 * i] = (pos[3 * i] + tile.position.x + 17) / 34
      uv[2 * i + 1] = (pos[3 * i + 2] + tile.position.z + 19.5) / 39
    }
    tile.setVerticesData('uv', uv)
  }
  const front = lift.z + liftZ,
    back = lift.z - liftZ
  deck(-17, 17, front, 19.5)
  deck(-17, -liftX, -19.5, front)
  deck(liftX, 17, -19.5, front)
  deck(-liftX, liftX, -19.5, back)
  for (const s of [-1, 1]) {
    box(iron, s * (liftX + 0.1), -0.92, lift.z, 0.2, 1.36, liftZ * 2)
    box(iron, 0, -0.92, lift.z + s * (liftZ + 0.1), liftX * 2, 1.36, 0.2)
  }
  box(metal('bridge', '#827975', 3), 0, -0.52, 25.25, 9.5, 1.04, 11.5)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 11; i++) {
      box(grate, s * 3.48, 0.014, 19.8 + i, 0.68, 0.028, 0.94)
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
    if (side) {
      x -= Math.sign(x) * 0.4
      if (z > 0) z -= 0.4
    } else z -= Math.sign(z) * 0.4
    const length = Math.max(w, d)
    const sections = Math.ceil(length / 2)
    for (const y of [0.22, 0.94])
      box(chain, x, y, z, side ? 0.15 : w + 0.3, 0.1, side ? d + 0.3 : 0.15)
    for (let i = 0; i <= sections; i++) {
      const n = length * (i / sections - 0.5)
      const px = side ? x : x + n,
        pz = side ? z + n : z
      box(steel, px, 0.54, pz, 0.19, 1.08, 0.19)
      if (i % 2 === 0) box(fire, px, 1.1, pz, 0.2, 0.1, 0.2)
    }
  }
  function lights(s: number) {
    for (const z of [-15]) {
      for (let j = 0; j < 3; j++) {
        const x = s * (4 + j * 1.35)
        rod(black, new V(x, 11, z), new V(x, 10.3, z), 0.4)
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
  const skins = new Map([
    ['freight', cargo],
    ['case', caseSkin],
    ['barrier', caseSkin],
  ])
  function structures(b: typeof gate) {
    const { x, z, w, h, d, kind } = b
    if (kind === 'wall') {
      perimeter(x, z, w, d)
      return
    }
    if (kind === 'rail') return
    const skin = skins.get(kind) ?? steel
    box(skin, x, h / 2, z, w, h, d)
    fittings(shop, surfaces, b)
    for (const y of [0.12, h - 0.12]) box(iron, x, y, z, w + 0.06, 0.14, d + 0.06)
    for (const k of [-1, 1]) box(black, x + k * (w / 2 - 0.11), h / 2, z, 0.2, h, d + 0.07)
    if (kind === 'tower') array(b)
    if (kind === 'switch') reinforce(b)
    if (kind === 'barrier') barrier(x, z)
  }
  function array(b: typeof gate) {
    const { x, z, w, d, h } = b
    speakers(b)
    for (const side of [-1, 1]) {
      const px = x + side * (w / 2 - 0.11)
      for (let i = 0; i < Math.floor(h); i++)
        box(ice, px, i + 0.46, z + d / 2 + 0.048, 0.053, 0.68, 0.032)
    }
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
      const px = x + i * 1.16
      box(chain, px, 0.74, z + 0.77, 0.085, 1.44, 0.09)
      box(iron, px + 0.53, 0.74, z + 0.78, 0.065, 1.68, 0.07).rotation.z = i % 2 ? 0.67 : -0.67
    }
    for (const y of [0.12, 1.37]) box(chain, x, y, z + 0.78, 6, 0.1, 0.11)
  }
  fixed.forEach(structures)
  const shutter = box(caseSkin, 0, gate.h / 2, 5, 4, gate.h, 1.49)
  const warning = label('▲   LOCKED   ▲', 0, 0.76, 5.78, 2.1, '#ffb351')
  for (let i = -9; i <= 9; i++) {
    const rib = box(red, i * 0.21, 0, 0.752, 0.135, gate.h, 0.045, shutter)
    rib.isPickable = false
  }
  box(black, 0, 1.24, -2.43, 0.68, 0.78, 0.18)
  rod(bronze, new V(0, 1.03, -2.37), new V(0, 1.58, -2.19), 0.08)
  const handle = mat('painted handle', '#fc4818', 0.72)
  const lever = rod(handle, new V(-0.43, 1.58, -2.19), new V(0.43, 1.58, -2.19), 0.094)
  box(iron, 0, 0.6, -2.42, 1.27, 0.34, 0.19)
  label('BREAKER', 0, 0.6, -2.31, 1.2)
  for (const side of [-1, 1])
    label('⚡ POWER', side * 0.81, 1.35, -3, 1, '#ffb32b', (side * Math.PI) / 2)
  const wire = MeshBuilder.CreateTube(
    'feed',
    {
      path: Array.from({ length: 61 }, (_, i) => {
        const t = i / 60
        return new V(
          Math.sin(Math.PI * t) * (1.55 + 0.45 * Math.sin(t * 7)),
          0.066,
          -3.4 - 9.69 * t,
        )
      }),
      radius: 0.072,
      tessellation: 9,
    },
    scene,
  )
  wire.material = gold
  const platform = metal('lift', '#4a5355', 2)
  const stage = box(platform, lift.x, -0.09, lift.z, liftX * 2, 0.18, liftZ * 2)
  const strips = [-1, 1].flatMap((s) => [
    box(red, (liftX - 0.1) * s, 0.008, lift.z, 0.09, 0.016, 5.75),
    box(red, 0, 0.008, lift.z + s * (liftZ - 0.1), 7.65, 0.016, 0.09),
  ])
  box(steel, 0, 1.37, -19.02, 6.18, 1.32, 0.24)
  const sealed = label('STAGE LIFT', 0, 1.37, -18.89, 4.2)
  const ready = label('▼ DESCEND', 0, 1.37, -18.89, 4.2, '#89ffac')
  function rigging(s: number) {
    for (const x of [4.18, 9.82]) {
      box(fire, s * x, 4.2, -13.93, 0.11, 8.4, 0.15)
      box(black, s * x, 4.2, -14.05, 0.35, 8.7, 0.32)
    }
    box(iron, s * 3.1, 0.9, -19.02, 0.24, 1.8, 0.14)
    box(chain, s * 9, 9.5, -15, 0.4, 3.2, 0.4)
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
    {
      const z = -15
      for (const y of [11, 12]) for (const x of [-9.75, 9.75]) box(iron, x, y, z, 12.5, 0.16, 0.28)
      for (let x = -15; x < 16; x++)
        if (Math.abs(x) > 3)
          box(iron, x, 11.5, z, 0.1, 1.48, 0.13).rotation.z = x % 2 ? 0.79 : -0.79
    }
    for (const x of [-12.7, 12.7]) {
      box(iron, x, 1.8, -10.93, 3.6, 0.79, 0.16)
      label(x < 0 ? 'BREAKER  ▶' : '◀  BREAKER', x, 1.8, -10.845, 3.55)
    }
  }
  const cloth = mat('Oxblood canvas', '#e0d1cf')
  cloth.diffuseTexture = shop.paint('Screaming bell', 512, 1024, crest)
  cloth.specularColor.set(0.035, 0.025, 0.02)
  function banners(s: number) {
    const x = s * 12.2
    drape(scene, x, cloth)
    rod(chain, new V(x - 2, 10.72, -8), new V(x + 2, 10.72, -8), 0.12)
    rod(chain, new V(s * 10.5, 10.72, -8), new V(s * 10.5, 11, -15), 0.095)
    for (let z = 8; z < 18; z += 1.35) box(gold, 2.1 * s, 0.007, z, 0.094, 0.014, 0.74)
    for (let z = -10; z < 18; z += 2.45) box(chain, s * 15.25, 0.011, z, 1.25, 0.025, 2.32)
    box(black, s * 4.34, 0.35, 5.827, 4.2, 0.12, 0.06)
    for (let j = 0; j < 8; j++) {
      const x = s * (2.45 + j * 0.54)
      box(fire, x, 0.35, 5.87, 0.29, 0.037, 0.04)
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
        m.parent !== null ||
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
  const prints = shop.sign('last hands', 0, 0, 0, 4, 0.85, (c) => {
    c.fillStyle = '#6d0907'
    for (const dir of [-1, 1]) {
      c.save()
      c.translate(512 + dir * 218, 110)
      c.rotate(dir * 0.32)
      c.beginPath()
      c.ellipse(0, 20, 34, 41, 0, 0, Math.PI * 2)
      c.fill()
      for (let f = 0; f < 5; f++) {
        c.save()
        c.translate((f - 2) * 16 * dir, f === 0 ? 26 : 0)
        c.rotate((f - 2) * dir * 0.22)
        c.beginPath()
        c.ellipse(0, -36, 6.8, 46 - Math.abs(f - 2) * 6, 0, 0, Math.PI * 2)
        c.fill()
        c.restore()
      }
      for (let j = 0; j < 320; j++) c.clearRect(Math.sin(j * 12) * 62, Math.cos(j * 16) * 73, 2, 3)
      c.restore()
    }
  })
  prints.parent = stage
  prints.rotation.x = Math.PI / 2
  prints.position.set(0, 0.094, 2.1)
  const pyro = pyrotechnics(scene, shop, surfaces)
  const echo = ghosts(scene, shop, crowd)
  const toll = bell(scene, shop, surfaces)
  const drops = supplies.map(([x, z, kind]) => {
    const root = new Mesh('pickup', scene)
    root.position.set(x, elevation({ x, z }) + 0.34, z)
    if (kind === 'secret') {
      tourPass(shop, surfaces, root)
      return root
    }
    const color = green
    box(kind === 'health' ? caseSkin : steel, 0, 0, 0, 1, 0.62, 0.65, root)
    box(black, 0, 0.38, 0, 0.42, 0.09, 0.13, root)
    for (const sign of [-1, 1]) box(chain, sign * 0.18, 0.34, 0, 0.09, 0.13, 0.12, root)
    for (const side of [-1, 1]) {
      if (kind === 'health') {
        box(color, 0, 0, 0.34 * side, 0.5, 0.13, 0.04, root)
        box(color, 0, 0, 0.34 * side, 0.13, 0.5, 0.04, root)
      } else
        for (const n of [-1, 0, 1]) box(fire, n * 0.19, 0.07, 0.35 * side, 0.11, 0.39, 0.04, root)
      box(chain, side * 0.44, 0, 0, 0.08, 0.68, 0.74, root)
    }
    return root
  })
  return (g: Game) => {
    apron.intensity = g.power ? 4 : 2.4
    prints.isVisible = g.exit > 0.72
    pyro(g.power, g.time, g.exit)
    echo(g.exit)
    drift(g.time + g.exit)
    light(g)
    toll(g.power, g.time + g.exit)
    shutter.position.y = g.power ? -gate.h / 2 - 0.01 : gate.h / 2
    warning.isVisible = !g.power
    lever.material = g.power ? green : handle
    ready.isVisible = g.power && !guards(g)
    sealed.isVisible = !ready.isVisible
    const drop = liftDrop(g.exit)
    stage.position.y = -0.09 - drop
    for (const strip of strips) {
      strip.position.y = 0.008 - drop
      strip.material = ready.isVisible ? green : fire
    }
    flash.position.set(g.player.x + Math.sin(g.yaw), g.y, g.player.z - Math.cos(g.yaw))
    flash.intensity =
      g.weapon === 'jaw' ? Math.max(0, g.kick - 0.246) * 37 : Math.max(0, g.kick - 0.21) * 90
    drops.forEach((m, i) => {
      m.setEnabled(!g.items[i].taken)
    })
  }
}
