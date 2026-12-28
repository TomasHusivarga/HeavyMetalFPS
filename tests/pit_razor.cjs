const {test} = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')

function duel(){
  const context = vm.createContext({
    media:{sounds:{},sprites:[]},
    document:{querySelector:()=>({getContext:()=>({}),focus(){}})}
  })
  const source = fs.readFileSync(path.join(__dirname,'../demo/duel.js'),'utf8')
  vm.runInContext(source.slice(0,source.indexOf('canvas.onclick'))+';start()',context)
  return code=>vm.runInContext(code,context)
}

test('A missed shot consumes a shell and reload blocks fire until latched',()=>{
  const run=duel()
  run('player.a=Math.PI; shoot(); for(let i=0;i<60;i++)update(1/120); reload(); shoot()')
  assert.equal(run('player.shells'),1)
  assert.equal(run('enemy.hp'),100)
  run('for(let i=0;i<128;i++)update(1/120)')
  assert.equal(run('player.shells'),2)
})

test('A sidestep during wind-up avoids a committed swing',()=>{
  for(const dodge of [true,false]){
    const run=duel()
    run('while(!enemy.attack)update(1/120)')
    if(dodge) run("keys.add('KeyD')")
    run('for(let i=0;i<60;i++)update(1/120)')
    assert.equal(run('player.hp'),dodge?100:75)
  }
})

test('A point blank blast interrupts a swing and ends the duel',()=>{
  const run=duel()
  run('while(!enemy.attack)update(1/120); shoot(); for(let i=0;i<120;i++)update(1/120)')
  assert.equal(run('state'),'won')
  assert.equal(run('player.hp'),100)
  run('start()')
  assert.equal(run('enemy.hp'),100)
})
