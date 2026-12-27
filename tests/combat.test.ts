import test from 'node:test'
import assert from 'node:assert/strict'
import { combat, createEnemy, WEAPON_REFILL } from '../app/src/combat'
import { newProgress } from '../app/src/economy'
import { levels } from '../app/src/levels'
import { idle, type EnemySpawn, type GameState, type Input, type Shot } from '../app/src/types'

function room(...spawns: EnemySpawn[]): GameState {
  return {
    mode:'flight',tick:0,elapsed:0,
    level:{id:1,name:'Test',width:2048,height:1024,gravity:0,dock:{x:512,y:720},
      activation:144, solids:[],water:[],cargo:[],enemies:spawns,warps:[],cells:0},
    progress:newProgress(),
    player:{x:512,y:512,vx:0,vy:0,angle:0,launch:0,cooldown:0,invulnerable:0,tow:null,
      underwater:false,fuel:224,maxFuel:224,shield:false,pilot:false,boosting:false,thrusting:false},
    shots:[],events:[],enemies:spawns.map(createEnemy),cargo:[],camera:{x:512,y:512},
    cells:0,part:false,message:'',messageTicks:0,
  }
}
function run(s:GameState, n=1, held:Partial<Input>={}, pressed=held) {
  const controls = {...idle(),...held}
  for(let j=0;j<n;j++) {
    s.elapsed++
    s.tick++
    combat(s,controls,j===0?{...idle(),...pressed}:idle())
  }
}
const fire={fire:true}, special={fire:true,select:true}
const projectile=(x=512, y=512):Shot=>({
  kind:'enemy',owner:'enemy',ttl:180,damage:8,radius:2,x,y,vx:0,vy:0,
})

test('Stock, Nippon and Italian cannons repeat on 12, 8 and 4 display frames',()=>{
  for(const [pod,period] of [['standard',12],['nippon',8],['italian',4]] as const) {
    const s=room()
    s.progress.pod=pod
    run(s,period,fire)
    assert.equal(s.shots.length,1)
    run(s,1,fire,{})
    assert.equal(s.shots.length,2)
    run(s,period*8,fire,{})
    assert.equal(s.shots.length,8)
    assert.equal(s.progress.ammo,100)
  }
})

test('Manual fire interrupts cooldown, inherits motion and uses asymmetric bores',()=>{
  const s=room()
  s.player.vx=.25
  s.player.vy=-.5
  run(s,1,fire)
  assert.equal(s.shots[0].vx,.25)
  assert.equal(s.shots[0].vy,-3)
  assert.equal(s.shots[0].y,499)
  run(s,3)
  s.player.angle=Math.PI/8
  run(s,1,fire)
  const q=s.shots[1]
  assert.equal(q.vx,1.25)
  assert.equal(q.vy,-2.5)
  assert.equal(q.x-q.vx,515)
  assert.equal(q.y-q.vy,504)
})

test('Ejected pilot retains ammunition upgrades, fires horizontally and cannot deploy a special',()=>{
  const s=room()
  s.player.pilot=true
  s.player.angle=-Math.PI/2
  s.progress.weapon='smart'
  s.progress.equipped=['bullets']
  run(s,1,special)
  assert.equal(s.shots[0].kind,'bullet')
  assert.equal(s.shots[0].vx,-3)
  assert.equal(s.shots[0].vy,0)
  assert.equal(s.shots[0].damage,2)
  s.progress.equipped=['powerBullets']
  run(s,1,fire)
  assert.equal(s.shots[1].damage,3)
  assert.equal(s.progress.ammo,100)
})

test('Specials deplete the 224-unit pack exactly and require another press',()=>{
  for (const [weapon,uses] of [['homing',56],['star',7],['multi',14],['smart',2],['timed',7]] as const) {
    const s=room()
    s.progress.weapon=weapon
    for (let j=0;j<uses;j++) {
      s.shots=[]
      run(s,4,special)
      assert.equal(s.events.filter(e=>e.type==='special').length,j+1)
      if (j<uses-1) assert.ok(s.progress.ammo>0)
    }
    assert.equal(s.progress.ammo,0,weapon)
    s.shots=[]
    run(s,1,special)
    assert.equal(s.shots[0].kind,'bullet')
  }
})

