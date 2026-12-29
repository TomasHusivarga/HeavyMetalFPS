import { type Scene, type StandardMaterial, Texture } from '@babylonjs/core'
import { imageURI } from './assets'
import { workshop } from './steel'

export async function armory(scene: Scene, atlas: string) {
  const patina = new Image()
  patina.src = imageURI(atlas)
  await patina.decode()
  if (scene.isDisposed) throw new Error('Gun preview closed')
  const { paint } = workshop(scene)
  const reflection = paint('stage reflections', 512, 256, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, 256)
    for (const [stop, color] of [
      [0, '#1a2636'],
      [0.22, '#708ba9'],
      [0.31, '#e1efff'],
      [0.35, '#6985a7'],
      [0.42, '#1a1921'],
      [0.475, '#ffd3a0'],
      [0.49, '#9b4a31'],
      [0.51, '#0b0709'],
      [0.67, '#422621'],
      [1, '#0d0a11'],
    ] as const)
      sky.addColorStop(stop, color)
    c.fillStyle = sky
    c.fillRect(0, 0, 512, 256)
    for (let x = 11; x < 512; x += 61) {
      c.fillStyle = '#0a0811ab'
      c.fillRect(x, 88, 22, 55)
      c.fillStyle = '#ffcb85'
      c.fillRect(x + 23, 106, 2, 30)
    }
  })
  reflection.coordinatesMode = Texture.EQUIRECTANGULAR_MODE
  reflection.level = 0.27
  const grain = paint('tumbled steel', 512, 512, (c) => {
    c.drawImage(
      patina,
      0.632 * patina.width,
      0.008 * patina.height,
      0.218 * patina.width,
      0.2 * patina.height,
      0,
      0,
      512,
      512,
    )
    c.globalCompositeOperation = 'screen'
    c.fillStyle = '#504b46'
    c.fillRect(0, 0, 512, 512)
    c.globalCompositeOperation = 'source-over'
    for (let i = 0; i < 38000; i++) {
      c.fillStyle = i % 2 ? '#ffffff4d' : '#0a040753'
      c.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() ** 9 * 26, 1)
    }
    for (let i = 0; i < 380; i++) {
      const x = Math.random() * 512,
        y = Math.random() * 512
      c.strokeStyle = i % 2 ? '#ffffff96' : '#110c0a99'
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + Math.random() * 22 - 11, y + Math.random() * 27)
      c.stroke()
    }
  })
  const hide = paint('pebbled leather', 256, 256, (c) => {
    c.fillStyle = '#91837a'
    c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 9300; i++) {
      const x = Math.random() * 256,
        y = Math.random() * 256
      c.fillStyle = '#1f10118f'
      c.fillRect(x, y, 3, 3)
      c.fillStyle = '#ffe0bf6b'
      c.fillRect(x, y, 3, 1)
    }
  })
  for (const finish of [grain, hide]) {
    finish.wrapU = finish.wrapV = Texture.MIRROR_ADDRESSMODE
    finish.anisotropicFilteringLevel = 8
  }
  hide.uScale = hide.vScale = 1.5
  return (m: StandardMaterial, metal: boolean) => {
    m.diffuseTexture = metal ? grain : hide
    m.specularPower = metal ? 92 : 28
    if (metal) {
      m.specularTexture = grain
      m.reflectionTexture = reflection
      m.specularColor.set(0.37, 0.35, 0.34)
    } else m.specularColor.set(0.047, 0.036, 0.031)
    m.emissiveColor = m.diffuseColor.scale(0.047)
    return m
  }
}
export type Finish = Awaited<ReturnType<typeof armory>>
