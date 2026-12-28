import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'esbuild'
import { backgroundPage, openGame } from './background-page.mjs'

const dir = resolve('outputs/qa/level-integrity')
mkdirSync(dir, { recursive: true })
const bundle = await build({
  stdin: {
    resolveDir: resolve('scripts/model-review/house'),
    contents: `
import {Engine,Scene,FreeCamera,Vector3 as V,Ray} from '@babylonjs/core'
import {elevation} from './map'
import {suit} from './roadie-motion'
import {hall} from './hall'
import {newGame} from './rules'
import {atmosphere} from './lighting'
window.inspectHall=async ([sky,atlas,panels,arch,crowd])=>{
 const engine=new Engine(document.querySelector('canvas'),true)
 const scene=new Scene(engine)
 scene.useRightHandedSystem=true
 const camera=new FreeCamera('eyes',new V(0,2.74,27),scene)
 camera.minZ=.025
 camera.maxZ=270
 camera.fov=1.12
 const room=await hall(scene,sky,atlas,panels,arch,crowd)
 const air=atmosphere(scene,camera)
 const g=newGame()
 const draw=([x,y,z,tx,ty,tz,power=false,exit=0])=>{
   g.time=power?(g.power?3:2):1
   g.power=power
   g.exit=exit
   if(power)g.foes.forEach(f=>f.hp=0)
   camera.position.set(x,y,z)
   camera.setTarget(new V(tx,ty,tz))
   room(g)
   air(g)
   scene.render()
 }
 window.draw=draw
 draw([0,2.74,27,0,1,0])
 await scene.whenReadyAsync()
 draw([0,2.74,27,0,1,0])
 const floor=(x,z)=>scene.pickWithRay(new Ray(new V(x,elevation({x,z})+.12,z),new V(0,-1,0)),m=>m.isVisible&&m.isEnabled()&&!m.parent)?.pickedPoint?.y
 const crates=scene.meshes.filter(m=>m.parent?.name==='pickup')
 const bottom=Math.max(...scene.meshes.filter(m=>m.name==='pickup').map(root=>Math.abs(Math.min(...crates.filter(m=>m.parent===root).map(m=>m.getBoundingInfo().boundingBox.minimumWorld.y))-floor(root.position.x,root.position.z))))
 const banner=scene.meshes.find(m=>m.material?.name==='Oxblood canvas')
 const vertices=banner.getVerticesData('position')
 let clearance=Infinity
 for(let i=0;i<vertices.length;i+=3){
   const p=V.TransformCoordinates(V.FromArray(vertices,i),banner.getWorldMatrix())
   clearance=Math.min(clearance,p.y-elevation(p))
 }
 const overhead=(x,z)=>scene.pickWithRay(new Ray(new V(x,elevation({x,z})+1.9,z),V.Up()),m=>m.isVisible&&m.isEnabled()&&!m.parent)?.pickedPoint?.y-elevation({x,z})
 const lamp=Math.min(...[-6,-2,2,6,10].map(z=>overhead(14.55,z)))
 const winch=overhead(-13.1,-3)
 const jump=suit.height+suit.jump**2/(2*suit.gravity)
 const bridge=floor(0,30.1)
 const texture=scene.pickWithRay(new Ray(new V(.4,1,25.9),new V(0,-1,0)),m=>m.isVisible&&m.isEnabled()&&!m.parent)?.pickedMesh?.material?.diffuseTexture
 const repeats=!!texture?.wrapU&&!!texture?.wrapV
 const deck=floor(0,-16)
 const errors=[]
 const ramp=[]
 for(let z=-9;z<=11;z+=.25)ramp.push(Math.abs(floor(12,z)-elevation({x:12,z})))
 const deviation=Math.max(...ramp)
 for(const t of [0,.25,.5,.75,1]){
   draw([0,1.94-t*1.15,-16,0,1,-20,true,1.1+t])
   for(const x of [-3.5,0,3.5])for(const z of [-18.5,-16,-13.5])errors.push(Math.abs(floor(x,z)+t*1.15))
   errors.push(Math.abs(floor(0,-12.9)))
 }
 const lowered=floor(0,-16)
 const handle=scene.getMeshByName('Red enamel')
 const handleDown=handle.getAbsolutePosition().y
 draw([0,2.74,-.2,0,1.3,-3])
 const handleTravel=handle.getAbsolutePosition().y-handleDown
 return {handleTravel,bottom,winch,lamp,jump,repeats,bridge,deck,lowered,clearance,deviation,maxError:Math.max(...errors)}
}
`,
  },
  bundle: true,
  format: 'iife',
  minify: true,
  write: false,
})
const { browser, page } = await backgroundPage({ viewport: { width: 800, height: 450 } })
try {
  await openGame(
    page,
    'data:text/html,<style>body{margin:0}</style><canvas style="width:100vw;height:100vh"></canvas>',
  )
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  const stats = await page.evaluate(
    (args) => window.inspectHall(args),
    [
      'rebuild-01/ash-sky',
      'material',
      'rebuild-01/panels',
      'rebuild-01/iron-arch',
      'rebuild-01/apparition',
    ].map((n) => readFileSync(`outputs/concepts/house-lights/${n}.png`, 'base64')),
  )
  console.log(stats)
  const views = {
    bridge: [0, 2.74, 27, 0, 2, 0],
    rear: [2, 1.94, 26, 0, 0.2, 30],
    join: [3.5, 2.74, 18, 4, 0, 22],
    gate: [0, 1.94, 9, 0, 1, 5],
    left: [-10, 2.74, 13, -11, 1, 1],
    right: [13, 4.84, 5, 13, 2.9, -6],
    back: [0, 2.74, 0, 0, 1, 6],
    breaker: [0, 2.74, -0.2, 0, 1.3, -3],
    rig: [-4, 2.74, -8, -12, 6, -9],
    health: [-11.2, 1.94, 12, -12, 0.34, 10],
    rounds: [-2, 1.94, 12.7, -3, 0.34, 11],
    engaged: [0, 2.74, -0.2, 0, 1.3, -3, true],
    pulled: [0, 2.74, -0.2, 0, 1.3, -3, true],
    cache: [14, 2.74, -14, 14, 0.6, -16],
    lift: [0, 2.74, -9, 0, 1, -18],
    bell: [0, 2.74, -17, 0, 4, -35, true],
    open: [0, 1.94, 8, 0, 0.1, 4, true],
    low: [0, 0.79, -16, 0, 0.3, -19, true, 2.4],
    west: [-14.9, 2.74, -17, -9, 1.6, -10, true],
    east: [15, 4.84, 0, 0, 2, -8, true],
    plan: [0, 40, 28, 0, 0, 3],
    concert: [0, 2.74, -16, 0, 2, 7, true, 0.88],
    dock: [-13, 2.74, 1, -13, 1, -10],
    front: [0, 2.74, 27, 0, 10, -16],
  }
  for (const [name, pose] of Object.entries(views)) {
    await page.evaluate((p) => window.draw(p), pose)
    await page.screenshot({ path: resolve(dir, `${name}.jpg`), quality: 92 })
  }
  assert.ok(
    stats.handleTravel > 0.76,
    'The lever must pull down when the breaker switches on and rise on reset',
  )
  assert.ok(Math.abs(stats.bottom) < 0.005, 'Supply cases must touch the ground')
  assert.ok(Math.abs(stats.bridge) < 0.005, 'Bridge must support its rear railing')
  assert.ok(stats.deck - stats.lowered > 1, 'Lift must descend through its opening')
  assert.ok(stats.repeats, 'Bridge must repeat its surface across the full span')
  for (const name of ['clearance', 'lamp', 'winch'])
    assert.ok(stats[name] > stats.jump, `${name} must clear a jumping player`)
  assert.ok(stats.deviation < 0.035, 'Gantry must match both ramps and landing')
  assert.ok(stats.maxError < 0.005, 'Deck and shaft edges must track the ride')
} finally {
  await browser.close()
}
