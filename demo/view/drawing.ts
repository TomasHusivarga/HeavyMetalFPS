type Paint = string | CanvasGradient
type Context = CanvasRenderingContext2D
const { PI } = Math
export function box(c: Context, x: number, y: number, w: number, h: number, color: Paint) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}

export function ellipse(c: Context, x: number, y: number, w: number, h: number, color: Paint) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, w, h, 0, 0, 2 * PI)
  c.fill()
}

export function poly(c: Context, color: Paint, ...points: number[]) {
  c.fillStyle = color
  c.beginPath()
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  c.closePath()
  c.fill()
}

export function gradient(
  c: Context,
  x: number,
  y: number,
  w: number,
  h: number,
  ...colors: string[]
) {
  const g = c.createLinearGradient(x, y, x + w, y + h)
  colors.forEach((v, i) => {
    g.addColorStop(i / (colors.length - 1), v)
  })
  return g
}

export function title(
  c: Context,
  text: string | number,
  x: number,
  y: number,
  size: number,
  color: Paint,
  align: CanvasTextAlign = 'center',
) {
  c.fillStyle = color
  c.textAlign = align
  c.font = `900 ${size}px Impact, Haettenschweiler, sans-serif`
  c.fillText(String(text), x, y)
}

function speakers(c: Context) {
  for (const x of [180, 380, 1470, 1670]) {
    box(c, x, 265, 198, 584, '#08080a')
    for (let j = 0; j < 3; j++) {
      const y = 367 + 190 * j
      box(c, x + 6, y - 93, 186, 186, '#232025')
      for (const [r, color] of [
        [85, '#77615a'],
        [82, '#050405'],
        [70, '#29262b'],
        [63, '#18171d'],
        [31, '#60483e'],
        [28, '#0e0e12'],
      ] as const)
        ellipse(c, x + 99, y, r, r, color)
    }
  }
}

export function wallArt() {
  const image = document.createElement('canvas')
  image.width = 2048
  image.height = 860
  const c = image.getContext('2d')
  if (!c) throw new Error('Canvas 2D unavailable')
  box(c, 0, 0, 2048, 860, gradient(c, 0, 0, 0, 860, '#090911', '#632724', '#130f13'))
  for (let i = 0; i < 2048; i += 16) {
    box(c, i, 0, 6, 860, '#0004')
    box(c, i + 6, 0, 1, 860, '#ffd3ab28')
  }
  for (let i = 0; i < 2048; i += 256) {
    box(c, i, 0, 30, 860, '#110f13')
    box(c, i + 6, 0, 3, 860, '#59403d')
    for (let j = 0; j < 800; j += 128) {
      poly(c, '#100e11', i, j, i + 256, j + 128, i + 256, j + 142, i, j + 14)
      ellipse(c, i + 16, j, 4, 4, '#9b6150')
    }
    box(c, i + 65, 144, 148, 290, '#0c090c')
    box(c, i + 74, 155, 130, 270, gradient(c, 0, 155, 0, 270, '#4e1513', '#e53b10', '#ffb347'))
    for (let j = 0; j < 6; j++) box(c, i + 75 + j * 24, 155, 8, 270, '#220f10')
    for (let j = 0; j < 6; j++) box(c, i + 72, 155 + j * 50, 130, 7, '#210f0e')
  }
  speakers(c)
  box(c, 652, 38, 744, 816, '#120f13')
  for (let i = 0; i < 36; i++)
    box(c, 677, 76 + i * 21, 694, 18, gradient(c, 677, 0, 694, 0, '#1c1619', '#413238', '#21191f'))
  for (const x of [659, 1375, 85, 1957]) {
    c.shadowBlur = 22
    c.shadowColor = '#ff2400'
    box(c, x, 163, 9, 605, '#ff4017')
    box(c, x, 165, 3, 603, '#fff0c1')
    c.shadowBlur = 0
  }
  for (const s of [-1, 1]) {
    c.save()
    c.translate(1024, 475)
    c.scale(s, 1)
    for (let i = 0; i < 3; i++)
      poly(c, '#ac3920', 49, 109 + i * 54, 286 - i * 30, -79 + i * 73, 244 - i * 30, 10 + i * 66)
    c.restore()
  }
  box(c, 0, 806, 2048, 54, '#15141a')
  for (let i = 0; i < 2048; i += 60)
    poly(c, '#986029', i, 810, i + 28, 810, i + 5, 842, i - 23, 842)
  for (let i = 0; i < 44000; i++)
    box(
      c,
      Math.random() * 2048,
      Math.random() * 860,
      Math.random() * 4,
      Math.random() * 6,
      '#09060942',
    )
  return image
}
