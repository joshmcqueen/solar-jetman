import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../app/src/game'
import { FixedClock } from '../app/src/clock'
import { solid } from '../app/src/collision'
import { newProgress, gear, advance } from '../app/src/economy'
import { levels } from '../app/src/levels.ts'
import { flyFinale } from './fixtures/finale'
import { idle, type CargoKind, type Gear, type Input, type Level, type Point, type Mode, type Warp } from '../app/src/types'

// Independent connectivity check. Rasterize the actual solid polygons, close
// sub-pod gaps and flood from the dock or chamber entrance. This catches
// sealed tunnels even when a transition test places cargo at its destination.
// It doesn't claim a live player can steer a swinging payload along every path.
function reachable(level:Level, origin:Point) {
  const cell = 4
  const width = level.width/cell, height = level.height/cell
  const rock = new Uint8Array(width*height)
  for (const ring of level.solids) {
    const spans: number[][] = []
    let a = ring[ring.length-1]
    for (const b of ring) {
      const top = Math.ceil(Math.min(a.y,b.y)/cell - .5)
      const bottom = Math.ceil(Math.max(a.y,b.y)/cell - .5)
      for (let y=top; y<bottom; ++y) {
        const x = a.x + ((y+.5)*cell - a.y)*(b.x-a.x)/(b.y-a.y)
        const row = spans[y] ??= []
        row.push(Math.ceil(x/cell - .5))
      }
      a=b
    }
    spans.forEach((xs,y)=>{
      xs.sort((a,b)=>a-b)
      for (let j=0;j<xs.length;j+=2) rock.fill(1,y*width+xs[j],y*width+xs[j+1])
    })
  }
  // Require empty cells above, below and either side. Keep a sentinel border.
  const map = new Uint8Array(rock.length).fill(1)
  for (let y=1; y<height-1; ++y) for (let x=1; x<width-1; ++x) {
    const n=y*width+x
    if (!(rock[n]|rock[n-1]|rock[n+1]|rock[n-width]|rock[n+width])) map[n]=0
  }
  const queue = new Uint32Array(rock.length)
  let end=0
  function visit(n:number) {
    if (map[n]===0) {
      map[n]=2
      queue[end++]=n
    }
  }
  visit(Math.floor(origin.y/cell)*width + Math.floor(origin.x/cell))
  for (let head=0;head<end;++head) {
    const i = queue[head]
    visit(i-width)
    visit(i+width)
    visit(i+1)
    visit(i-1)
    if (level.wrap) {
      if (i%width===1) visit(i+width-3)
      if (i%width===width-2) visit(i-width+3)
    }
  }
  return (p: Point)=>{
    const x = Math.floor(p.x/cell), y = Math.floor(p.y/cell)
    for (let j=y-3;j<=y+3;++j) for (let i=x-3;i<=x+3;++i) {
      if (i>=0 && i<width && map[j*width+i]===2) return true
    }
    return false
  }
}

test('Every planet has open paths to its fuel and portal, and every part chamber connects to its collector', ()=>{
  for (const level of levels.slice(0,26)) {
    const portal = level.warps.find(w=>w.kind==='portal')
    assert.ok(portal, 'Missing portal in '+level.id)
    const planet = level.id<=13
    const from = planet ? { x:level.dock.x, y:level.dock.y-32 } : portal
    const open = reachable(level,from)
    const pickups = level.cargo.filter(c=>c.kind===(planet?'cell':'part'))
    const targets = planet ? [portal] : level.warps.filter(w=>w.kind==='wormhole')
    assert.ok(pickups.length >= (planet ? level.cells : 1), 'Not enough pickups in '+level.id)
    assert.ok(targets.length>0, 'Missing destination in '+level.id)
    for (const p of [...targets,...pickups]) {
      assert.ok(open(p), 'Room '+level.id+' seals off '+p.kind+' at '+p.x+', '+p.y)
    }
  }
})

