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
import {hall} from './hall'
import {newGame} from './rules'
import {atmosphere} from './lighting'
window.inspectHall=async ([sky,atlas])=>{
 const engine=new Engine(document.querySelector('canvas'),true)
 const scene=new Scene(engine)
 scene.useRightHandedSystem=true
 const camera=new FreeCamera('eyes',new V(0,1.64,27),scene)
 camera.minZ=.025
 camera.maxZ=270
 camera.fov=1.12
 const room=await hall(scene,sky,atlas)
 const air=atmosphere(scene,camera)
 const g=newGame()
 const draw=([x,y,z,tx,ty,tz,power=false,exit=0])=>{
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
 draw([0,1.64,27,0,1,0])
 await scene.whenReadyAsync()
 draw([0,1.64,27,0,1,0])
 const floor=(x,z)=>scene.pickWithRay(new Ray(new V(x,.12,z),new V(0,-1,0)),m=>m.isVisible&&m.isEnabled()&&!m.parent)?.pickedPoint?.y
 const crates=scene.meshes.filter(m=>m.parent?.name==='pickup')
 const bottom=Math.max(...scene.meshes.filter(m=>m.name==='pickup').map(root=>Math.abs(Math.min(...crates.filter(m=>m.parent===root).map(m=>m.getBoundingInfo().boundingBox.minimumWorld.y)))))
 const bridge=floor(0,30.1)
 const deck=floor(0,-16)
 const errors=[]
 for(const t of [0,.25,.5,.75,1]){
   draw([0,1.08-t*1.15,-16,0,1,-20,true,1.1+t])
   for(const x of [-3.5,0,3.5])for(const z of [-18.5,-16,-13.5])errors.push(Math.abs(floor(x,z)+t*1.15))
   errors.push(Math.abs(floor(0,-12.9)))
 }
 const lowered=floor(0,-16)
 return {bottom,bridge,deck,lowered,maxError:Math.max(...errors)}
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
    ['canyon', 'material'].map((n) =>
      readFileSync(`outputs/concepts/house-lights/${n}.png`, 'base64'),
    ),
  )
  console.log(stats)
  const views = {
    bridge: [0, 1.64, 27, 0, 2, 0],
    rear: [2, 1.08, 26, 0, 0.2, 30],
    join: [3.5, 1.64, 18, 4, 0, 22],
    gate: [0, 1.08, 9, 0, 1, 5],
    left: [-11, 1.64, 9, -12, 0.6, 6],
    right: [11, 1.64, 9, 12, 0.6, 6],
    back: [0, 1.64, 0, 0, 1, 6],
    breaker: [0, 1.64, -0.2, 0, 1.3, -3],
    rig: [-4, 1.64, -8, -12, 6, -9],
    cache: [14, 1.64, -14, 14, 0.6, -16],
    lift: [0, 1.64, -9, 0, 1, -18],
    bell: [0, 1.64, -17, 0, 4, -35, true],
    open: [0, 1.08, 8, 0, 0.1, 4, true],
    low: [0, -0.07, -16, 0, 0.3, -19, true, 2.4],
    west: [-14.9, 1.64, -17, -9, 1.6, -10, true],
    east: [15, 1.64, 0, 12, 3, -11, true],
  }
  for (const [name, pose] of Object.entries(views)) {
    await page.evaluate((p) => window.draw(p), pose)
    await page.screenshot({ path: resolve(dir, `${name}.jpg`), quality: 92 })
  }
  assert.ok(Math.abs(stats.bottom) < 0.005, 'Supply cases must touch the ground')
  assert.ok(Math.abs(stats.bridge) < 0.005, 'Bridge must support its rear railing')
  assert.ok(stats.deck - stats.lowered > 1, 'Lift must descend through its opening')
  assert.ok(stats.maxError < 0.005, 'Deck and shaft edges must track the ride')
} finally {
  await browser.close()
}
