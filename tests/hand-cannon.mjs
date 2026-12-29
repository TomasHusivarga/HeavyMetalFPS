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
 import { newGame, neutral, step } from './rules'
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
  const result={hip:trial(false),ads:trial(true)}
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
  const report = await page.evaluate((bytes) => window.rehearse(bytes), {
    gun: read('roadie/jawbreaker.glb'),
    roadie: read('roadie/Roadie.glb'),
    material: read('concepts/house-lights/material.png'),
  })
  const { hip, ads } = report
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
