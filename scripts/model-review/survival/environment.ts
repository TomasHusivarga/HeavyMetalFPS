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
import type { Game, Session } from '../house/rules'
import { survival } from '../house/rules'
import { rgb, workshop } from '../house/steel'
import { landscape } from '../house/vista'
import { archway } from './archway'
import type { SideStage } from './b-sides'
import { ironworks } from './castings'
import { rotors } from './dynamos'
import { exhaust } from './exhaust'
import { lampMount, patina, venues, zoneLight } from './forges'
import { floor } from './ground'
import { local, regions, terrain } from './land'
import { manometers } from './manometers'
import { fittings } from './props'
import { sideStageArt } from './side-stage-art'
import { aimRig } from './stage-rigs'
import { equipment, skyline } from './stagecraft'
import { buildings } from './venues'
import { weather } from './weather'

const climates = [
  ['#c5c6e8', '#79362d', '#ffac6e', '#75b7f5', '#956056', '#ffe5de'],
  ['#ecc1ae', '#a23820', '#ffb772', '#839eff', '#ad4a2c', '#ff926f'],
  ['#cce8ff', '#435a74', '#ffecda', '#87beff', '#779dc2', '#9dbdea'],
  ['#b2c8bc', '#39483c', '#ffca74', '#6bd49c', '#628275', '#a5bba4'],
  ['#d3bad4', '#702436', '#ffa078', '#f685b5', '#924c6a', '#f7a7c7'],
].map((zone) => zone.map((hex) => rgb(hex)))

type Target = SideStage | Session['run']['amps'][number]

function currentDraw(target: Target) {
  if ('slot' in target) {
    if (target.claimed) return 0.18
    return target.slot >= 0 ? 1 : 0.6
  }
  return target.done ? 1 : target.charge
}

function stageLamps(scene: Scene) {
  const lamps = [-1, 1].map(() => new SpotLight('Stage', V.Zero(), V.Down(), 0.48, 18, scene))
  const halls = buildings.filter((b) => b.chapel)
  const reach = 35
  let current: Target | null | undefined = null
  function mount(focus?: Target) {
    current = focus
    const zone = focus && 'zone' in focus ? focus.zone : 0
    const hall = halls.find((b) => b.zone === zone)
    for (const [i, light] of lamps.entries()) {
      const side = i ? 1 : -1
      if (focus && 'slot' in focus) {
        aimRig(light, focus, side)
        continue
      }
      if (!hall) {
        light.position.set(side * 11.8, 13.45, -23.65)
        light.direction.set(-side * 0.61, -1, 0.57).normalize()
        light.diffuse = rgb('#60d4ff')
        light.specular.set(1, 1, 1)
        light.range = 32
        light.angle = 0.48
        light.exponent = 18
        continue
      }
      const { cross, offset, level } = lampMount(hall)
      const point = local(hall.face, side * cross, -offset)
      const target = local(hall.face, -side * cross * 0.29, 8)
      light.position.set(hall.x + point.x, terrain(hall) + level - 0.08, hall.z + point.z)
      light.direction.set(target.x, -7, target.z).normalize()
      light.diffuse = rgb(zoneLight(zone))
      light.diffuse.scaleToRef(0.33, light.specular)
      light.range = 21
      light.angle = 2.36
      light.exponent = 5.5
    }
  }
  return ({ player, run }: Session, pit: number) => {
    // At 35 metres the Pit lights are already dark, so the halls can share their two slots.
    const near = (a: Target) => (a.x - player.x) ** 2 + (a.z - player.z) ** 2 < reach ** 2
    const focus = run.amps.find(near) ?? run.stages.find(near)
    if (focus !== current) mount(focus)
    let level = pit * 7.6
    if (focus) {
      const t = Math.min(1, (reach - Math.hypot(focus.x - player.x, focus.z - player.z)) / 14)
      level = (4.6 + 3.4 * currentDraw(focus)) * t * t * (3 - 2 * t)
    }
    for (const light of lamps) light.intensity = level
  }
}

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
  const spots = stageLamps(scene)
  const look = Array.from({ length: 6 }, () => new Color3())
  const axis = V.Cross(key.direction, V.Up()).normalize(),
    up = V.Cross(axis, key.direction)
  const snap = key.shadowFrustumSize / 2048,
    eye = new V()
  return (g: Session, sky: Color3) => {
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
    spots(g, weights[0])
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
  const pressure = manometers(scene, s)
  const sides = sideStageArt(scene, s)
  const doors = venues(scene, shop, s, k)
  const backdrop = equipment(scene, shop, s, k)
  k.finish('Festival')
  const dust = weather(scene)
  const smoke = exhaust(scene)
  return (g: Game) => {
    if (!survival(g)) return
    sun(g, sky.tint)
    sky.drift(g.time)
    spin(g.time)
    pressure(g)
    sides(g.time, g.run.stages, g.player)
    cabinets(g)
    dust(g)
    smoke(g)
    stage(g)
    backdrop(g)
    for (let i = 0; i < doors.length; i++) doors[i](!g.run.field.broken.has(i))
  }
}
