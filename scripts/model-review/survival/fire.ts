import { RawTexture, type Scene, Texture } from '@babylonjs/core'
import type { Session } from '../house/rules'
import { preferences } from '../tour/preferences'
import { altitude, stream } from './land'
import { motionPreference } from './motion'
import type { Burst, Danger } from './run'
import { quadBatch, type threatGeometry } from './threat-geometry'

const fragmentSource = `
precision highp float;
varying vec4 tint;
varying vec2 radial;
uniform sampler2D turbulence;
void main(){
 float t=tint.x;
 vec2 origin=vec2(tint.y,tint.y*.37);
 if(tint.z>3.5){
  vec2 p=radial*vec2(4.,3.)-vec2(.31,2.4)*t;
  vec2 roll=texture2D(turbulence,origin+p/64.).rg-.5;
  float grain=texture2D(turbulence,origin+(p*3.1+roll-vec2(0.,2.8)*t)/64.).r-.5;
  float eddy=.77*roll.x+.54*roll.y+.43*grain;
  float air=length(vec2(radial.x,radial.y*.96))-.31*eddy;
  float smoke=smoothstep(.03,.46,.88-air)*(1.-smoothstep(.72,1.,abs(radial.y)));
  vec3 soot=mix(vec3(.048,.031,.042),vec3(.23,.175,.157),clamp(.42+eddy+.18*radial.y,0.,1.));
  float heat=smoothstep(.25,1.05,-radial.y+.67*eddy);
  gl_FragColor=vec4(mix(soot,vec3(.98,.15,.014),heat),smoke*tint.a);
  return;
 }
 if(tint.z>2.5){
  vec2 cut=radial*vec2(4.,10.);
  vec2 chips=texture2D(turbulence,origin+cut/64.).rg;
  float scratches=texture2D(turbulence,origin+(cut*3.4+chips)/64.).r;
  float edge=smoothstep(.83,.96,abs(radial.x)+.135*chips.x);
  float heel=smoothstep(.0,.44,.28-radial.y+.17*chips.y);
  float ridge=smoothstep(-.03,.03,radial.x+.066*chips.y);
  float spec=.055+.23*ridge+.09*chips.x+.081*scratches;
  vec3 iron=vec3(.08,.069,.094)+spec*vec3(.57,.48,.45) + vec3(.32,.23,.17)*smoothstep(.88,.996,1.-abs(radial.x));
  float crust=smoothstep(.14,.41,heel+(.65*chips.y+.35*scratches)*.24);
  vec3 coal=mix(vec3(.82,.047,.006),vec3(1.,.51,.045),.52*heel+.44*chips.x);
  gl_FragColor=vec4(mix(iron,coal,max(edge,crust)),tint.a);
  return;
 }
 if(tint.z>1.5){
  vec2 p=radial*(3.52-1.11*t)-vec2(.13,.96)*t;
  vec2 swell=texture2D(turbulence,origin+p/64.).rg-.5;
  p+=swell*.91;
  vec2 clouds=texture2D(turbulence,origin+(p*2.9-swell*1.14-vec2(0.,2.8)*t)/64.).rg-.5;
  float sparks=texture2D(turbulence,origin+(p*8.6+clouds-vec2(.6,6.)*t)/64.).r-.5;
  float billow=dot(vec2(.63,.39),swell)+dot(vec2(.28,.11),clouds)+.12*sparks;
  float edge=length(radial);
  float mask=(1.-smoothstep(.65,.97,edge))*smoothstep(-.05,.24,.68-edge+billow*.61);
  float fuel=1.28-edge*.69-t*1.61+billow*1.46;
  vec3 smoke=mix(vec3(.092,.066,.075),vec3(.39,.29,.26),.58+billow*.83+radial.y*.26);
  vec3 flash=mix(vec3(.54,.054,.009),vec3(1.,.38,.026),smoothstep(.08,.51,fuel));
  flash=mix(flash,vec3(1.,.97,.65),smoothstep(.46,1.04,fuel));
  float lit=smoothstep(-.16,.33,fuel);
  gl_FragColor=vec4(mix(smoke,flash,lit),mask*tint.w*(.68+.26*lit));
  return;
 }
 if(tint.z<.5){
  vec2 swell=texture2D(turbulence,origin+radial*.14+vec2(.014,-.009)*t).rg-.5;
  vec2 grain=texture2D(turbulence,origin+radial*.54+swell*.038).rg;
  float mask=1.-smoothstep(.59,.98,length(radial)+swell.y*.23);
  float coals=smoothstep(.21,.93,grain.x+.66*swell.x);
  vec3 heat=mix(vec3(.235,.036,.009),vec3(.99,.215,.014),coals);
  heat+=vec3(.21,.52,.11)*smoothstep(.52,.9,grain.y)*coals;
  gl_FragColor=vec4(heat,mask*tint.w*(.51+.4*coals));
  return;
 }
 float y=radial.y;
 vec2 p=radial*vec2(3.9,3.8);
 vec2 wind=texture2D(turbulence,origin+(p-vec2(.55,4.)*t)/64.).rg-.5;
 p+=wind*(.74+1.9*y);
 vec2 eddy=texture2D(turbulence,origin+(p*2.7-vec2(-.8,12.)*t)/64.).rg-.5;
 float fine=texture2D(turbulence,origin+(p*7.-vec2(0.,31.)*t)/64.).r-.5;
 float fuel=1.05-y*1.23-abs(p.x)*.19+wind.y*.78+eddy.r*.65+fine*.29;
 float foot=smoothstep(0.,.28+.17*wind.x+.13*eddy.g,y);
 float rim=(1.-smoothstep(.42,1.,abs(radial.x)))*(1.-smoothstep(.72,1.,y))*foot;
 float body=smoothstep(.04,.31,fuel);
 vec3 flame=mix(vec3(.88,.105,.012),vec3(1.,.51,.045),smoothstep(.09,.55,fuel));
 flame=mix(flame,vec3(1.,.91,.54),smoothstep(.52,.97,fuel));
 float smoke=.15*smoothstep(.08,.72,y)*(.58+wind.y+.36*eddy.g);
 gl_FragColor=vec4(mix(vec3(.21,.14,.12),flame,body),rim*tint.w*(body*.79+smoke));
}`

