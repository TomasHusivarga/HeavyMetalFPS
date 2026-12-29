import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
const { validateBytes }=createRequire(resolve('scripts/model-review/package.json'))('gltf-validator')
const roster=['snare','jaw-heavy','kiln','reliquary','razorwire','nailgun','press','double']
for (const name of roster) {
 const source=readFileSync(`outputs/arsenal/${name}/${name}.glb`)
 const result=await validateBytes(new Uint8Array(source),{maxIssues:25})
 const doc=JSON.parse(source.subarray(20,20+source.readUInt32LE(12)))
 const tris=doc.meshes.reduce((n,m)=>n+m.primitives.reduce((t,p)=>t+doc.accessors[p.indices??p.attributes.POSITION].count/3,0),0)
 console.log(name, source.length, tris, doc.meshes.length, result.issues.numErrors,'errors',result.issues.numWarnings,'warnings',result.issues.messages.filter(m=>m.severity<2).slice(0,1))
 assert.ok(tris>0 && doc.materials.length>0)
 assert.ok(!doc.cameras?.length)
 assert.ok([...doc.buffers,...(doc.images??[])].every(buffer=>!buffer.uri))
 assert.ok(doc.meshes.every(m=>m.primitives.every(p=>Number.isInteger(p.attributes.NORMAL))))
 if(result.issues.numErrors)process.exitCode=1
}