test('Anti-gravity toggles, cancels both polarities, and depletes over 7168 display frames',()=>{
  for(const variant of [31,32]) {
    const s=room({kind:'gravity',variant,x:580,y:512})
    s.progress.weapon='anti'
    run(s)
    assert.equal(s.player.vx,variant===31?15/1024:-15/1024)
    s.player.vx=0
    run(s,100,special)
    assert.equal(s.player.vx,0)
    run(s,1,special)
    assert.equal(s.player.anti,false)
    assert.notEqual(s.player.vx,0)
  }
  const s=room()
  s.progress.weapon='anti'
  run(s,1,special)
  run(s,7167)
  assert.ok(s.player.anti)
  run(s)
  assert.equal(s.player.anti,false)
  assert.equal(s.progress.ammo,0)
})

test('Limpet fire travels through walls and disappears only beyond the wide play area',()=>{
  const s=room({kind:'turret',variant:15,x:360,y:512})
  s.level.solids=[[{x:400,y:480},{x:402,y:480},{x:402,y:530},{x:400,y:530}]]
  s.enemies[0].cooldown=1
  run(s)
  assert.equal(s.shots.length,1)
  assert.equal(s.shots[0].vx,1)
  assert.equal(s.shots[0].x,367)
  run(s,142)
  assert.equal(s.player.fuel,0)
  for (const direction of [-1,1]) {
    const f=room()
    f.player.angle=direction*Math.PI/2
    run(f,1,fire)
    run(f,64)
    assert.equal(f.shots.length,1)
    assert.ok(Math.abs(f.shots[0].x-f.player.x)>170)
    run(f,55)
    assert.equal(f.shots.length,0)
  }
})

test('Closed Limpets reflect a round, an exposed one falls to a single hit',()=>{
  for(const open of [false,true]) {
    const s=room({kind:'turret',variant:2,x:512,y:477})
    s.enemies[0].cooldown=open?32:120
    run(s,1,fire)
    run(s,9)
    assert.equal(s.enemies[0].dead,open)
    assert.equal(s.progress.score,open?1005:1000)
    if (!open) assert.ok(s.shots[0].vy>0)
  }
})

test('Shields absorb enemy shots at a fuel cost and post-hit immunity ignores them',()=>{
  for (const state of ['unshielded','shielded','immune']) {
    const s=room()
    s.player.shield=state==='shielded'
    s.player.invulnerable=state==='immune'?20:0
    s.shots.push(projectile())
    run(s)
    assert.equal(s.player.fuel,state==='unshielded'?0:state==='shielded'?216:224)
    assert.equal(s.shots.length,0)
  }
})

test('A smart bomb clears active threats, leaves dormant enemies and cannot reveal a warp',()=>{
  const s=room({kind:'turret',x:470,y:487},{kind:'guardian',x:1200,y:470},
    {kind:'mine',variant:95,x:470,y:450})
  s.shots.push(projectile())
  s.progress.weapon='smart'
  run(s,1,special)
  assert.deepEqual(s.enemies.map(e=>e.dead),[true,false,false])
  assert.equal(s.player.fuel,224)
  assert.equal(s.progress.score,1005)
})

test('Time bomb inherits pod velocity and resolves a square blast after the fuse',()=>{
  const s=room({kind:'mine',x:575,y:565},{kind:'mine',x:577,y:502})
  s.progress.weapon='timed'
  run(s,1,special)
  const q=s.shots[0]
  assert.equal(q.vy,0)
  run(s,q.ttl-1)
  assert.equal(s.enemies[0].dead,false)
  run(s)
  assert.equal(s.enemies[0].dead,true)
  assert.equal(s.enemies[1].dead,false)
})

test('Star travels at one sixteenth normal speed and launches aimed shards',()=>{
  const s=room({kind:'mine',x:572,y:502,hp:12})
  s.progress.weapon='star'
  run(s,1,special)
  assert.equal(s.shots[0].vy,-2.5/16)
  assert.ok(s.shots.some(q=>q.kind==='shard' && q.vx>0))
  run(s,25)
  assert.ok(s.enemies[0].dead)
  assert.ok(s.shots.some(q=>q.kind==='star'))
})

test('Homing rounds turn and expire on impact, multi-warhead missiles pierce',()=>{
  for (const weapon of ['homing','multi'] as const) {
    const s=room({kind:'mine',x:530,y:460,hp:10,radius:16})
    s.progress.weapon=weapon
    run(s,1,special)
    assert.ok(s.shots[0].vx>0)
    run(s,20)
    assert.equal(s.enemies[0].hp,weapon==='homing'?8:0)
    assert.equal(s.shots.length,weapon==='homing'?0:1)
  }
})

