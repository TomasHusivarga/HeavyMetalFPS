import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { build } from 'esbuild'
import { backgroundPage, openGame } from './background-page.mjs'

const { outputFiles } = await build({
  stdin: {
    resolveDir: resolve('scripts/model-review'),
    contents: `
 import { Engine, Scene, FreeCamera, Vector3, StandardMaterial, Color3 } from '@babylonjs/core'
 import { ironworks } from './survival/castings'
 window.probe=async()=>{
  const engine=new Engine(document.querySelector('canvas'),false,{preserveDrawingBuffer:true})
  const scene=new Scene(engine)
  scene.useRightHandedSystem=true
  const camera=new FreeCamera('view',new Vector3(0,0,6),scene)
  camera.minZ=.01
  const shell=new StandardMaterial('paint',scene)
  shell.disableLighting=true
  shell.emissiveColor=Color3.Red()
  const interior=shell.clone('core')
  interior.emissiveColor=Color3.Green()
  const workshop=ironworks(scene)
  workshop.box(shell,0,0,0,2,2,2)
  workshop.box(interior,0,0,0,1.5,1.5,1.5)
  workshop.pipe(shell,[4,-1,0],[4,1,0],1,1,'#ffffff',12)
  workshop.box(interior,4,0,0,1.4,1.4,1.4)
  workshop.finish('case')
  scene.render()
  await scene.whenReadyAsync()
  const probes=[]
  for(const x of [0,4])for(const offset of [[0,0,5],[0,0,-5],[0,5,.05],[0,-5,.05],[0,4,4]]){
   const center=new Vector3(x,0,0)
   camera.position.copyFrom(center.add(Vector3.FromArray(offset)))
   camera.setTarget(center)
   scene.render()
   const pixels=await engine.readPixels(64,64,1,1)
   probes.push([x,offset,...pixels])
  }
  engine.dispose()
  return probes
 }`,
  },
  bundle: true,
  write: false,
  minify: true,
})
const { browser, page } = await backgroundPage({ viewport: { width: 128, height: 128 } })
try {
  await openGame(
    page,
    'data:text/html,<style>body{margin:0}</style><canvas width="128" height="128"></canvas>',
  )
  await page.addScriptTag({ content: outputFiles[0].text })
  const samples = await page.evaluate(() => window.probe())
  console.log(samples)
  for (const [x, offset, r, g] of samples)
    assert.ok(
      r > 180 && g < 30,
      `${x ? 'Drum' : 'Case'} must hide the inner core when seen from ${offset}`,
    )
} finally {
  await browser.close()
}