const plumes = Array.from({ length: 6 }, (_, i) => ({
  spread: i ? 1 : 0,
  width: i ? 0.46 + 0.13 * Math.cos(i * 13.2) : 0.89,
  rise: 0.34 * Math.sin(i * 3.49),
}))

export function turbulence(scene: Scene) {
  const existing = scene.getTextureByName('Turbulence')
  if (existing) return existing
  const seed = stream(183)
  const noise = Uint8Array.from({ length: 64 * 64 * 4 }, () => seed() * 256)
  const texture = RawTexture.CreateRGBATexture(
    noise,
    64,
    64,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  )
  texture.wrapU = texture.wrapV = Texture.WRAP_ADDRESSMODE
  texture.name = 'Turbulence'
  return texture
}

export function stageFire(scene: Scene, cues: ReturnType<typeof threatGeometry>) {
  const { begin, end, write, material } = quadBatch(scene, 'Stage Pyro', fragmentSource, false)
  material.setTexture('turbulence', turbulence(scene))
  const still = motionPreference()
  function bed(g: Session, d: Danger, t: number, fade: number) {
    const seed = d.x * 0.013 + d.z * 0.023
    const spokes = preferences.simple ? 32 : 48,
      bands = Math.ceil(d.radius)
    function coal(dx: number, dz: number, f: number) {
      const x = d.x + dx * f,
        z = d.z + dz * f
      write(
        x,
        altitude(x, z) + 0.045,
        z,
        t,
        seed,
        0,
        fade,
        (dx * f) / d.radius,
        (dz * f) / d.radius,
      )
    }
    let dx = 0,
      dz = g.run.field.trace(d, 0, 1, d.radius, 0.15)
    for (let i = 1; i <= spokes; i++) {
      const a = (i * Math.PI * 2) / spokes,
        s = Math.sin(a),
        c = Math.cos(a)
      const length = g.run.field.trace(d, s, c, d.radius, 0.15)
      const nx = s * length,
        nz = c * length
      for (let j = 0; j < bands; j++) {
        coal(dx, dz, j / bands)
        coal(nx, nz, j / bands)
        coal(nx, nz, (j + 1) / bands)
        coal(dx, dz, (j + 1) / bands)
      }
      dx = nx
      dz = nz
    }
  }
  function blast(g: Session, f: Burst) {
    const range = Math.hypot(f.x - g.player.x, f.z - g.player.z)
    if (range > 75) return
    const reduced = still()
    const age = f.time / f.life,
      fade = 1 - age
    const ring = f.radius * (1 - 0.94 * fade ** 3)
    const glow = (reduced ? 0.31 : 0.62) * fade * fade
    cues.clip(f, ring, g.run.field)
    cues.ring(f, ring, 0.17, 0xff8134, glow, 0, 0)
    cues.ring(f, ring, 0.44, 0xff4b12, 0.47 * glow, 0.19, 0, 5)
    if (range < 1.3) return
    const radius = Math.min(2.28, f.radius * 0.35, range * 0.4) * (0.46 + 0.63 * (1 - fade ** 3))
    const strength = Math.min(1, (range - 1.3) * 0.51) * (reduced ? 0.48 : 1)
    const opacity = strength * (1 - age * age)
    const dx = Math.cos(g.yaw),
      dz = Math.sin(g.yaw)
    const key = f.x * 0.21 + f.z * 0.831
    const count = reduced || preferences.simple ? 3 : plumes.length
    for (let i = 0; i < count; i++) {
      const angle = key + i * 2.4
      const plume = plumes[i]
      const spread = plume.spread * radius * (0.47 + 0.28 * age)
      const x = f.x + Math.sin(angle) * spread,
        z = f.z + Math.cos(angle) * spread
      if (i && !g.run.field.sight(f, { x, z }, 0, f.y)) continue
      const w = radius * plume.width
      const y = f.y + radius * (0.06 + age * 0.63 + plume.rise)
      const id = key + i * 0.618,
        t = age * (i ? 0.85 + 0.25 * Math.abs(Math.sin(angle)) : 1)
      const sx = dx * w,
        sz = dz * w
      write(x - sx, y - w, z - sz, t, id, 2, opacity, -1, -1)
      write(x + sx, y - w, z + sz, t, id, 2, opacity, 1, -1)
      write(x + sx, y + w, z + sz, t, id, 2, opacity, 1, 1)
      write(x - sx, y + w, z - sz, t, id, 2, opacity, -1, 1)
    }
    const heat = fade ** 2 * strength
    cues.glow(f.x, f.y + radius * 0.17, f.z, radius * 1.92, 0xff560a, 0.91 * heat)
    cues.glow(f.x, f.y, f.z, radius * 0.92, 0xffd75a, 0.79 * heat)
  }
  function draw(g: Session, d: Danger, fade: number) {
    const reduced = still()
    const lite = preferences.simple
    const count = lite ? 22 : 36
    const rightX = Math.cos(g.yaw),
      rightZ = Math.sin(g.yaw)
    const t = d.age * (reduced ? 0.24 : 1)
    const ignition = reduced ? 0 : Math.max(0, 1 - d.age * 3)
    bed(g, d, t, fade)
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996,
        r = d.radius * Math.sqrt((i + 0.5) / count) * 0.84
      const dx = Math.sin(a),
        dz = Math.cos(a)
      if (g.run.field.trace(d, dx, dz, r, 0.15) < r) continue
      const x = d.x + r * dx,
        z = d.z + r * dz,
        y = altitude(x, z) + 0.035
      const id = i * 0.618 + d.x * 0.013 + d.z * 0.023
      const time = t * (1 + 0.18 * Math.sin(i * 7)) + id
      const phase = 7 * time
      const h =
        (1.11 + 0.32 * Math.cos(i * 13.7) + 0.15 * Math.sin(phase) + 0.35 * ignition) *
        (0.4 + 0.6 * fade)
      const w = Math.min(
        d.radius - r,
        d.radius * (lite ? 0.33 : 0.27) * (1 + 0.12 * Math.cos(i * 4)),
      )
      const sx = rightX * w,
        sz = rightZ * w
      const left = altitude(x - sx, z - sz),
        right = altitude(x + sx, z + sz)
      write(x - sx, left, z - sz, time, id, 1, fade, -1, 0)
      write(x + sx, right, z + sz, time, id, 1, fade, 1, 0)
      write(x + sx, right + h, z + sz, time, id, 1, fade, 1, 1)
      write(x - sx, left + h, z - sz, time, id, 1, fade, -1, 1)
      cues.glow(x, y + 0.13, z, w, 0xff560a, (0.29 + 0.05 * Math.sin(phase)) * fade)
      if (reduced || (lite && i % 2)) continue
      const age = time * 1.23 - Math.floor(time * 1.23)
      const drift = age * (0.16 + 0.14 * Math.sin(phase))
      const px = x + drift,
        py = y + 0.21 + age * (1.54 - 0.37 * age),
        pz = z + 0.18 * age * Math.cos(phase)
      const power = fade * (1 - age * age)
      cues.glow(px, py, pz, 0.064 * power, 0xff8024, power)
      cues.beam(px, py, pz, px - 0.015, py - 0.105 * power, pz, 0.014, 0.003, 0xffc257, power)
    }
  }
  return { begin, draw, blast, end, write }
}
