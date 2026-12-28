import { MeshBuilder as B, type FreeCamera, Mesh, type Scene, Vector3 as V } from '@babylonjs/core'
import type { Finish } from './armory'
import type { Bracer } from './roadie'
import type { Game } from './rules'
import { workshop } from './steel'
export function weapon(scene: Scene, camera: FreeCamera, coat: Finish, left: Bracer) {
  const { box, mat } = workshop(scene)
  const steel = coat(mat('blued gunmetal', '#242333'), true)
  const dark = mat('bore', '#100f14'),
    silver = coat(mat('nickel', '#574e46'), true),
    brass = coat(mat('bronze', '#995121'), true)
  const wood = coat(mat('oxblood wrap', '#722019'), false),
    glove = coat(mat('gauntlet', '#29212a'), false),
    shell = mat('hull', '#8d120b')
  const light = mat('sight', '#ff4808', 2),
    hot = mat('flash', '#ffcb63', 2)
  const root = new Mesh('stock', scene)
  root.parent = camera
  const hinge = new Mesh('hinge', scene)
  hinge.parent = root
  hinge.position.set(0, -0.045, -0.145)
  function tube(
    parent: Mesh,
    m: typeof steel,
    x: number,
    y: number,
    z: number,
    r: number,
    length: number,
  ) {
    const b = B.CreateCylinder(
      'lathe',
      { height: length, diameter: r * 2, tessellation: 28 },
      scene,
    )
    b.material = m
    b.parent = parent
    b.position.set(x, y, z)
    b.rotation.x = Math.PI / 2
    return b
  }
  box(wood, 0, -0.042, 0.144, 0.146, 0.15, 0.41, root)
  box(steel, 0, 0, -0.015, 0.181, 0.129, 0.257, root)
  box(silver, 0, 0.063, -0.015, 0.158, 0.016, 0.224, root)
  box(steel, 0, 0.072, -0.015, 0.128, 0.012, 0.22, root)
  box(brass, 0, 0.08, -0.004, 0.012, 0.009, 0.176, root)
  for (let i = 0; i < 6; i++)
    for (const s of [-1, 1])
      box(silver, s * 0.034, 0.081, 0.065 - i * 0.027, 0.044, 0.004, 0.006, root).rotation.y =
        s * 0.68
  const shells = [-1, 1].map((s) => {
    const x = s * 0.047
    tube(hinge, steel, x, 0.07, -0.37, 0.047, 0.75)
    tube(root, steel, x, 0.012, -0.012, 0.056, 0.25)
    for (const z of [-0.116, 0.09]) tube(root, brass, x, 0.012, z, 0.057, 0.006)
    for (const z of [-0.02, -0.13, -0.145, -0.55, -0.72])
      tube(hinge, z === -0.13 ? brass : silver, x, 0.07, z, 0.049, 0.015)
    tube(hinge, dark, x, 0.07, 0.009, 0.036, 0.014)
    const hull = tube(hinge, shell, x, 0.07, 0.03, 0.032, 0.098)
    tube(hull, brass, 0, 0.044, 0, 0.034, 0.016).rotation.x = 0
    tube(hull, silver, 0, 0.053, 0, 0.011, 0.004).rotation.x = 0
    const hammer = tube(root, steel, s * 0.069, 0.103, 0.023, 0.013, 0.086)
    hammer.rotation.x = 0.44
    const spur = tube(root, silver, s * 0.069, 0.141, 0.041, 0.014, 0.038)
    spur.rotation.x = 1.94
    for (const z of [-0.01, 0, 0.01]) {
      const ridge = tube(root, dark, s * 0.069, 0.141 - 0.38 * z, 0.041 + z, 0.0145, 0.003)
      ridge.rotation.x = 1.94
    }
    const pin = tube(root, brass, s * 0.097, 0.022, 0.032, 0.011, 0.016)
    pin.rotation.set(0, 0, Math.PI / 2)
    return hull
  })
  box(wood, 0, -0.002, -0.36, 0.158, 0.069, 0.37, hinge)
  for (let j = 0; j < 10; j++) box(dark, 0, -0.006, -0.23 - j * 0.029, 0.16, 0.069, 0.008, hinge)
  box(dark, 0, 0.111, -0.37, 0.018, 0.012, 0.74, hinge)
  box(light, 0, 0.125, -0.718, 0.012, 0.019, 0.016, hinge)
  for (let i = 0; i < 4; i++) {
    const grip = B.CreateSphere('glove', { diameter: 0.083, segments: 10 }, scene)
    grip.scaling.set(1.43, 1.67, 0.67)
    grip.material = glove
    grip.parent = hinge
    grip.position.set(-0.073, -0.03, -0.52 + i * 0.052)
  }
  const cuff = tube(hinge, glove, -0.13, -0.119, -0.23, 0.09, 0.38)
  cuff.rotation.set(2.07, -0.31, 0)
  tube(hinge, brass, -0.1, -0.078, -0.307, 0.092, 0.032).rotation.copyFrom(cuff.rotation)
  left(hinge, new V(-0.089, -0.08, -0.343), new V(-0.112, -0.125, 0.289), 0.52)
  const flare = new Mesh('fire', scene)
  flare.parent = hinge
  flare.position.set(0, 0.067, -0.77)
  for (let i = 0; i < 12; i++) {
    const spark = B.CreateSphere('flame', { diameter: 0.12, segments: 5 }, scene)
    spark.parent = flare
    spark.material = i % 3 ? hot : light
    spark.scaling.set(0.27, 1 + i * 0.27, 0.42)
    spark.rotation.z = i * 2.4
  }
  for (const m of root.getChildMeshes()) m.renderingGroupId = 2
  return (g: Game) => {
    root.setEnabled(g.weapon === 'shotgun')
    if (g.weapon !== 'shotgun') return
    const down = Math.max(0, Math.min(1, (-g.pitch - 0.94) / 0.58))
    const k = g.kick / 0.31,
      load = g.reload ? Math.sin((Math.PI * g.reload) / 1.12) : 0,
      punch = Math.sin((Math.PI * g.bash) / 0.44)
    root.position.set(
      0.174 + 0.198 * down + 0.013 * Math.sin(g.pace * 1.85) - 0.12 * load,
      -0.281 +
        0.097 * down -
        g.draw +
        0.008 * Math.cos(g.pace * 3.7) +
        0.003 * Math.sin(g.time * 3) -
        0.02 * load,
      -0.39 + 0.083 * k - 0.16 * punch,
    )
    root.rotation.set(
      0.048 + 0.103 * down + 0.27 * k * k + 0.29 * load - 0.07 * punch,
      0.125 - 0.073 * down + 0.44 * punch,
      -0.08 - 0.48 * load + 0.06 * k,
    )
    hinge.rotation.x = -0.78 * load
    shells.forEach((s, i) => {
      s.isVisible = g.reload > 0.32 && g.reload < 0.78 && i < Math.min(2 - g.loaded, g.reserve)
      s.position.z = 0.044 + Math.max(0, g.reload - 0.37) * 0.41
    })
    flare.setEnabled(g.kick > 0.232)
    flare.rotation.z = g.time * 98
  }
}
