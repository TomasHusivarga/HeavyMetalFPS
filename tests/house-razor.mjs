import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'esbuild'
import { backgroundPage, openGame } from './background-page.mjs'

const dir = 'outputs/qa/roadie/fight'
mkdirSync(dir, { recursive: true })
const bundle = await build({
  stdin: {
    resolveDir: resolve('scripts/model-review/house'),
    contents: `
import {Engine,Scene,FreeCamera,Vector3 as V,Color4,MeshBuilder} from '@babylonjs/core'
import {spawn} from './razors'
import {elevation} from './map'
import {traceRazor} from './razor-action'
import {sunlight} from './lighting'
import {workshop} from './steel'
import {newGame,neutral,step} from './rules'
window.actor=async data=>{
 const engine=new Engine(document.querySelector('canvas'),true)
 const scene=new Scene(engine)
 scene.useRightHandedSystem=true
 scene.clearColor=new Color4(.09,.092,.102,1)
 const camera=new FreeCamera('eyes',new V(0,1.77,27),scene)
 camera.minZ=.02
 camera.fov=.86
 sunlight(scene)
 const {box,mat}=workshop(scene)
 box(mat('floor','#525054'),0,-.05,22,18,.1,18)
 const ramp=box(mat('ramp','#434044'),13,1,8,6,.1,6.35)
 ramp.rotation.x=Math.atan(.35)
 const marks=mat('joint','#1c1919')
 for(let z=14;z<33;z++)box(marks,0,.001,z,18,.002,.013)
 const cast=await spawn(scene,Uint8Array.from(atob(data),c=>c.charCodeAt(0)))
 let g,frames
 const events=[]
 function reset(){g=newGame('jaw');frames=0;events.length=0;for(let i=1;i<g.foes.length;i++)g.foes[i].live=false}
 reset()
 const stats={}
 const misses=[]
 const view=(name,a,delay,fire='')=>{
   const f=g.foes[0]
   if(name.startsWith('slope')){
    f.hp=0;f.x=13;f.z=8;f.angle=name==='slopeUp'?Math.PI:0;f.knock=Math.PI
   }
   for(let i=0;i<delay;i++){
    if(fire&&i===0)g.pitch=Math.atan2((fire==='chest'?1.28:1.88)-g.y,g.player.z-f.z)
    for(let j=0;j<2;j++)step(g,{...neutral,fire:!!fire&&!i&&!j},1/120,e=>events.push(e))
    cast(g,1/60)
    frames++
   }
   const y=elevation(f)+(f.fall>.6?.7:1.21)
   camera.position.set(f.x+3.46*Math.sin(a),1.85+elevation(f),f.z+3.46*Math.cos(a))
   camera.setTarget(new V(f.x,y,f.z))
   scene.render()
   let min=10,max=-10,reach=10
   const skull=new V()
   let total=0
   for(const m of scene.meshes){
     if(!m.skeleton||!m.isEnabled()||!m.isVisible)continue
     const positions=m.getPositionData(true)
     const indices=m.getVerticesData('matricesIndices')
     for(let i=0;i<positions.length;i+=3){
      const point=V.TransformCoordinates(V.FromArray(positions,i),m.getWorldMatrix())
      const h=point.y-elevation(point)
      min=Math.min(min,h)
      max=Math.max(max,h)
      if(indices&&m.skeleton.bones[indices[4*i/3]].name==='Skull'){
        skull.addInPlace(point)
        total++
      }
      if(h>.78&&indices&&m.skeleton.bones[indices[4*i/3]].name.startsWith('Blade')){
        reach=Math.min(reach,Math.hypot(point.x-g.player.x,point.z-g.player.z))
      }
     }
   }
   if(f.hp>0 && !f.stun){
    if(!total)throw Error('Missing skull')
    skull.scaleInPlace(1/total)
    for(const angle of [0,1.08,-1.08]){
      const x=skull.x+2.35*Math.sin(angle),z=skull.z+2.35*Math.cos(angle)
      const sight={...g,player:{x,z}}
      const hit=traceRazor(sight,f,-Math.sin(angle),-Math.cos(angle),(skull.y+.053-g.y)/2.35,28,false)
      if(!hit?.headshot)misses.push([name,angle,skull.x-f.x,skull.y,skull.z-f.z])
    }
   }
   const tidy=n=>Math.round(n*100)/100
   stats[name]=[frames,tidy(f.charge),tidy(f.recovery),tidy(min),tidy(max),tidy(reach)]
   return stats[name]
 }
 cast(g,0)
 view('init',0,0)
 await scene.whenReadyAsync()
 window.pose=view
 window.reset=reset
 window.stats=()=>[stats,events,misses]
}
`,
  },
  bundle: true,
  minify: true,
  write: false,
})
const { browser, page } = await backgroundPage({ viewport: { width: 520, height: 408 } })
try {
  page.on('pageerror', (e) => console.error(e.message.slice(0, 220)))
  await openGame(
    page,
    'data:text/html,<style>body{margin:0}canvas{width:100vw;height:100vh}</style><canvas></canvas>',
  )
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  await page.evaluate(
    (data) => window.actor(data),
    readFileSync('outputs/pit-razor-hd/Pit-Razor-combat.glb', 'base64'),
  )
  const view = async (...args) => {
    await page.evaluate((params) => window.pose(...params), args)
    await page.screenshot({ path: `${dir}/${args[0]}.jpg`, quality: 94 })
  }
  for (const args of [
    ['walk', 0, 30],
    ['run', 0.11, 37],
    ['plant', 0, 17],
    ['draw', 0, 19],
    ['blade', 1.33, 0],
    ['rush', 0.06, 11],
    ['hit', 0, 7],
    ['contact', 1.35, 0],
    ['cut', 0, 9],
    ['settle', 0.35, 12],
    ['return', 0, 20],
    ['other', 0, 26],
    ['second', 1.19, 11],
    ['recover', 0.45, 10],
  ])
    await view(...args)
  const [motions, history] = await page.evaluate(() => window.stats())
  console.log('Cleaver distances', motions.hit[5], motions.recover[5], history)
  await page.evaluate(() => window.reset())
  for (const args of [
    ['before', 0.61, 65],
    ['wound', 0.61, 5, 'chest'],
    ['flinch', 0, 25],
    ['snap', 0.61, 5, 'head'],
    ['thrown', 1.27, 10],
    ['drop', 1.27, 11],
    ['dead', 1.27, 22],
    ['rest', 0, 12],
  ])
    await view(...args)
  const [deaths, hits] = await page.evaluate(() => window.stats())
  console.log('Contact range', deaths.rest.slice(3, 5), hits)
  for (const frame of ['hit', 'recover']) {
    const [, charge, recovery, , , reach] = motions[frame]
    assert.ok(
      !charge && recovery > 0.81 && reach < 0.54,
      'The cleaver must reach the player on the damage frame',
    )
  }
  for (const frame of ['snap', 'thrown', 'drop', 'dead', 'rest'])
    assert.ok(deaths[frame][3] > -0.035, `Clipped through the deck during ${frame}`)
  assert.ok(deaths.rest[4] < 0.93, 'The Razor must settle onto the deck')
  for (const frame of ['slopeUp', 'slopeDown']) {
    await page.evaluate(() => window.reset())
    await view(frame, 1.42, 46)
    const [results] = await page.evaluate(() => window.stats())
    console.log(frame, results[frame])
    const relative = results[frame][3]
    assert.ok(relative > -0.042 && relative < 0.06, `Corpse must lie on the ramp during ${frame}`)
  }
  const [, , missed] = await page.evaluate(() => window.stats())
  assert.deepEqual(missed, [], 'Shots through the animated brow should connect')
  assert.equal(history.filter((e) => e === 'hurt').length, 2)
  assert.ok(hits.includes('blood') && hits.includes('gib') && hits.includes('fall'))
} finally {
  await browser.close()
}
