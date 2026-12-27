import test from 'node:test'
import assert from 'node:assert/strict'
import { levels } from '../app/src/levels'
import { flight } from '../app/src/flight'
import { type GameState, type Point, type Enemy, type Warp, idle } from '../app/src/types'
import { displayWarps, resetWarps, warps } from '../app/src/warps'
import { Game } from '../app/src/game'
import { newProgress } from '../app/src/economy'

function room(id:number):GameState {
  const level=levels[id-1]
  const p=level.dock
  return {
    mode:'flight', tick:0, elapsed:0, level,
    progress:{planet:id,lives:4,pod:'standard',money:1000,score:1000,ammo:100,weapon:null,owned:{},equipped:[],parts:[]},
    player:{...p,vx:0,vy:0,fuel:100,maxFuel:100,angle:0,shield:false,tow:null,launch:0,invulnerable:0,
      underwater:false,thrusting:false,boosting:false,pilot:false,cooldown:0},
    cargo:level.cargo.map((c,id)=>({...c,id,home:c,vx:0,vy:0,delivered:false,cooldown:0})),
    enemies:level.enemies.map((e,id):Enemy=>({...e,id,home:e,vx:0,vy:0,hp:1,angle:0,radius:7,timer:0,cooldown:0,flash:0,dead:false})),
    shots:[], events:[], camera:{...p}, cells:0, part:false,message:'',messageTicks:0,
  }
}
function tick(s:GameState,count=1) {
  while(count-->0){
    s.elapsed++
    s.tick++
    s.events=[]
    warps(s,idle(),idle())
  }
  return s.events.find(e=>e.type==='travel')
}
function gate(s:GameState,kind:Warp['kind']): Warp {
  const result=displayWarps(s).find(w=>w.kind===kind)
  assert.ok(result)
  return result
}
function at(s:GameState,g:Point,x=0,y=0) {
  Object.assign(s.player,{x:g.x+x,y:g.y+y})
}

test('Every planet requires enough cells and shields down before the large portal accepts a pod',()=>{
  for(let planet=1;planet<=13;planet++){
    const s=room(planet)
    const g=gate(s,'portal')
    at(s,g)
    s.cells=s.level.cells-1
    assert.equal(tick(s),undefined)
    s.cells++
    s.player.shield=true
    assert.equal(tick(s),undefined)
    s.player.shield=false
    s.player.tow=0
    assert.equal(tick(s),undefined)
    s.player.tow=null
    assert.equal(tick(s)?.value,planet+13)
  }
})

test('Each vault can be left without the part, or after delivery for the Cyberzone',()=>{
  for(let id=14;id<=26;id++){
    const s=room(id)
    resetWarps(s)
    const g=gate(s,'portal')
    assert.equal(tick(s),undefined,'entry immediately sent player back')
    at(s,g,40)
    tick(s)
    at(s,g)
    assert.equal(tick(s)?.value,id-13)
    s.part=true
    const transition=tick(s)
    assert.equal(transition?.value,id+16)
    assert.equal(transition?.kind,'cyberzone')
  }
})

test('Active tether sends a load once, at less than 16 pixels on each axis',()=>{
  const s=room(2)
  const g=gate(s,'wormhole')
  const map=s.cargo.find(c=>c.kind==='map')!
  map.x=g.x+16
  map.y=g.y-15
  s.player.tow=map.id
  tick(s)
  assert.ok(!map.delivered)
  map.x--
  s.player.tow=null
  tick(s)
  assert.ok(!map.delivered,'loose cargo was delivered')
  s.player.tow=map.id
  tick(s)
  assert.ok(map.delivered)
  assert.equal(s.player.tow,null)
  assert.equal(s.events.filter(e=>e.type==='deliver').length,1)
  assert.equal(s.events.find(e=>e.type==='deliver')!.id,map.id)
  tick(s)
  assert.ok(!s.events.length)
  for(const c of s.cargo.filter(c=>c.kind==='life'||c.kind==='orb')){
    c.x=g.x
    c.y=g.y
    s.player.tow=c.id
    tick(s)
    assert.ok(!c.delivered)
  }
})

test('Wormholes recover an ejected pilot on a planet, but not inside a part chamber',()=>{
  for(const id of [2,14]){
    const s=room(id)
    at(s,gate(s,'wormhole'))
    s.player.pilot=true
    tick(s)
    assert.equal(s.events.some(e=>e.type==='dock'),id===2)
  }
})

