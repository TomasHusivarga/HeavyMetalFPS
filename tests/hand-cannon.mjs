import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'esbuild'
import { backgroundPage, openGame } from './background-page.mjs'

const source = await build({
  stdin: {
    resolveDir: resolve('scripts/model-review/house'),
    contents: `
 import { Engine, Scene, FreeCamera, Vector3 as V, Viewport } from '@babylonjs/core'
 import '@babylonjs/loaders/glTF/2.0/index.js'
 import '@babylonjs/loaders/glTF/glTFFileLoader.js'
 import { newGame, neutral, step, jawReload } from './rules'
 import { createRun } from '../survival/run'
 import { roadie } from './roadie'
 import { jawbreaker, recoil } from './jawbreaker'
 import { armory } from './armory'
 window.rehearse=async (data)=>{
  const engine=new Engine(document.querySelector('canvas'),true)
  const scene=new Scene(engine)
  scene.useRightHandedSystem=true
  const camera=new FreeCamera('eyes',V.Zero(),scene)
  camera.minZ=.025
  const body=await roadie(scene,data.roadie)
  const gun=await jawbreaker(scene,camera,data.gun,await armory(scene,data.material),body.right,body.left)
  const surfaces=Object.fromEntries(scene.meshes.filter(m=>m.material?.name.startsWith('Jaw ')).map(m=>[m.name,m.material.name.split(' ').at(-1)]))
  const spark=scene.getMeshByName('blast')
  const pivot=scene.getTransformNodeByName('Grasp')
  const wrist=scene.getTransformNodeByName('Wrist R')
  const project=(node,v=V.Zero())=>V.Project(v,node.computeWorldMatrix(true),camera.getTransformationMatrix(),new Viewport(0,0,1,1))
  function trial(aim) {
    const g=newGame('jaw')
    g.foes=[]
    g.aim=+aim
    camera.fov=1.12-.23*g.aim
    camera.getProjectionMatrix(true)
    const frames=[]
    const events=[]
    const snapshot=()=>{
      gun(g)
      camera.getViewMatrix(true)
      const muzzle=project(spark), grip=project(pivot), armor=project(wrist)
      const face=scene.getMeshByName('Frame_fire')
      const points=face.getVerticesData('position')
      let left=Infinity, right=-Infinity
      for(let j=0;j<points.length;j+=3){
        const {x}=project(face,V.FromArray(points,j))
        left=Math.min(x,left)
        right=Math.max(x,right)
      }
      return {barrel:muzzle.y, x:muzzle.x, grip:grip.y, armor:armor.y, width:right-left, pitch:recoil(g), flash:spark.isEnabled()}
    }
    frames.push(snapshot())
    for(let i=0;i<54;i++){
      step(g,{...neutral,aim,fire:true},1/120,e=>events.push([i,e]))
      frames.push(snapshot())
    }
    return {frames,events,angle:g.pitch}
  }
  function cylinder(shotCount,reserve,quick) {
    const g=newGame('jaw',quick?createRun():undefined)
    if(quick) {
      g.run.rank.loader=3
      g.run.relics.add('feed')
      g.run.spawnTimer=45
      g.run.pack=99
    } else g.foes=[]
    g.reserve=reserve
    const loader=scene.getTransformNodeByName('Loader')
    const rounds=Array.from({length:6},(_,i)=>scene.getTransformNodeByName('Round'+i))
    const seats=rounds.map(r=>r.position.clone())
    const root=pivot.parent.parent
    const cues=[]
    function tick(input={}) {
      const events=[]
      step(g,{...neutral,...input},1/120,e=>events.push(e))
      cues.push(...events)
      gun(g)
      return events
    }
    function count() { return rounds.filter(r=>r.isEnabled()).length }
    gun(g)
    const rest=root.rotation.x
    for(let i=0;i<shotCount;i++){
      tick({fire:true})
      for(let f=0;f<51;f++) tick()
    }
    const report={shots:g.shots}
    for(let i=0;i<200;i++){
      const loaded=tick({reload:i===0}).includes('load')
      const age=jawReload-g.reload
      if(age>.51&&age<.56){
        const flying=rounds.filter((r,i)=>r.isEnabled()&&r.position.z-seats[i].z>.03)
        report.ejected=flying.length
        report.strikes=flying.filter(r=>r.getChildMeshes().some(m=>{
          if(!m.isEnabled()||!m.isVisible)return false
          const v=m.getVerticesData('position')
          let edge=0,center=0
          for(let j=0;j<v.length;j+=3){
            const radius=Math.hypot(v[j],v[j+1])
            if(radius<.0001)center=Math.max(center,v[j+2])
            if(radius>.002&&radius<.005)edge=Math.max(edge,v[j+2])
          }
          return center>.003&&edge-center>.0005
        })).length
        report.length=Math.min(...flying.map(r=>{
          const meshes=r.getChildMeshes().filter(m=>m.isEnabled()&&m.isVisible)
          const boxes=meshes.map(m=>m.getBoundingInfo().boundingBox)
          return Math.max(...boxes.map(b=>b.maximum.z))-Math.min(...boxes.map(b=>b.minimum.z))
        }))
      }
      if(age>.88&&age<.92) {
        report.retained=count()
        report.loader=loader.getChildMeshes().filter(m=>m.isEnabled()&&m.isVisible&&m.material?.name==='Jaw brass')
          .reduce((n,m)=>n+(m.name==='Loader_brass'?6:1),0)
      }
      if(loaded) {
        report.seatOffset=Math.hypot(loader.position.x,loader.position.y,loader.position.z-seats[0].z-.004)
        report.onLoad=count()
      }
      if(!g.reload)break
    }
    report.ammo=[g.loaded,g.reserve]
    report.reloadCues=cues.filter(e=>e==='eject'||e==='load')
    report.rounds=count()
    const live=rounds.map((r,i)=>r.isEnabled()?(i+6-g.shots%6)%6:-1).filter(slot=>slot>=0)
    report.live=live.sort()
    if(!g.reserve) {
      for(let f=0;f<320&&g.loaded;f++)tick({fire:true})
      for(let f=0;f<60;f++)tick()
      report.spent=count()
      tick({fire:true})
      for(let f=0;f<40;f++)tick()
      report.dry=Math.abs(root.rotation.x-rest)
    }
    return report
  }
  function finishTest(){
    const g=newGame('jaw',createRun())
    const face=scene.getMeshByName('Frame_fire')
    const drum=scene.getMeshByName('Drum_chrome')
    const sample=(id)=>{
      gun(g,false,id)
      const inlay=scene.getMeshByName('District inlay')
      return {
        face:face.material.emissiveColor.asArray(),
        drum:drum.material.diffuseColor.asArray(),
        color:inlay?.isEnabled()?Array.from(inlay.getVerticesData('color')):[],
      }
    }
    const stock=sample('stock')
    const start=sample('access')
    const live=[]
    for (const zone of [2,3,1,4]) {
      g.run.circuits.add(zone)
      live.push(sample('access').color)
    }
    step(g,{...neutral,fire:true},1/120,()=>{})
    const fired=sample('access')
    for(let i=0;i<55;i++)step(g,neutral,1/120,()=>{})
    const ready=sample('access')
    g.run.circuits.clear()
    const fresh=sample('access')
    const restored=sample('stock')
    return {stock,start,live,fired,ready,fresh,restored}
  }
  const result={hip:trial(false),ads:trial(true),partial:cylinder(6,2),top:cylinder(4,2),fast:cylinder(3,24,true),full:cylinder(6,24),paint:finishTest(),surfaces}
  engine.dispose()
  return result
 }`,
  },
  bundle: true,
  format: 'iife',
  write: false,
  minify: true,
})
const { browser, page } = await backgroundPage({ viewport: { width: 1280, height: 720 } })
try {
  await openGame(page, 'data:text/html,<canvas style="width:1280px;height:720px"></canvas>')
  await page.addScriptTag({ content: source.outputFiles[0].text })
  const read = (p) => readFileSync('outputs/' + p, 'base64')
  const gun = readFileSync('outputs/roadie/jawbreaker.glb')
  const report = await page.evaluate((bytes) => window.rehearse(bytes), {
    gun: gun.toString('base64'),
    roadie: read('roadie/Roadie.glb'),
    material: read('concepts/house-lights/material.png'),
  })
  const gltf = JSON.parse(gun.subarray(20, 20 + gun.readUInt32LE(12)))
  for (const { name, mesh } of gltf.nodes) {
    if (mesh === undefined) continue
    for (const { material } of gltf.meshes[mesh].primitives) {
      assert.equal(report.surfaces[name], gltf.materials[material].name, name + ' lost its finish')
    }
  }
  for (const [k, shots, ammo, retained] of [
    ['partial', 6, [2, 0], 0],
    ['top', 4, [4, 0], 2],
    ['fast', 3, [6, 24], 3],
    ['full', 6, [6, 18], 0],
  ]) {
    const action = report[k]
    console.log(k, action)
    assert.equal(action.shots, shots)
    assert.deepEqual(action.ammo, ammo)
    assert.equal(action.rounds, ammo[0], k + ' chamber count at rest')
    assert.deepEqual(
      action.live,
      Array.from({ length: ammo[0] }, (_, i) => i),
    )
    assert.equal(action.retained, retained, k + ' live rounds stay seated')
    assert.equal(action.loader, ammo[0] - retained, k + ' incoming brass')
    assert.equal(action.ejected, shots)
    assert.deepEqual(action.reloadCues, ['eject', 'load'])
    assert.equal(action.strikes, shots, k + ' spent primer strikes')
    assert.ok(action.length > 0.03 && action.length < 0.04, k + ' eject complete cases')
    assert.ok(action.seatOffset < 0.003, k + ' loader seated on the load cue')
    assert.equal(action.onLoad, ammo[0])
    if (!ammo[1]) {
      assert.equal(action.spent, ammo[0])
      assert.ok(action.dry < 0.001, 'Dry fire should not replay recoil')
    }
  }
  const { hip, ads } = report
  const { stock, start, live, fired, ready, fresh, restored } = report.paint
  assert.notDeepEqual(stock.drum, start.drum)
  let prev = start.color
  for (const color of live) {
    assert.ok(color.length > 0 && color.length === prev.length)
    const changed = color.filter((v, i) => v !== prev[i])
    assert.ok(changed.length > 0 && changed.every((v) => v >= 0))
    prev = color
  }
  assert.notDeepEqual(fired.face, start.face)
  assert.deepEqual(ready.face, start.face)
  assert.deepEqual(fresh, start)
  assert.deepEqual(restored, stock)
  for (const result of [hip, ads]) {
    const frames = result.frames
    console.log(
      result === hip ? 'hip' : 'aim',
      JSON.stringify(
        [0, 1, 3, 6, 9, 16, 24, 34, 41, 51].map((i) => [
          i,
          ...['barrel', 'x', 'grip', 'armor', 'width', 'pitch'].map(
            (k) => +frames[i][k].toFixed(3),
          ),
        ]),
      ),
    )
    assert.deepEqual(
      result.events.filter((e) => e[1] === 'shot').map((e) => e[0]),
      [0, 52],
    )
    assert.equal(result.angle, -0.121)
    assert.ok(frames[1].flash && !frames[12].flash)
    assert.ok(
      Math.abs(frames[51].barrel - frames[0].barrel) < 0.018,
      'recover before the next shot',
    )
  }
  const first = hip.frames[0],
    peak = hip.frames.slice(1, 18)
  assert.ok(first.barrel > 0.54 && first.barrel < 0.66, 'resting muzzle should sit below the sight')
  assert.ok(
    first.barrel - Math.min(...peak.map((p) => p.barrel)) > 0.32,
    'lost the original rising arc',
  )
  assert.ok(
    Math.max(...peak.map((p) => p.width)) / first.width > 1.19,
    'the receiver needs a visible backward stroke',
  )
  assert.ok(
    peak.every((p) => p.x > 0.5 && p.barrel > 0.07),
    'the muzzle leaves the frame or covers the target',
  )
  assert.ok(Math.abs(ads.frames[0].x - 0.5) < 0.004, 'horizontal sight alignment')
} finally {
  await browser.close()
}
