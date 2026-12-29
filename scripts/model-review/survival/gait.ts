const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(x, hi))
export function tread(distance: number, stride: number, duty: number, lift: number, phase = 0) {
  const t = (distance / stride + phase) % 1
  if (t < duty) return { reach: (duty * 0.5 - t) * stride, lift: 0 }
  const u = (t - duty) / (1 - duty)
  const strideEnd = (1 - duty) * stride
  const ease = u * u * (3 - 2 * u)
  return {
    reach: (ease - 0.5) * duty * stride - strideEnd * u * (1 - u) * (1 - 2 * u),
    lift: Math.sin(u * Math.PI) ** 1.55 * lift,
  }
}

type Axis = { y: number; z: number }
export function hinge(thigh: Axis, shin: Axis) {
  const upper = Math.hypot(thigh.y, thigh.z),
    lower = Math.hypot(shin.y, shin.z)
  const a0 = Math.atan2(-thigh.z, -thigh.y),
    b0 = Math.atan2(-shin.z, -shin.y) - a0
  const bend = Math.sin(b0) < 0 ? -1 : 1
  return (height: number, reach: number) => {
    const y = thigh.y + shin.y + height,
      z = thigh.z + shin.z + reach
    const d = clamp(Math.hypot(y, z), Math.abs(upper - lower) + 0.0001, upper + lower - 0.0001)
    const c = clamp((d * d - upper * upper - lower * lower) / (2 * upper * lower), -1, 1)
    const angle = bend * Math.acos(c)
    const hip = Math.atan2(-z, -y) - Math.atan2(lower * Math.sin(angle), upper + lower * c)
    const a = hip - a0,
      b = angle - b0
    return { a, b, foot: -a - b }
  }
}