// Run each input through the browser's real clock. Long-distance positioning
// is controlled in these tests. All deliveries, exits, rewards, shops, deaths,
// retries and mode changes are processed by the game itself.
class Run {
  readonly game: Game
  readonly clock = new FixedClock()
  constructor(readonly hz:60|120=60, game=new Game()) { this.game=game }
  get s(){return this.game.s}
  tick(keys:Partial<Input>={}, count=1) {
    const input = {...idle(),...keys}
    let steps=0
    for (let i=0;i<count*this.hz/60;++i) this.clock.advance(1/this.hz,()=>{
      this.game.step(input)
      steps++
    })
    assert.equal(steps,count)
  }
  until(test:()=>boolean, description:string, limit=180) {
    for (let i=0; i<limit && !test(); ++i) this.tick()
    assert.ok(test(), 'Expected '+description+' in room '+this.s.level.id+' ('+this.s.mode+', '+this.s.message+')')
  }
  mode(mode:Mode) { assert.equal(this.s.mode,mode,'Room '+this.s.level.id+' · '+this.s.message) }
  click(label:string) {
    const options=this.game.view().items
    const index=options.findIndex(i=>i.label===label && !i.disabled)
    assert.notEqual(index,-1,'Expected '+label+' in '+options.map(i=>i.label).join(', '))
    this.game.choose(index)
  }
  start() {
    this.mode('title')
    this.click('Play')
    this.mode('intro')
    this.game.choose(0)
    this.land()
  }
  land(equip?:Gear) {
    if(this.s.mode==='shop') this.click('Continue')
    this.mode('briefing')
    this.click('Land')
    this.mode('landing')
    this.game.choose(0)
    if(equip) {
      this.click('Equip pod')
      this.click(gear[equip].name)
      this.click('Launch')
    } else if(this.s.mode==='dock') this.click('Explore')
    this.mode('flight')
    this.until(()=>this.s.player.launch===0,'release from launcher')
  }
  place(p:Point,dx=0,dy=0) {
    const x=p.x+dx, y=p.y+dy
    Object.assign(this.s.player,{x,y,vx:0,vy:0,shield:false,tow:null})
    this.s.camera={x,y}
  }
  cargo(kind:CargoKind) {
    const c=this.s.cargo.find(c=>c.kind===kind&&!c.delivered)
    assert.ok(c,'Missing '+kind+' in room '+this.s.level.id)
    return c
  }
  warp(kind:Warp['kind'],to?:number) {
    const w=this.s.level.warps.find(w=>w.kind===kind&&(to===undefined||w.to===to))
    assert.ok(w,'Missing '+kind+' in room '+this.s.level.id)
    return w
  }
  hook(kind:CargoKind) {
    const c=this.cargo(kind)
    for(let k=0;k<16;++k) {
      const x=c.x+Math.round(24*Math.sin(k*Math.PI/8))
      const y=c.y-Math.round(24*Math.cos(k*Math.PI/8))
      if(solid(this.s.level,x,y,8)) continue
      if(this.s.enemies.some(e=>!e.dead&&Math.max(Math.abs(e.x-x),Math.abs(e.y-y))<e.radius+8)) continue
      if(this.s.level.warps.some(w=>Math.hypot(w.x-x,w.y-y)<21)) continue
      if(this.s.cargo.some(o=>o!==c&&!o.delivered&&Math.hypot(o.x-x,o.y-y)<33)) continue
      this.place({x,y})
      this.until(()=>this.s.player.tow===c.id,'hook '+kind,4)
      return c
    }
    assert.fail('No unobstructed approach to '+kind+' in room '+this.s.level.id)
  }
  deliver(kind:CargoKind) {
    const c=this.hook(kind)
    // Test actual lift under the higher gravity encountered on the shortcut.
    // A single step left of vertical gives the unboosted pod enough thrust.
    if(kind==='cell' && !this.s.cells && [7,12].includes(this.s.level.id)){
      const before=this.s.player.y
      this.tick({thrust:true,left:true},2)
      this.tick({thrust:true,select:true},24)
      assert.ok(this.s.player.y<before,'No cell lift on '+this.s.level.name)
      assert.equal(this.s.player.tow,c.id)
    }
    const target = kind==='part' ? this.warp('wormhole') : this.s.level.dock
    // Transport the attached pair and align the cable through open space.
    const x=target.x, y=target.y-2
    for(let i=0;i<8;i++){
      const dx=Math.round(32*Math.sin(i*Math.PI/4)), dy=Math.round(32*Math.cos(i*Math.PI/4))
      if(solid(this.s.level,x-dx,y-dy,8)) continue
      Object.assign(this.s.player,{x:x-dx,y:y-dy,vx:0,vy:0,tether:undefined})
      Object.assign(c,{x,y,vx:0,vy:0})
      break
    }
    this.until(()=>c.delivered,'delivery of '+kind)
    assert.equal(this.s.player.tow,null)
  }
  dock() {
    this.place(this.s.level.dock)
    this.s.player.vy=.5
    this.until(()=>this.s.mode==='dock','docking')
  }
  takeExit(destination:number) {
    const gate=this.warp('warp',destination)
    if(gate.hidden) {
      const orb=this.s.enemies.find(e=>e.variant===95)
      assert.ok(orb)
      this.place(orb,0,36)
      this.tick() // Let the native activation window catch up with the test placement.
      this.tick({fire:true})
      this.until(()=>orb.dead,'shot opens the warp')
    }
    this.place(gate)
    this.until(()=>this.s.mode==='depart','warp to '+destination)
    this.game.choose(0)
    this.land()
    assert.equal(this.s.level.id,destination)
    assert.equal(this.s.progress.parts.length,destination===13?10:destination-1)
  }
  recover() {
    const lives=this.s.progress.lives
    const {dock,gravity}=this.s.level
    if(this.s.player.x!==dock.x) this.place(dock,0,-42)
    this.s.player.fuel=0
    this.until(()=>this.s.player.pilot,'pilot ejection')
    // After ejection these are only button inputs, including in the inverted field.
    this.tick({fire:true})
    assert.ok(this.s.shots.some(q=>q.owner==='player'&&q.angle===Math.PI/2))
    for(let n=0;n<90&&this.s.mode==='flight';++n) {
      this.tick({down:gravity>=0,thrust:gravity<0})
    }
    this.mode('dock')
    this.tick()
    assert.equal(this.s.progress.lives,lives)
    assert.ok(!this.game.view().items.some(i=>i.label==='Blast off'))
    this.click('Explore')
    this.until(()=>this.s.player.launch===0,'relaunch')
    assert.equal(this.s.player.pilot,false)
  }
  complete() {
    const { id,cells } = this.s.level
    assert.equal(this.s.progress.planet,id)
    assert.equal(this.s.cells,0)
    assert.equal(this.s.part,false)
    for (let n=0;n<cells;++n) {
      this.deliver('cell')
      assert.equal(this.s.cells,n+1)
    }
    this.place(this.warp('portal'))
    this.until(()=>this.s.level.id===id+13,'entry to part chamber')
    this.deliver('part')
    assert.ok(this.s.part)
    assert.deepEqual(this.s.progress.parts,Array.from({length:id===13?11:id},(_,i)=>i+1))
    if (id===12) {
      this.mode('assembly')
      this.click('Launch')
      this.mode('finale')
      assert.equal(this.s.level.id,27)
      return
    }
    this.place(this.warp('portal'))
    this.until(()=>this.s.mode==='bonus','Cyberzone')
    assert.equal(this.s.level.id,id+29)
    assert.equal(this.s.bonus?.kind,'cyberzone')
    this.until(()=>this.s.mode==='flight','Cyberzone timeout',1600)
    assert.equal(this.s.level.id,id)
    assert.equal(this.s.cells,cells)
    assert.ok(this.s.part)
    this.dock()
    if (id===1) {
      this.click('Explore')
      this.until(()=>this.s.player.launch===0,'optional second sortie')
      this.dock()
    }
    this.click('Blast off')
    this.mode('depart')
    this.game.choose(0)
    assert.equal(this.s.progress.planet,id===13?12:id+1)
  }
}

