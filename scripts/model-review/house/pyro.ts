import { Mesh, MeshBuilder, type Scene, ShaderMaterial } from '@babylonjs/core'
import type { Shop } from './steel'
import type { Surfaces } from './vista'

const vertexSource = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldViewProjection;
varying vec2 vUV;
void main(){
 vUV=uv;
 gl_Position=worldViewProjection*vec4(position,1.);
}`
const turbulence = `
precision highp float;
varying vec2 vUV;
uniform float time;
uniform float seed;
float hash(vec2 p){
 vec3 v=fract(p.xyx*.1031);
 v+=dot(v,v.yzx+33.33);
 return fract((v.x+v.y)*v.z);
}
float noise(vec2 p){
 vec2 a=floor(p),b=fract(p);
 b=b*b*(3.-2.*b);
 return mix(mix(hash(a),hash(a+vec2(1.,0.)),b.x),
            mix(hash(a+vec2(0.,1.)),hash(a+1.),b.x),b.y);
}`
const fragmentSource =
  turbulence +
  `
void main(){
 vec2 uv=vUV;
 float y=uv.y;
 float t=time+seed;
 float x=uv.x-.5+.13*y*sin(15.*y-t*6.);
 vec2 p=vec2(8.*x,5.*y-5.*t);
 float n=.52*noise(p)+.29*noise(p*2.35)+.19*noise(p*5.1);
 float heat=1.35-y-abs(x)*(4.3-2.2*y)+(n-.5)*(1.+y);
 float alpha=smoothstep(.15,.55,heat)*(1.-smoothstep(.72,1.,y))*(1.-smoothstep(.34,.49,abs(uv.x-.5)));
 vec3 fire=mix(vec3(1.,.12,.01),vec3(1.,.64,.045),smoothstep(.33,.86,heat));
 fire=mix(fire,vec3(1.,.96,.79),smoothstep(.82,1.3,heat));
 gl_FragColor=vec4(fire,alpha);
}`
const vapor =
  turbulence +
  `
uniform float opacity;
void main(){
 float t=time+seed;
 float y=vUV.y;
 vec2 p=vec2(vUV.x-.5-.095*y*sin(t+seed),y);
 vec2 uv=vec2(4.*p.x,2.4*y-.62*t);
 float curl=noise(uv+noise(uv*1.7+t*.18));
 float cloud= .64*curl+.24*noise(uv*3.1)+.12*noise(uv*7.);
 float width=.095+.35*y;
 float edge=1.-smoothstep(.0,width,abs(p.x+.12*y*(curl-.5)));
 float envelope=edge*smoothstep(.0,.11,y)*(1.-smoothstep(.14,1.,y));
 vec3 tint=mix(vec3(.84,.72,.68),vec3(.67,.75,.84),y);
 gl_FragColor=vec4(tint,opacity*envelope*smoothstep(.295,.8,cloud));
}`

function vents(scene: Scene) {
  const plumes = [-1, 1]
    .flatMap((side) => [
      [side * 3.48, 19.86, 2.7],
      [side * 14.9, 14.4, 4.4],
    ])
    .map(([x, z, h], i) => {
      const cloud = MeshBuilder.CreatePlane('Steam', { height: h, width: h * 1.24 }, scene)
      cloud.position.set(x, h * 0.5, z)
      cloud.billboardMode = Mesh.BILLBOARDMODE_Y
      cloud.isPickable = false
      const material = new ShaderMaterial(
        'Vapor',
        scene,
        { vertexSource, fragmentSource: vapor },
        {
          attributes: ['position', 'uv'],
          uniforms: ['worldViewProjection', 'time', 'seed', 'opacity'],
          needAlphaBlending: true,
        },
      )
      material.alpha = 0.99
      material.backFaceCulling = false
      material.setFloat('seed', i * 6.367)
      cloud.material = material
      return (time: number) => {
        const eye = scene.activeCamera?.position
        if (!eye) return
        const d = Math.hypot(eye.x - x, eye.z - z)
        material.setFloat('time', time)
        material.setFloat(
          'opacity',
          Math.min(1, d / 3) * (0.46 + 0.13 * Math.cos(i * 13.4 + time * 0.87)),
        )
      }
    })
  return (time: number) => {
    for (const puff of plumes) puff(time)
  }
}
export function pyrotechnics(scene: Scene, shop: Shop, s: Surfaces) {
  const steam = vents(scene)
  const jets = [-1, 1]
    .flatMap((sign) => [
      [6.5 * sign, 19.65, 0],
      [11 * sign, 19.65, 0],
      [8.65 * sign, -16, 8],
    ])
    .map(([x, z, y], i) => {
      shop.box(s.steel, x, y + 0.31, z, 0.73, 0.68, 0.77)
      shop.box(s.bronze, x, y + 0.64, z, 0.77, 0.1, 0.79)
      const jet = MeshBuilder.CreatePlane('Flame jet', { size: 1 }, scene)
      jet.billboardMode = Mesh.BILLBOARDMODE_Y
      jet.isPickable = false
      const mat = new ShaderMaterial(
        'Pyro',
        scene,
        { vertexSource, fragmentSource },
        {
          attributes: ['position', 'uv'],
          uniforms: ['worldViewProjection', 'time', 'seed'],
          needAlphaBlending: true,
        },
      )
      mat.alpha = 0.99
      mat.backFaceCulling = false
      mat.setFloat('seed', i * 3.97)
      jet.material = mat
      return (t: number, height: number) => {
        jet.isVisible = height > 0.01
        jet.scaling.set(2.45, height, 1)
        jet.position.set(x, y + 0.67 + height / 2, z)
        mat.setFloat('time', t)
      }
    })
  let start = -1
  return (power: boolean, time: number, exit: number) => {
    steam(time + exit)
    if (!power) start = -1
    else if (start < 0) start = time
    const age = exit || time - start
    const envelope = power ? Math.max(0, Math.min(1, age * 4, (2.25 - age) * 1.8)) : 0
    jets.forEach((jet, i) => {
      jet(time + exit, envelope * (4.5 + 0.32 * Math.sin(i + age * 7)))
    })
  }
}
