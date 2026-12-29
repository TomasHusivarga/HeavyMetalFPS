import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'

const {validateBytes} = createRequire(resolve('scripts/model-review/package.json'))('gltf-validator')
const roster=['snare','jaw-heavy','kiln','reliquary','razorwire','press']

function meanColor(data,doc,offset,attribute) {
 const a=doc.accessors[attribute],buffer=doc.bufferViews[a.bufferView]
 const [stride,read,range]=({5121:[1,'readUInt8',255],5123:[2,'readUInt16LE',65535],5126:[4,'readFloatLE',1]})[a.componentType]
 const start=offset+(buffer.byteOffset??0)+(a.byteOffset??0)
 const step=buffer.byteStride??Number(a.type.at(-1))*stride
 const mean=[0,0,0]
 for(let j=0;j<a.count;j++){
   for(let c=0;c<3;c++)mean[c]+=data[read](start+step*j+c*stride)/(range*a.count)
 }
 return mean
}

async function check(id) {
 const dir='outputs/arsenal/'+id+'/'
 const bytes=readFileSync(dir+'stage.glb')
 const size=bytes.readUInt32LE(12)
 const doc=JSON.parse(bytes.subarray(20,20+size))
 const result=await validateBytes(new Uint8Array(bytes),{maxIssues:0})
 assert.equal(result.issues.numErrors,0,JSON.stringify(result.issues.messages.filter(item=>item.severity===0).slice(0,2)))
 assert.ok([...doc.buffers,...doc.images].every(b=>!b.uri))
 if(id==='kiln'){
  const rounds=doc.nodes.filter(n=>n.name.startsWith('Salvo'))
  assert.equal(rounds.length,3)
  for(const node of rounds){
   const mat=doc.materials[doc.meshes[node.mesh].primitives[0].material]
   assert.ok(mat.emissiveTexture,'Kilnback lost its slag texture')
  }
 }
 for (const mat of doc.materials){
   if(mat.name==='Stage ember'||mat.emissiveTexture)continue
   assert.ok(mat.normalTexture && mat.pbrMetallicRoughness.metallicRoughnessTexture && mat.pbrMetallicRoughness.baseColorTexture,mat.name)
 }
 const colors=[],bright=[]
 for (const mesh of doc.meshes)for(const {attributes:a,material} of mesh.primitives){
  assert.ok(Number.isInteger(a.COLOR_0),mesh.name)
  if(doc.materials[material].name==='Stage ember'||doc.materials[material].emissiveTexture)continue
  assert.ok(Number.isInteger(a.TANGENT))
  const mean=meanColor(bytes,doc,28+size,a.COLOR_0)
  if(Math.min(...mean)>.61)bright.push(mesh.name)
  colors.push(mean)
 }
 assert.ok(bright.length<colors.length*.18,'Lost material pigmentation in '+id+': '+bright.slice(0,7).join(', '))
 if(id==='snare'){
  const chest=doc.meshes.find(m=>m.name.startsWith('Rib cage')&&!m.name.includes('/'))
  const meat=chest.primitives.find(p=>doc.materials[p.material].name==='Stage sinew')
  const [red,green]=meanColor(bytes,doc,28+size,meat.attributes.COLOR_0)
  assert.ok(red>1.8*green,'Sinew lost its red tint')
 }
 console.log(id,doc.meshes.length,colors.length,'lit surfaces',bytes.length)
}
const selected=process.argv.slice(2)
for (const name of selected.length?selected:roster){
 assert.ok(roster.includes(name))
 await check(name)
}