test('Launch, coast, rotate and shoot give identical simulation and event histories at 60 and 120 Hz',()=>{
  function fly(hz:60|120) {
    const r=new Run(hz)
    r.start()
    const history=[]
    const heading=r.s.player.angle
    for(let i=0;i<180;++i) {
      r.tick({thrust:i<40,right:i<15,left:i>=60&&i<90,fire:i%24===0})
      const {player,shots,camera,events,tick}=r.s
      history.push(structuredClone({player,shots,camera,events,tick}))
    }
    assert.ok(history.some(h=>h.shots.length))
    assert.ok(history.some(h=>h.player.thrusting))
    assert.ok(history.some(h=>h.player.angle!==heading))
    return history
  }
  assert.deepEqual(fly(60),fly(120))
})

test('Shield recovery, release, pilot rescue, pause and map controls survive room transitions',()=>{
  const r=new Run()
  r.start()
  r.tick({start:true})
  r.mode('pause')
  const frozen = r.s.tick
  r.tick({select:true})
  r.mode('pause')
  r.tick({},30)
  assert.equal(r.s.tick,frozen)
  r.click('Resume')
  r.tick()
  r.deliver('shield')
  assert.equal(r.s.progress.owned.shield,1)
  r.hook('cell')
  r.tick({down:true},4)
  assert.equal(r.s.player.tow,null)
  assert.ok(r.s.player.shield)
  r.tick({up:true},4)
  assert.ok(!r.s.player.shield)
  r.recover()
  assert.equal(r.s.progress.owned.shield,1)
  assert.ok(!r.s.cargo.some(c=>c.kind==='shield'&&!c.delivered))
  r.complete()
  r.mode('shop')
  const cost=gear.homing.price
  const before=r.s.progress.money
  r.click(gear.homing.name)
  assert.equal(r.s.progress.money,before-cost)
  r.land()
  assert.equal(r.s.progress.owned.homing,1)
  r.dock()
  r.click('Equip pod')
  r.click(gear.homing.name)
  r.click('Launch')
  r.until(()=>r.s.player.launch===0,'armed launch')
  assert.equal(r.s.progress.weapon,'homing')
  r.deliver('booster')
  r.deliver('map')
  r.tick({start:true})
  r.mode('pause')
  r.tick({select:true})
  r.mode('map')
  r.game.back()
  r.click('Resume')
  r.tick({select:true,thrust:true},4)
  assert.ok(r.s.player.boosting)
  r.tick()
  r.tick({select:true,fire:true},4)
  assert.ok(r.s.progress.ammo<100)
  r.complete()
  assert.equal(r.s.progress.owned.shield,1)
  assert.equal(r.s.progress.owned.map,1)
  assert.equal(r.s.progress.owned.booster,1)
})

