import { strict as assert } from 'node:assert'
import test from 'node:test'
import { newProgress } from '../app/src/economy'
import { dropTow, flight, launch, solid } from '../app/src/flight'
import { level1 } from '../app/src/levels/01-preludon'
import { idle, type CargoKind, type GameState, type Input } from '../app/src/types'

function room():GameState {
  return {
    mode:'flight',tick:0,elapsed:0,level:{...level1,solids:[]},
    progress:newProgress(),camera:{x:472,y:140},events:[],enemies:[],shots:[],cargo:[],
    cells:0,part:false,message:'',messageTicks:0,
    player:{
      x:472,y:140,vx:0,vy:0,angle:0,fuel:100,maxFuel:100,shield:false,pilot:false,
      thrusting:false,boosting:false,tow:null,invulnerable:0,cooldown:0,launch:0,underwater:false,
    },
  }
}

function cargo(s:GameState,kind:CargoKind,dx=0,dy=31) {
  const home={x:s.player.x+dx,y:s.player.y+dy}
  const item={...home,home,id:s.cargo.length,kind,vx:0,vy:0,delivered:false,cooldown:0}
  s.cargo.push(item)
  return item
}

function run(s:GameState,updates=1,keys:Partial<Input>={}) {
  const input={...idle(),...keys}
  for(let j=0;j<updates*2;j++){
    s.tick++
    flight(s,input,idle())
  }
}

function close(actual:number,expected:number,tolerance=1e-6){
  assert.ok(Math.abs(actual-expected)<=tolerance,`${actual} differs from ${expected} by more than ${tolerance}`)
}

test('No-input launch returns through the deck at physics update 323',()=>{
  const s=room()
  s.level=level1
  launch(s)
  assert.deepEqual([s.player.x,s.player.y,s.player.vy],[635,191,-.75])
  run(s,100)
  close(s.player.y,80.453125)
  run(s,100)
  close(s.player.y,67.3984375)
  run(s,122)
  assert.deepEqual(s.events.map(e=>e.type),['launch'])
  run(s)
  assert.deepEqual(s.events.map(e=>e.type),['launch','dock'])
})

test('Leftward coast reaches Preludon cliff on update 356',()=>{
  const s=room()
  s.level=level1
  launch(s)
  run(s,8,{left:true})
  run(s,24,{thrust:true})
  run(s,323)
  close(s.player.x,133.25)
  close(s.player.y,247.22265625)
  assert.equal(s.player.invulnerable,0)
  run(s)
  assert.ok(s.player.vx>0)
  assert.ok(s.player.fuel<95)
  assert.equal(s.player.invulnerable,96)
})

test('A one-frame thrust and turn survives a gap between physics updates',()=>{
  const s=room()
  const pulse={...idle(),right:true,thrust:true}
  s.tick=1
  flight(s,pulse,pulse)
  s.tick=2
  flight(s,idle(),idle())
  close(s.player.angle,Math.PI/16)
  close(s.player.vx,3/512)
  run(s)
  close(s.player.angle,Math.PI/16)
  close(s.player.vx,3/512)
  assert.equal(s.player.thrusting,false)
})

// Independent one-second single-object flight captures from the supplied
// US game. Initial position (472,140), resting pod, one idle hook update.
test('Tow swing, cargo position and mass-dependent acceleration match controlled samples',()=>{
  const captures:[CargoKind,number,number,number,Partial<Input>,number,number,number,number,number][]=[
    ['shield',0,22,20,{thrust:true},473,136,63.289,0,32],
    ['shield',0,0,31,{thrust:true},472,133,64,0,32],
    ['shield',8,0,31,{thrust:true},482,144,74.699,-15,27],
    ['cell',8,0,31,{thrust:true},486,144,74.699,-15,27],
    ['cell',0,0,31,{thrust:true},472,130,64,0,32],
    ['map',0,0,31,{thrust:true},472,137,64,0,32],
    ['shield',0,16,22,{thrust:true,right:true},477,146,61.652,3,32],
    ['shield',24,0,31,{thrust:true},459,145,54.504,14,28],
    ['shield',0,22,20,{},472,145,56.402,11,30],
  ]
  for(const [kind,heading,dx,dy,input,x,y,theta,cx,cy] of captures){
    const s=room(),p=s.player
    p.angle=heading*Math.PI/16
    const item=cargo(s,kind,dx,dy)
    run(s)
    assert.equal(p.tow,item.id)
    run(s,30,input)
    close(Math.floor(p.x),x,1)
    close(Math.floor(p.y),y,1)
    close(p.tether!.angle,theta,.001)
    close(item.x-p.x,cx)
    close(item.y-p.y,cy)
  }
})

test('Down releases before shield acquisition, shield then blocks hook until lowered',()=>{
  const s=room()
  const item=cargo(s,'shield',0,20)
  run(s)
  run(s,2,{down:true})
  assert.equal(s.player.tow,null)
  assert.equal(s.player.shield,false)
  run(s)
  assert.equal(s.player.tow,item.id)
  s.progress.equipped=['shield']
  run(s,1,{down:true})
  run(s,2)
  assert.equal(s.player.shield,true)
  assert.equal(s.player.tow,null)
  run(s,1,{up:true})
  assert.equal(s.player.tow,item.id)
  assert.equal(s.player.shield,false)
})

