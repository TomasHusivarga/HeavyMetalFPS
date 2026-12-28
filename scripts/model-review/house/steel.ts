import {
  MeshBuilder as B,
  Color3,
  DynamicTexture,
  Mesh,
  type Scene,
  StandardMaterial,
  Vector3 as V,
} from '@babylonjs/core'
export const rgb = Color3.FromHexString
export function workshop(scene: Scene) {
  const mat = (name: string, base: string, glow = 0) => {
    const m = new StandardMaterial(name, scene)
    m.diffuseColor = rgb(base)
    m.specularColor = new Color3(0.19, 0.18, 0.17)
    if (glow) {
      m.emissiveColor = m.diffuseColor.scale(glow)
      m.disableLighting = true
    }
    return m
  }
  function paint(
    name: string,
    w: number,
    h: number,
    draw: (ctx: CanvasRenderingContext2D) => void,
  ) {
    const t = new DynamicTexture(name, { width: w, height: h }, scene, true)
    draw(t.getContext() as CanvasRenderingContext2D)
    t.update()
    return t
  }
  function metal(name: string, color: string, tile: number) {
    const m = mat(name, color)
    const t = paint(name, 512, 512, (c) => {
      c.fillStyle = '#b1adb1'
      c.fillRect(0, 0, 512, 512)
      for (let i = 0; i < 32000; i++) {
        c.fillStyle = i % 2 ? '#ffffff26' : '#100e0c30'
        c.fillRect(
          Math.random() * 512,
          Math.random() * 512,
          Math.random() * 3,
          1 + Math.random() ** 9 * 25,
        )
      }
      function plates() {
        for (let x = 0; x < 512; x += 256)
          for (let y = 0; y < 512; y += 256) {
            c.strokeStyle = '#252325'
            c.lineWidth = 4
            c.strokeRect(x, y, 256, 256)
            c.strokeStyle = '#ece8da'
            c.lineWidth = 1
            c.strokeRect(x + 4, y + 4, 248, 248)
            for (const [i, j] of [
              [12, 12],
              [12, 244],
              [244, 12],
              [244, 244],
            ]) {
              c.fillStyle = '#434047'
              c.beginPath()
              c.arc(x + i, y + j, 4, 0, 7)
              c.fill()
            }
          }
      }
      plates()
    })
    t.uScale = tile
    t.vScale = tile
    m.diffuseTexture = t
    return m
  }
  function box(
    m: StandardMaterial,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    parent?: Mesh,
  ) {
    const b = B.CreateBox(m.name, { width: w, height: h, depth: d }, scene)
    b.material = m
    b.position.set(x, y, z)
    b.parent = parent ?? null
    return b
  }
  function rod(m: StandardMaterial, a: V, b: V, r: number, top = r) {
    const p = B.CreateCylinder(
      m.name,
      { diameterBottom: r * 2, diameterTop: top * 2, height: V.Distance(a, b), tessellation: 16 },
      scene,
    )
    p.position.copyFrom(V.Center(a, b))
    p.lookAt(b)
    p.rotate(V.Right(), Math.PI / 2)
    p.material = m
    return p
  }
  function sign(
    name: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    draw: (ctx: CanvasRenderingContext2D) => void,
    turn = 0,
  ) {
    const m = mat(name, '#000000')
    const t = paint(name, 1024, Math.round((1024 * h) / w), draw)
    t.hasAlpha = true
    m.diffuseTexture = t
    m.useAlphaFromDiffuseTexture = true
    m.emissiveTexture = t
    m.disableLighting = true
    const p = B.CreatePlane(name, { width: w, height: h, sideOrientation: Mesh.DOUBLESIDE }, scene)
    p.position.set(x, y, z)
    p.rotation.y = turn
    p.material = m
    return p
  }
  function label(
    text: string,
    x: number,
    y: number,
    z: number,
    w: number,
    color = '#ffbb6c',
    turn = 0,
  ) {
    return sign(
      text,
      x,
      y,
      z,
      w,
      w * 0.2,
      (c) => {
        c.fillStyle = '#100e0c'
        c.fillRect(0, 0, 1024, 205)
        c.strokeStyle = color
        c.lineWidth = 9
        c.strokeRect(10, 10, 1004, 185)
        c.fillStyle = color
        c.font = 'bold 142px Impact,Arial'
        c.textAlign = 'center'
        c.fillText(text, 512, 155, 925)
      },
      turn,
    )
  }
  return { box, rod, mat, metal, sign, label, paint }
}
export type Shop = ReturnType<typeof workshop>
export function crest(c: CanvasRenderingContext2D) {
  c.translate(512, 512)
  c.shadowColor = '#ff2400'
  c.shadowBlur = 32
  for (const r of [376, 401]) {
    c.strokeStyle = '#ff722c'
    c.lineWidth = r === 401 ? 5 : 18
    c.beginPath()
    c.arc(0, 0, r, 0, 7)
    c.stroke()
  }
  for (let i = 0; i < 48; i++) {
    c.rotate(Math.PI / 24)
    c.fillStyle = '#ff8542'
    c.fillRect(-4, 414, 8, i % 4 ? 21 : 76)
  }
  c.shadowBlur = 0
  const ivory = c.createLinearGradient(0, -300, 0, 370)
  ivory.addColorStop(0, '#fff6d8')
  ivory.addColorStop(0.55, '#cb9773')
  ivory.addColorStop(1, '#75220b')
  for (const s of [-1, 1]) {
    c.save()
    c.scale(s, 1)
    function shape(path: string, fill: string | CanvasGradient) {
      const p = new Path2D(path)
      c.fillStyle = fill
      c.strokeStyle = '#180b0b'
      c.lineWidth = 12
      c.stroke(p)
      c.fill(p)
    }
    shape('M120 -83 Q375 -100 445 -454 Q492 -110 194 24 L345 -38 L212 108 L77 153 Z', ivory)
    shape('M-8 -293 Q230 -296 251 -71 L215 22 L256 75 L194 154 L155 131 L102 221 L-8 225 Z', ivory)
    shape('M32 29 Q152 -10 198 -63 Q212 86 83 92 Z', '#140e10')
    shape('M-9 141 L12 79 L40 156 L0 145Z', '#190c0b')
    shape('M93 158 L158 140 L138 343 L80 238Z', ivory)
    shape('M75 41 L160 1 L133 46 Z', '#ff4200')
    for (let j = 0; j < 3; j++) shape(`M${j * 31} 190 l29 -6 l-14 112 Z`, ivory)
    for (let i = 0; i < 1300; i++) {
      c.fillStyle = '#15080740'
      c.fillRect(
        Math.random() * 450,
        Math.random() * 730 - 390,
        Math.random() * 6,
        Math.random() * 18,
      )
    }
    c.restore()
  }
}