test('Planet checkpoint restores permanent gear by password and spare packs by Continue',()=>{
  let saved=''
  const storage={read:()=>saved,write:(data:string)=>{saved=data}}
  const r=new Run(60,new Game(storage))
  const p=newProgress()
  advance(p,4)
  p.owned.shield=1
  p.equipped.push('shield')
  p.owned.homing=3
  r.game.begin(p)
  const code=r.game.view().password
  assert.ok(code)
  const resumed = new Run(60,new Game(storage))
  resumed.click('Continue')
  assert.deepEqual(resumed.s.progress,p)
  const restored = new Run()
  restored.click('Password')
  for(const key of code) restored.game.type(key)
  restored.tick({start:true})
  restored.mode('shop')
  restored.click('Continue')
  restored.mode('briefing')
  assert.equal(restored.s.progress.planet,4)
  assert.equal(restored.s.progress.owned.shield,1)
  assert.equal(restored.s.progress.owned.homing,undefined)
  assert.equal(restored.s.progress.score,p.score)
})

function regular(hz:60|120) {
  const r=new Run(hz)
  r.start()
  for (let id=1;id<=12;++id) {
    if(id>1) r.land()
    assert.equal(r.s.level.id,id)
    r.recover()
    if(id===1) r.deliver('shield')
    if(id===2) {
      r.deliver('booster')
      r.deliver('map')
    }
    r.complete()
  }
  return r
}

test('Regular campaign clears every required planet, then defeats the guardian at both refresh rates',()=>{
  const a=regular(60), b=regular(120)
  for(const r of [a,b]) {
    flyFinale(r.game,input=>r.tick(input))
    r.mode('ending')
    assert.equal(r.s.finale?.phase,'won')
    assert.equal(r.s.enemies.filter(e=>e.kind==='boss'&&e.dead).length,5)
  }
  assert.deepEqual(a.s.progress,b.s.progress)
  assert.equal(a.s.progress.parts.length,12)
  assert.deepEqual(a.s.finale,b.s.finale)
  assert.deepEqual(a.s.player,b.s.player)
  assert.equal(a.s.tick,b.s.tick)
  a.click('Title screen')
  a.mode('title')
})

