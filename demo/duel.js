'use strict'
const canvas = document.querySelector('canvas')
const ctx = canvas.getContext('2d')
const sprites = media.sprites.map(url => {
  const image = new Image()
  image.src = url
  return image
})
const sounds = Object.fromEntries(Object.entries(media.sounds).map(([name,url])=>[name,new Audio(url)]))
const keys = new Set()
const playingSounds = new Set()
const clamp = (x,lo,hi) => Math.min(hi,Math.max(lo,x))
const {sin,cos,hypot,PI} = Math
const room = 10
let player,enemy,state='ready',time,flash,blood,hit,deadTime,particles,muted=false

function reset(){
  player={x:0,z:-5,a:0,hp:100,shells:2,reload:0,kick:0,walk:0}
  enemy={x:0,z:state==='ready'?.4:4.7,hp:100,attack:0,cool:0,stun:0,side:1,step:0}
  time=flash=blood=hit=deadTime=0
  particles=[]
}

function sound(name,start,volume,speed=1){
  if(muted || !sounds[name]) return
  const audio=sounds[name].cloneNode()
  audio.volume=volume
  audio.currentTime=start
  audio.playbackRate=speed
  audio.preservesPitch=false
  playingSounds.add(audio)
  audio.onended=()=>playingSounds.delete(audio)
  audio.play().catch(()=>playingSounds.delete(audio))
}

function start(){
  if(state==='loading'||state==='dying') return
  if(state!=='paused'){
    state='playing'
    reset()
    sound('roar',.22,.55,1.08)
  }
  state='playing'
  canvas.focus()
  canvas.requestPointerLock?.()?.catch(()=>{})
}

function pause(){
  keys.clear()
  if(state==='playing') state='paused'
  if(document.pointerLockElement) document.exitPointerLock()
}

function reload(){
  if(player.shells===2||player.reload>0||player.kick>.19) return
  player.reload=1.04
  player.loading=true
  sound('iron',1.64,.58,1.23)
}

function project(x,z){
  const dx=x-player.x,dz=z-player.z
  const depth=dx*sin(player.a)+dz*cos(player.a)
  const lateral=dx*cos(player.a)-dz*sin(player.a)
  return {depth,lateral,x:640+800*lateral/Math.max(.05,depth),distance:hypot(dx,dz)}
}

function shoot(){
  if(state!=='playing'||player.kick>0||player.reload>0) return
  if(!player.shells) return reload()
  player.shells--
  player.kick=.39
  flash=.08
  sound('shot',.061,.8)
  const p=project(enemy.x,enemy.z)
  const spread=.56+p.depth*.033
  if(p.depth<=0||Math.abs(p.lateral)>spread) return
  const clean=Math.abs(p.lateral)<spread*.7
  enemy.hp-=clean?(p.distance<3.6?110:p.distance<8?65:45):29
  enemy.stun=.26
  enemy.attack=0
  enemy.cool=.28
  hit=.17
  const kill=enemy.hp<=0
  for(let i=0;i<(kill?95:34);i++){
    particles.push({x:enemy.x,z:enemy.z,y:1.28,vx:Math.random()*7-3.5,
      vz:Math.random()*6-3,vy:Math.random()*7-2,r:.018+Math.random()*.073,
      color:i%9===0?'#d9b795':i%3?'#8f0507':'#df2415'})
  }
  sound('crash',.04,kill?.7:.35,kill?.83:1.35)
  if(kill) state='dying'
}

