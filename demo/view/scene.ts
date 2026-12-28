import type { Snapshot } from '../simulation/duel.ts'
import { clamp, project, room, shotgun as weapon } from '../simulation/rules.ts'
import { box, ellipse, gradient, poly, title, wallArt } from './drawing.ts'

const { cos, sin, PI } = Math
export function createView(ctx: CanvasRenderingContext2D, sprites: HTMLImageElement[]) {
  const wall = wallArt()
  const floor = gradient(ctx, 0, 335, 0, 720, '#170f11', '#59332a', '#262329', '#15151b')
  const vignette = ctx.createRadialGradient(640, 350, 195, 640, 350, 730)
  vignette.addColorStop(0, '#06051000')
  vignette.addColorStop(1, '#03020ad9')
  function walls(player: Snapshot['player'], c: number, s: number) {
    for (let x = 0; x < 1280; x += 2) {
      const slope = (x - 640) / 800
      const dx = s + c * slope,
        dz = c - s * slope
      const tx = dx === 0 ? Infinity : (Math.sign(dx) * room - player.x) / dx
      const tz = dz === 0 ? Infinity : (Math.sign(dz) * room - player.z) / dz
      const depth = Math.min(tx, tz)
      const u =
        tx < tz ? -(player.z + depth * dz) * Math.sign(dx) : (player.x + depth * dx) * Math.sign(dz)
      const height = 6720 / depth
      ctx.drawImage(
        wall,
        clamp((u + room) * 102.4, 0, 2046),
        0,
        2,
        860,
        x,
        340 - 5720 / depth,
        2,
        height,
      )
    }
  }

  function floorLine(
    axis: number,
    pos: number,
    extent: number,
    z: number,
    y: number,
    direction: number,
  ) {
    if (Math.abs(axis) > 0.001) {
      for (let x = Math.ceil(pos - Math.abs(extent)); x <= pos + Math.abs(extent); x++)
        box(ctx, 640 + (direction * ((x - pos) * 800)) / (axis * z), y, 1.8, 2, '#09080b99')
    } else if (Math.abs(pos - Math.round(pos)) < (z * z) / 1000)
      box(ctx, 0, y, 1280, 2, '#09080b77')
  }
  function roomView({ player, time }: Snapshot) {
    box(ctx, 0, 0, 1280, 720, '#100d13')
    box(ctx, 0, 340, 1280, 400, floor)
    const c = cos(player.a),
      s = sin(player.a)
    for (let y = 385; y < 730; y += 2) {
      const z = 1000 / (y - 340)
      const a = (640 * c) / z,
        b = (640 * s) / z
      const u = player.x + s * z,
        v = player.z + c * z
      floorLine(c, u, a, z, y, 1)
      floorLine(s, v, b, z, y, -1)
    }
    walls(player, c, s)
    for (let i = 0; i < 68; i++) {
      const x = (i * 127.3 + time * 11) % 1280
      const y = 615 - ((i * 83 + time * (9 + (i % 17))) % 620)
      box(ctx, x, y, 1 + (i % 3), 1 + (i % 2), '#ff974f99')
    }
  }

  function monster({ player, enemy, deadTime, hit }: Snapshot) {
    const p = project(player, enemy.x, enemy.z)
    if (p.depth <= 0.05 || Math.abs(p.lateral) > p.depth + 1.3) return
    const size = (800 * 2.39) / p.depth
    const y = 340 + 1000 / p.depth
    ellipse(ctx, p.x, y, size * 0.36, size * 0.07, '#07040ac9')
    if (deadTime > 0.28) {
      ellipse(ctx, p.x, y, size * 0.43, size * 0.058, '#54060d')
      return
    }
    const frame =
      enemy.stun > 0
        ? 20
        : enemy.attack
          ? 12 + Math.min(7, Math.floor(enemy.attack / 0.085))
          : Math.floor(enemy.step) % 12
    ctx.save()
    ctx.translate(p.x, y)
    ctx.scale(enemy.side, 1)
    if (deadTime) {
      ctx.rotate(deadTime * 4.8)
      ctx.scale(1 - deadTime, 1 - deadTime)
      ctx.globalAlpha = Math.max(0, 1 - deadTime * 3.6)
    }
    if (hit > 0.1) ctx.filter = 'brightness(210%)'
    ctx.drawImage(sprites[frame], -size * 0.5, -size * 0.963, size, size)
    ctx.restore()
  }

  function shotgun({ player, flash }: Snapshot) {
    const recoil = player.kick / weapon.recoil
    const tilt = Math.sin((PI * player.reload) / weapon.reload)
    ctx.save()
    ctx.translate(
      655 + sin(player.walk) * 6 + tilt * 155,
      439 + Math.abs(cos(player.walk)) * 6 + tilt * 169 - recoil * 37,
    )
    ctx.rotate(-recoil * 0.16 + tilt * 0.46)
    if (flash > 0) {
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 205)
      glow.addColorStop(0, 'white')
      glow.addColorStop(0.24, '#ffdb68')
      glow.addColorStop(1, '#ff480000')
      box(ctx, -205, -205, 410, 410, glow)
      for (let i = 0; i < 15; i++)
        poly(ctx, '#fff5cdce', -21, 8, 25, 10, Math.random() * 250 - 155, -Math.random() * 185)
    }
    poly(ctx, '#351b19', -178, 350, -40, 103, 83, 81, 238, 350)
    poly(ctx, '#141116', -196, 356, -98, 199, 22, 157, 94, 249, -15, 357)
    for (let i = 0; i < 5; i++) {
      const x = -91 + i * 23,
        y = 205 + i * 12
      poly(ctx, '#bfada0', x, y - 8, x + 9, y, x, y + 9, x - 8, y)
    }
    ctx.transform(1, 0, 0.63, 1, 0, 0)
    for (const sign of [-1, 1]) {
      const x = sign * 30
      const steel = gradient(
        ctx,
        x - 33,
        0,
        66,
        0,
        '#09080b',
        '#53494b',
        '#a8a4a2',
        '#39383f',
        '#161619',
        '#070708',
        '#724938',
      )
      poly(ctx, steel, x - 26, 3, x + 26, 3, x + 40, 190, x - 40, 190)
      ellipse(ctx, x, 4, 26, 10, '#19161a')
      ellipse(ctx, x, 1, 23, 6, '#66616a')
      for (let i = 0; i < 3; i++) box(ctx, x - 29, 29 + i * 6, 58, 3, '#15141a')
    }
    box(ctx, -5, -16, 10, 24, '#111016')
    box(ctx, -3, -16, 6, 6, '#ed4b23')
    const metal = gradient(
      ctx,
      -101,
      0,
      202,
      0,
      '#191216',
      '#a78b6e',
      '#3d3633',
      '#201c1e',
      '#938074',
      '#100f11',
    )
    poly(ctx, metal, -83, 149, 83, 149, 127, 339, -127, 339)
    poly(ctx, '#201e20', -71, 159, 71, 159, 91, 251, -91, 251)
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const x = sign * (26 + i * 10)
        poly(ctx, '#b1a08a', x, 183, x + sign * 5, 170, x + sign * 7, 208, 0, 239)
      }
      box(ctx, sign * 62 - 9, 127, 18, 42, metal)
      ellipse(ctx, sign * 62, 126, 12, 8, '#100f11')
    }
    ellipse(ctx, 0, 205, 16, 19, '#7c1913')
    ellipse(ctx, 0, 201, 7, 9, '#fe5723')
    ctx.restore()
  }

  function hud({ hit, player, enemy }: Snapshot) {
    const color = hit ? '#ff3e1b' : '#fff4d8'
    ctx.save()
    ctx.translate(640, 340)
    if (hit) ctx.rotate(PI / 4)
    for (let i = 0; i < 4; i++) {
      box(ctx, 8 + player.kick * 48, -1, 11, 2, color)
      ctx.rotate(PI / 2)
    }
    ctx.restore()
    title(ctx, 'P I T   R A Z O R', 640, 45, 19, '#ffdebc')
    box(ctx, 488, 55, 304, 10, '#0c090b')
    box(ctx, 490, 57, 3 * Math.max(0, enemy.hp), 6, '#e53a1a')
    title(ctx, '✚', 40, 675, 40, '#ed4826', 'left')
    title(ctx, player.hp, 93, 679, 58, '#fff0d4', 'left')
    title(
      ctx,
      player.reload ? 'RELOADING' : `${player.shells} / ${weapon.capacity}`,
      1230,
      679,
      player.reload ? 30 : 54,
      '#fff0d4',
      'right',
    )
    const p = project(player, enemy.x, enemy.z)
    if (p.depth < 0 || p.x < 0 || p.x > 1280)
      title(ctx, p.lateral < 0 ? '◀' : '▶', p.lateral < 0 ? 52 : 1228, 357, 44, '#ff5426')
  }

  function menu(state: Exclude<Snapshot['state'], 'playing' | 'dying'>) {
    box(ctx, 0, 0, 1280, 225, gradient(ctx, 0, 0, 0, 225, '#09060afa', '#09060a00'))
    title(ctx, 'D A K K A    /    M E L E E    0 1', 640, 55, 21, '#fd6234')
    const text = { ready: 'PIT RAZOR', won: 'RAZOR DOWN', lost: 'YOU DIED', paused: 'PAUSED' }
    title(ctx, text[state], 640, 152, 102, '#ffe7c2')
    box(ctx, 0, 494, 1280, 226, gradient(ctx, 0, 494, 0, 226, '#05040800', '#070609f2', '#070609'))
    title(
      ctx,
      state === 'ready'
        ? 'CLICK TO FIGHT'
        : state === 'paused'
          ? 'CLICK TO RESUME'
          : 'CLICK FOR A REMATCH',
      640,
      616,
      40,
      '#ff682c',
    )
    title(
      ctx,
      'WASD   Move       Mouse / ← →   Turn       Click / Space   Fire       R   Reload       Esc   Pause',
      640,
      679,
      20,
      '#ebdacc',
    )
  }

  return function draw(scene: Snapshot, muted: boolean) {
    const { player, particles, state, blood, flash, time } = scene
    ctx.save()
    const shake = flash * 110 + blood * 5
    ctx.translate(shake * sin(time * 133), shake * cos(time * 159))
    roomView(scene)
    monster(scene)
    for (const b of particles) {
      const p = project(player, b.x, b.z)
      if (p.depth < 0.25) continue
      const r = (800 * b.r) / p.depth
      ellipse(
        ctx,
        p.x,
        340 + ((1.25 - b.y) * 800) / p.depth,
        r,
        b.y > 0 ? r * 0.82 : r * 0.21,
        b.color,
      )
    }
    if (state !== 'ready') shotgun(scene)
    ctx.restore()
    box(ctx, 0, 0, 1280, 720, vignette)
    if (blood) box(ctx, 0, 0, 1280, 720, `rgba(192,0,0,${blood * 0.66})`)
    if (state === 'playing' || state === 'dying') {
      hud(scene)
    } else {
      menu(state)
    }
    title(ctx, muted ? 'M   SOUND OFF' : 'M   SOUND ON', 1245, 42, 16, '#e3cebb', 'right')
  }
}