function alternate(hz:60|120) {
  const r=new Run(hz)
  r.start()
  r.deliver('shield')
  r.deliver('crystal')
  r.takeExit(7)
  assert.equal(r.s.progress.owned.shield,1)
  assert.ok(r.s.progress.money>=1500)
  r.complete()
  r.mode('shop')
  r.click(gear.homing.name)
  r.click(gear.double.name)
  r.land()
  assert.equal(r.s.level.id,8)
  assert.ok(r.s.level.gravity<0)
  const balance=r.s.progress.money
  r.takeExit(13)
  assert.equal(r.s.progress.money,balance)
  assert.equal(r.s.progress.owned.homing,1)
  assert.equal(r.s.progress.owned.double,1)
  assert.equal(r.s.progress.owned.shield,1)
  r.recover()
  r.complete()
  r.click('Continue')
  const checkpoint=structuredClone(r.s.progress)
  r.land('double')
  assert.equal(checkpoint.planet,12)
  assert.equal(checkpoint.parts.length,11)
  r.complete()
  r.mode('finale')
  r.tick({fire:true,right:true},10)
  assert.ok(r.s.finale && r.s.finale.scroll>0)
  r.until(()=>r.s.mode==='gameover','collision with scrolling terrain',8100)
  r.click('Retry')
  r.mode('briefing')
  assert.deepEqual(r.s.progress,checkpoint)
  assert.equal(r.s.cells,0)
  assert.equal(r.s.part,false)
  assert.equal(r.s.finale,undefined)
  r.land('double')
  r.complete()
  flyFinale(r.game,input=>r.tick(input))
  r.mode('ending')
  return r
}

test('Hidden route 1 → 7 → 8 → 13 → 12 preserves gear, retries at Miplezur and reaches the ending',()=>{
  const a=alternate(60), b=alternate(120)
  assert.deepEqual(a.s.progress,b.s.progress)
  assert.deepEqual(a.s.finale,b.s.finale)
  assert.equal(a.s.tick,b.s.tick)
})

test('Pilot death consumes a life, replaces the pod, and last loss restores the planet checkpoint on retry',()=>{
  const r=new Run()
  const progress={...newProgress(),lives:2}
  r.game.begin(progress)
  r.land()
  r.deliver('shield')
  for(let n=0;n<2;++n) {
    r.place(r.s.level.dock,0,-70)
    r.s.player.fuel=0
    r.until(()=>r.s.player.pilot,'ejection')
    r.s.player.fuel=0
    r.until(()=>r.s.mode==='gameover'||!r.s.player.pilot,'life loss',400)
    if(!n) {
      r.mode('flight')
      assert.equal(r.s.progress.lives,1)
      assert.equal(r.s.progress.owned.shield,1)
    }
  }
  r.mode('gameover')
  r.click('Retry')
  assert.equal(r.s.progress.lives,2)
  assert.equal(r.s.progress.owned.shield,undefined)
  assert.ok(r.cargo('shield'))
})

test('Unfueled portals stay locked and all three secret gem runs return to the same planet',()=>{
  for(const planet of [1,5,9]) {
    const r=new Run()
    r.game.begin({...newProgress(),planet})
    r.land()
    r.place(r.warp('portal'))
    r.tick({},4)
    assert.equal(r.s.level.id,planet)
    assert.ok(!r.s.part)
    r.place(r.warp('bonus'))
    r.until(()=>r.s.mode==='bonus','secret gem room')
    assert.equal(r.s.bonus?.kind,'bonus')
    r.until(()=>r.s.mode==='flight','bonus timeout',2400)
    assert.equal(r.s.level.id,planet)
    assert.equal(r.s.cells,0)
    assert.ok(!r.s.part)
    assert.ok(r.cargo('cell'))
    r.tick({},4)
    r.mode('flight')
  }
})

test('Both junctions and the Corso Qwero orb lead to the correct planets',()=>{
  for(const [planet,room,destinations] of [[3,28,[5,6,7]],[6,29,[9,10]],[4,0,[11]]] as const) {
    for(const dest of destinations) {
      const r=new Run()
      r.game.begin({...newProgress(),planet})
      r.land()
      if(room) {
        r.place(r.warp('bonus',room))
        r.until(()=>r.s.level.id===room,'junction '+room)
      }
      r.takeExit(dest)
    }
  }
})

test('Mexomorf reflects the pod at its reservoir surface',()=>{
  const r=new Run()
  r.game.begin({...newProgress(),planet:2})
  r.land()
  const {player}=r.s
  r.place({x:600,y:2804})
  player.vy=1
  r.tick({},8)
  assert.ok(player.vy<0)
  assert.ok(player.y<2816)
  assert.ok(!player.underwater)
})