function update(dt){
  if(state!=='playing'&&state!=='dying') return
  time+=dt
  for(const key of ['kick','reload']) player[key]=Math.max(0,player[key]-dt)
  if(player.reload===0 && player.loading){
    player.shells=2
    player.loading=false
  }
  flash=Math.max(0,flash-dt)
  blood=Math.max(0,blood-dt)
  hit=Math.max(0,hit-dt)
  for(const b of particles){
    if(b.y<=0) continue
    b.x+=b.vx*dt
    b.z+=b.vz*dt
    b.y=Math.max(0,b.y+b.vy*dt)
    b.vy-=15*dt
  }
  if(state==='dying'){
    deadTime+=dt
    if(deadTime>.85) finish('won')
    return
  }
  const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b))
  player.a+=axis('ArrowRight','ArrowLeft')*dt*2.35
  const strafe=axis('KeyD','KeyA'),forward=axis('KeyW','KeyS')
  const step=dt*5/Math.max(1,hypot(strafe,forward))
  player.x+=step*(cos(player.a)*strafe+sin(player.a)*forward)
  player.z+=step*(cos(player.a)*forward-sin(player.a)*strafe)
  if(strafe||forward) player.walk+=dt*12
  if(keys.has('Space')) shoot()
  if(state==='dying') return
  if(!player.shells&&player.kick===0) reload()
  const dx=player.x-enemy.x,dz=player.z-enemy.z
  const distance=Math.max(.001,hypot(dx,dz)),nx=dx/distance,nz=dz/distance
  const move=s=>{enemy.x+=nx*s;enemy.z+=nz*s}
  enemy.cool=Math.max(0,enemy.cool-dt)
  if(enemy.stun>0){
    enemy.stun-=dt
    move(-dt*enemy.stun*23)
  }else if(enemy.attack>0){
    const before=enemy.attack
    enemy.attack+=dt
    if(before<.43&&enemy.attack>=.43){
      sound('iron',2.32,.68,.84)
      const arc=nx*enemy.aimX+nz*enemy.aimZ
      if(distance<2.75&&arc>.7){
        player.hp-=25
        blood=.48
        player.x+=nx*.4
        player.z+=nz*.4
        sound('crash',.04,.5,.75)
        if(player.hp<=0) finish('lost')
      }
    }
    if(enemy.attack>.76){enemy.attack=0;enemy.cool=.43;enemy.side*=-1}
  }else if(distance>2.12){
    enemy.step+=dt*20
    move(dt*3.48)
  }else if(!enemy.cool){
    enemy.attack=.001
    enemy.aimX=nx
    enemy.aimZ=nz
    sound('roar',1.41,.4,1.32)
  }
  if(distance<1.6) move(distance-1.6)
  for(const who of [enemy,player]) for(const key of ['x','z']) who[key]=clamp(who[key],-room+.62,room-.62)
}

function finish(result){
  state=result
  keys.clear()
  document.exitPointerLock?.()
}

canvas.onclick=()=>state==='playing'?shoot():start()
document.addEventListener('mousemove',e=>{
  if(state==='playing'&&(document.pointerLockElement===canvas||e.buttons===1)) player.a+=e.movementX*.00235
})
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement) pause()})
window.addEventListener('blur',pause)
window.addEventListener('keyup',e=>keys.delete(e.code))
window.addEventListener('keydown',e=>{
  if(e.code==='Space') e.preventDefault()
  if(e.repeat) return
  if(e.code==='KeyM'){
    muted=!muted
    for(const audio of playingSounds) audio.muted=muted
  }
  if(e.code==='Escape') return pause()
  if(e.code==='Enter'&&state!=='playing') return start()
  if(state!=='playing') return
  keys.add(e.code)
  if(e.code==='KeyR') reload()
})

function box(c,x,y,w,h,color){
  c.fillStyle=color
  c.fillRect(x,y,w,h)
}

function ellipse(c,x,y,w,h,color){
  c.fillStyle=color
  c.beginPath()
  c.ellipse(x,y,w,h,0,0,2*PI)
  c.fill()
}

function poly(c,color,...points){
  c.fillStyle=color
  c.beginPath()
  for(let i=0;i<points.length;i+=2) c.lineTo(points[i],points[i+1])
  c.closePath()
  c.fill()
}

function gradient(c,x,y,w,h,...colors){
  const g=c.createLinearGradient(x,y,x+w,y+h)
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
  return g
}

function title(c,text,x,y,size,color,align='center'){
  c.fillStyle=color
  c.textAlign=align
  c.font='900 '+size+'px Impact, Haettenschweiler, sans-serif'
  c.fillText(text,x,y)
}

