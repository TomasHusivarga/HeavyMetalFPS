export const room = 10
export const shotgun = { capacity: 2, reload: 1.04, recoil: 0.39, spread: 0.56 } as const
export const razor = { speed: 3.48, reach: 2.75, windup: 0.43, recovery: 0.76, damage: 25 } as const
export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))
export function project(player: { x: number; z: number; a: number }, x: number, z: number) {
  const { sin, cos, hypot } = Math
  const dx = x - player.x,
    dz = z - player.z
  const depth = dx * sin(player.a) + dz * cos(player.a)
  const lateral = dx * cos(player.a) - dz * sin(player.a)
  return {
    depth,
    lateral,
    x: 640 + (800 * lateral) / Math.max(0.05, depth),
    distance: hypot(dx, dz),
  }
}
