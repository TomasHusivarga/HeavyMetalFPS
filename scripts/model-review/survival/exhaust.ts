import type { Scene } from '@babylonjs/core'
import type { Session } from '../house/rules'
import { preferences } from '../tour/preferences'
import { turbulence } from './fire'
import { stream } from './land'
import { sceneryClock } from './motion'
import { cinderFlues } from './stills'
import { quadBatch } from './threat-geometry'

const fragmentSource = `precision highp float;
varying vec4 tint;
varying vec2 radial;
uniform sampler2D turbulence;
uniform mat4 worldViewProjection;
void main(){
  float age=tint.x;
  vec2 seed=vec2(tint.y,tint.y*.57);
  vec2 p=radial*vec2(2.42,2.1)+vec2(-.83,1.45)*age;
  vec2 roll=texture2D(turbulence,seed+p/64.).rg-.5;
  p+=roll*1.47;
  vec2 fold=texture2D(turbulence,seed+(p*2.7-roll*1.8-vec2(.5,3.8)*age)/64.).rg-.5;
  vec2 dust=texture2D(turbulence,seed+(p*7.8+fold*1.9-vec2(1.7,9.3)*age)/64.).rg-.5;
  float mass=dot(roll,vec2(.68,.35))+dot(fold,vec2(.4,.26))+dot(dust,vec2(.23,.14));
  float r=length(radial);
  float mask=(1.-smoothstep(.65,1.,r))*smoothstep(-.07,.32,.71-r+mass*.79);
  float soft=clamp(.64+.53*mass-.28*age,0.,1.);
  vec2 right=normalize(vec2(worldViewProjection[0].x,worldViewProjection[2].x));
  float sun=dot(right,vec2(-.85,-.38));
  float light=clamp(.4+.26*radial.y+mass*.68+.21*sun*radial.x,0.,1.);
  vec3 smoke=mix(vec3(.065,.046,.069),vec3(.54,.43,.365),light*light);
  smoke+=vec3(.98,.27,.035)*max(0.,1.-age*6.)*(.72+.47*fold.x-.43*radial.y);
  smoke=mix(smoke,vec3(.48,.255,.192),.6*tint.z);
  gl_FragColor=vec4(smoke,mask*tint.w*soft);
}`

const layers = 14
const fadeDistance = 110
const fullDensity = 30

export function exhaust(scene: Scene) {
  const { begin, end, write, material } = quadBatch(scene, 'Furnace exhaust', fragmentSource, false)
  material.setTexture('turbulence', turbulence(scene))
  const roll = stream(3161)
  const clock = sceneryClock()
  const stacks = cinderFlues().map((p) => ({
    ...p,
    rate: 0.118 + 0.042 * roll(),
    phase: roll(),
    rise: 11.5 + roll() * 5.7,
    lean: 7.7 + roll() * 6.8,
    output: 0.44 + roll() * 0.36,
    smoke: Array.from({ length: layers }, () => ({
      x: 0,
      y: 0,
      z: 0,
      depth: 0,
      size: 0,
      age: 0,
      fog: 0,
      strength: 0,
      seed: roll(),
    })),
  }))
  const clouds: (typeof stacks)[number]['smoke'] = []
  return (g: Session) => {
    begin()
    clouds.length = 0
    const time = clock(g.time)
    const spacing = preferences.simple ? 2 : 1
    const opacity = preferences.simple ? 1.55 : 1
    const rx = Math.cos(g.yaw),
      rz = Math.sin(g.yaw),
      sp = Math.sin(g.pitch),
      cp = Math.cos(g.pitch)
    for (const p of stacks) {
      const offsetX = p.x - g.player.x,
        offsetZ = p.z - g.player.z
      const range = Math.hypot(offsetX, offsetZ)
      if (range >= fadeDistance) continue
      const fog = Math.max(0, (range - fullDensity) / (fadeDistance - fullDensity))
      const amount = p.output * (1 - fog * fog) * opacity
      const t = time * p.rate + p.phase
      for (let j = 0; j < layers; j += spacing) {
        const puff = p.smoke[j]
        const s = t + j / layers
        const age = s - Math.floor(s)
        const drift = age * p.lean
        const sway = Math.sin(6.4 * p.phase + age * 7.3 - time * 0.68)
        const x = p.x + drift * (age + 0.12) + age * (sway + 0.8 * Math.sin(puff.seed * 18))
        const z =
          p.z +
          age *
            (1.12 * Math.sin(4 * p.phase + age * 10 - time * 0.54) + 1.4 * Math.cos(puff.seed * 17))
        const y = p.y + 0.13 + age * (0.78 + 0.22 * age) * p.rise
        const depth = ((x - g.player.x) * rz - (z - g.player.z) * rx) * cp + (y - g.y) * sp
        if (depth < 0.1) continue
        puff.depth = depth
        puff.age = age
        puff.x = x
        puff.y = y
        puff.z = z
        puff.fog = fog
        puff.size = p.radius * (1.25 + age * 6.8) * (0.89 + 0.21 * puff.seed)
        puff.strength = amount * Math.min(1, age * 29) * (1 - age) ** 1.24
        clouds.push(puff)
      }
    }
    clouds.sort((a, b) => b.depth - a.depth)
    for (const { x, y, z, age, seed, fog, strength, size } of clouds) {
      const h = size * 1.08,
        ax = rx * size,
        az = rz * size
      const bx = -rz * sp * h,
        by = cp * h,
        bz = rx * sp * h
      write(x - ax - bx, y - by, z - az - bz, age, seed, fog, strength, -1, -1)
      write(x + ax - bx, y - by, z + az - bz, age, seed, fog, strength, 1, -1)
      write(x + ax + bx, y + by, z + az + bz, age, seed, fog, strength, 1, 1)
      write(x - ax + bx, y + by, z - az + bz, age, seed, fog, strength, -1, 1)
    }
    end()
  }
}