function wallArt(){
  const image=document.createElement('canvas')
  image.width=2048
  image.height=860
  const c=image.getContext('2d')
  box(c,0,0,2048,860,gradient(c,0,0,0,860,'#090911','#632724','#130f13'))
  for(let i=0;i<2048;i+=16){
    box(c,i,0,6,860,'#0004')
    box(c,i+6,0,1,860,'#ffd3ab28')
  }
  for(let i=0;i<2048;i+=256){
    box(c,i,0,30,860,'#110f13')
    box(c,i+6,0,3,860,'#59403d')
    for(let j=0;j<800;j+=128){
      poly(c,'#100e11',i,j,i+256,j+128,i+256,j+142,i,j+14)
      ellipse(c,i+16,j,4,4,'#9b6150')
    }
    box(c,i+65,144,148,290,'#0c090c')
    box(c,i+74,155,130,270,gradient(c,0,155,0,270,'#4e1513','#e53b10','#ffb347'))
    for(let j=0;j<6;j++) box(c,i+75+j*24,155,8,270,'#220f10')
    for(let j=0;j<6;j++) box(c,i+72,155+j*50,130,7,'#210f0e')
  }
  for(const x of [180,380,1470,1670]){
    box(c,x,265,198,584,'#08080a')
    for(let j=0;j<3;j++){
      const y=367+190*j
      box(c,x+6,y-93,186,186,'#232025')
      for(const [r,color] of [[85,'#77615a'],[82,'#050405'],[70,'#29262b'],[63,'#18171d'],[31,'#60483e'],[28,'#0e0e12']])
        ellipse(c,x+99,y,r,r,color)
    }
  }
  box(c,652,38,744,816,'#120f13')
  for(let i=0;i<36;i++) box(c,677,76+i*21,694,18,gradient(c,677,0,694,0,'#1c1619','#413238','#21191f'))
  for(const x of [659,1375,85,1957]){
    c.shadowBlur=22
    c.shadowColor='#ff2400'
    box(c,x,163,9,605,'#ff4017')
    box(c,x,165,3,603,'#fff0c1')
    c.shadowBlur=0
  }
  for(const s of [-1,1]){
    c.save()
    c.translate(1024,475)
    c.scale(s,1)
    for(let i=0;i<3;i++) poly(c,'#ac3920',49,109+i*54,286-i*30,-79+i*73,244-i*30,10+i*66)
    c.restore()
  }
  box(c,0,806,2048,54,'#15141a')
  for(let i=0;i<2048;i+=60) poly(c,'#986029',i,810,i+28,810,i+5,842,i-23,842)
  for(let i=0;i<44000;i++) box(c,Math.random()*2048,Math.random()*860,Math.random()*4,Math.random()*6,'#09060942')
  return image
}

const wall=wallArt()
const floor=gradient(ctx,0,335,0,720,'#170f11','#59332a','#262329','#15151b')
const vignette=ctx.createRadialGradient(640,350,195,640,350,730)
vignette.addColorStop(0,'#06051000')
vignette.addColorStop(1,'#03020ad9')
function roomView(){
  box(ctx,0,0,1280,720,'#100d13')
  box(ctx,0,340,1280,400,floor)
  const c=cos(player.a),s=sin(player.a)
  for(let y=385;y<730;y+=2){
    const z=1000/(y-340)
    const a=640*c/z,b=640*s/z
    const u=player.x+s*z,v=player.z+c*z
    if(Math.abs(c)>.001) for(let x=Math.ceil(u-Math.abs(a));x<=u+Math.abs(a);x++)
      box(ctx,640+(x-u)*800/(c*z),y,1.8,2,'#09080b99')
    if(Math.abs(s)>.001) for(let x=Math.ceil(v-Math.abs(b));x<=v+Math.abs(b);x++)
      box(ctx,640-(x-v)*800/(s*z),y,1.8,2,'#09080b99')
    if(Math.abs(s)<=.001&&Math.abs(v-Math.round(v))<z*z/1000) box(ctx,0,y,1280,2,'#09080b77')
    if(Math.abs(c)<=.001&&Math.abs(u-Math.round(u))<z*z/1000) box(ctx,0,y,1280,2,'#09080b77')
  }
  for(let x=0;x<1280;x+=2){
    const slope=(x-640)/800
    const dx=s+c*slope,dz=c-s*slope
    const tx=dx===0?Infinity:(Math.sign(dx)*room-player.x)/dx
    const tz=dz===0?Infinity:(Math.sign(dz)*room-player.z)/dz
    const depth=Math.min(tx,tz)
    const u=tx<tz?-(player.z+depth*dz)*Math.sign(dx):(player.x+depth*dx)*Math.sign(dz)
    const height=6720/depth
    ctx.drawImage(wall,clamp((u+room)*102.4,0,2046),0,2,860,x,340-5720/depth,2,height)
  }
  for(let i=0;i<68;i++){
    const x=(i*127.3+time*11)%1280
    const y=615-(i*83+time*(9+i%17))%620
    box(ctx,x,y,1+i%3,1+i%2,'#ff974f99')
  }
}

