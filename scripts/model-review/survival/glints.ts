import type { Scene } from '@babylonjs/core'
import type { Point } from '../house/map'
import { altitude, gradients } from './land'
import type { Scrap } from './run'
import { quadBatch } from './threat-geometry'

const fragmentSource = `
precision highp float;
varying vec4 tint;
varying vec2 radial;
void main(){
 float weight=max(0.,1.-dot(radial,radial));
 gl_FragColor=vec4(tint.rgb,tint.a*weight*weight*weight);
}`

const tint = {
  xp: [0.42, 0.88, 1],
  med: [1, 0.1, 0.14],
  ammo: [0.78, 1, 0.18],
  gold: [1, 0.65, 0.11],
  magnet: [0.75, 0.24, 1],
} as const
const dropLimit = 150
const range = 20
const lift = 0.012

function nextEdge(start: number, end: number) {
  for (const cut of gradients) if (cut > start && cut < end) return cut
  return end
}

export function glints(scene: Scene) {
  const batch = quadBatch(scene, 'Pickup spill', fragmentSource, true)
  let count = 0
  function add(item: Scrap, player: Point, y: number) {
    const { x, z, kind } = item
    const distanceSq = (player.x - x) ** 2 + (player.z - z) ** 2
    if (count === dropLimit || distanceSq >= range ** 2) return
    count++
    const xp = kind === 'xp'
    const [r, g, b] = tint[kind]
    const height = y - altitude(x, z)
    const fade = Math.min(1, (range ** 2 - distanceSq) / (range ** 2 - 15 ** 2))
    const alpha = ((xp ? 0.064 : 0.42) * fade) / (1 + height * height)
    const width = xp ? 0.49 : 0.92
    stamp(x, z, width, width * 0.8, r, g, b, alpha)
  }
  function amplifier(p: Point, player: Point, charge: number) {
    const distanceSq = (p.x - player.x) ** 2 + (p.z - player.z) ** 2
    if (distanceSq >= 35 * 35) return
    const fade = Math.min(1, (35 * 35 - distanceSq) / (35 * 35 - 24 * 24))
    const radius = 3.45 + charge * 0.76
    stamp(p.x, p.z, radius, radius, 0.14, 0.68, 1, fade * (0.41 + charge * 0.21))
  }
  function stamp(
    x: number,
    z: number,
    width: number,
    depth: number,
    r: number,
    g: number,
    b: number,
    alpha: number,
  ) {
    // Keep each quad on one planar section, including where two ramps meet.
    let left = x - width
    while (left < x + width) {
      const right = nextEdge(left, x + width)
      const u = (left - x) / width
      const s = (right - x) / width
      let near = z - depth
      while (near < z + depth) {
        const far = nextEdge(near, z + depth)
        const v = (near - z) / depth
        const t = (far - z) / depth
        batch.write(left, altitude(left, near) + lift, near, r, g, b, alpha, u, v)
        batch.write(right, altitude(right, near) + lift, near, r, g, b, alpha, s, v)
        batch.write(right, altitude(right, far) + lift, far, r, g, b, alpha, s, t)
        batch.write(left, altitude(left, far) + lift, far, r, g, b, alpha, u, t)
        near = far
      }
      left = right
    }
  }
  function sync() {
    batch.end()
    batch.begin()
    count = 0
  }
  sync()
  return { add, sync, amplifier }
}
