import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'esbuild'
import { backgroundPage, openGame } from './background-page.mjs'

const contents = `
import {Engine, FreeCamera, Ray, Scene,Vector3 as V} from '@babylonjs/core'
import {horde} from './survival/actors'
import {salvage} from './survival/salvage'
import {threats} from './survival/threats'
import {bursts} from './survival/bursts'
import {alternatives,kinds} from './survival/roster'
import {festival} from './survival/environment'
import {createRun} from './survival/run'
import {stream, terrain} from './survival/land'
import {pursuit} from './survival/pursuit'
import {shoot,support} from './survival/weapons'
import {stepShrapnel} from './survival/shrapnel'
import {spawn} from './house/razors'
import {fight} from './survival/combat'
import {explode, hit} from './survival/damage'
import {impacts} from './house/impact'
import {newGame} from './house/rules'
import {atmosphere} from './house/lighting'
window.begin=async function(withRazor){
 const canvas=document.querySelector('canvas')
 const engine=new Engine(canvas,true,{audioEngine:false,preserveDrawingBuffer:true,stencil:true})
 const scene=new Scene(engine)
 scene.useRightHandedSystem=true
 const camera=new FreeCamera('eyes',new V(0,2.74,27),scene)
 camera.minZ=.025
 camera.maxZ=512
 camera.fov=1.12
 const images=await(await fetch('assets')).json()
 const env=await festival(scene,...images)
 const fx=impacts(scene)
 window.checkRigs=()=>{
   const g=newGame('jaw',createRun())
   const spots=scene.lights.filter(l=>l.name==='Stage')
   const read=p=>{
     Object.assign(g.player,{x:p.x,z:p.z})
     g.y=terrain(p)+2.74
     env(g)
     return spots.map(l=>[...l.position.asArray(),...l.direction.asArray(),...l.diffuse.asArray(),l.intensity])
   }
   const start=read({x:0,z:27})
   const hues=new Set()
   const count=scene.lights.length
   for(const a of g.run.amps){
     const down=read(a)
     for(const [x,y,z,dx,dy,dz,r,g,b,power] of down){
        const span=Math.hypot(x-a.x,z-a.z)
        if(span>9||span<6||Math.abs(y-terrain(a)-10.88)>.15)throw Error('Detached rig in zone '+a.zone)
        if(dy>=0||dx*a.x+dz*a.z<40||power<=0)throw Error('Missed equipment in zone '+a.zone)
        hues.add([r,g,b].join(','))
     }
     a.charge=.5
     const half=read(a)
     a.done=true
     a.charge=1
     const full=read(a)
     if(!full.every((l,i)=>l[9]>half[i][9]&&half[i][9]>down[i][9]))throw Error('No current from amp '+a.zone)
   }
   for(const stage of g.run.stages){
     const down=read(stage)
     stage.slot=0
     const active=read(stage)
     stage.slot=-1
     stage.claimed=true
     const dim=read(stage)
     for(const [i,l] of active.entries()) {
       const [x,y,z,dx,dy,dz]=l
       const toFloor=(terrain(stage)-y)/dy
       const contact={x:x+dx*toFloor,z:z+dz*toFloor}
       if(toFloor<5||toFloor>14||Math.hypot(contact.x-stage.x,contact.z-stage.z)>6.7)throw Error('Beam misses '+stage.name)
       if(!(l[9]>down[i][9] && down[i][9]>dim[i][9]))throw Error('Lighting ignores '+stage.name)
       const lens=new Ray(new V(x,y,z),new V(-dx,-dy,-dz),.2)
       if(!scene.meshes.some(m=>m.material?.name==='Lamp filament'&&m.intersects(lens).hit))throw Error('Detached lamp at '+stage.name)
     }
   }
   return {hues:hues.size, count:spots.length, extra:scene.lights.length-count,start,end:read({x:0,z:27})}
 }
 window.castIron=()=>{
   const mesh=scene.getMeshByName('Proscenium')
   const edges=new Set()
   const indices=mesh.getIndices()
   const n=mesh.getTotalVertices()
   for(let i=0;i<indices.length;i++) {
     const a=indices[i],b=indices[i%3===2?i-2:i+1]
     if(!edges.delete(b*n+a)) edges.add(a*n+b)
   }
   const section=(x,y)=>{
     const hit=side=>mesh.intersects(new Ray(new V(x,y,-25+side*25),new V(0,0,-side),50)).pickedPoint?.z
     return hit(1)-hit(-1)
   }
   return {openEdges:edges.size,triangles:mesh.getTotalIndices()/3,skull:section(0,24),socket:section(6,21.5),
     brow:section(6,23.5),fang:section(5,15),horn:section(15,21),clear:isNaN(section(0,10))}
 }
 const play=await horde(scene,Object.fromEntries(kinds.map(k=>[k,'/asset/'+k+'.glb'])))
 const cues=[salvage(scene),threats(scene),bursts(scene)]
 const razors=withRazor?await spawn(scene,new Uint8Array(await(await fetch("razor")).arrayBuffer()),1):null
 const air=atmosphere(scene,camera,true)
 window.at=async function(disableShadows,id,x,z,tx,tz,dy=2.74,height=2.74,time=4.5,stopped=false){
  const g=newGame('jaw',createRun())
  if(height<10&&!g.run.field.open({x,z},.52))throw new Error('Review camera inside a solid at '+id)
  const monsters=['group','attack','reverseCast','sideCast','snare','kiln','press','brute','variants','elite','back','choir','guard','hook','cluster','fuse','blaze','boss'].includes(id)
  const variant=['variants','elite','back','choir','guard','hook','cluster','fuse'].includes(id)
  g.run.cases=g.run.cases.filter(c=>!c.elite)
  if(id.startsWith('gold'))g.run.cases.push({x:0,z:-5,zone:0,opened:false,hidden:false,elite:true})
  if(id.startsWith('lid'))g.run.cases.push({x:0,z:18,zone:0,opened:true,openedAt:0,hidden:false,elite:true})
  g.run.dangers.length=0
  if(id.startsWith('loot')) {
    for (const [i,kind] of ['med','ammo','xp','gold','magnet'].entries())
      g.run.drops.push({kind,x:(i-2)*1.12,z:18,age:time,pull:false,value:1})
  }
  if(id==='blaze')g.run.dangers.push({kind:'fire',age:1.75,life:5,radius:5.3,x:0,z:16,y:0,owner:-1})
  if(id==='boss')g.run.dangers.push({kind:'shell',age:1.04,life:1.25,radius:3.8,x:-2,z:16,y:3.3,vx:.4,vz:7,owner:73})

  Object.assign(g.player,{x,z})
  g.yaw=Math.atan2(tx-x,z-tz)
  g.pitch=Math.atan2(dy-height,Math.hypot(tx-x,tz-z))
  g.y=terrain(g.player)+height
  g.time=time
  g.run.amps[3].done=stopped
  if(id.endsWith('Live'))for(const a of g.run.amps){a.active=true;a.charge=.84}
  if(id.endsWith('On'))for(const a of g.run.amps){a.done=true;a.charge=1}
  if(id==='cabinetBeat')g.kick=.28
  if(id==='cabinetReturn')g.kick=.21
  if(id==='skullBoss')g.run.boss=true
  if(id==='skullAmp')for(const amp of g.run.amps)amp.done=true
  const head=[ 'snare','jaw-heavy','kiln','razorwire','reliquary','press' ]
  const lineup=[[-3,18],[.5,17],[4.4,18],[1.55,21],[-6.3,15],[.4,7]]
  for(const [i,name] of head.entries()){
   const f=g.foes.find(v=>v.kind===name)
   Object.assign(f,{live:monsters,hp:150,variant:variant?alternatives[name]?.[0]??"base":"base",elite:id==="elite"&&i===1,x:lineup[i][0],z:lineup[i][1],walk:Math.abs(x),speed:4.7,age:4.4+i*.62,charge:x===1?.4:0,wind:1,angle:0})
  }
  if (['straight','glance','glanceLow','glanceHigh','sidestep','bruteLane'].includes(id)) {
    const boss = id!=='bruteLane' && id!=='sidestep'
    const f = g.foes.find(v=>v.kind===(boss?'press':'jaw-heavy'))
    const wind = boss?1.58:1.08
    const location=id==='straight'?[0,0,0]:boss?[-32,-30,.75]:[-40,-37,5.6]
    Object.assign(f,{live:true, x:location[0],z:location[1],angle:location[2],hp:1000,max:1000,wind,charge:wind*.68,attack:'charge',lunge:boss?18:10,speed:0})
  }
  if (id==='salvo'||id==='salvoLit'||id==='stillPress'){
    const f=g.foes.find(v=>v.kind==='press')
    Object.assign(f,{live:true,x:-7.9,z:17,angle:.79,hp:600,max:1380,attack:'salvo',charge:id==='stillPress'?0:id==='salvo'?.96:.18,wind:1.25,speed:0})
  }
  fx.reset()
  if(id.startsWith('saw')){
    g.run.rank.saw=id.endsWith('Max')?4:1
    g.run.angle=time
  }
  if(id.startsWith('dent')) {
    env(g)
    const original=Math.random
    Math.random=stream(168)
    if(id.endsWith('Buck'))g.weapon='shotgun'
    shoot(g,false,(...args)=>fx.emit(g,...args))
    for(let i=0;i<Math.round(120*time);i++)fx.update(1/120,0)
    Math.random=original
    const scars=scene.getMeshByName('Slug dent')
    if(!scars?.isVisible || (g.weapon==='shotgun'&&scars.thinInstanceCount<2))throw Error('Missing contact at '+id)
  }
  if(id.startsWith('forge')) {
    const press = g.foes.at(-1)
    const again = id === 'forgeReturn'
    const life = again?1.6:1.39
    Object.assign(press,{live:true, x:0,z:10,angle:0,hp:1950,max:1950,age:again?72:0,walk:0,spawn:Math.max(0,life-time)})
    g.run.boss=true
  }
  if(id.startsWith('assembly')) {
    for (const [i,name] of ['snare','jaw-heavy','razorwire'].entries()) {
      const f=g.foes.find(v=>v.kind===name)
      Object.assign(f,{live:true,elite:i===1,hp:370,max:370,x:(i-1)*3.8,z:17,angle:0,age:0,walk:0,spawn:(i===1?1:.52)*(1-time)})
    }
  }
  if (id.startsWith('death')) {
    const press = g.foes.at(-1)
    Object.assign(press,{live:true, x:0,z:10,angle:0,hp:1,max:1770,attack:'charge',age:12,charge:.2,wind:1.6,speed:8})
    Object.assign(g.foes.find(v=>v.kind==='snare'),{live:true,x:-5.5,z:14.36,hp:93,age:4.7,angle:.39})
    Object.assign(g.foes.find(v=>v.kind==='kiln'),{live:true,x:8,z:11,hp:323,age:9,angle:-.22})
    g.run.boss=true
    const original=Math.random
    Math.random=stream(793)
    const emit=(...e)=>fx.emit(g,...e)
    if(time>0)hit(g,press,1,'gun',emit)
    for(let i=0;i<Math.round(time*120);i++) {
      fight(g,{use:false},false,1/120,emit)
      fx.update(1/120,0)
    }
    Math.random=original
  }
  const blasts={blastKill:.18,blastStart:.042,blastLate:.305,blastNear:.12,blastMiddle:.101}
  const exploding=id in blasts
  if (exploding||['stance','hitLeft','hitRight','glanceGuard','stagger','skullHit','recovery'].includes(id)) {
    const f = g.foes.find(v=>v.kind==='jaw-heavy')
    const guard = id==='glanceGuard'
    Object.assign(f,{live:true,x:0,z:18,hp:256,max:256,speed:0,walk:0,recovery:guard?0:.62,age:4.7,angle:0,variant:guard?'guard':'base'})
    if (id !== 'stance') {
      const age = id==='stagger'?.135:id==='recovery'?.31:exploding?blasts[id]:.054
      const events=[]
      const emit=(...e)=>{events.push(e[0]);fx.emit(g,...e)}
      const original=Math.random
      Math.random=stream(793)
      if(exploding) explode(g,{x:-1.6,z:18},7,430,'blast',emit)
      else {
        const offset=id==='skullHit'?0:id==='hitLeft'?-.74:.74
        g.yaw=Math.atan2(offset,z-18)
        g.pitch=Math.atan2((id==='skullHit'?2.54:1.55)-g.y,Math.hypot(offset,z-18))
        shoot(g,false,emit)
      }
      if(!events.includes(guard?'steel':exploding?'gib':'blood'))throw new Error('Review shot missed '+id+': '+events)
      for(let elapsed=0;elapsed<age;elapsed+=1/120){
        const dt=Math.min(1/120,age-elapsed)
        pursuit(g,dt,emit)
        fx.update(dt,0)
        for(const v of g.run.fx)v.time+=dt
      }
      g.run.fx=g.run.fx.filter(v=>v.time<v.life)
      Math.random=original
      g.yaw=Math.atan2(tx-x,z-tz)
      g.pitch=Math.atan2(dy-height,Math.hypot(tx-x,tz-z))
    }
  }
  if (id.startsWith('pin') || id.startsWith('broken')) {
    const blast = id.startsWith('broken')
    const pit = {
       pinCrate: ['razor',11,8.2,11,17.2,0,2.74,'crate'],
       pinTrailer: ['razorwire',29,-5,20,-5,Math.PI/2,1.72,'trailer'],
       pinAmp: ['razor',12.68,-22.5,11.87,-12.86,0,2.74,'amp']
    }
    const [kind,px,pz,sx,sz,aim,eye,wall] = pit[id]??[
      id==='pinRazor'?'razor':id==='pinWing'?'razorwire':'snare',-31,-119,-31,blast?-115:-114,0,1.72,'door'
    ]
    const f = g.foes.find(v=>v.kind===kind)
    Object.assign(f,{live:true,x:px,z:pz,hp:32,max:93,age:1.55,walk:0,speed:0,angle:-aim})
    const original=Math.random
    Math.random=stream(793)
    const emit=(...e)=>fx.emit(g,...e)
    Object.assign(g.player,{x:sx,z:sz})
    g.yaw=aim
    g.run.cooldown.driver=0
    if(blast){
      g.y=terrain(g.player)+2.74
      g.pitch=Math.atan2(1.36-2.74,4)
      g.weapon='shotgun'
      shoot(g,false,emit)
      if(!f.shattered)throw Error('Missing close-range shatter')
    }else{
      g.y=terrain(g.player)+eye
      support(g,1/120,emit)
      if(f.pin?.wall.kind!==wall)throw Error('Missed '+wall+' at '+id)
    }
    for(let i=0;i<Math.round(time*120);i++){
      if (id==='pinBreach' && i===19) g.run.field.breach(0)
      const dt=1/120
      g.time=(i+1)*dt
      pursuit(g,dt,emit)
      if(!blast && i===18) play(g)
      stepShrapnel(g.run.shards,g.run.field,dt)
      fx.update(dt,0)
      for(const v of g.run.fx)v.time+=dt
    }
    g.run.fx=g.run.fx.filter(v=>v.time<v.life)
    g.time=time
    Object.assign(g.player,{x,z})
    g.y=terrain(g.player)+height
    g.yaw=Math.atan2(tx-x,z-tz)
    g.pitch=Math.atan2(dy-height,Math.hypot(tx-x,tz-z))
    Math.random=original
  }
  if (id.startsWith('hammer') || id.startsWith('rail')) {
    const site = g.run.stages.find(s=>s.id===(id.startsWith('hammer')?'hammer':'split'))
    site.claimed=time<0
    if(time>0) {
      Object.assign(g.player,{x:site.x,z:site.z})
      g.y=terrain(site)+2.74
      Object.assign(g.run,{pack:1,spawnTimer:30})
      g.run.cooldown.driver=30
      for(let i=0;i<Math.round(120*time);i++) fight(g,{use:i===0},false,1/120,()=>{})
      if (site.slot<0) throw new Error('Failed to call champion')
      Object.assign(g.player,{x,z})
      g.y=terrain(g.player)+height
    }
  }
  razors?.(g,1/60)
  for(const draw of cues)draw(g)
  camera.position.set(x,g.y,z)
  camera.setTarget(new V(tx,g.y-height+dy,tz))
  env(g)
  play(g)
  air(g)
  if(disableShadows)scene.shadowsEnabled=false
  scene.render()
  await scene.whenReadyAsync()
  scene.render()
  let before=engine._drawCalls?.current??0
  scene.render()
  const visible=scene.getActiveMeshes().length
  const draws=(engine._drawCalls?.current??0)-before
  if (['dentGate','dentBuck','dentSide','dentRampBuck'].includes(id)) {
    const scars=scene.getMeshByName('Slug dent')
    const pixels=()=>engine.readPixels(0,0,canvas.width,canvas.height)
    const marked=await pixels()
    scars.isVisible=false
    scene.render()
    const clean=await pixels()
    scars.isVisible=true
    scene.render()
    let changed=0
    for(let i=0;i<marked.length;i+=4){
      const difference=Math.abs(marked[i]-clean[i])+Math.abs(marked[i+1]-clean[i+1])+Math.abs(marked[i+2]-clean[i+2])
      if(difference>36)changed++
    }
    if(changed<45)throw Error(id+' rendered only '+changed+' dent pixels')
  }
  const gl=canvas.getContext('webgl2')
  if ((id==='hammerSite'||id==='railSite') && scene.postProcessesEnabled) {
    const mist=scene.postProcesses.find(p=>p?.name==='Foundry')
    if(mist){
      const program=mist.getEffect().getPipelineContext().program
      const [r,g,b]=gl.getUniform(program,gl.getUniformLocation(program,'mistColor'))
      if (id==='hammerSite' ? r<=g||g<=b : b<=g||g<=r)
        throw new Error(id+' beam hue disagrees with its lamp: '+[r,g,b])
    }
  }
  return {visible,draws,tris:scene.getActiveIndices()/3,error:gl?.getError(),image:canvas.toDataURL('image/jpeg',.965)}
 }
 return [engine.getGlInfo().renderer,scene.meshes.length,scene.getTotalVertices()]
}`
const js = (
  await build({
    stdin: { contents, resolveDir: resolve('scripts/model-review') },
    write: false,
    bundle: true,
    format: 'iife',
    minify: true,
  })
).outputFiles[0].contents
const name = process.env.QA_PASS || 'world-integration'
assert.match(name, /^[a-z0-9-]+$/)
const target = 'outputs/qa/encore/' + name
mkdirSync(target, { recursive: true })
const images = ['rebuild-01/ash-sky', 'material', 'rebuild-01/panels', 'rebuild-01/iron-arch'].map(
  (p) => readFileSync('outputs/concepts/house-lights/' + p + '.png').toString('base64'),
)
const dims = { width: 1152, height: 648 }
const { browser, page } = await backgroundPage({
  viewport: dims,
  reducedMotion: process.env.STILL ? 'reduce' : 'no-preference',
})
const errors = []
page.on('pageerror', (e) => errors.push(e.message.slice(0, 500)))
page.on('console', (e) => {
  if (e.type() === 'error') errors.push(e.text().slice(-200))
})
page.on('console', (e) => {
  if (e.type() === 'error' || e.type() === 'log' || e.type() === 'warning')
    console.log(e.text().slice(-440))
})
const front = 'https://festival.invalid/'
await page.route('**/*', (route) => {
  const u = route.request().url()
  if (u === front)
    return route.fulfill({
      contentType: 'text/html',
      body: '<style>body{margin:0}</style><canvas width="1152" height="648"></canvas><script src="/static.js"></script>',
    })
  if (u === front + 'static.js')
    return route.fulfill({ contentType: 'text/javascript', body: Buffer.from(js) })
  if (u.startsWith(front + 'asset/')) {
    const name = u.split('/').pop().split('.')[0]
    if (!['snare', 'jaw-heavy', 'kiln', 'razorwire', 'reliquary', 'press'].includes(name))
      return route.abort()
    return route.fulfill({
      contentType: 'model/gltf-binary',
      body: readFileSync('outputs/arsenal/' + name + '/stage.glb'),
    })
  }
  if (u === front + 'razor')
    return route.fulfill({
      contentType: 'model/gltf-binary',
      body: readFileSync('outputs/pit-razor-hd/Pit-Razor-combat.glb'),
    })
  if (u === front + 'assets')
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify(images) })
  return route.abort()
})
const shots = {
  sawHalo: [0, 27, 0, 23.74, 1, 2.74, 3.141592653589793],
  sawTurn: [0, 27, 0, 23.74, 1, 2.74, 3.5315926535897932],
  sawHaloMax: [0, 27, 0, 22.9, 1, 2.74, 3.141592653589793],
  sawTiltMax: [0, 27, 0, 22.9, 1, 1.58, 2.97],
  sawClimbMax: [0, -49, 0, -54, 2.3, 2.74, 3.911],
  dentSparks: [-31, -117, -31, -121.5, 2.74, 2.74, 0.048],
  dentGate: [-31, -119.2, -31, -121.5, 2.74, 2.74, 0.48],
  dentBuck: [-31, -119.2, -31, -121.5, 2.74, 2.74, 0.48],
  dentAngleBuck: [-29.7, -118.4, -31, -121.5, 2.74, 2.74, 0.48],
  dentRampBuck: [0, -48, 0, -50.2, 0.55, 2.74, 0.48],
  dentLedge: [-31, -118, -31, -121.5, 4.73, 2.74, 0.39],
  dentWall: [-31, -118, -28.3, -121.5, 2.74, 2.74, 0.39],
  dentSide: [-30.5, -117, -31.9, -121.5, 2.53, 2.74, 0.39],
  dentPress: [-31, -118.4, -31, -121.5, 2.74, 2.74, 0.07],
  hammerSite: [-105, -85, -100, -101, 1, 2.74, 0],
  hammerPlate: [-101, -90, -101, -94, 0, 3.8, 0],
  hammerView: [-101, -94, -100, -105, 1.8, 2.74, 1.83],
  hammerLift: [-101, -94, -100, -105, 1.8, 2.74, 2.5],
  hammerContact: [-101, -94, -100, -105, 1.1, 2.74, 2.84],
  hammerWave: [-101, -94, -100, -105, 1.1, 2.74, 3.31],
  hammerClose: [-100, -100, -100, -105, 1.96, 2.74, 2.57],
  hammerSide: [-107, -104, -100, -105, 2, 2.74, 2.38],
  hammerBack: [-102, -106.5, -100, -105, 2, 2.74, 2.39],
  hammerWon: [-105, -85, -100, -101, 1, 2.74, -1],
  railSite: [139, 131, 123, 128, 1, 2.74, 0],
  railPlate: [134, 128, 130, 128, 0, 3.5, 0],
  railView: [130, 128, 118.8, 128, 2, 2.74, 1.83],
  railSplit: [130, 128, 118.8, 128, 2, 2.74, 2.68],
  railRecoil: [130, 128, 118.8, 128, 1.74, 2.74, 3.05],
  railShots: [130, 128, 118.8, 128, 1.84, 2.74, 3.245],
  railClose: [124.3, 128, 118.8, 128, 2.46, 2.74, 2.8],
  railSide: [119, 122, 118.8, 128, 2.35, 2.74, 2.8],
  railBack: [116.8, 125, 118.8, 128, 2.56, 2.74, 2.84],
  railWon: [139, 131, 123, 128, 1, 2.74, -1],
  hammerFront: [-102, -84, -100, -105, 6.1, 2.74, 0],
  railFront: [139, 128, 118.8, 128, 6, 2.74, 0],
  hammerHigh: [-109, -95, -100, -109, 10.1, 7, 0],
  railHigh: [126, 119, 114, 128, 8, 7.2, 0],
  hammerRoad: [-82, -72, -100, -106, 5, 2.74, 0],
  railRoad: [126, 89, 116, 128, 4, 2.74, 0],

  lootGem: [0, 19.25, 0, 18, 0.5, 0.75, 0.29],
  lootBack: [-0.39, 16.76, 0.14, 18, 0.47, 0.86, 0.655],
  lootFar: [0, 31, 0, 18, 1, 2.74, 0.65],
  lootTurn: [0, 19.25, 0, 18, 0.5, 0.75, 0.64],
  westTruck: [-22, -6, -34, -6, 2.7],
  westHoist: [-28, -1, -34, -7, 3.8],
  westRamp: [-34, 10, -34, -2, 3.1],
  westRear: [-45, -1, -34, -8, 3.5],
  eastTruck: [22, -6, 34, -6, 2.7],
  eastFan: [28, -1, 34, -7, 3.8],
  eastRamp: [34, 10, 34, -2, 3.1],
  eastRear: [45, -1, 34, -8, 3.5],
  wheelFace: [-28.2, 2, -31.0, -0.8, 1, 0.95],
  wheelHub: [29.3, -1, 31.0, -0.45, 0.82, 1.05],
  pitDeck: [0, 27, 0, 20, 0.14, 2.74],
  scorch: [2.4, 17.4, 2.22, 15.2, 0.06, 2.16],
  halos: [9, 20, -7, -24, 1.8, 2.74],
  longPit: [-4, -13, 15, 20, 0.86, 1.75],
  ironLane: [2, 3, 22, -0.06, 0.9, 1.4],
  frostFloor: [68, 8, 87, 10, 1.09, 2.74],
  roots: [-88, 4, -94, 4, 0, 2.74],
  dialIdle: [19.3, 116.5, 19.3, 120.7, 2.36, 2.36],
  dialLive: [19.3, 116.5, 19.3, 120.7, 2.36, 2.36],
  dialOn: [19.3, 116.5, 19.3, 120.7, 2.36, 2.36],
  dialSide: [26, 114, 19.3, 120.7, 2.36],
  dialDetail: [20.6, 118.6, 20.6, 120.7, 2.36, 2.4],
  kilnYard: [16, -72, 23, -87, 14, 2.74, 4.5],
  stackBase: [16, -72, 23, -87, 8.5, 2.74, 4.5],
  flueClose: [16, -72, 23, -87, 18, 11, 4.5],
  kilnHigh: [22, -78, 23, -87, 17, 14, 4.5],
  flueReverse: [32, -97, 23, -87, 16.3, 12, 4.5],
  chimneyLook: [16, -72, 23, -87, 14, 2.74, 27],
  ashEnv: [-39, -38, -34, -48, 10, 2.74, 5],
  westMist: [-16, 16, -34, -48, 6, 2.74, 5],
  assembly0: [0, 25, 0, 17, 1.2, 2.74, 0],
  assembly1: [0, 25, 0, 17, 1.2, 2.74, 0.52],
  assembly2: [0, 25, 0, 17, 1.2, 2.74, 0.958],
  assembly3: [0, 25, 0, 17, 1.2, 2.74, 1],
  forge0: [0, 25, 0, 10, 3.8, 2.74, 0],
  forge1: [0, 25, 0, 10, 3.8, 2.74, 0.29],
  forge2: [0, 25, 0, 10, 3.8, 2.74, 0.74],
  forge3: [0, 25, 0, 10, 3.8, 2.74, 1.25],
  forge4: [0, 25, 0, 10, 3.8, 2.74, 1.38],
  forge5: [0, 25, 0, 10, 3.8, 2.74, 1.4],
  forgeReturn: [0, 17.4, 0, 10, 3.6, 2.74, 0.8],
  forgePass: [0, 12, 0, 8, 1.75, 2.74, 0.8],
  death0: [0, 25, 0, 10, 3.8, 2.74, 0],
  death1: [0, 25, 0, 10, 3.8, 2.74, 0.085],
  death2: [0, 25, 0, 10, 3.8, 2.74, 0.24],
  death3: [0, 25, 0, 10, 3.8, 2.74, 0.43],
  death4: [0, 25, 0, 10, 3.8, 2.74, 0.65],
  death5: [0, 25, 0, 10, 3.8, 2.74, 0.82],
  death6: [0, 25, 0, 10, 3.8, 2.74, 0.92],
  death7: [0, 25, 0, 10, 3.8, 2.74, 1.08],
  death8: [0, 25, 0, 10, 3.8, 2.74, 1.27],
  death9: [0, 25, 0, 10, 3.8, 2.74, 1.48],
  deathSide: [11, 18, 0, 10, 2.2, 2.74, 0.94],
  skullSide: [-28, -17, 0, -24, 17],
  skullBack: [4, -48, 0, -20, 17],
  under: [0, -23, 0, -25, 18],
  fangs: [0, -11, 0, -24, 15],
  crown: [0, 14, 0, -24, 15],
  beam: [12.9, -6, 5, -23, 17],
  rightHorn: [22, -39, 8, -23, 15],
  lash: [-39, -38, -14, -27, 20],
  skullBoss: [0, 14, 0, -24, 15, 2.74, 481],
  skullAmp: [0, 14, 0, -24, 15],
  lidStart: [0.8, 20.1, 0, 18, 1, 2.74, 0.001],
  lidLever: [0.8, 20.1, 0, 18, 1, 2.74, 0.145],
  lidOpen: [0.8, 20.1, 0, 18, 1, 2.74, 0.39],
  lidClose: [0.8, 20.1, 0, 18, 1, 2.74, 0.78],
  lidSpent: [0.8, 20.1, 0, 18, 1, 2.74, 1.24],
  lidBelow: [0.46, 18.84, 0, 17.26, 0.67, 1.72, 0.32],
  lidBehind: [-0.95, 16, 0, 18, 1.14, 2.74, 0.42],
  loot: [0, 21.3, 0, 18, 1, 1.64, 0.026],
  lootSpin: [0, 21.3, 0, 18, 1, 1.64, 0.34],
  pinFront: [-29.04, -118.55, -31, -120.3, 1.25, 1.63, 0.72],
  pinSnare: [-31, -114, -31, -120.3, 1.38, 1.72, 0.07],
  pinArc: [-31, -114, -31, -120.3, 1.38, 1.72, 0.17],
  pinLater: [-31, -115.9, -31, -120.3, 1.38, 1.72, 0.75],
  pinBack: [-32.91, -118.55, -31, -120.3, 1.25, 1.63, 0.72],
  pinFall: [-30.21, -117, -31, -120.3, 1.02, 1.41, 1.57],
  pinRazor: [-32.85, -117.53, -31, -120.3, 1.08, 1.72, 0.66],
  pinWing: [-29, -117, -31, -120.3, 1.91, 1.72, 0.59],
  pinBreach: [-31, -115.9, -31, -120.3, 1.38, 1.72, 0.51],
  pinCrate: [13.35, 8.35, 11, 6.78, 1.08, 1.65, 0.64],
  pinTrailer: [28.7, -3.4, 30.75, -5, 2.15, 2.41, 0.61],
  pinAmp: [14.86, -22.66, 12.68, -24, 1.07, 1.37, 1.83],
  brokenToward: [-31, -115, -31, -119, 1.38, 2.74, 0.142],
  brokenSide: [-32.73, -117.1, -31, -119, 1.78, 1.74, 0.234],
  brokenDown: [-32.91, -119.2, -31, -119, 0.25, 1.31, 1.49],
  stance: [0, 23, 0, 18, 1.66],
  hitLeft: [0, 23, 0, 18, 1.66],
  hitRight: [0, 23, 0, 18, 1.66],
  glanceGuard: [0, 23, 0, 18, 1.66],
  stagger: [0, 23, 0, 18, 1.66],
  skullHit: [0, 23, 0, 18, 1.66],
  recovery: [0, 23, 0, 18, 1.66],
  blastKill: [0, 23, 0, 18, 1.66],
  blastStart: [0, 23, 0, 18, 1.66],
  blastMiddle: [0, 23, 0, 18, 1.66],
  blastLate: [0, 23, 0, 18, 1.66],
  blastNear: [-1.6, 19.56, 0, 18, 1.66],
  stillPress: [0, 26, -7.9, 17, 3.8, 2.74, 489],
  salvo: [0, 26, -7.9, 17, 3.8, 2.74, 489],
  salvoLit: [0, 26, -7.9, 17, 3.8, 2.74, 489],
  sunArch: [-6, 9, -50, -11, 30],
  sunHaze: [0, 27, -44, 7, 30, 2.74, 489],
  straight: [0, 18, 0, 0, 2.4],
  glance: [-19.7305, -16.8296, -32, -30, 2.4],
  glanceLow: [-19.7305, -16.8296, -32, -30, -3],
  glanceHigh: [-12, -42, -23, -24, 0, 18],
  sidestep: [-44.529, -27.792, -40, -37, 1.9],
  bruteLane: [-46.313, -29.244, -40, -37, 1.9],
  sunset: [0, 28, -44, 8, 27],
  mist: [-6, 9, 0, -24, 8],
  farworks: [25, -44, 31, -115, 15],
  crowns: [-85, 37, -123, 29, 17],
  variants: [0, 26, 0, 14, 2],
  elite: [0, 23, 0, 16, 2],
  back: [3, 3, 0, 16, 2],
  hook: [-3, 21.8, -3, 18, 1.36],
  choir: [-6.3, 20, -6.3, 15, 2.1],
  guard: [-0.8, 21, 0.5, 17, 1.6],
  cluster: [5, 21.7, 4.4, 18, 1.5],
  fuse: [1.55, 24, 1.55, 21, 2.1],
  blaze: [0, 26, 0, 14, 1.55],
  boss: [0, 24, 0, 9, 2.7],
  auto: [0, 27, 0, 14, 1.18],
  rime: [74, 30, 118, 30, 12],
  tight: [130, 2, 114, 27, 6],
  loading: [-24, -85, -31, -111, 6],
  central: [7, 23, 14, 29, 3],
  west: [-85, -29, -114, -29, 9],
  docks: [26, 76, 26, 110, 7],
  reactor: [79, 30, 113, 30, 9],
  stage: [-16, 16, -24, 15, 8],

  group: [0, 26, 0, 14, 2],
  attack: [1, 25, 0, 14, 2],
  reverseCast: [3, 3, 0, 16, 2],
  sideCast: [13, 17, 0, 17, 1.9],
  snare: [-3, 21.8, -3, 18, 1.36],
  kiln: [5, 21.7, 4.4, 18, 1.5],
  press: [1, 14, 0, 7, 2.4],
  brute: [-0.9, 21, 0.5, 17, 1.5],
  spawn: [0, 27, 0, -12, 4.6],
  skull: [2, 2, 0, -24, 9],
  lane: [24, 10, 12, -30],
  return: [5, -94, 4, 0, 9],
  works: [5, -78, 31, -124, 15],
  station: [68, 8, 121, -30, 16],
  orchard: [-88, 4, -124, 29, 14],
  bog: [-8, 80, -26, 124, 11],
  hall: [-31, -73, -31, -113, 10],
  door: [-31, -110, -31, -121.5],
  cinderStep: [0, -55, -8, -70, 4.35],
  cinderGate: [1, -46, 18, -53, 4.45],
  rimeGate: [46, -1, 53, -18, 4.45],
  bogGate: [-1, 46, -18, 53, 4.45],
  bogTrail: [8.7, 85.3, 4, 102, 0.7],
  boneGate: [-46, 1, -53, 18, 4.45],
  cinderVault: [-31, -105, -31, -121.5, 4.6],
  rimeVault: [105, 30, 121.5, 30, 4.6],
  frontBanner: [17, -11, 19.7, -24, 14.4, 2.74, 0],
  bannerWind: [17, -11, 19.7, -24, 14.4, 2.74, 1.3],
  bannerBack: [23, -39, 19.7, -24.8, 15, 2.74, 3.6],
  wheelWind: [-100, 29, -119, 29, 17.04, 4.24, 1.3],
  cabinet: [8.25, -19.8, 11.26, -24, 2],
  cabinetBeat: [8.25, -19.8, 11.26, -24, 2],
  cabinetReturn: [8.25, -19.8, 11.26, -24, 2],
  cabinetRear: [11.25, -35, 11.25, -30, 2.4],
  ampFace: [26, 108.7, 26, 112.5, 1.18],
  ampLive: [26, 108.7, 26, 112.5, 1.18],
  ampOn: [26, 108.7, 26, 112.5, 1.18],
  ampRearLive: [26, 117.4, 26, 112.5, 1.02],
  ampTopLive: [28.12, 111.85, 26, 112.5, 1.12],
  bogVaultLive: [26, 105, 26, 121.5, 4.6],
  boneVaultOn: [-105, -29, -121.5, -29, 4.6],
  rimeVaultLive: [105, 30, 121.5, 30, 4.6],
  cinderVaultLive: [-31, -105, -31, -121.5, 4.6],
  arcLive: [-31, -95, -31, -111, 5],
  bogVault: [26, 105, 26, 121.5, 4.6],
  boneVault: [-105, -29, -121.5, -29, 4.6],
  cinderStack: [16, -72, 23, -87, 6.6],
  bogPump: [-56, 100, -67, 108, 6.8],
  bogVessel: [24, 38, 34, 48, 5.6],
  generator: [-15, 58, -27, 63, 3.65],
  generatorTurn: [-15, 58, -27, 63, 3.65, 2.74, 4.65],
  furnace: [36, -59, 45, -70, 6.5],
  furnaceTurn: [36, -59, 45, -70, 6.5, 2.74, 4.65],
  reliquary: [-59, 17, -70, 14, 4.9],
  frost: [62, 35, 70, 45, 6.1],
  ridge: [154, -12, 146, -8, 3.8],
  lowSun: [-42, -4, -81, -9, 4.6],
  cinderVessel: [-33, -62, -45, -70, 5.7],
  reverse: [-31, -117, -31, -84],
  far: [135, 75, 0, -30],
  high: [0, 0, 1, -1, 0, 349],
  east: [43, -10, 107, 3, 10],
  stalls: [-3, 13, -34, -6, 5],
  gate: [-1, -40, 1, -86, 5],
  arc: [-31, -95, -31, -111, 5],
  trees: [-125, -22, -71, 0, 8],
  south: [29, 68, 31, 104, 10],
  north: [-9, -64, -9, -81, 7],
  barn: [118, 29, 113, 26, 6],
  valley: [89, 77, 115, 130, 13],
  cutting: [-31, -99, -31, -113, 8],
  pumps: [26, 99, 26, 113, 8],
  chapel: [99, 30, 113, 30, 8],
  ossuary: [-99, -29, -113, -29, 8],
  wheel: [-93, 29, -124, 29, 20.95, 2.74, 0],
  pillarFoot: [-110, 19, -121, 19, 3.8],
  deck: [-110, 29, -121, 29, 8],
  transmitter: [110, -30, 120, -30, 6.24],
  spinning: [-93, 29, -124, 29, 20.95, 2.74, 1],
  cutoff: [-93, 29, -124, 29, 20.95, 2.74, 2, true],
  coast: [-93, 29, -124, 29, 20.95, 2.74, 4, true],
  still: [-93, 29, -124, 29, 20.95, 2.74, 5, true],
  sleet: [74, 30, 118, 30, 12, 2.74, 7],
  flakes: [74, 30, 118, 30, 12, 2.74, 9.4],
  crossing: [98, -108, 132, -98, 6],
  annex: [-98, 108, -132, 98, 6],
  blast: [-9, -56, -9, -81, 8],
  slag: [92, -103, 98, -132, 8],
  slagSide: [109, -113, 98, -132, 8],
  wire: [56, 9, 80, 9, 8],
  uplink: [101, -92, 132, -98, 8],
  siphon: [2, 55, 9, 81, 4],
  filter: [-98, 107, -98, 132, 6],
  loft: [-56, -9, -81, -9, 4],
  mill: [-102, 102, -132, 98, 8],
  stack: [15, 2, -11, -21, 0],
  ramp: [23, -38, 6, -63, 2],
  gold: [0, 27, 0, -5, 1],
  goldNear: [3, 0, 0, -5, 1.2],
  goldSide: [30, -14, 0, -5, 1],
}
const args = process.argv.slice(2)
const stop = setTimeout(() => browser.close(), 135000)
try {
  await openGame(page, front + (process.env.LITE ? '#lite' : ''))
  console.log(
    await page.evaluate(
      (razor) => window.begin(razor),
      !args.length || args.some((s) => ['pinRazor', 'pinCrate', 'pinAmp'].includes(s)),
    ),
  )
  const rigs = await page.evaluate(() => window.checkRigs())
  assert.equal(rigs.count, 2)
  assert.equal(rigs.extra, 0)
  assert.equal(rigs.hues, 4)
  assert.deepEqual(rigs.end, rigs.start, 'Return the beams to the Pit')
  const arch = await page.evaluate(() => window.castIron())
  console.log(arch)
  assert.equal(arch.openEdges, 0, 'Open seam in stage casting')
  assert.ok(arch.skull > 6, 'The stage needs a solid crown from both approaches')
  assert.ok(arch.socket > 1 && arch.socket + 2 < arch.brow, 'Recess the sockets in the casting')
  assert.ok(arch.fang > 0.6 && arch.horn > 1 && arch.clear, 'Keep the gate open under the teeth')
  assert.ok(arch.triangles < 32000, 'Stage exceeds its geometry budget')
  for (const s of args.length ? args : Object.keys(shots)) {
    assert.ok(Object.hasOwn(shots, s))
    const {
      visible,
      draws,
      tris,
      error,
      image: data,
    } = await page.evaluate(
      (p) => window.at(...p),
      [Boolean(process.env.NO_SHADOWS), s, ...shots[s]],
    )
    console.log(s, visible + ' visible, ' + tris + ' tris, ' + draws + ' draws')
    assert.ok(!error, 'WebGL error ' + error + ' at ' + s)
    writeFileSync(
      target + '/' + s + (process.env.LITE ? '-lite' : '') + '.jpg',
      Buffer.from(data.split(',')[1], 'base64'),
    )
    if (s === 'spawn')
      assert.ok(
        draws > 0 && draws < visible * 2.5,
        'Opening shot submits more than 2.5 draws per visible mesh',
      )
  }
  assert.deepEqual(errors, [])
} finally {
  clearTimeout(stop)
  await browser.close()
}