function monster(){
  const p=project(enemy.x,enemy.z)
  if(p.depth<=.05||Math.abs(p.lateral)>p.depth+1.3) return
  const size=800*2.39/p.depth
  const y=340+1000/p.depth
  ellipse(ctx,p.x,y,size*.36,size*.07,'#07040ac9')
  if(deadTime>.28){
    ellipse(ctx,p.x,y,size*.43,size*.058,'#54060d')
    return
  }
  const frame=enemy.stun>0?20:enemy.attack?12+Math.min(7,Math.floor(enemy.attack/.085)):Math.floor(enemy.step)%12
  ctx.save()
  ctx.translate(p.x,y)
  ctx.scale(enemy.side,1)
  if(deadTime){
    ctx.rotate(deadTime*4.8)
    ctx.scale(1-deadTime,1-deadTime)
    ctx.globalAlpha=Math.max(0,1-deadTime*3.6)
  }
  if(hit>.1) ctx.filter='brightness(210%)'
  ctx.drawImage(sprites[frame],-size*.5,-size*.963,size,size)
  ctx.restore()
}

function shotgun(){
  const recoil=player.kick/.39
  const tilt=Math.sin(PI*player.reload/1.04)
  ctx.save()
  ctx.translate(655+sin(player.walk)*6+tilt*155,439+Math.abs(cos(player.walk))*6+tilt*169-recoil*37)
  ctx.rotate(-recoil*.16+tilt*.46)
  if(flash>0){
    const glow=ctx.createRadialGradient(0,0,0,0,0,205)
    glow.addColorStop(0,'white')
    glow.addColorStop(.24,'#ffdb68')
    glow.addColorStop(1,'#ff480000')
    box(ctx,-205,-205,410,410,glow)
    for(let i=0;i<15;i++) poly(ctx,'#fff5cdce',-21,8,25,10,Math.random()*250-155,-Math.random()*185)
  }
  poly(ctx,'#351b19',-178,350,-40,103,83,81,238,350)
  poly(ctx,'#141116',-196,356,-98,199,22,157,94,249,-15,357)
  for(let i=0;i<5;i++){
    const x=-91+i*23,y=205+i*12
    poly(ctx,'#bfada0',x,y-8,x+9,y,x,y+9,x-8,y)
  }
  ctx.transform(1,0,.63,1,0,0)
  for(const sign of [-1,1]){
    const x=sign*30
    const steel=gradient(ctx,x-33,0,66,0,'#09080b','#53494b','#a8a4a2','#39383f','#161619','#070708','#724938')
    poly(ctx,steel,x-26,3,x+26,3,x+40,190,x-40,190)
    ellipse(ctx,x,4,26,10,'#19161a')
    ellipse(ctx,x,1,23,6,'#66616a')
    for(let i=0;i<3;i++) box(ctx,x-29,29+i*6,58,3,'#15141a')
  }
  box(ctx,-5,-16,10,24,'#111016')
  box(ctx,-3,-16,6,6,'#ed4b23')
  const metal=gradient(ctx,-101,0,202,0,'#191216','#a78b6e','#3d3633','#201c1e','#938074','#100f11')
  poly(ctx,metal,-83,149,83,149,127,339,-127,339)
  poly(ctx,'#201e20',-71,159,71,159,91,251,-91,251)
  for(const sign of [-1,1]){
    for(let i=0;i<4;i++){
      const x=sign*(26+i*10)
      poly(ctx,'#b1a08a',x,183,x+sign*5,170,x+sign*7,208,0,239)
    }
    box(ctx,sign*62-9,127,18,42,metal)
    ellipse(ctx,sign*62,126,12,8,'#100f11')
  }
  ellipse(ctx,0,205,16,19,'#7c1913')
  ellipse(ctx,0,201,7,9,'#fe5723')
  ctx.restore()
}