test('Crossing the dock capture column releases the load, lowers it and awards it once',()=>{
  const s=room(),p=s.player
  const item=cargo(s,'cell')
  run(s)
  p.x=level1.dock.x+6
  p.y=level1.dock.y-85
  run(s)
  assert.equal(p.tow,null)
  assert.equal(item.delivered,false)
  close(item.x,level1.dock.x)
  run(s,55)
  assert.equal(item.delivered,true)
  assert.deepEqual(s.events.map(e=>e.type),['hook','release','deliver'])
})

test('A cable may swing behind rock, but its cargo stays reachable after ejection',()=>{
  const s=room()
  const item=cargo(s,'cell',0,12)
  s.level.solids=[[{x:410,y:156},{x:540,y:156},{x:540,y:210},{x:410,y:210}]]
  run(s,2)
  assert.ok(solid(s.level,item.x,item.y))
  dropTow(s,true)
  assert.equal(s.player.tow,null)
  assert.equal(solid(s.level,item.x,item.y,5),false)
  run(s)
  assert.equal(s.player.tow,item.id)
})

test('Pilot thrust is independent of facing, has no fuel cost and can reclaim a spare',()=>{
  const s=room(),p=s.player
  p.pilot=true
  cargo(s,'cell')
  run(s,1,{left:true,thrust:true})
  close(p.vx,-38/512)
  close(p.vy,-36/512)
  close(p.angle,-Math.PI/2)
  assert.equal(p.tow,null)
  assert.equal(p.fuel,100)
  const spare=cargo(s,'life',0,1)
  run(s)
  assert.equal(p.pilot,false)
  assert.equal(spare.delivered,true)
  assert.equal(s.progress.lives,4)
})

test('Efficient engines halve thrust costs, shields stack and momentum killer brakes on release',()=>{
  const s=room(),p=s.player
  s.level.gravity=0
  s.progress.equipped=['booster','engine','shield']
  run(s,1,{down:true,thrust:true,select:true})
  close((100-p.fuel)*224*256/100,9)
  close(p.vy,-64/512)
  assert.equal(p.boosting,true)
  s.progress.equipped=['killer','shield']
  run(s,1,{up:true})
  close(p.vy,-32/512)
  run(s)
  close(p.vy,0)
  s.progress.equipped=['double']
  run(s,1,{thrust:true})
  close(p.vy,-64/512)
})

test('Tilt changes the lift of a cell on Chorlton and Miplezur',()=>{
  // Compare one second of thrust from rest. The alternate route can leave
  // the player without boosters, so this asymmetry affects progression.
  for(const [planet,heading,y] of [[7,0,154],[7,31,148],[12,0,131],[12,31,106]]){
    const s=room()
    s.level.id=planet
    s.level.gravity=(planet===7 ? 8:18)/1024
    if(planet===12)s.progress.equipped=['double']
    s.player.angle=heading*Math.PI/16
    s.player.y=153
    s.player.tow=cargo(s,'cell',0,32).id
    run(s,30,{thrust:true})
    assert.equal(Math.floor(s.player.y),y)
  }
})

test('Shield and super shield attenuate terrain hits, Cyberzone collisions are harmless',()=>{
  for(const [mode,damage] of [['pod',24],['shield',3],['superShield',1.5],['cyberzone',0]] as const){
    const s=room(),p=s.player
    p.vx=-.75
    p.x=8
    p.shield=mode==='shield'||mode==='superShield'
    if(mode==='superShield')s.progress.equipped=['superShield']
    if(mode==='cyberzone')s.bonus={time:100,collected:0,total:10,kind:'cyberzone'}
    run(s)
    close(p.vx,.375)
    close(s.events.find(e=>e.type==='impact')!.value!,damage*100/224)
    assert.equal(p.invulnerable,mode==='pod'?96:0)
  }
})

test('Submerged field reversals, inverted gravity and anti-gravity',()=>{
  const s=room(),p=s.player
  Object.assign(s.level,{id:12,height:6200,gravity:18/1024,water:[{x:0,y:2048,width:1024,height:1536}]})
  p.y=2120
  run(s)
  close(p.vy,-6/512)
  assert.equal(p.underwater,true)
  p.y=3800
  run(s)
  close(p.vy,2/512)
  assert.equal(p.underwater,false)
  assert.deepEqual(s.events.map(e=>e.type),['splash','splash'])
  p.anti=true
  s.progress.weapon='anti'
  run(s)
  close(p.vy,2/512)
  p.anti=false
  Object.assign(s.level,{id:8,gravity:-6/1024})
  run(s)
  close(p.vy,-4/512)
})

test('The nine-swing bonus turns a gem into a spent crystal and awards one life',()=>{
  const s=room()
  s.level.gravity=0
  const item=cargo(s,'gem')
  run(s)
  const t=s.player.tether!
  for(let k=0;k<10;k++){
    t.angle=65
    run(s)
    t.angle=114
    run(s)
  }
  assert.equal(item.kind,'crystal')
  assert.equal(s.progress.lives,5)
  assert.equal(s.progress.score,9775)
  assert.equal(s.progress.money,s.progress.score)
})
