import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'esbuild'
import { backgroundPage, openGame } from './background-page.mjs'

const test = await build({
  stdin: {
    resolveDir: resolve('scripts/model-review/house'),
    contents: `
import {Engine, Scene, FreeCamera, Vector3 as V} from '@babylonjs/core'
import '@babylonjs/loaders/glTF/2.0/index.js'
import '@babylonjs/loaders/glTF/glTFFileLoader.js'
import {roadie} from './roadie'
import {suit,travel} from './roadie-motion'
import {newGame,neutral} from './rules'
import {elevation,liftDrop} from './map'

window.rehearse=async (data)=>{
  const scene=new Scene(new Engine(document.querySelector('canvas'),true))
  scene.useRightHandedSystem=true
  new FreeCamera('eyes', new V(0,suit.eye,27),scene)
  const body=await roadie(scene,data)
  const rig=scene.skeletons[0]
  const shoe=scene.meshes.find(m=>m.name.startsWith('Sabatons'))
  const positions=shoe.getVerticesData('position')
  const feet=['R','L'].map((side,i)=>{
    const bone=rig.bones.find(b=>b.name==='Foot'+side).getTransformNode()
    const bind=bone.computeWorldMatrix(true).clone().invert()
    const sole=[]
    for(let n=0;n<positions.length;n+=3){
      const p=V.FromArray(positions,n)
      if(Math.abs(p.y)<.003 && p.x*(i?1:-1)>0){
        sole.push(V.TransformCoordinates(p,bind))
      }
    }
    if(!sole.length)throw Error('Missing boot sole')
    return (g)=>{
      const m=bone.computeWorldMatrix(true)
      const floor=sole.map(p=>V.TransformCoordinates(p,m)).map(p=>p.y+liftDrop(g.exit)-elevation(p))
      return {min:Math.min(...floor),max:Math.max(...floor),ankle:bone.getAbsolutePosition().clone()}
    }
  })
  const g=newGame('jaw')
  const dt=1/120
  const tick=()=>{body.pose(g,dt,false,g.yaw);return feet.map(f=>f(g))}
  body.pose(g,dt,true,0)
  const visible=()=>scene.meshes.filter(m=>m.skeleton&&m.getTotalVertices()&&m.isVisible)
  const full=visible().length
  const report={full,hood:visible().some(m=>m.name.startsWith('Welding hood'))}
  const hand=rig.bones.find(b=>b.name==='Grip').getTransformNode()
  const before=hand.computeWorldMatrix(true).getTranslation().y
  body.pose(g,dt,true,0,2.1)
  report.raise=hand.computeWorldMatrix(true).getTranslation().y-before
  const stand=(x,z,yaw=0,exit=0,low=0)=>{
    g.player={x,z};g.yaw=yaw;g.exit=exit;g.motion.low=low;g.time=0
    const shoes=tick()
    return Math.max(...shoes.flatMap(f=>[Math.abs(f.min),Math.abs(f.max)]))
  }
  report.idle=stand(0,27)
  report.crouch=stand(0,27,1.3,0,1)
  report.up=stand(13,8)
  report.across=stand(13,8,Math.PI/2)
  report.down=stand(13,-6)
  report.lift=Math.max(...[1,1.5,2.1,2.5].map(t=>stand(0,-16,1,t)))
  report.first=visible().length
  report.mask=visible().some(m=>m.name.startsWith('Welding hood'))
  report.freeHand=visible().some(m=>m.name.startsWith('FistL'))
  g.reload=1
  tick()
  report.loadingHands=visible().filter(m=>m.name.startsWith('FistL')).length
  stand(0,27)
  g.reload=0
  g.time=1
  const planted=tick().map(({ankle})=>ankle)
  g.yaw=.19
  const slip=()=>tick().map(({ankle},i)=>V.Distance(ankle,planted[i]))
  report.turn=Math.max(...slip())
  g.yaw=1.2
  for(let i=0;i<80;i++){g.time+=dt;tick()}
  report.follow=Math.min(...slip())
  for(const [name,input] of [['forward',{forward:1}],['strafe',{side:1}],['sprint',{forward:1,sprint:true}],['reverse',{forward:-1}],['incline',{forward:1}],['descent',{forward:1}]]){
    Object.assign(g,newGame('jaw'))
    g.player=name==='incline'?{x:13,z:11.4}:name==='descent'?{x:13,z:-2.6}:{x:-3,z:17}
    const plants=[null,null]
    let drift=0,contacts=0,penetration=0,hover=0
    for(let i=0;i<139;i++){
      g.time+=dt
      travel(g,{...neutral,...input},dt,()=>{})
      tick().forEach((foot,index)=>{
        const phase=(g.motion.stride*.5+.5*index)%1
        penetration=Math.max(penetration,-foot.min)
        if(i>46 && phase>.055&&phase<.26){
          if(!plants[index]){plants[index]=foot.ankle;contacts++}
          drift=Math.max(drift,V.Distance(foot.ankle,plants[index]))
          hover=Math.max(hover,foot.min)
        }else plants[index]=null
      })
    }
    for(let i=0;i<32;i++){
      g.time+=dt
      travel(g,neutral,dt,()=>{})
      tick()
    }
    const stop=Math.max(...tick().map(f=>Math.abs(f.min)))
    report[name]={drift,contacts,penetration,hover,stop}
  }
  scene.getEngine().dispose()
  return report
}
`,
  },
  bundle: true,
  format: 'iife',
  minify: true,
  write: false,
})
const { browser, page } = await backgroundPage({ viewport: { width: 720, height: 405 } })
try {
  await openGame(page, 'data:text/html,<canvas></canvas>')
  await page.addScriptTag({ content: test.outputFiles[0].text })
  const stats = await page.evaluate(
    (glb) => window.rehearse(glb),
    readFileSync('outputs/roadie/Roadie.glb', 'base64'),
  )
  console.log(stats)
  assert.ok(stats.turn < 0.01, 'Turning slightly must not drag either boot')
  assert.ok(stats.follow > 0.23, 'The boots must step into the new facing on a large turn')
  assert.ok(stats.freeHand && !stats.loadingHands, 'Do not show a second left arm during reload')
  assert.ok(stats.raise > 0.49, 'Standby must lift the cannon in the full rig')
  assert.ok(stats.hood && !stats.mask && stats.full > stats.first && stats.first >= 5)
  for (const name of ['idle', 'crouch', 'up', 'down', 'across', 'lift'])
    assert.ok(stats[name] < 0.022, `Boots must follow the surface at ${name}`)
  for (const name of ['forward', 'strafe', 'sprint', 'reverse', 'incline', 'descent']) {
    const step = stats[name]
    assert.ok(step.contacts >= 2 && step.stop < 0.025, `No supporting foot after ${name}`)
    assert.ok(step.drift < 0.04, `Boot slipped while planted during ${name}`)
    assert.ok(step.penetration < 0.027 && step.hover < 0.045, `Boot lost contact during ${name}`)
  }
} finally {
  await browser.close()
}
