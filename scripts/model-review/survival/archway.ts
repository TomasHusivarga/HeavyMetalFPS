import {
  Material,
  MaterialPluginBase,
  Mesh,
  type Scene,
  type StandardMaterial,
  Texture,
  type UniformBuffer,
} from '@babylonjs/core'
import { imageURI } from '../house/assets'
import type { Session } from '../house/rules'
import type { Shop } from '../house/steel'
import { casting } from './casting'
import { motionPreference } from './motion'

const furnace = `
vec2 face = vec2(abs(vPositionW.x) - 6., vPositionW.y - 21.71);
face.y += .035 * face.x;
vec2 socket = face / vec2(3.43, 1.52);
float cavity = dot(socket,socket);
float hot = 1. - smoothstep(.024, .17, baseColor.r);
float plume = exp(-1.85 * cavity);
float air = .84 + .10 * sin(1.7 * bed.y + 3. * face.x - 4. * face.y) + .06 * cos(4.7 * bed.y + face.x * 6.);
float grate = .28 + .72 * smoothstep(.22, .39, abs(sin(5.3 * face.x)));
float core = exp(-face.y * face.y * 7. - .12 * face.x * face.x) * grate * air;
vec3 castView = normalize(vEyePosition.xyz-vPositionW);
vec3 castSky = reflect(-castView,normalW);
float grazing = 1.-clamp(dot(castView,normalW),0.,1.);
float shine = .085 + .48*grazing*grazing;
vec3 metal = vec3(.12,.22,.46)*smoothstep(-.4,.8,castSky.y) + vec3(.62,.27,.11)*smoothstep(.64,.99,-castSky.x);
color.rgb += (metal*shine + vec3(.095,.12,.17)*pow(grazing,3.))*(.36+1.55*baseColor.r) + .29 * baseColor.rgb * (1. - smoothstep(13.,20.,vPositionW.y));
color.rgb += bed.x * (vec3(.44,.071,.009)*plume*(.23+.77*hot) + vec3(1.,.345,.052)*core*hot);
`

class Coals extends MaterialPluginBase {
  power = 0
  time = 0
  constructor(mat: StandardMaterial) {
    super(mat, 'Coals', 200, {}, true, true)
  }
  getClassName() {
    return 'Coals'
  }
  getUniforms() {
    return { ubo: [{ name: 'bed', size: 2, type: 'vec2' }], fragment: 'uniform vec2 bed;' }
  }
  bindForSubMesh(buffer: UniformBuffer) {
    buffer.updateFloat2('bed', this.power, this.time)
  }
  getCustomCode(stage: string) {
    return stage === 'fragment' ? { CUSTOM_FRAGMENT_BEFORE_FOG: furnace } : null
  }
}

export async function archway(scene: Scene, shop: Shop, arch: string) {
  const image = new Image()
  image.src = imageURI(arch)
  await image.decode()
  const skin = shop.mat('Cast iron', '#938983')
  skin.diffuseTexture = new Texture(image.src, scene, { buffer: image })
  skin.diffuseTexture.anisotropicFilteringLevel = 4
  skin.emissiveColor.set(0.111, 0.108, 0.112)
  skin.specularColor.set(0.16, 0.155, 0.146)
  skin.specularPower = 44
  const embers = new Coals(skin)
  const shell = new Mesh('Proscenium', scene)
  casting(image).applyToMesh(shell)
  shell.sideOrientation = Material.CounterClockWiseSideOrientation
  shell.material = skin
  shell.isPickable = false
  shell.freezeWorldMatrix()
  const still = motionPreference()
  return (g: Session) => {
    let lit = 0
    for (const amp of g.run.amps) if (amp.done) lit++
    embers.power = g.run.bossDown ? 0 : g.run.boss ? 2.45 : 0.64 + 0.29 * lit
    embers.time = still() ? 0 : g.time
  }
}