function draw(){
  ctx.save()
  const shake=flash*110+blood*5
  ctx.translate(shake*sin(time*133),shake*cos(time*159))
  roomView()
  monster()
  for(const b of particles){
    const p=project(b.x,b.z)
    if(p.depth<.25) continue
    const r=800*b.r/p.depth
    ellipse(ctx,p.x,340+(1.25-b.y)*800/p.depth,r,b.y>0?r*.82:r*.21,b.color)
  }
  if(state!=='ready') shotgun()
  ctx.restore()
  box(ctx,0,0,1280,720,vignette)
  if(blood) box(ctx,0,0,1280,720,'rgba(192,0,0,'+blood*.66+')')
  if(state==='playing'||state==='dying'){
    const color=hit?'#ff3e1b':'#fff4d8'
    ctx.save()
    ctx.translate(640,340)
    if(hit) ctx.rotate(PI/4)
    for(let i=0;i<4;i++){
      box(ctx,8+player.kick*48,-1,11,2,color)
      ctx.rotate(PI/2)
    }
    ctx.restore()
    title(ctx,'P I T   R A Z O R',640,45,19,'#ffdebc')
    box(ctx,488,55,304,10,'#0c090b')
    box(ctx,490,57,3*Math.max(0,enemy.hp),6,'#e53a1a')
    title(ctx,'✚',40,675,40,'#ed4826','left')
    title(ctx,player.hp,93,679,58,'#fff0d4','left')
    title(ctx,player.reload?'RELOADING':player.shells+' / 2',1230,679,player.reload?30:54,'#fff0d4','right')
    const p=project(enemy.x,enemy.z)
    if(p.depth<0||p.x<0||p.x>1280) title(ctx,p.lateral<0?'◀':'▶',p.lateral<0?52:1228,357,44,'#ff5426')
  }else{
    box(ctx,0,0,1280,225,gradient(ctx,0,0,0,225,'#09060afa','#09060a00'))
    title(ctx,'D A K K A    /    M E L E E    0 1',640,55,21,'#fd6234')
    const text={ready:'PIT RAZOR',loading:'LOADING',won:'RAZOR DOWN',lost:'YOU DIED',paused:'PAUSED'}
    title(ctx,text[state],640,152,102,'#ffe7c2')
    box(ctx,0,494,1280,226,gradient(ctx,0,494,0,226,'#05040800','#070609f2','#070609'))
    title(ctx,state==='ready'?'CLICK TO FIGHT':state==='paused'?'CLICK TO RESUME':state==='loading'?'':'CLICK FOR A REMATCH',640,616,40,'#ff682c')
    title(ctx,'WASD   Move       Mouse / ← →   Turn       Click / Space   Fire       R   Reload       Esc   Pause',640,679,20,'#ebdacc')
  }
  title(ctx,muted?'M   SOUND OFF':'M   SOUND ON',1245,42,16,'#e3cebb','right')
}

reset()
state='loading'
box(ctx,0,0,1280,720,'#100d13')
title(ctx,'LOADING  /  PIT RAZOR',640,365,36,'#ff682c')
Promise.all(sprites.map(s=>s.decode())).then(()=>{
  state='ready'
  let last=performance.now()
  function tick(now){
    const elapsed=Math.min(.09,(now-last)/1000)
    last=now
    for(let left=elapsed;left>0;left-=1/120) update(Math.min(left,1/120))
    draw()
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
})
