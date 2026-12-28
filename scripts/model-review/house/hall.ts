import {
  Color4,
  DirectionalLight,
  GlowLayer,
  HemisphericLight,
  Mesh,
  PointLight,
  Scene,
  Vector3 as V,
} from '@babylonjs/core'
import { fixed, gate, supplies } from './map'
import { type Game, guards } from './rules'
import { crest, rgb, workshop } from './steel'
export function hall(scene: Scene) {
  scene.clearColor = new Color4(0.05, 0.024, 0.029, 1)
  scene.fogMode = Scene.FOGMODE_EXP2
  scene.fogDensity = 0.017
  scene.fogColor = rgb('#492229')
  const { box, metal, mat, rod, sign, label } = workshop(scene)
  const sky = new HemisphericLight('house', V.Up(), scene)
  sky.intensity = 0.64
  sky.diffuse = rgb('#e2e8ff')
  sky.groundColor = rgb('#5e424d')
  const key = new DirectionalLight('key', new V(-0.45, -1, -0.48), scene)
  key.intensity = 1.28
  key.diffuse = rgb('#ffd3af')
  const rim = new DirectionalLight('rim', new V(0.45, -0.3, 1), scene)
  rim.intensity = 1.4
  rim.diffuse = rgb('#799dff')
  function lamp(x: number, y: number, z: number, color: string, power: number, range: number) {
    const l = new PointLight('lamp', new V(x, y, z), scene)
    l.diffuse = rgb(color)
    l.intensity = power
    l.range = range
    return l
  }
  const flash = lamp(0, 2, 0, '#ff9947', 0, 8)
  const glow = new GlowLayer('halation', scene, { blurKernelSize: 38, mainTextureRatio: 0.4 })
  glow.intensity = 0.44
  const floor = metal('deck', '#434450', 9),
    wall = metal('mill', '#38353c', 5),
    steel = metal('cabinet', '#413b40', 1)

  const black = mat('rubber', '#121118'),
    iron = mat('steel', '#585762'),
    red = mat('oxide', '#8d2616')
  const fire = mat('fire', '#ff490b', 1.45),
    ice = mat('arc', '#72e9ff', 1.3),
    gold = mat('hazard', '#e88b22')
  const green = mat('live', '#39dc82', 0.97)
  box(floor, 0, -0.12, 0, 34, 0.24, 39).receiveShadows = true
  box(black, 0, 15, 0, 34, 0.4, 39)
  function pipes(s: number) {
    for (let z = -18; z < 19; z += 4) {
      box(black, 15.78 * s, 7, z, 0.45, 14, 0.62)
      box(iron, 15.5 * s, 6, z, 0.11, 12, 0.44)
      box(s < 0 ? fire : ice, 15.4 * s, 4, z, 0.12, 4, 0.14)
      for (let j = 0; j < 3; j++)
        rod(iron, new V(15.32 * s, 7 + j * 0.59, z), new V(15.32 * s, 7 + j * 0.59, z + 4), 0.18)
    }
  }
  function lights(s: number) {
    for (const z of [-11, 2, 11]) {
      for (let j = 0; j < 3; j++) {
        const x = s * (4 + j * 1.35)
        rod(black, new V(x, 10.9, z), new V(x, 10.3, z), 0.4)
        rod(ice, new V(x, 10.3, z), new V(x, 10.21, z), 0.34)
        const beam = mat('haze', '#6ecbff', 1)
        beam.alpha = 0.017
        beam.backFaceCulling = false
        beam.disableDepthWrite = true
        rod(beam, new V(x, 10.25, z), new V(x - s * (5 - j * 3), 0.12, z - 3), 0.26, 1.7)
      }
    }
  }
  function speakers({ x, z, w, h, d }: typeof gate) {
    for (let y = 0.95; y < h; y += 1.85)
      for (let dx = -w / 2 + 1; dx <= w / 2; dx += 2) {
        rod(black, new V(x + dx, y, z + d / 2), new V(x + dx, y, z + d / 2 + 0.1), 0.83)
        rod(iron, new V(x + dx, y, z + d / 2 + 0.09), new V(x + dx, y, z + d / 2 + 0.16), 0.65, 0.3)
        rod(black, new V(x + dx, y, z + d / 2 + 0.15), new V(x + dx, y, z + d / 2 + 0.22), 0.29)
      }
  }
  function structures(b: typeof gate) {
    const { x, z, w, h, d, kind } = b
    box(kind === 'wall' ? wall : steel, x, h / 2, z, w, h, d)
    if (kind === 'wall') return
    for (const y of [0.12, h - 0.12]) box(iron, x, y, z, w + 0.06, 0.14, d + 0.06)
    for (const k of [-1, 1]) box(black, x + k * (w / 2 - 0.11), h / 2, z, 0.2, h, d + 0.07)
    if (kind === 'tower') speakers(b)

    if (kind === 'barrier') barrier(x, z)
  }
  function barrier(x: number, z: number) {
    for (let n = -2.4; n <= 2.5; n += 0.65)
      box(gold, x + n, 1.67, z + 0.8, 0.27, 0.68, 0.06).rotation.z = x < 0 ? -0.46 : 0.46
    label(x < 0 ? '◀  LOADING' : 'RIGGING  ▶', x, 0.86, z + 0.81, 4.7)
  }
  fixed.forEach(structures)
  const shutter = box(red, 0, gate.h / 2, 5, 4, gate.h, 1.49)
  const warning = label('⚡  NO POWER', 0, 1.28, 5.77, 3.55)
  const lever = box(fire, 0, 1.45, -2.4, 1.05, 0.34, 0.2)
  label('BREAKER', 0, 2.1, -2.39, 1.4)
  for (const side of [-1, 1])
    label('⚡ POWER', side * 0.81, 1.4, -3, 1, '#ffb32b', (side * Math.PI) / 2)
  const stage = box(red, 0, 0.012, -16, 7.8, 0.024, 5.8)
  const platform = metal('lift', '#4a5355', 2)
  const strips = [-1, 1].flatMap((s) => [
    box(red, 3.8 * s, 0.04, -16, 0.09, 0.04, 5.75),
    box(red, 0, 0.04, -16 + s * 2.8, 7.65, 0.04, 0.09),
  ])
  const sealed = label('STAGE LIFT', 0, 2.65, -18.92, 6)
  const ready = label('▼ DESCEND', 0, 2.65, -18.9, 6, '#89ffac')
  sign('Death mask', 0, 8.35, -18.78, 10, 10, crest)
  for (const s of [-1, 1]) {
    label(s < 0 ? 'POWER   ▶' : '◀   POWER', s * 6, 3.3, 1, 3.6)
    box(black, s * 6, 3.3, 0.946, 3.68, 0.78, 0.08)
    box(iron, s * 6, 3.85, 1, 0.05, 1, 0.05)
    box(black, s * 6, 7.36, 1, 0.04, 6.6, 0.04)
  }
  function rigging(s: number) {
    pipes(s)
    for (const x of [3.8, 10.1]) {
      box(fire, s * x, 4.2, -13.93, 0.11, 8.4, 0.15)
      box(black, s * x, 4.2, -14.05, 0.35, 8.7, 0.32)
    }
    for (let z = -12; z < 18; z += 1.4) box(gold, s * 11, 0.014, z, 0.09, 0.015, 0.87)
    for (let y = 0; y < 8; y += 0.55) box(fire, s * 3.1, y, -18.86, 0.22, 0.33, 0.13)
    lights(s)
  }
  function trusses() {
    for (const z of [-11, 2, 11]) {
      for (const y of [11, 12]) box(iron, 0, y, z, 32, 0.16, 0.28)
      for (let x = -15; x < 16; x++)
        box(iron, x, 11.5, z, 0.1, 1.48, 0.13).rotation.z = x % 2 ? 0.79 : -0.79
    }
    for (let x = -14; x <= 14; x += 2) box(black, x, 13, 0, 0.27, 0.6, 38)
    for (const x of [-12, 12]) {
      label(x < 0 ? 'BREAKER  ▶' : '◀  BREAKER', x, 2.1, -10.93, 3.55)
    }
  }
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
    shutter.isVisible = warning.isVisible = !g.power
    lever.material = g.power ? green : fire
    ready.isVisible = g.power && !guards(g)
    sealed.isVisible = !ready.isVisible
    stage.material = platform
    for (const strip of strips) strip.material = ready.isVisible ? green : fire
    flash.position.set(g.player.x + Math.sin(g.yaw), g.y, g.player.z - Math.cos(g.yaw))
    flash.intensity = Math.max(0, g.kick - 0.21) * 90
    drops.forEach((m, i) => {
      m.setEnabled(!g.items[i].taken)
      m.rotation.y = g.time * 1.8
      m.position.y = 0.53 + 0.075 * Math.sin(g.time * 3 + i)
    })
  }
}
