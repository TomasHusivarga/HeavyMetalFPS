import {
  Mesh,
  type Scene,
  type StandardMaterial,
  type TransformNode,
  VertexBuffer,
} from '@babylonjs/core'
import { ironworks, type Vec } from '../survival/castings'
import { districts } from '../survival/land'
import { workshop } from './steel'

function lenses(face: Mesh) {
  const shape = face.getVerticesData(VertexBuffer.PositionKind)
  if (!shape) throw new Error('Missing indicator lenses')
  const colors: number[] = []
  for (let i = 0; i < shape.length; i += 3) {
    // The front and rear sights use the same material as the eyes.
    if (shape[i + 2] < 0) {
      colors.push(1, 0.024, 0.002, 1)
      continue
    }
    const p = (Math.abs(shape[i]) - 0.02) * 1000
    const core = Math.max(0, 1 - (p * p) / 11)
    colors.push(0.02 + core * 0.72, 0.46 + core * 0.54, 1, 1)
  }
  face.setVerticesData(VertexBuffer.ColorKind, colors)
}

function switches(zones?: Set<number>) {
  let power = 0
  for (let n = 1; n < districts.length; n++) if (!zones || zones.has(n)) power |= 1 << n
  return power
}

function rails(scene: Scene, frame: Mesh) {
  const lamp = workshop(scene).mat('All Access enamel', '#ffffff', 1)
  const { quad, finish } = ironworks(scene)
  const marks: number[] = []
  for (const s of [-1, 1]) {
    const p = (x: number, y: number, d: number): Vec => [s * x, y, -d]
    for (const [zone, { accent }] of districts.entries()) {
      if (!zone) continue
      const d = 53 + 29 * zone
      function stripe(
        x: number,
        lo: number,
        hi: number,
        w: number,
        color: string,
        light: number,
        active = 0,
      ) {
        const a = p(x, lo, d - w - 2),
          b = p(x, lo, d + w - 2),
          c = p(x, hi, d + w + 2),
          e = p(x, hi, d - w + 2)
        if (s < 0) quad(lamp, b, a, e, c, color, 1, 1, light)
        else quad(lamp, a, b, c, e, color, 1, 1, light)
        marks.push(active)
      }
      stripe(33.7, 160.8, 170, 13.8, '#1c1521', 0.58)
      stripe(33.8, 161.5, 169.3, 12.9, '#faca84', 0.41)
      stripe(33.9, 162.6, 168.2, 12.2, '#120d18', 0.57)
      stripe(34, 163, 167.9, 10.6, accent, 0.64, zone)
      stripe(34.1, 166.4, 167.7, 9, '#ffffff', 0.72, zone)
    }
  }
  const [trim] = finish('Inlay', false)
  trim.name = 'District inlay'
  trim.scaling.setAll(0.001)
  trim.parent = frame
  trim.renderingGroupId = 2
  trim.receiveShadows = false
  const colors = trim.getVerticesData(VertexBuffer.ColorKind)
  if (!colors) throw new Error('Missing district colors')
  const base = Float32Array.from(colors)
  const ink = base.slice()
  trim.setVerticesData(VertexBuffer.ColorKind, ink, true)
  let last = -1
  return (on: boolean, zones?: Set<number>) => {
    const power = on ? switches(zones) : -1
    if (power === last) return
    last = power
    trim.setEnabled(on)
    if (!on) return
    for (const [i, n] of marks.entries()) {
      if (!n) continue
      const factor = power & (1 << n) ? 1.55 : 0.33
      for (let j = 16 * i; j < 16 * (i + 1); j += 4) {
        ink[j] = factor * base[j]
        ink[j + 1] = factor * base[j + 1]
        ink[j + 2] = factor * base[j + 2]
      }
    }
    trim.updateVerticesData(VertexBuffer.ColorKind, ink)
  }
}

export function allAccess(meshes: TransformNode[], fire?: StandardMaterial) {
  const face = meshes.find((m) => m.name === 'Frame_fire')
  const frame = meshes.find((m) => m.name === 'Frame_iron')
  if (!(face instanceof Mesh) || !(frame instanceof Mesh) || !fire)
    throw new Error('Missing All Access fittings')
  const light = rails(frame.getScene(), frame)
  lenses(face)
  return (on: boolean, zones?: Set<number>, pulse = 0) => {
    light(on, zones)
    face.useVertexColors = on
    if (on) fire.emissiveColor.set(1 + 0.85 * pulse, 1 + 0.32 * pulse, 1)
    else fire.emissiveColor.copyFrom(fire.diffuseColor).scaleInPlace(2)
  }
}
