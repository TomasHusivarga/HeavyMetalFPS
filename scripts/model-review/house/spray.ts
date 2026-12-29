import {
  Color3,
  FresnelParameters,
  Mesh,
  type Scene,
  type StandardMaterial,
  VertexData,
} from '@babylonjs/core'

export function droplet(scene: Scene, blood: StandardMaterial) {
  blood.specularColor.set(0.17, 0.06, 0.04)
  blood.specularPower = 64
  blood.alpha = 0.18
  blood.opacityFresnelParameters = new FresnelParameters({
    leftColor: Color3.Black(),
    rightColor: new Color3(0.77, 0.77, 0.77),
    power: 0.72,
  })
  const mesh = new Mesh('shard', scene)
  const positions = [0.09, -0.07, -0.68]
  const colors = [0.42, 0.42, 0.42, 1]
  const indices: number[] = []
  const sides = 7
  function ring(z: number, x: number, radius: number, shade: number) {
    const start = positions.length / 3
    for (let i = 0; i < sides; i++) {
      const a = (2 * Math.PI * i) / sides
      positions.push(x + radius * Math.cos(a), radius * Math.sin(a), z)
      colors.push(shade, shade, shade, 1)
      const j = start + i
      const next = start + ((i + 1) % sides)
      if (start === 1) indices.push(0, j, next)
      else indices.push(j - sides, j, next - sides, next - sides, j, next)
    }
  }
  ring(-0.4, -0.05, 0.085, 0.6)
  ring(-0.14, 0.035, 0.22, 0.86)
  ring(0.1, 0, 0.49, 1)
  ring(0.25, -0.025, 0.34, 0.79)
  const tip = positions.length / 3
  positions.push(0, 0, 0.32)
  colors.push(0.64, 0.64, 0.64, 1)
  for (let i = 0; i < sides; i++)
    indices.push(tip - sides + i, tip, tip - sides + ((i + 1) % sides))
  const data = new VertexData()
  data.positions = positions
  data.indices = indices
  data.colors = colors
  data.normals = []
  VertexData.ComputeNormals(positions, indices, data.normals)
  data.applyToMesh(mesh)
  return mesh
}
