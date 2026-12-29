import {
  MeshBuilder as B,
  Mesh,
  Quaternion,
  type StandardMaterial,
  TransformNode,
  Vector3 as V,
} from '@babylonjs/core'
import type { SetDressing } from '../types'

const tau = Math.PI * 2
const rake = 0.3
const spindleHeight = 13
const spindleZ = -33
const radius = 9.5
const stroke = 2.45
const impactTime = 0.29
const contactHeight = spindleHeight + radius * Math.cos(rake)
const groovePitch = 0.4
const outerGroove = 8.88
const pivotX = 10.65
const pivotY = -2
const pivotRadius = Math.hypot(pivotX, pivotY)
const stylusReach = Math.hypot(-4, 6)
const foldedAngle = Math.atan2(-pivotY, -pivotX) - Math.atan2(6, -4)

function cutterAngle(turns: number) {
  // The head follows a circular arc, so its azimuth changes the groove radius slightly.
  const r = outerGroove - groovePitch * (1 + turns)
  const azimuth =
    Math.atan2(pivotY, pivotX) +
    Math.acos((pivotRadius ** 2 + r ** 2 - stylusReach ** 2) / (2 * pivotRadius * r))
  const track = r - (groovePitch * azimuth) / tau
  return (
    foldedAngle -
    Math.acos((pivotRadius ** 2 + stylusReach ** 2 - track ** 2) / (2 * pivotRadius * stylusReach))
  )
}

