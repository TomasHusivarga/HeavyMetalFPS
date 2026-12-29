export function watchDraws() {
  const canvas = document.querySelector('canvas')
  const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
  let calls = 0
  let triangles = 0
  function wrap(method, countIndex, instanceIndex) {
    const draw = gl[method]
    if (!draw) return
    gl[method] = function (mode, ...args) {
      calls++
      const n = args[countIndex]
      const copies = instanceIndex === undefined ? 1 : args[instanceIndex]
      if (mode === gl.TRIANGLES) triangles += Math.floor(n / 3) * copies
      else if (mode === gl.TRIANGLE_STRIP || mode === gl.TRIANGLE_FAN)
        triangles += Math.max(0, n - 2) * copies
      return draw.call(this, mode, ...args)
    }
  }
  wrap('drawArrays', 1)
  wrap('drawElements', 0)
  wrap('drawArraysInstanced', 1, 2)
  wrap('drawElementsInstanced', 0, 3)
  wrap('drawRangeElements', 2)

  window.takeDraws = () => {
    const sample = { calls, triangles }
    calls = triangles = 0
    return sample
  }
}

export function stats(samples) {
  samples.sort((a, b) => a - b)
  const round = (n) => Math.round(n * 100) / 100
  const percentile = (q) => round(samples[Math.ceil(samples.length * q) - 1])
  return {
    mean: round(samples.reduce((a, b) => a + b, 0) / samples.length),
    p50: percentile(0.5),
    p95: percentile(0.95),
    p99: percentile(0.99),
    max: percentile(1),
  }
}
