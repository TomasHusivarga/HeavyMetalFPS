import {
  MeshBuilder as B,
  Color3,
  DynamicTexture,
  Mesh,
  type Scene,
  StandardMaterial,
  Texture,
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
    t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE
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
  c.fillStyle = '#871520'
  c.fillRect(0, 0, 512, 1024)
  for (let i = 0; i < 512; i++) {
    c.fillStyle = `rgba(15,4,9,${0.23 + 0.14 * Math.sin(i / 15) + 0.09 * Math.cos(i / 6)})`
    c.fillRect(i, 0, 1, 1024)
  }
  c.save()
  c.translate(256, 390)
  c.fillStyle = '#e6c496'
  c.strokeStyle = '#e6c496'
  c.lineWidth = 15
  c.beginPath()
  c.arc(0, -153, 23, 0, Math.PI * 2)
  c.stroke()
  c.fill(
    new Path2D(
      'M-144 112 C-79 24 -134 -144 0 -144 C134 -144 79 24 144 112 Q0 77 -144 112 M-18 105 L-18 150 L18 150 L18 105',
    ),
  )
  c.beginPath()
  c.ellipse(0, 119, 143, 28, 0, 0, Math.PI * 2)
  c.stroke()
  c.beginPath()
  c.arc(0, 154, 24, 0, Math.PI * 2)
  c.fill()
  for (const s of [-1, 1]) {
    c.save()
    c.scale(s, 1)
    c.fill(new Path2D('M115 -65 L211 -106 L175 -70 L205 -70 L119 -37 L145 -60 Z'))
    c.restore()
  }
  c.fillStyle = '#350d14'
  c.fill(new Path2D('M-62 51 Q-58 -100 0 -100 Q58 -100 62 51 Q0 31 -62 51'))
  c.fillStyle = '#e6c496'
  for (let i = -2; i <= 2; i++) {
    c.beginPath()
    c.moveTo(i * 15 - 8, -74)
    c.lineTo(i * 14, -40 + Math.abs(i) * 7)
    c.lineTo(i * 15 + 7, -78)
    c.fill()
  }
  c.restore()
  for (let i = 0; i < 24000; i++) {
    c.fillStyle = i % 4 ? '#180a0c55' : '#e7c2a025'
    c.fillRect(Math.random() * 512, Math.random() * 1024, Math.random() * 2, Math.random() * 9)
  }
}