test('Chorlton allows underwater towing and remote delivery while its main portal stays locked',()=>{
  const r=new Run()
  r.game.begin({...newProgress(),planet:7})
  r.land()
  r.hook('cell')
  const {player}=r.s
  // Cross the water line with the cable still attached.
  Object.assign(player,{x:4032,y:2559,vy:1,vx:0})
  r.tick({},8)
  assert.ok(player.underwater)
  assert.equal(player.tow,r.cargo('cell').id)
  const target=r.s.level.warps.find(w=>w.kind==='wormhole'&&w.y>=2560)!
  Object.assign(player,{x:target.x,y:target.y-32,vx:0,vy:0,tether:undefined})
  const cell=r.cargo('cell')
  Object.assign(cell,{x:target.x,y:target.y})
  r.until(()=>cell.delivered,'fuel delivery through a wormhole')
  assert.equal(r.s.cells,1)
  assert.equal(player.tow,null)
  r.place(r.warp('portal'))
  r.tick({},4)
  assert.equal(r.s.level.id,7)
})

test('A retreat from the vault preserves delivered fuel and leaves the part available on reentry',()=>{
  const r=new Run()
  r.start()
  r.deliver('cell')
  r.place(r.warp('portal'))
  r.until(()=>r.s.level.id===14,'vault')
  const part={...r.cargo('part')}
  r.place(r.warp('portal'),0,36)
  r.tick({},4)
  r.place(r.warp('portal'))
  r.until(()=>r.s.level.id===1,'retreat to Preludon')
  r.mode('flight')
  assert.equal(r.s.cells,1)
  assert.equal(r.s.part,false)
  assert.ok(!r.s.cargo.some(c=>c.kind==='cell'&&!c.delivered))
  r.dock()
  assert.ok(!r.game.view().items.some(i=>i.label==='Blast off'))
  r.click('Explore')
  r.until(()=>r.s.player.launch===0,'second launch')
  r.place(r.warp('portal'))
  r.until(()=>r.s.level.id===14,'vault reentry')
  assert.deepEqual(r.cargo('part'),part)
  r.deliver('part')
  assert.deepEqual(r.s.progress.parts,[1])
})

test('Buttons alone can lose the first pod, fire in the suit, dock and launch a replacement',()=>{
  const r=new Run()
  for(let n=0;n<4;n++) {
    r.tick({start:true})
    r.tick()
  }
  r.mode('flight')
  const lives=r.s.progress.lives
  // Sustained thrust keeps the pod near the ceiling, in the line of enemy fire.
  for(let n=0;n<3600&&!r.s.player.pilot;n++) r.tick({thrust:true})
  assert.ok(r.s.player.pilot)
  r.tick({fire:true})
  assert.ok(r.s.events.some(e=>e.type==='shot'))
  for(let n=0;n<240&&r.s.mode==='flight';n++) r.tick({down:true})
  r.mode('dock')
  assert.equal(r.game.view().items[r.game.index].label,'Explore')
  r.tick({start:true})
  r.mode('flight')
  assert.ok(!r.s.player.pilot)
  assert.equal(r.s.player.fuel,r.s.player.maxFuel)
  assert.equal(r.s.progress.lives,lives)
})

test('A long Start or Escape press changes pause state just once',()=>{
  const game=new Game()
  game.fly()
  for(const key of ['start','back'] as const){
    const input={...idle(),[key]:true}
    const tick=game.s.tick
    for(let i=0;i<24;i++)game.step(input)
    assert.equal(game.s.mode,'pause')
    assert.equal(game.s.tick,tick)
    game.step()
    for(let i=0;i<24;i++)game.step(input)
    assert.equal(game.s.mode,'flight')
    assert.equal(game.s.tick,tick+23)
    game.step()
  }
})

test('The pilot count changes on frame 192 and control returns on frame 344 after death',()=>{
  const game=new Game()
  game.fly()
  const s=game.s
  Object.assign(s.player,{pilot:true,launch:0,fuel:0,invulnerable:0,x:412,y:100})
  game.step()
  assert.equal(s.recovery,344)
  for(let i=0;i<191;i++)game.step()
  assert.equal(s.progress.lives,4)
  game.step()
  assert.equal(s.progress.lives,3)
  for(let i=0;i<151;i++)game.step()
  assert.ok(s.player.pilot)
  game.step()
  assert.ok(!s.player.pilot)
  assert.equal(s.player.fuel,s.player.maxFuel)
  assert.equal(s.progress.lives,3)
})

test('The last Trading Post warns players missing both boosters and a lifting pack',()=>{
  const game=new Game()
  game.begin({...newProgress(),planet:12},true)
  assert.match(game.view().text??'',/Double Strength Thrusters/)
  game.choose(game.view().items.findIndex(g=>g.label==='Double Strength Thrusters'))
  assert.equal(game.view().text,undefined)
})