test('Nippon tows a functional receiver using the same flight physics as a part',()=>{
  const s=room(2)
  s.progress.pod='nippon'
  resetWarps(s)
  const g=gate(s,'wormhole')
  const home={x:g.x,y:g.y}
  at(s,g,0,-20)
  s.tick=2
  flight(s,idle(),idle())
  assert.equal(s.cargo.find(c=>c.id===s.player.tow)?.kind,'wormhole')
  s.tick=4
  flight(s,idle(),idle())
  tick(s)
  assert.notEqual(g.y,home.y)
  assert.equal(s.level.warps.find(w=>w.kind==='wormhole')!.y,home.y)
  const c=s.cargo.find(c=>c.kind==='cell')!
  c.x=g.x
  c.y=g.y
  s.player.tow=c.id
  tick(s)
  assert.ok(c.delivered)
})

test('Only Italian pods traverse multi-receiver circuits and the exit has a cooldown',()=>{
  for(let id=2;id<=13;id++){
    const s=room(id)
    const gates=s.level.warps.filter(w=>w.kind==='wormhole')
    assert.ok(gates.length>=2)
    at(s,gates[0])
    tick(s)
    assert.equal(s.player.x,gates[0].x)
    s.progress.pod='italian'
    for(let n=0;n<gates.length;n++){
      const g=gates[n]
      const exit=gates[(n+1)%gates.length]
      at(s,g)
      tick(s)
      assert.equal(s.player.x,exit.x)
      assert.equal(s.player.y,exit.y)
      tick(s,140)
      assert.equal(s.player.x,exit.x)
      at(s,exit,45)
      tick(s,128)
    }
  }
})

test('A green orb must be hit before disappearing and its revealed exit stays open',()=>{
  for(const [id,target] of [[1,7],[4,11]]){
    const s=room(id)
    const g=gate(s,'warp')
    const orb=s.enemies.find(e=>e.variant===95)!
    tick(s,180)
    assert.ok(!orb.dead,'orb was activated at launch')
    at(s,g,0,-60)
    tick(s,100)
    orb.dead=true
    tick(s)
    assert.equal(gate(s,'warp').hidden,false)
    at(s,s.level.dock)
    tick(s,1400)
    at(s,g)
    assert.equal(tick(s)?.value,target)
    const missed=room(id)
    at(missed,g)
    tick(missed,130)
    assert.ok(missed.enemies.find(e=>e.variant===95)!.dead)
    assert.equal(tick(missed),undefined)
    assert.equal(gate(missed,'warp').hidden,true)
    const late=room(id)
    late.elapsed=1279
    at(late,g)
    assert.equal(tick(late),undefined)
    assert.ok(late.enemies.find(e=>e.variant===95)!.dead)
  }
})

test('Drifting bonus gates and the Urownd shortcut use the original 56 physics updates',()=>{
  for(const [id,to] of [[1,30],[5,34],[9,38],[8,13]]){
    const s=room(id)
    const g=gate(s,id===8?'warp':'bonus')
    at(s,g,-50)
    tick(s,110)
    const moved=gate(s,g.kind)
    assert.equal(moved.y,g.y-25)
    at(s,moved)
    const entry=tick(s)
    assert.equal(entry?.value,to)
    assert.equal(entry?.kind,id===8?'warp':'bonus')
    assert.equal(tick(s),undefined)
    const miss=room(id)
    at(miss,g,-50)
    tick(miss,112)
    at(miss,g)
    assert.equal(tick(miss),undefined)
    assert.ok(gate(miss,g.kind).hidden)
  }
})

test('Mexomorf timed shortcut travels locally until frame 512',()=>{
  const s=room(2)
  const g=gate(s,'warp')
  s.elapsed=510
  at(s,g)
  tick(s)
  assert.equal(s.player.x,1058)
  assert.equal(s.player.y,1404)
  at(s,g)
  tick(s)
  assert.equal(s.player.x,g.x)
  assert.ok(gate(s,'warp').hidden)
})

test('Omebru requires four remaining guards, Lemonte uses a taller waterline trigger',()=>{
  const s=room(3)
  const g=gate(s,'bonus')
  at(s,g,4)
  assert.equal(tick(s),undefined)
  at(s,g,-4)
  s.player.shield=true
  assert.equal(tick(s),undefined)
  s.player.shield=false
  const guards=s.enemies.filter(e=>e.variant!>=51 && e.variant!<=66)
  guards.slice(3).forEach(e=>e.dead=true)
  assert.equal(tick(s),undefined)
  guards[3].dead=false
  assert.equal(tick(s)?.value,28)
  const lake=room(6)
  const hole=gate(lake,'bonus')
  at(lake,hole,0,8)
  assert.equal(tick(lake),undefined)
  at(lake,hole,0,-8)
  assert.equal(tick(lake)?.value,29)
  for(const junction of [28,29]){
    const j=room(junction)
    const exits=junction===28?[5,6,7]:[9,10]
    for(const [i,w] of j.level.warps.entries()){
      at(j,w)
      assert.equal(tick(j)?.value,exits[i])
    }
  }
})

