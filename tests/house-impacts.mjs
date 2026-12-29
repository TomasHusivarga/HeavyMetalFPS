import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { build } from 'esbuild'

const program = await build({
  stdin: {
    resolveDir: resolve('scripts/model-review/house'),
    contents: `
 import {NullEngine,Scene} from '@babylonjs/core'
 import {newGame} from './rules'
 import {impacts} from './impact'
 import {impactState} from '../../../tests/impact-state.mjs'
 import {createRun} from '../survival/run'
 import {terrain} from '../survival/land'
 const engine=new NullEngine()
 const scene=new Scene(engine)
 const g=newGame('jaw')
 const fx=impacts(scene)
 const target={x:0,z:-16}
 const active=name=>impactState(scene,name)
 const advance=(n,exit=0)=>{for(let i=0;i<n;i++)fx.update(1/60,exit)}
 const count=scene.meshes.length
 fx.emit(g,'slam',target,1.35)
 fx.update(0,0)
 const sparks=active('shard').length
 advance(30)
 const loose=active('shard').length
 fx.emit(g,'fall',target,0)
 fx.update(0,0)
 const initial=active('spatter')[0]?.width
 advance(60)
 const final=active('spatter')[0]?.width
 const y=active('spatter')[0]?.y
 advance(60,2.1)
 const drop=y-active('spatter')[0]?.y
 for(let j=0;j<20;j++)fx.emit(g,'gib',{x:0,z:16},1.6)
 fx.update(0,2.1)
 const peak=active('shard').length
 const growth=scene.meshes.length-count
 advance(87)
 const stale=active('shard').length
 fx.reset()
 const residue=active('spatter').length
 fx.emit(g,'blood',{x:0,z:13},1.2)
 fx.update(0,0)
 const flash=active('spatter').length
 advance(60)
 const secondary=active('spatter').length
 fx.reset()
 const leaks=active('shard').length+active('spatter').length
 const run=newGame('jaw',createRun())
 const east={x:51,z:6}
 fx.emit(run,'fall',east,terrain(east))
 fx.update(0,0)
 const eased=active('spatter')[0]
 const uphill=eased?.bank??0
 const height=eased?.y??0
 fx.reset()
 engine.dispose()
 export default {uphill,height,sparks,loose,initial,final,drop,peak,growth,stale,residue,flash,secondary,leaks}
 `,
  },
  format: 'cjs',
  platform: 'node',
  bundle: true,
  write: false,
  minify: true,
})
const scene = {}
new Function('module', 'exports', program.outputFiles[0].text)(scene, {})
const stats = scene.exports.default
console.log(stats)
assert.ok(
  Math.abs(stats.height - ((7 * 5) / 24 + 0.009)) < 0.001,
  'Blood must reach the eastern road',
)
assert.ok(
  Math.abs(Math.tan(stats.uphill) - 5 / 24) < 0.001,
  'Blood must lie against the cross slope',
)
assert.ok(stats.sparks > 0 && stats.loose === 0, 'A wall slam needs a brief spark burst')
assert.ok(stats.final > stats.initial, 'A pool spreads after the body hits')
assert.ok(Math.abs(stats.drop - 1.15) < 0.01, 'The lift must carry the stain')
assert.ok(
  stats.peak > 0 && stats.growth === 0 && stats.stale === 0,
  'Simultaneous kills must reuse the particle pool and settle',
)
assert.ok(!stats.residue && !stats.leaks, 'Reloading a level clears all impact effects')
assert.ok(stats.secondary > stats.flash, 'The spray lands after the shot')
