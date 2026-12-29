import { Color3, Mesh, MeshBuilder, type Scene, ShaderMaterial, Texture } from '@babylonjs/core'
import { imageURI } from '../house/assets'
import { sceneryClock } from './motion'

const vertexSource = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 world,worldViewProjection;
varying vec3 direction;
varying vec2 coord;
void main(){
  coord=uv;
  direction=mat3(world)*position;
  gl_Position=worldViewProjection*vec4(position,1.);
}`

const fragmentSource = `
precision highp float;
uniform sampler2D clouds;
uniform vec3 tint,haze;
uniform float time;
varying vec3 direction;
varying vec2 coord;

vec3 cloudLayer(vec2 uv) {
  float edge=abs(fract(uv.x+.5)-.5);
  vec3 layer=texture2D(clouds,uv).rgb;
  vec3 overlap=texture2D(clouds,uv+vec2(.024,0.)).rgb;
  return mix(overlap,layer,smoothstep(.002,.021,edge));
}

void main(){
  vec3 ray=normalize(direction);
  float skyline=1.-smoothstep(-.04,.36,ray.y);
  vec2 flow=vec2(time*.00038,0.);
  vec3 storm=cloudLayer(coord+flow);
  vec3 stratus=cloudLayer(vec2(coord.x*2.+.17,coord.y*.9+.06)-flow*1.52);
  float light=dot(storm,vec3(.3,.55,.15));
  float eddy=dot(stratus,vec3(.3,.55,.15));
  float cloud=clamp(.24+(light-.32)*1.48+(eddy-.33)*.27,0.,1.);
  vec3 upper=mix(vec3(.085,.116,.178),tint*.19,.28);
  vec3 sky=upper+cloud*mix(vec3(.61,.67,.8),tint,skyline)*.84;
  sky+=max(vec3(0.),storm-vec3(light))*tint*.87;
  sky=mix(sky,haze*(.63+light*.84),skyline*.84);
  vec3 sun=normalize(vec3(-.85,.54,-.38));
  float cosine=clamp(dot(ray,sun),0.,1.);
  float veil=smoothstep(.04,.64,cloud);
  float halo=pow(cosine,14.)*.41+pow(cosine,140.)*.53+pow(cosine,650.)*.5;
  float disc=smoothstep(.99951,.99961,cosine);
  vec3 amber=mix(vec3(1.,.51,.19),tint,.29);
  sky+=(amber*halo+disc*vec3(2.,1.4,1.))*(.32+.81*veil);
  gl_FragColor=vec4(sky,1.);
}`

export function skydome(scene: Scene, source: string) {
  const dome = MeshBuilder.CreateSphere(
    'Horizon sky',
    { diameter: 792, segments: 24, sideOrientation: Mesh.BACKSIDE },
    scene,
  )
  const sky = new ShaderMaterial(
    'Ember storm',
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ['position', 'uv'],
      uniforms: ['world', 'worldViewProjection', 'tint', 'haze', 'time'],
      samplers: ['clouds'],
    },
  )
  const tint = new Color3(1, 1, 1)
  sky.setTexture('clouds', new Texture(imageURI(source), scene, false, false))
  sky.setColor3('tint', tint)
  sky.setColor3('haze', scene.fogColor)
  sky.setFloat('time', 0)
  dome.material = sky
  dome.applyFog = false
  dome.infiniteDistance = true
  dome.rotation.y = -0.42
  dome.isPickable = false
  const clock = sceneryClock()
  return { tint, drift: (time: number) => sky.setFloat('time', clock(time)) }
}