test('Shooting a portable tank detaches it and refills the pod without consuming the fuel quota',()=>{
  const s=room()
  s.cargo.push({kind:'orb',id:1,x:512,y:480,home:{x:512,y:480},vx:0,vy:0,
    delivered:false,cooldown:0})
  s.player.tow=1
  s.player.tether={id:1,angle:0,speed:1}
  s.player.fuel=5
  run(s,1,fire)
  run(s,8)
  assert.equal(s.player.tow,null)
  assert.equal(s.player.tether,undefined)
  assert.equal(s.cargo[0].delivered,true)
  assert.equal(s.player.fuel,224)
  assert.equal(s.cells,0)
})

test('Shooting a dropped recharge capsule grants ammunition and points once',()=>{
  const s=room()
  s.progress.ammo=50
  s.shots.push({...projectile(512,470),kind:'reload',damage:0})
  run(s,1,fire)
  run(s,28)
  assert.equal(s.progress.ammo,50+WEAPON_REFILL)
  assert.equal(s.progress.money,1025)
  assert.equal(s.progress.score,1025)
})

test('Orbiters maintain phase, generators stay bounded, and movement is independent of the camera',()=>{
  const a=room({kind:'drone',variant:51,x:560,y:492},{kind:'generator',variant:72,x:625,y:490})
  const b=structuredClone(a)
  b.camera.x=0
  a.player.invulnerable=b.player.invulnerable=9000
  for(const s of [a,b]) {
    run(s,2048)
    const chasers=s.enemies.filter(e=>e.variant===101)
    assert.ok(chasers.length>0 && chasers.length<=4)
    assert.ok(s.enemies.filter(e=>e.variant===104).length<=1)
    assert.ok(Math.abs(s.enemies[0].y-428)<1e-6)
    assert.ok(s.shots.every(q=>Number.isFinite(q.x+q.y)))
  }
  assert.deepEqual(a.enemies,b.enemies)
  assert.deepEqual(a.shots,b.shots)
})

test('A supply carrier enters during a heavy tow and yields a shootable reload capsule',()=>{
  const s=room()
  s.elapsed=255
  s.cargo.push({id:3,kind:'part',mass:2,home:{x:512,y:544},x:512,y:544,
    vx:0,vy:0,delivered:false,cooldown:0})
  s.player.tow=3
  run(s)
  const carrier=s.enemies.find(e=>e.variant===104)!
  assert.ok(carrier && !carrier.dead && Math.hypot(carrier.x-512,carrier.y-512)>100)
  Object.assign(carrier,{x:512,y:470,vx:0,vy:0})
  run(s,1,fire)
  run(s,12)
  assert.ok(carrier.dead)
  assert.ok(s.shots.some(q=>q.kind==='reload'))
  s.progress.ammo=0
  run(s,1,fire)
  run(s,14)
  assert.equal(s.progress.ammo,WEAPON_REFILL)
  assert.equal(s.progress.score,1030)
})

test('Each planet and vault enemy variant remains finite through a mixed weapon encounter',()=>{
  const variants=new Set<number>()
  for (const level of levels) {
    if (level.id===27) continue // The finale has its own scrolling combat.
    for (const focus of level.enemies) {
      if (focus.variant===undefined || variants.has(focus.variant)) continue
      variants.add(focus.variant)
      const s=room(...level.enemies)
      s.level=level
      Object.assign(s.player,{x:focus.x-80,y:focus.y,angle:Math.PI/2,invulnerable:1200})
      for (const weapon of ['multi','homing','star','timed','smart','anti'] as const) {
        s.progress.weapon=weapon
        s.progress.ammo=100
        for (let tick=0;tick<200;tick++) {
          s.events.length=0
          run(s,1,{fire:tick%8===0,select:tick%24===0})
          assert.ok(s.enemies.every(e=>Number.isFinite(e.x+e.y+e.angle+e.hp)))
          assert.ok(s.shots.every(q=>Number.isFinite(q.x+q.y+q.vx+q.vy+q.ttl)))
          assert.ok(s.shots.length<=20) // Eight per side plus four drops
        }
      }
    }
  }
  assert.ok(variants.size>=63)
})