// Timed secrets are especially sensitive to small changes in thrust and the
// activation window. Run from an ordinary launch with no position injection.
function flyToGate(planet:number, target:number, path:number[][], shields=false) {
  const game=new Game()
  const progress={...newProgress(),planet}
  if(shields) {
    progress.owned.shield=1
    progress.equipped.push('shield')
  }
  game.begin(progress)
  game.fly()
  const fire=planet===1 || planet===4
  for(const [x,y,reach] of path){
    const p=game.s.player
    while(game.s.mode==='flight' && game.s.level.id===planet && game.s.tick<10000) {
      const dx=x-p.x, dy=y-p.y, distance=Math.hypot(dx,dy)
      if(distance<reach) break
      // Aim the thruster along the correction to the desired travel velocity.
      const angle=Math.atan2(dx/distance*1.45-p.vx,-(dy/distance*1.45-p.vy-.04))
      const turn=(angle-p.angle+5*Math.PI)%(2*Math.PI)-Math.PI
      const lower=reach<10 && distance<45
      game.step({...idle(),left:turn<-.09,right:turn>.09,thrust:Math.abs(turn)<.68,fire,
        down:shields&&!lower,up:shields&&lower})
    }
  }
  assert.ok(game.s.events.some(e=>e.type==='travel' && e.value===target),
    'Failed to reach the secret gate on planet '+planet+' at tick '+game.s.tick)
  assert.ok(!game.s.player.pilot && game.s.player.fuel>0)
}

test('Preludon green orb can be shot and its Chorlton exit reached by flying the tunnel',()=>{
  flyToGate(1,7,[
    [360,245,80],[363,414,43],[365,530,27],[430,615,36],[530,706,28],
    [704,704,40],[826,615,45],[860,485,38],[882,431,8],
  ])
})

test('Corso Qwero green orb can be shot and its Shankoo exit reached by flying the tunnel',()=>{
  flyToGate(4,11,[
    [310,267,65],[290,396,72],[286,508,55],[383,541,35],[513,544,55],
    [720,574,80],[963,578,80],[1120,640,55],[1167,755,45],[1196,931,8],
  ])
})

test('Fly through the Omebru ring and cross the Lemonte waterline to both hidden junctions',()=>{
  flyToGate(3,28,[
    [710,160,80],[775,358,60],[785,540,45],[971,700,54],[1165,771,76],[1310,850,55],[1540,868,2],
  ])
  flyToGate(6,29,[
    [1270,530,90],[1216,830,45],[1216,2170,55],[1024,2220,63],[957,2110,36],[956,1250,54],
    [853,1198,33],[609,1220,67],[258,1180,60],[110,1235,37],[77,1430,48],[98,1680,59],
    [180,1950,54],[312,2320,160],[325,2910,150],[438,3160,98],[878,3050,115],[1490,3210,88],
    [1720,3085,50],[1820,3095,34],[1930,3170,35],[1925,3270,40],[2010,3380,47],[2150,3410,33],
    [2205,3369,45],[2255,3467,33],[2314,3500,30],[2460,3380,55],[2680,3380,88],[2860,3335,43],[2880,3444,2],
  ],true)
})

test('Catch drifting gem gates by flying from launch on Bokky and Zlaz Tordus',()=>{
  flyToGate(5,34,[
    [2190,160,75],[2300,510,80],[2280,890,55],[2160,1150,52],[2210,1290,45],
    [2410,1280,50],[2450,1190,60],[2640,1010,70],[2770,995,75],[2800,1030,100],
    [2940,1240,75],[3060,1534,65],[3360,1538,75],[3612,1480,5],
  ],true)
  flyToGate(9,38,[[1590,156,98],[1886,24,7]])
})

test('Timed shortcuts on planets 1, 2 and 8 can be reached with turns and sustained thrust',()=>{
  // [planet, initial rotation duration, start correction, correction duration, timeout]
  for(const [id,initial,correct,duration,limit] of [[1,18,318,10,600],[2,12,300,2,512],[8,16,500,6,1550]]) {
    const game=new Game()
    game.begin({...newProgress(),planet:id})
    game.fly()
    for(let n=0;n<limit;n++){
      const input=idle()
      if(n<initial) input[id===1?'left':'right']=true
      else {
        input.thrust=true
        if(n>=correct && n<correct+duration) input[id===1?'right':'left']=true
      }
      game.step(input)
      if(game.s.events.some(e=>e.type==='warp')) break
    }
    assert.ok(game.s.player.fuel>0 && !game.s.player.pilot)
    if(id===1) assert.equal(game.s.bonus?.kind,'bonus')
    if(id===2) assert.deepEqual([game.s.player.x,game.s.player.y],[1058,1404])
    if(id===8) assert.ok(game.s.events.some(e=>e.type==='travel' && e.value===13))
  }
})