export const set: SetDressing = (scene, shop) => {
  const { mat, metal, box } = shop
  const iron = metal('Press | scale', '#584e48', 2)
  const rust = metal('Press | oxide', '#be5025', 1)
  const dark = mat('Press | graphite', '#19171c')
  const brass = metal('Press | bronze', '#efaa56', 1)
  const steel = mat('Press | machined edges', '#aaa29a')
  const vinyl = mat('Press | obsidian', '#291e24')
  vinyl.specularColor.set(0.9, 0.63, 0.42)
  vinyl.specularPower = 44
  const ember = mat('Press | radiant scale', '#e2310b', 0.87)
  const fire = mat('Press | liquid iron', '#ff741b', 1.16)
  const white = mat('Press | cut', '#ffdb84', 1.3)
  const cold = mat('Press | coolant', '#39dfe6', 0.82)
  const gas = mat('Press | boiling', '#b6ffff', 1.22)

  function group(name: string, x: number, y: number, z: number, parent?: TransformNode) {
    const node = new TransformNode(name, scene)
    node.position.set(x, y, z)
    node.parent = parent ?? null
    return node
  }

  function batch(parent: TransformNode, build: () => void) {
    const start = scene.meshes.length
    build()
    const byMaterial = new Map<StandardMaterial, Mesh[]>()
    for (const mesh of scene.meshes.slice(start) as Mesh[]) {
      const m = mesh.material as StandardMaterial
      const parts = byMaterial.get(m)
      if (parts) parts.push(mesh)
      else byMaterial.set(m, [mesh])
    }
    for (const [material, meshes] of byMaterial) {
      const merged = Mesh.MergeMeshes(meshes, true, true)
      if (!merged) throw new Error(`Could not batch ${parent.name}`)
      merged.name = `${parent.name} / ${material.name}`
      merged.parent = parent
    }
  }

  function shaft(m: StandardMaterial, a: V, b: V, r: number, end = r, sides = 16) {
    const p = B.CreateCylinder(
      m.name,
      {
        height: V.Distance(a, b),
        diameterBottom: r * 2,
        diameterTop: end * 2,
        tessellation: sides,
      },
      scene,
    )
    p.position.copyFrom(V.Center(a, b))
    p.rotationQuaternion = Quaternion.FromUnitVectorsToRef(
      V.Up(),
      b.subtract(a).normalize(),
      new Quaternion(),
    )
    p.material = m
    return p
  }

  function axle(
    m: StandardMaterial,
    x: number,
    y: number,
    z: number,
    r: number,
    depth: number,
    sides = 48,
  ) {
    return shaft(m, new V(x, y, z - depth / 2), new V(x, y, z + depth / 2), r, r, sides)
  }

  function line(m: StandardMaterial, path: V[], radius: number, tessellation = 8) {
    const pipe = B.CreateTube(m.name, { path, radius, tessellation }, scene)
    pipe.material = m
  }

  const frame = group('Foundry', 0, 0, 0)
  const bed = group('Bearing', 0, spindleHeight, spindleZ)
  bed.rotation.x = rake
  const rotor = group('Master disc', 0, 0, 0, bed)
  const arm = group('Cutter', pivotX, pivotY, 0, bed)
  const ramZ = spindleZ + radius * Math.sin(rake)
  const ram = group('Hammer', 0, contactHeight + stroke, ramZ)
  const sparks = group('Stamp flash', 0, contactHeight, ramZ + 0.6)
  sparks.setEnabled(false)
  batch(sparks, () => {
    for (let i = 0; i < 44; i++) {
      const direction = new V(
        (i % 2 ? 1 : -1) * (2.4 + ((i * 3.73) % 4.7)),
        Math.sin(i * 5.2) * 2.5,
        0.9 + ((i * 1.78) % 2.7),
      )
      shaft(
        i % 3 ? white : fire,
        direction.scale(0.75 + 0.13 * Math.sin(i)),
        direction,
        0.012,
        0.052,
        5,
      )
    }
  })
  const rollers = [-1, 1].map((s) => group('Swage', 0, 3.68 + s * 1.13, -27.65))
  const bubbles = [0, 1, 2].map((i) => {
    const stream = group('Boil', 0, 0, -29)
    batch(stream, () => {
      for (const s of [-1, 1]) {
        for (const y of [7.3, 10.5, 14.5]) {
          for (let j = 0; j < 5; j++) {
            const a = i * 7 + s * y + j * 2
            const bubble = B.CreateSphere(
              'steam',
              { diameter: 0.21 + 0.09 * Math.sin(a), segments: 4 },
              scene,
            )
            bubble.position.set(12 * s + 0.42 * Math.cos(a), y + j * 0.12, 0.61)
            bubble.material = gas
          }
        }
      }
    })
    return stream
  })

  function gantry(s: number) {
    const x = 12 * s
    box(iron, x, 13, -35, 4, 25, 7)
    box(dark, x, 4, -31, 5.2, 5.5, 6.8)
    box(rust, x, 15, -31.4, 3.4, 20, 1.5)
    for (const y of [6, 12, 19, 25]) {
      box(iron, x, y, -33, 4.7, 1.1, 6.5)
      box(brass, x, y + 0.49, -32, 4.8, 0.12, 4.8)
      for (const i of [-1, 1]) axle(steel, x + i * 1.8, y, -29.72, 0.21, 0.25, 6)
    }
    shaft(iron, new V(s * 13, 16, -33), new V(s * 4, 26, -33), 1.2)
    box(ember, 8.3 * s, 26.92, -29.95, 9.8, 0.23, 0.13)
    box(dark, 8.5 * s, 25.56, -28.92, 9, 0.66, 0.16)
    for (let i = 0; i < 12; i++) {
      box(brass, (4.4 + i * 0.74) * s, 25.56, -28.82, 0.34, 0.68, 0.1).rotation.z = s * 0.51
    }
    for (let i = 0; i < 3; i++) {
      const cable: V[] = []
      for (let j = 0; j <= 24; j++) {
        const t = j / 24
        cable.push(
          new V(
            s * (4 + 8 * t),
            25.45 - (1.7 + i * 0.71) * Math.sin(Math.PI * t),
            -29.6 - i * 0.23,
          ),
        )
      }
      line(dark, cable, 0.11)
    }
    for (let i = 0; i < 4; i++) {
      const a = 3.5 + 2.28 * i
      const b = a + 2.28
      const low = i % 2 ? 28 : 25.8
      shaft(rust, new V(s * a, low, -29.8), new V(s * b, 53.8 - low, -29.8), 0.3)
      axle(brass, s * a, low, -29.5, 0.36, 0.32, 8)
    }
    for (const i of [-1, 1]) {
      const px = x + i * 0.83
      const top = 29.7 - i * s * 0.8
      shaft(dark, new V(px, 28, -35), new V(px, top, -35), 0.74)
      shaft(fire, new V(px, top - 0.35, -35), new V(px, top - 0.14, -35), 0.79)
      shaft(steel, new V(px, top - 0.14, -35), new V(px, top, -35), 0.84)
    }
  }

  function coolingTower(s: number) {
    const x = 12 * s
    line(
      iron,
      [
        new V(s * 14, 2, -37),
        new V(s * 14, 20, -37),
        new V(s * 14, 22, -35),
        new V(s * 14, 22, -30),
        new V(s * 13, 21, -29),
        new V(x, 20, -29),
        new V(x, 6, -29),
      ],
      0.64,
      16,
    )
    shaft(cold, new V(x, 7, -29), new V(x, 19, -29), 0.7)
    for (const y of [6.8, 7.3, 10.5, 14.5, 18.7, 19.2]) {
      shaft(iron, new V(x, y - 0.19, -29), new V(x, y + 0.19, -29), 0.93)
    }
    for (const side of [-1, 1]) {
      const px = x + side * 0.64
      shaft(brass, new V(px, 7, -28.65), new V(px, 19, -28.65), 0.14)
    }
  }

  function stampingBench(s: number) {
    const x = 12 * s
    box(iron, s * 7.95, 3.6, -27.75, 2, 4.4, 3.7)
    box(rust, s * 7.95, 5.94, -27.75, 2.3, 0.35, 3.9)
    for (const roller of rollers) {
      axle(dark, s * 7.95, roller.position.y, -25.86, 0.79, 0.22, 8)
      axle(brass, s * 7.95, roller.position.y, -25.69, 0.49, 0.18, 8)
      axle(steel, s * 7.95, roller.position.y, -25.56, 0.25, 0.22, 6)
      for (let j = 0; j < 8; j++) {
        const a = (j * tau) / 8
        axle(
          steel,
          s * 7.95 + 0.64 * Math.cos(a),
          roller.position.y + 0.64 * Math.sin(a),
          -25.73,
          0.068,
          0.14,
          6,
        )
      }
    }
    for (let i = 0; i < 8; i++) {
      const y = 1.55 + i * 0.31
      shaft(i % 3 ? vinyl : iron, new V(x, y, -27.34), new V(x, y + 0.24, -27.34), 1.97, 1.88, 40)
      shaft(ember, new V(x, y + 0.24, -27.34), new V(x, y + 0.28, -27.34), 1.84, 1.86, 40)
    }
    shaft(steel, new V(x, 1.4, -27.34), new V(x, 4.55, -27.34), 0.3)
    shaft(brass, new V(x, 4, -27.34), new V(x, 4.06, -27.34), 0.72, 0.68, 32)
    for (const side of [-1, 1]) {
      const px = x + side * 2.18
      shaft(iron, new V(px, 1.38, -27.34), new V(px, 4.9, -27.34), 0.19)
      shaft(brass, new V(px, 4.8, -27.34), new V(px, 5.07, -27.34), 0.27, 0.21)
    }
  }

  batch(frame, () => {
    box(iron, 0, -0.5, -34, 29.8, 3.4, 17)
    box(dark, 0, 1.25, -34, 29.6, 0.35, 16.8)
    box(ember, 0, 1.45, -32, 27, 0.15, 11)
    box(dark, 0, 1.19, -25.47, 29.6, 0.66, 0.26)
    box(fire, 0, 1.25, -25.31, 29.4, 0.2, 0.1)
    for (let i = -29; i <= 29; i++) {
      box(iron, i * 0.5, 1.2, -25.25, 0.17, 0.66, 0.28).rotation.z = -0.33
    }
    box(iron, 0, 7.3, -40, 12, 12, 4)
    axle(dark, 0, 13, -36, 4, 6)
    box(dark, 0, 26.9, -34, 27, 2.6, 8)
    for (const y of [25.6, 28.2]) box(iron, 0, y, -33.7, 28.4, 0.45, 9.4)
    for (const s of [-1, 1]) {
      gantry(s)
      coolingTower(s)
      stampingBench(s)
    }
    shaft(iron, new V(0, 26.8, ramZ), new V(0, 29.9, ramZ), 3.3, 2.85, 32)
    for (const y of [27.4, 28.4, 29.4]) {
      shaft(brass, new V(0, y, ramZ), new V(0, y + 0.23, ramZ), 3.32, 3.32, 32)
    }
  })

  batch(rotor, () => {
    axle(iron, 0, 0, -0.8, radius, 1.6, 128)
    axle(fire, 0, 0, 0, 9.36, 0.17, 128)
    axle(vinyl, 0, 0, 0.1, 9.09, 0.14, 128)
    const spiral: V[] = []
    for (let i = 0; i <= 1440; i++) {
      const a = (i * tau) / 90
      const r = outerGroove - (groovePitch * i) / 90
      spiral.push(new V(Math.cos(a) * r, Math.sin(a) * r, 0.18))
    }
    line(ember, spiral, 0.114, 6)
    line(
      fire,
      spiral.map((p) => p.add(new V(0, 0, 0.105))),
      0.047,
      5,
    )
    axle(brass, 0, 0, 0.27, 2.37, 0.4)
    axle(rust, 0, 0, 0.49, 2.14, 0.16)
    axle(dark, 0, 0, 0.62, 1.1, 0.35, 12)
    axle(steel, 0, 0, 0.86, 0.65, 0.32, 8)
    for (let i = 0; i < 48; i++) {
      const a = (i * tau) / 48
      const u = Math.cos(a),
        v = Math.sin(a)
      box(i % 4 ? iron : brass, 9.28 * u, 9.28 * v, -0.56, 0.58, 0.72, 1.42).rotation.z = a
      if (i % 6 === 0) axle(steel, u * 1.63, v * 1.63, 0.6, 0.19, 0.17, 6)
      if (i % 12 < 3) box(white, 9.21 * u, 9.21 * v, 0.19, 0.15, 0.69, 0.11).rotation.z = a
    }
  })

  batch(arm, () => {
    axle(dark, 0, 0, 0, 1.14, 4)
    axle(brass, 0, 0, 2, 0.85, 0.46, 8)
    axle(cold, 0, 0, 2.25, 0.45, 0.1)
    line(
      dark,
      [
        new V(0, 0, 1.8),
        new V(0.45, 2, 1.9),
        new V(0.33, 3.8, 1.9),
        new V(-0.56, 4.9, 1.9),
        new V(-2.2, 5.5, 1.9),
        new V(-4, 6, 1.85),
      ],
      0.16,
    )
    axle(dark, -1, 4, 1.5, 0.72, 1.13, 10)
    axle(brass, -1, 4, 2.1, 0.44, 0.22, 8)
    axle(cold, -1, 4, 2.24, 0.22, 0.1, 8)
    for (const d of [-0.28, 0.28]) {
      line(
        d < 0 ? iron : brass,
        [new V(d, 0, 1.5), new V(d - 1, 4, 1.5), new V(d - 4, 6, 1.5)],
        0.31,
        12,
      )
    }
    box(rust, -4, 6, 1.5, 1.78, 1.25, 1.03).rotation.z = -0.56
    axle(steel, -4, 6, 2.06, 0.38, 0.2, 6)
    shaft(white, new V(-4, 6, 0.24), new V(-4, 6, 1.04), 0.08, 0.46)
  })

  batch(ram, () => {
    shaft(steel, new V(0, 1, 0), new V(0, 5.7, 0), 1.74, 1.74, 32)
    shaft(rust, new V(0, 0.25, 0), new V(0, 1.71, 0), 3.24, 2.1, 32)
    shaft(fire, new V(0, 0, 0), new V(0, 0.27, 0), 3.16, 3.16, 32)
    shaft(dark, new V(0, 0.26, 0), new V(0, 0.54, 0), 3.32, 3.32, 32)
    for (let i = 0; i < 20; i++) {
      const a = (i * tau) / 20
      shaft(
        brass,
        new V(3.12 * Math.cos(a), 0.51, 3.12 * Math.sin(a)),
        new V(2.07 * Math.cos(a), 1.73, 2.07 * Math.sin(a)),
        0.17,
        0.12,
        6,
      )
    }
  })

  for (const roller of rollers)
    batch(roller, () => {
      shaft(ember, new V(-7.3, 0, 0), new V(7.3, 0, 0), 1.11, 1.11, 40)
      for (let i = -6; i <= 6; i++) {
        shaft(i % 3 ? fire : iron, new V(i - 0.36, 0, 0), new V(i + 0.36, 0, 0), 1.12, 1.12, 40)
        const a = i * 0.38
        box(white, i, 1.12 * Math.cos(a), 1.12 * Math.sin(a), 0.66, 0.05, 0.14).rotation.x = a
      }
    })

  let seizedAt: number | undefined
  return (game) => {
    if (!game.power || game.time < (seizedAt ?? 0)) seizedAt = undefined
    if (game.power) seizedAt ??= game.time
    const t = seizedAt ?? game.time
    const elapsed = game.time - t
    const drop = Math.min(1, elapsed / impactTime) ** 3
    rotor.rotation.z = -t * 1.1
    const turns = (-rotor.rotation.z / tau) % 11
    const lift = Math.max(0, turns - 10)
    arm.rotation.z = cutterAngle(turns <= 10 ? turns : 5 + 5 * Math.cos(lift * Math.PI))
    arm.position.z = 0.48 * Math.sin(lift * Math.PI)
    ram.position.y = contactHeight + stroke * (1 - drop)
    rollers[0].rotation.x = 2.6 * t
    rollers[1].rotation.x = -2.6 * t
    for (let i = 0; i < bubbles.length; i++) {
      const phase = (game.time * (0.74 + i * 0.09) + i / 3) % 1
      bubbles[i].position.y = 2.85 * phase
      bubbles[i].position.z = -29.37 + 0.45 * Math.sin(phase * Math.PI)
    }
    const flight = (elapsed - impactTime) / 0.42
    const flying = flight >= 0 && flight < 1
    if (sparks.isEnabled() !== flying) sparks.setEnabled(flying)
    sparks.scaling.setAll(flying ? 0.25 + 0.75 * flight : 1)
    sparks.position.y = flying ? contactHeight - 3.6 * flight ** 2 : contactHeight
    const heat = Math.max(0, 1 - Math.abs(elapsed - impactTime) * 4)
    fire.emissiveColor.set(1.16 + heat, 0.53 + heat * 0.52, 0.12 + heat * 0.3)
  }
}
