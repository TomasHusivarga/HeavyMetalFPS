import {
  Color3,
  Color4,
  DirectionalLight,
  HemisphericLight,
  PointLight,
  Scene,
  SpotLight,
  Vector3 as V,
} from '@babylonjs/core'
import type { Game } from '../house/rules'
import { survival } from '../house/rules'
import { rgb, workshop } from '../house/steel'
import { landscape } from '../house/vista'
import { archway } from './archway'
import { ironworks } from './castings'
import { rotors } from './dynamos'
import { patina, venues } from './forges'
import { floor } from './ground'
import { regions, terrain } from './land'
import { fittings } from './props'
import { equipment, skyline } from './stagecraft'
import { weather } from './weather'

const climates = [
  ['#c5c6e8', '#79362d', '#ffac6e', '#75b7f5', '#956056', '#ffe5de'],
  ['#ecc1ae', '#a23820', '#ffb772', '#839eff', '#ad4a2c', '#ff926f'],
  ['#cce8ff', '#435a74', '#ffecda', '#87beff', '#779dc2', '#9dbdea'],
  ['#b2c8bc', '#39483c', '#ffca74', '#6bd49c', '#628275', '#a5bba4'],
  ['#d3bad4', '#702436', '#ffa078', '#f685b5', '#924c6a', '#f7a7c7'],
].map((zone) => zone.map((hex) => rgb(hex)))

function lighting(scene: Scene) {
  const hemi = new HemisphericLight('House fill', V.Up(), scene)
  hemi.intensity = 0.648
  const key = new DirectionalLight('sun', new V(0.85, -0.54, 0.38).normalize(), scene)
  key.shadowMinZ = 1
  key.shadowMaxZ = 238
  key.shadowFrustumSize = 91
  key.intensity = 2.1
  const rim = new DirectionalLight('rim', new V(-0.42, -0.34, -1), scene)
  rim.intensity = 0.94
  const flash = new PointLight('Muzzle', V.Zero(), scene)
  flash.diffuse = rgb('#ffb465')
  flash.range = 15
  flash.intensity = 0
  const bounce = new PointLight('Footlights', V.Zero(), scene)
  bounce.range = 13
  const spots = [-1, 1].map((a) => {
    const l = new SpotLight(
      'Stage',
      new V(a * 11.8, 13.45, -23.65),
      new V(-a * 0.61, -1, 0.57).normalize(),
      0.48,
      18,
      scene,
    )
    l.range = 32
    l.diffuse = rgb('#60d4ff')
    l.intensity = 6.9
    return l
  })
  const look = Array.from({ length: 6 }, () => new Color3())
  const axis = V.Cross(key.direction, V.Up()).normalize(),
    up = V.Cross(axis, key.direction)
  const snap = key.shadowFrustumSize / 2048,
    eye = new V()
  return (g: Game, sky: Color3) => {
    const p = g.player,
      weights = regions(p)
    for (const [j, color] of look.entries()) {
      color.set(0, 0, 0)
      for (const [i, t] of weights.entries()) if (t) climates[i][j].scaleAndAddToRef(t, color)
    }
    hemi.diffuse.copyFrom(look[0])
    hemi.groundColor.copyFrom(look[1])
    key.diffuse.copyFrom(look[2])
    rim.diffuse.copyFrom(look[3])
    scene.fogColor.copyFrom(look[4])
    sky.copyFrom(look[5])
    eye.set(p.x, terrain(p) + 5, p.z)
    const dx = Math.round(V.Dot(eye, axis) / snap) * snap
    const dy = Math.round(V.Dot(eye, up) / snap) * snap
    key.direction.scaleToRef(V.Dot(eye, key.direction) - 112, key.position)
    axis.scaleAndAddToRef(dx, key.position)
    up.scaleAndAddToRef(dy, key.position)
    flash.position.set(p.x + Math.sin(g.yaw), g.y - 0.11, p.z - Math.cos(g.yaw))
    flash.intensity =
      g.weapon === 'jaw' ? Math.max(0, g.kick - 0.246) * 37 : Math.max(0, g.kick - 0.21) * 90
    for (const l of spots) l.intensity = weights[0] * 7.6
    bounce.position.set(p.x, terrain(p) + 0.95, p.z)
    bounce.diffuse.copyFrom(look[1])
    bounce.intensity = 0.55
  }
}

export async function festival(
  scene: Scene,
  canyon: string,
  atlas: string,
  panels: string,
  arch: string,
) {
  scene.clearColor = new Color4(0.089, 0.052, 0.043, 1)
  scene.fogMode = Scene.FOGMODE_EXP2
  scene.fogDensity = 0.0073
  const shop = workshop(scene)
  const sun = lighting(scene)
  const [surfaces, stage] = await Promise.all([
    landscape(scene, shop, null, atlas, panels),
    archway(scene, shop, arch),
  ])
  const s = patina(shop, surfaces)
  floor(scene, shop, s)
  const k = ironworks(scene)
  const sky = skyline(scene, s, k, canyon)
  const cabinets = fittings(k, s, scene)
  const spin = rotors(scene, s)
  const doors = venues(scene, shop, s, k)
  const backdrop = equipment(scene, shop, s, k)
  k.finish('Festival')
  const dust = weather(scene)
  return (g: Game) => {
    if (!survival(g)) return
    sun(g, sky.tint)
    sky.drift(g.time)
    spin(g.time)
    cabinets(g)
    dust(g)
    stage(g)
    backdrop(g)
    for (let i = 0; i < doors.length; i++) doors[i](!g.run.field.broken.has(i))
  }
}
