import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'esbuild'
import { backgroundPage, openGame } from './background-page.mjs'

const bundle = await build({
  stdin: {
    resolveDir: resolve('scripts/model-review/house'),
    contents: `
import {mix} from './mix'
import {newGame} from './rules'
window.renderScene=async files=>{
 const sr=48000, ctx=new OfflineAudioContext(2,sr*13,sr)
 const audio=mix(files,ctx)
 const g=newGame('jaw')
 await audio.ready
 const cue=(time,action)=>ctx.suspend(time).then(()=>{
   action()
   audio.update(g)
   return ctx.resume()
 })
 const player=event=>audio.emit(g,event,g.player)
 const enemy=event=>audio.emit(g,event,g.foes[0])
 audio.start()
 audio.update(g)
 const cues=[
   cue(0.7,()=>{g.foes[0].awake=true;enemy('growl')}),
   cue(1.55,()=>{g.foes[0].z=23;enemy('windup')}),
   cue(1.85,()=>player('dash')),
   cue(1.98,()=>enemy('slash')),
   cue(2.06,()=>player('plant')),
   cue(2.15,()=>enemy('miss')),
   cue(2.43,()=>{player('shot');enemy('gib');g.foes[0].hp=0}),
   cue(2.88,()=>enemy('fall')),
   ...[3.46,3.74,4.02,4.3].map(t=>cue(t,()=>{g.motion.stride++;player('step')})),
   cue(4.7,()=>player('jump')),
   cue(5.24,()=>player('land')),
   cue(5.51,()=>{g.power=true;g.foes[1].awake=g.foes[2].awake=true;player('power')}),
   cue(6.88,()=>player('shot')),
   cue(7.46,()=>player('open')),
   cue(8.63,()=>player('load')),
   cue(8.97,()=>player('snap')),
   cue(9.15,()=>{g.exit=.01;player('lift')}),
   cue(11.31,()=>{g.exit=2.2}),
   cue(11.65,()=>{audio.mute();player('shot')}),
   cue(12.32,()=>{audio.reset();audio.mute();Object.assign(g,newGame('jaw'));audio.start()})
 ]
 const mixdown=await ctx.startRendering()
 await Promise.all(cues)
 const mono=new Float32Array(mixdown.length)
 let peak=0
 for(let c=0;c<2;c++)mixdown.getChannelData(c).forEach((value,i)=>{
   peak=Math.max(peak,Math.abs(value));mono[i]+=value/2
 })
 function rms(a,b){
   const data=mono.slice(Math.round(a*sr),Math.round(b*sr))
   return Math.sqrt(data.reduce((sum,v)=>sum+v*v,0)/data.length)
 }
 const pcm=Int16Array.from(mono,v=>Math.round(v*32767))
 const bytes=new Uint8Array(pcm.buffer)
 let data=''
 for(let i=0;i<bytes.length;i+=16384)data+=String.fromCharCode(...bytes.slice(i,i+16384))
 return {peak,calm:rms(.18,.67),fight:rms(1.21,1.52),breaker:rms(7.94,8.52),finish:rms(10.02,11.02),muted:rms(11.75,12.27),restart:rms(12.6,12.91),pcm:btoa(data)}
}
`,
  },
  bundle: true,
  minify: true,
  write: false,
})
const load = (path) => readFileSync(`outputs/${path}`, 'base64')
const files = { riff: load('roadie/sound/score.mp3'), boots: load('roadie/sound/boots.mp3') }
for (const name of ['iron', 'crash', 'scrape', 'shot', 'roar'])
  files[name] = load(`black-mass/motion/foley/source/${name}.wav`)
const { browser, page } = await backgroundPage()
try {
  await openGame(page, 'data:text/html,<title>Offline sound check</title>')
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  const { pcm, ...levels } = await page.evaluate((data) => window.renderScene(data), files)
  const samples = Buffer.from(pcm, 'base64')
  const header = Buffer.alloc(44)
  header.write('RIFF')
  header.writeUInt32LE(samples.length + 36, 4)
  header.write('WAVEfmt ', 8)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(1, 22)
  header.writeUInt32LE(48000, 24)
  header.writeUInt32LE(96000, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36)
  header.writeUInt32LE(samples.length, 40)
  mkdirSync('outputs/qa/roadie', { recursive: true })
  writeFileSync('outputs/qa/roadie/mix.wav', Buffer.concat([header, samples]))
  console.log(levels)
  assert.ok(levels.peak < 0.98 && levels.peak > 0.16)
  assert.ok(levels.fight > levels.calm * 1.6 && levels.breaker > levels.calm * 1.6)
  assert.ok(levels.finish > levels.calm)
  assert.equal(levels.muted, 0)
  assert.ok(levels.restart > 0.001 && levels.restart < levels.calm * 1.5)
} finally {
  await browser.close()
}
