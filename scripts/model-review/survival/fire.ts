import { RawTexture, type Scene, Texture } from '@babylonjs/core'
import type { Session } from '../house/rules'
import { altitude, stream } from './land'
import type { Danger } from './run'
import { quadBatch, type threatGeometry } from './threat-geometry'

const fragmentSource = `
precision highp float;
varying vec4 tint;
varying vec2 radial;
uniform sampler2D turbulence;
void main(){
 float t=tint.x;
 vec2 origin=vec2(tint.y,tint.y*.37);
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

export function stageFire(scene: Scene, cues: ReturnType<typeof threatGeometry>) {
  const { begin, end, write, material } = quadBatch(scene, 'Stage Pyro', fragmentSource, false)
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
  material.setTexture('turbulence', texture)
  const reduced =
    typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const lite = typeof location !== 'undefined' && location.hash === '#lite'
  function bed(g: Session, d: Danger, t: number, fade: number) {
    const seed = d.x * 0.013 + d.z * 0.023
    const spokes = lite ? 32 : 48,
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
  function draw(g: Session, d: Danger, fade: number) {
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
  return { begin, draw, end }
}
