import {
  type BaseTexture,
  MaterialPluginBase,
  Mesh,
  type Scene,
  type StandardMaterial,
  type UniformBuffer,
  VertexData,
} from '@babylonjs/core'
import type { Shop } from '../house/steel'
import type { Surfaces } from '../house/vista'
import { altitude, extent, road } from './land'
import { buildings, solids } from './venues'

const bend = ([a, b]: readonly [number, number]) =>
  `smoothstep(${a.toFixed(1)},${b.toFixed(1)},border)`
const groundLayer = `
vec2 groundXZ=vPositionW.xz;

vec2 roadCoord=abs(groundXZ);
float drift=groundXZ.x*groundXZ.y*.00017;
vec2 grimeUv=mat2(.108,.065,-.065,.108)*groundXZ+vec2(drift,.39);
vec3 cracks=texture2D(gravel,grimeUv).rgb;
vec3 grit=texture2D(gravel,mat2(.43,-.19,.17,.48)*groundXZ+vec2(.17,.63)).rgb;
vec3 old=texture2D(gravel,mat2(.011,-.006,.005,.014)*groundXZ+vec2(.61,.27),2.).rgb;
vec3 masks=texture2D(exposure,vec2(.5+groundXZ.x/320.,.5-groundXZ.y/320.)).rgb;
float deposit=smoothstep(.22,.425,old.r);
float dirt=clamp(.19*deposit+.42*cracks.r+.23*grit.b-.038,0.,1.);
float border=max(roadCoord.x,roadCoord.y);
float bend=${road.offset.toFixed(1)}*${bend(road.approach)};
float mainRoad=bend*(1.-${bend(road.exit)});
float southRoad=bend*(1.-${bend(road.undertow)});
float xRoad=groundXZ.x-(groundXZ.y<0.?-mainRoad:southRoad);
float zRoad=groundXZ.y-sign(groundXZ.x)*mainRoad;
float width=min(abs(xRoad),abs(zRoad));
float lanes=1.-smoothstep(3.55,3.8,width+1.1*(grit.r-.5));
float cross=smoothstep(38.,55.,border+(old.r-.38)*16.);
float pavement=max(lanes,max(masks.g,1.-cross));
float side=smoothstep(-10.,10.,roadCoord.x-roadCoord.y+cracks.r*5.);
float boreal=smoothstep(-9.,9.,groundXZ.x);
float north=1.-smoothstep(-9.,9.,groundXZ.y);
vec4 zones=cross*vec4((1.-side)*north,side*boreal,(1.-side)*(1.-north),side*(1.-boreal));
vec3 tint=vec3(.62,.42,.35)*zones.x+vec3(.6,.81,1.08)*zones.y+vec3(.34,.45,.32)*zones.z+vec3(.56,.34,.29)*zones.w;
float track=abs(width-1.42+.18*(cracks.g-.31));
float rubber=(1.-smoothstep(.15,.31,track))*smoothstep(3.,7.,border)*(.5+grit.r);
float frost=smoothstep(.226,.404,dirt+.06*(1.-masks.r))*zones.y;
float basin=dirt+.04*grit.b+1.6*(1.-vNormalW.y)-.093*zones.z;
float puddle=1.-smoothstep(.174,.236,basin);
float flooded=puddle*(.52+.45*zones.z)*(1.-.73*masks.g);
float chips=mix(.35,1.,smoothstep(.08,.51,dirt));
vec3 stone=(.4*grit+.78*cracks+.24*old)*tint*chips;
float silt=smoothstep(.17,.225,basin)*(1.-smoothstep(.225,.27,basin));
stone+=silt*grit.g*(zones.z*vec3(.125,.16,.046)+zones.w*vec3(.25,.095,.044));
stone=mix(stone,vec3(.52,.67,.81)*(.72+.68*grit.g),frost);
float plates=smoothstep(.15,.43,old.g*1.14+.09*cracks.b);
float oil=smoothstep(.305,.438,old.g+.17*grit.b-.13*cracks.r+.16*cracks.b);
float wear=.44+.26*grit.g+.22*old.b+.13*cracks.r+.18*plates;
float contact=smoothstep(.41,.89,masks.r);
vec3 deck=baseColor.rgb*mix(vec3(.91,.8,.73),vec3(.69,.76,.83),plates)*(wear-.27*rubber-.12*oil);
deck+=vec3(.12,.052,.025)*(1.-contact)*(.38+cracks.r);
deck+=vec3(.045,.018,.009)*smoothstep(.4,.65,cracks.r)*deposit;
float neck=smoothstep(78.,87.,border)*(1.-smoothstep(91.,99.,border));
float seam=abs(width-(3.1-1.08*neck));
float stripe=(1.-smoothstep(.055,.105,seam))*step(1.65,mod(border,3.85))*smoothstep(.12,.29,grit.r);
deck=mix(deck,vec3(.8,.42,.056)*(.5+old.r),stripe*.7);
float rust=smoothstep(.23,.52,dirt);
float mixMetal=clamp(pavement*(.54+.49*rust)+(1.-cross)*.27+.2*rubber,0.,1.);
vec3 grime=mix(stone,deck,mixMetal);
grime=mix(grime,grime*.36+vec3(.043,.056,.065),flooded*.78);
vec3 reflectionGround=vec3(.23,.19,.175)+vec3(-.06,.07,.17)*zones.y+vec3(-.055,.052,-.08)*zones.z;
float fissure=(1.-smoothstep(.048,.105,cracks.r))*zones.x*(1.-mixMetal)*smoothstep(.21,.32,old.r);
baseColor.rgb=grime;
vec2 eps=vec2(.0016,0.);
vec2 bumpD=vec2(texture2D(gravel,grimeUv+eps).r-cracks.r,texture2D(gravel,grimeUv+eps.yx).r-cracks.r);
vec2 slopeGround=mat2(-.96,.58,-.58,-.96)*bumpD;
vec3 rockNormal=vNormalW+vec3(slopeGround.x,0.,slopeGround.y)*(1.-.45*frost);
normalW=normalize(mix(mix(rockNormal,normalW,mixMetal),vNormalW,flooded*.91));
float rimGround=pow(1.-clamp(dot(viewDirectionW,normalW),0.,1.),4.);
`
const gloss = `
float occluded=clamp((1.-aggShadow)*numLights,0.,1.);
float lacquer=(.16+.39*mixMetal+.77*flooded+.23*frost)*(.78+.46*cracks.r);
float directGloss=clamp(lacquer*(.38+.62*masks.r)*(1.-.41*masks.g-.24*rubber),.06,1.);
color.rgb-=finalSpecular*(1.-directGloss/(1.+0.83*max(max(finalSpecular.r,finalSpecular.g),finalSpecular.b)));
color.rgb*=masks.r*(1.-occluded*smoothstep(.55,.95,masks.r)*vec3(.55,.42,.29));
vec3 grazing=reflectionGround+vec3(-.06,.02,.12)*plates*mixMetal;
color.rgb+=rimGround*(.12+flooded*1.6+.21*frost+.09*rubber+.18*oil*mixMetal)*grazing*clamp(masks.r*1.2,0.,1.);
color.rgb+=vec3(.99,.16,.012)*fissure;
#ifdef SHADOWS
// The opaque deck leaves its wetness in the scene alpha for the atmosphere pass.
float varnish=mixMetal*oil*contact*(.7+.3*grit.b);
color.a=1.-clamp(flooded+.7*varnish+.18*frost,.0,.93);
#endif
vec3 lampSpill=vec3(.33,.096,.036)+zones.y*vec3(-.29,.135,.29)+zones.z*vec3(-.2,.12,.02)+zones.w*vec3(-.04,-.048,.078);
color.rgb+=masks.b*lampSpill*(.22+.78*masks.r)*(.42+.75*grit.b+.22*flooded);
`
class Strata extends MaterialPluginBase {
  private layers: BaseTexture[]
  constructor(material: StandardMaterial, layers: BaseTexture[]) {
    super(material, 'Strata', 200, {}, true, true)
    this.layers = layers
  }
  getClassName() {
    return 'Strata'
  }
  getSamplers(samplers: string[]) {
    samplers.push('exposure', 'gravel')
  }
  bindForSubMesh(buffer: UniformBuffer) {
    buffer.setTexture('exposure', this.layers[0])
    buffer.setTexture('gravel', this.layers[1])
  }
  getCustomCode(stage: string) {
    return stage === 'fragment'
      ? {
          CUSTOM_FRAGMENT_DEFINITIONS: 'uniform sampler2D gravel; uniform sampler2D exposure;',
          CUSTOM_FRAGMENT_UPDATE_DIFFUSE: groundLayer,
          CUSTOM_FRAGMENT_BEFORE_FOG: gloss,
        }
      : null
  }
}
export function floor(scene: Scene, shop: Shop, s: Surfaces) {
  const gravel = s.slag?.diffuseTexture
  if (!gravel) throw new Error('Missing festival slag texture')
  const shadow = shop.paint('Baked indirect', 2048, 2048, (c) => {
    c.fillStyle = '#ff0000'
    c.fillRect(0, 0, 2048, 2048)
    c.translate(1024, 1024)
    c.scale(1024 / extent, 1024 / extent)
    c.fillStyle = '#87ff00'
    for (const b of buildings) c.fillRect(b.x - b.w * 0.5, b.z - b.d * 0.5, b.w, b.d)
    for (const b of solids) {
      if (b.kind === 'door') continue
      for (const radius of [5.6, 2.1, 1.3, 0.57]) {
        const pad = Math.min(radius, b.h * 0.55)
        c.shadowBlur = pad * 8
        c.shadowColor = '#080000d6'
        c.fillStyle = '#36000058'
        c.fillRect(b.x - b.w * 0.52, b.z - b.d * 0.52, b.w * 1.04, b.d * 1.04)
      }
    }
    c.shadowBlur = 0
    c.globalCompositeOperation = 'lighter'
    for (const p of solids.filter((o) =>
      ['stack', 'furnace', 'pylon', 'amp', 'gateway'].includes(o.kind),
    )) {
      const fade = c.createRadialGradient(p.x, p.z, 1, p.x, p.z, Math.max(p.w, p.d) + 6)
      fade.addColorStop(0, '#0000ff')
      fade.addColorStop(1, '#000000')
      c.fillStyle = fade
      c.fillRect(p.x - 24, p.z - 24, 48, 48)
    }
  })
  const ground = new Mesh('The festival grounds', scene)
  const v = new VertexData()
  const p: number[] = [],
    ix: number[] = [],
    uv: number[] = [],
    n: number[] = []
  const size = extent + 1
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = i * 2 - extent,
        z = j * 2 - extent
      p.push(x, altitude(x, z), z)
      uv.push(x / 42, z / 49)
      const k = j * size + i
      if (j * i) ix.push(k - size - 1, k - 1, k, k - size - 1, k, k - size)
    }
  VertexData.ComputeNormals(p, ix, n, { useRightHandedSystem: true })
  v.positions = p
  v.indices = ix
  v.uvs = uv
  v.normals = n
  v.applyToMesh(ground)
  s.deck.diffuseColor.set(0.81, 0.8, 0.86)
  s.deck.specularColor.set(0.26, 0.26, 0.24)
  s.deck.backFaceCulling = false
  new Strata(s.deck, [shadow, gravel])
  ground.material = s.deck
  ground.receiveShadows = true
  ground.freezeWorldMatrix()
}
