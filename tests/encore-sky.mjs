import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'esbuild'
import { backgroundPage, openGame } from './background-page.mjs'

const source = readFileSync('outputs/concepts/house-lights/rebuild-01/ash-sky.png').toString(
  'base64',
)
const { outputFiles } = await build({
  stdin: {
    resolveDir: resolve('scripts/model-review'),
    contents: `
import { Engine, FreeCamera, Scene, Vector3 } from '@babylonjs/core'
import { skydome } from './survival/skydome'
window.clouds=async (source)=>{
  const engine=new Engine(document.querySelector('canvas'),false,{preserveDrawingBuffer:true})
  const scene=new Scene(engine)
  scene.useRightHandedSystem=true
  scene.fogColor.set(.47,.22,.18)
  const camera=new FreeCamera('view',Vector3.Zero(),scene)
  camera.fov=1
  const sky=skydome(scene,source)
  sky.tint.set(1,.9,.79)
  scene.render()
  await scene.whenReadyAsync()
  const records=[]
  for(const time of [0,208,486]){
    const yaw=-.42-time*.00038*Math.PI*2
    camera.setTarget(new Vector3(Math.cos(yaw),.66,-Math.sin(yaw)))
    sky.drift(time)
    scene.render()
    const width=engine.getRenderWidth()
    const height=engine.getRenderHeight()
    const px=await engine.readPixels(0,0,width,height)
    const edges=[]
    for(let x=2;x<width-1;x++){
      let total=0
      for(let y=35;y<height-35;y++){
        const i=(y*width+x)*4
        for(let c=0;c<3;c++)total+=Math.abs(px[i+c+4]-px[i+c-8])
      }
      edges.push(total/((height-70)*3))
    }
    const mid=width/2-2
    const peak=Math.max(...edges.slice(mid-4,mid+4))
    const local=edges.slice(mid-52,mid-6).concat(edges.slice(mid+6,mid+52))
    const baseline=local.reduce((a,b)=>a+b)/local.length
    records.push({time,peak,baseline,max:Math.max(...edges),x:edges.indexOf(Math.max(...edges))+2})
  }
  engine.dispose()
  return records
}`,
  },
  bundle: true,
  write: false,
  minify: true,
})
const { browser, page } = await backgroundPage({ viewport: { width: 720, height: 384 } })
try {
  await openGame(
    page,
    'data:text/html,<style>body{margin:0}</style><canvas width="720" height="384"></canvas>',
  )
  await page.addScriptTag({ content: outputFiles[0].text })
  const records = await page.evaluate((data) => window.clouds(data), source)
  console.table(records)
  for (const { time, peak, baseline } of records) {
    assert.ok(baseline > 0.15, `Missing cloud detail at ${time}s`)
    assert.ok(peak < baseline * 2.5 + 0.45, `Moving sky exposes a vertical seam at ${time}s`)
  }
} finally {
  await browser.close()
}
