import { awardPoints } from './economy'
import { LIMPET_RECOVERY, limpetPose } from './limpet'
import { event, has } from './types'
import type { Enemy, EnemyKind, EnemySpawn, GameState, Input, Point, Shot, Weapon } from './types'

const TAU = Math.PI * 2
const MAX_SHOTS = 8
const GAUGE = 224
const costs: Record<Weapon, number> = {homing:4, timed:32, multi:16, star:32, smart:128, anti:0}
export const WEAPON_REFILL = 31 / GAUGE * 100
const clamp = (n:number, size:number) => Math.max(-size, Math.min(size,n))

// Measured muzzle positions for the 32 headings, clockwise from vertical.
// The outgoing velocity uses the opposite heading, so rounding with a unit
// circle loses the one-pixel asymmetry at shallow angles.
const muzzle = [
  [0,-10],[2,-10],[3,-8],[6,-8],[7,-7],[8,-5],[9,-3],[10,-2],
  [10,0],[10,2],[9,3],[8,6],[7,7],[5,8],[3,9],[2,10],
  [0,10],[-2,10],[-4,8],[-6,7],[-7,7],[-8,5],[-9,3],[-10,1],
  [-10,0],[-10,-2],[-8,-4],[-8,-6],[-7,-7],[-5,-8],[-3,-9],[-2,-10],
]

// Coordinates are NES pixels, velocities are per 60 Hz display frame. Tracking
// and firing clocks in the original game often advance every other frame.
function dx(s:GameState, a:Point, b:Point) {
  const d = b.x - a.x
  return s.level.wrap ? d - s.level.width * Math.round(d / s.level.width) : d
}
function nearby(s:GameState, a:Point, b:Point, x:number, y = x) {
  return Math.abs(dx(s,a,b)) <= x && Math.abs(a.y-b.y) <= y
}
function wrap(s:GameState, p:Point) {
  if (s.level.wrap) p.x -= s.level.width * Math.floor(p.x / s.level.width)
}
function aim(s:GameState, a:Point, b:Point) {
  return Math.atan2(dx(s,a,b), a.y-b.y)
}
function advance(s:GameState, p:Enemy | Shot) {
  p.x += p.vx
  p.y += p.vy
  wrap(s,p)
}

// Stable variation per encounter. No renderer frame rate or random global state
// enters the simulation, including after a map transition or a paused game.
function variation(e:Enemy) {
  const phase = (e.id+1)*71 + Math.floor(e.home.x) + 3*Math.floor(e.home.y) + 13*e.timer
  return (Math.imul(phase, 1664525) + 1013904223) >>> 24
}
const defaults: Record<EnemyKind,[number,number]> = {
  // hit points, collision radius
  turret:[3,7], saucer:[4,8], piston:[16,12], snapper:[8,9],
  gravity:[4,8], generator:[10,12], guardian:[48,20], drone:[4,7],
  mine:[1,6], laser:[8,6], asteroid:[1,8], boss:[48,20],
}
function profile(spawn:EnemySpawn):[number,number] {
  const v = spawn.variant ?? 0
  if (v===17 || v===30) return [48,20]
  if (v===19 || v===20) return [255,16]
  if (v===21 || v===22) return [255,8]
  if (v===25 || v===26) return [10,12]
  if (v===27) return [14,16]
  if (v===28 || v===29) return [24,14]
  if (v===32) return [8,8]
  if (v===33 || v===34) return [16,21]
  if (v>=51 && v<=66) return [6,8]
  if (v>=67 && v<=70) return [2,12]
  if (v===74) return [3,12]
  if (v>=79 && v<=93) return [1,[8,10,12,14,18][(v-79)%5]]
  if (v===94) return [10,8]
  if (v===95) return [1,10]
  if (v===96) return [16,18]
  if (v===97) return [4,4]
  return defaults[spawn.kind]
}

// Use the unequal collision extents of wide platforms and wall-mounted guns.
// Radius still controls the model size, independent of the rectangular hitbox.
function touches(s:GameState,e:Enemy,p:Point,x:number,y:number) {
  const v=e.variant ?? 0
  let w=e.radius,h=e.radius
  if (v>=1 && v<=16) {
    if (v<=2) { w=8; h=5 }
    else if (v<=6) h=6
    else if (v>=15) { w=5; h=9 }
    else if (v>=11) w=6
  } else if (v===17 || v===30) h=21
  else if (v===27) { w=20; h=12 }
  else if (v===28 || v===29) { w=20; h=8 }
  else if (v===33) { w=20; h=26 }
  else if (v===34) { w=22; h=20 }
  else if (v>=51 && v<=66) { w=5; h=10 }
  else if (v>=67 && v<=70) {
    const horizontal=e.timer<254 ? v<69 : e.vx!==0
    w=horizontal ? 16 : 8
    h=horizontal ? 8 : 16
  } else if (v===96) { w=20; h=16 }
  return nearby(s,e,p,w+x,h+y)
}
function spawner(e:EnemySpawn) {
  const v = e.variant ?? 0
  return (v>=72 && v<=78 && v!==74) || (v>=89 && v<=93)
}

export function createEnemy(spawn:EnemySpawn, id:number): Enemy {
  const {x,y} = spawn
  const [hp,radius] = profile(spawn)
  const e = {...spawn,id,home:{x,y}, vx:0,vy:0, angle:spawn.angle ?? 0,
    hp:spawn.hp ?? hp, radius:spawn.radius ?? radius,
    timer:0,cooldown:0,flash:0,dead:false}
  const v = e.variant ?? 0
  e.cooldown = e.kind==='turret' ? 280 + variation(e)%21 : 48 + variation(e)%96
  if (v>=1 && v<=16) {
    const {vx,vy} = cannon(v)
    e.angle = Math.atan2(vx,-vy)
  }
  if (v===18 || v===23 || v===24 || v===71) e.cooldown=64
  if (v===17 || v===30 || v===28 || v===29) e.cooldown=64
  return e
}

// Limpet mounts use fixed bores, including the shallower diagonal speeds.
// The muzzle moves away from the impact box as the barrel opens.
function cannon(v:number) {
  if (v<=2) return {x:0,y:v===1?-6:7,vx:0,vy:v===1?-1:1}
  const sx = v%2 ? 1 : -1
  if (v>=15) return {x:6*sx,y:1,vx:sx,vy:0}
  const sy = (v-3)%4 < 2 ? -1 : 1
  if (v<7) return {x:5*sx,y:8*sy,vx:sx*.25,vy:sy*.75}
  if (v<11) return {x:8*sx,y:6*sy,vx:sx*.625,vy:sy*.625}
  return {x:10*sx,y:4*sy,vx:sx*.75,vy:sy*.25}
}

function isDrop(q:Shot) { return q.kind==='prize' || q.kind==='reload' }
function inWindow(s:GameState, p:Point, margin:number) {
  // Use the original scrolling origin, independent of easing, zoom and display
  // resolution. Positions can wrap at the seam between the two map edges.
  const origin = s.warpState?.origin
  const x = p.x-(origin?.x ?? s.player.x-128)
  const y = p.y-(origin?.y ?? s.player.y-96)
  const offset = s.level.wrap ? x-s.level.width*Math.round((x-128)/s.level.width) : x
  return offset>=-margin && offset<256+margin && y>=-margin && y<256+margin
}
function active(s:GameState, e:Enemy) {
  const origin = e.variant && e.variant>=35 && e.variant<=66 ? e.home : e
  return !e.dead && inWindow(s,origin,s.level.activation ?? 64)
}
function armoredLimpet(e:Enemy) {
  return e.kind==='turret' && !limpetPose(e).vulnerable
}
function kill(s:GameState, e:Enemy) {
  if (e.dead || spawner(e)) return
  e.dead = true
  e.hp = 0
  const value = e.radius < 4 ? 3 : 5
  awardPoints(s.progress,value)
  event(s,'explosion',e,{kind:e.kind,id:e.id,value})
}
function detonate(s:GameState, origin:Point, smart:boolean) {
  for (const e of s.enemies) {
    if (!active(s,e) || e.variant===95 || armoredLimpet(e)) continue
    if (smart || nearby(s,e,origin,64)) kill(s,e)
  }
  if (smart) for (const q of s.shots) {
    if (q.owner==='enemy' && !isDrop(q)) q.ttl = 0
  }
  event(s,'explosion',origin,{kind:smart?'smart':'timed'})
}
function count(s:GameState, owner:Shot['owner']) {
  let n = 0
  for (const q of s.shots) if (q.owner===owner && !isDrop(q) && q.ttl>0) n++
  return n
}
function spend(s:GameState, charge:number) {
  // The last shot can use a partial pack. Round on the fractional gauge grid
  // before subtraction so seven star bullets exhaust a full pack exactly.
  const left = Math.round(s.progress.ammo * GAUGE * 32 / 100) - charge * 32
  s.progress.ammo = Math.max(0,left) / (GAUGE*32) * 100
}
function fire(s:GameState, i:Input, pressed:Input) {
  const p = s.player, inv = s.progress
  if (p.cooldown>0) p.cooldown--
  if (p.pilot || inv.weapon!=='anti' || inv.ammo<=0) p.anti=false
  if (p.anti) {
    spend(s,1/32)
    if (inv.ammo===0) p.anti = false
  }
  if (p.launch>0 || p.fuel<=0 || !i.fire) return
  const special = i.select && !p.pilot && inv.ammo>0 ? inv.weapon : null
  if (!pressed.fire && (i.select || p.cooldown>0)) return
  if (special==='anti') {
    p.anti = !p.anti
    event(s,'special',p,{kind:special,value:Number(p.anti)})
    return
  }
  if (special==='smart') {
    spend(s,costs.smart)
    event(s,'special',p,{kind:special})
    detonate(s,p,true)
    return
  }
  if (count(s,'player') >= (special?4:MAX_SHOTS)) return

  const angle = p.pilot ? (Math.sin(p.angle)<0 ? -1 : 1)*Math.PI/2 : p.angle
  const index = Math.round(angle*32/TAU) & 31
  const facing = Math.sin(angle)<0 ? -1 : 1
  const [x,y] = p.pilot ? [4*facing,1] : muzzle[index]
  const [vx,vy] = p.pilot ? [-12*facing,0] : muzzle[(index+16)&31]
  const factor = special==='timed' ? 0 : special==='star' ? 1/64 : 1/4
  const damage = has(s,'powerBullets') ? 3 : has(s,'bullets') ? 2 : 1
  const q:Shot = {
    owner:'player',kind:'bullet',angle,radius:1.5,damage,ttl:256,age:0,
    x:p.x+x, y:p.y+y, vx:p.vx-vx*factor,vy:p.vy-vy*factor,
  }
  if (special) {
    spend(s,costs[special])
    q.kind=special
    if (special==='star') { q.remaining=24; q.damage=80; q.radius=4 }
    if (special==='multi') { q.damage=255; q.ttl=3072; q.radius=3 }
    if (special==='homing') { q.damage=2; q.ttl=768; q.radius=3 }
    if (special==='timed') { q.damage=64; q.ttl=320-((s.elapsed+2*s.shots.length)%64); q.radius=4 }
  } else {
    p.cooldown = inv.pod==='standard' ? 12 : inv.pod==='nippon' ? 8 : 4
  }
  s.shots.push(q)
  event(s,special?'special':'shot',q,{kind:q.kind,angle})
}

function nearest(s:GameState, q:Shot) {
  let best:Enemy|undefined
  let distance = 256*256
  for (const e of s.enemies) {
    if (!active(s,e) || spawner(e)) continue
    const d = dx(s,q,e)**2 + (e.y-q.y)**2
    if (d<distance) { best=e; distance=d }
  }
  return best
}
function guide(s:GameState, q:Shot) {
  const age = q.age ?? 0
  if (q.kind==='star') {
    if (age%2 || count(s,'player')>=4) return
    const target = nearest(s,q)
    if (!target) return
    const angle = aim(s,q,target)
    s.shots.push({owner:'player',kind:'shard', x:q.x,y:q.y,angle,
      vx:3*Math.sin(angle),vy:-3*Math.cos(angle),damage:16,radius:1.5,ttl:192})
    event(s,'shot',q,{kind:'shard',angle})
    q.remaining = (q.remaining ?? 24)-1
    if (!q.remaining) q.ttl=0
  } else if (q.kind==='homing' || q.kind==='multi') {
    if (age%16===0) {
      const target = s.enemies.find(e=>e.id===q.target && active(s,e)) ?? nearest(s,q)
      q.target = target?.id
      if (target) q.angle = Math.round(aim(s,q,target)*8/TAU)*TAU/8
    }
    if (q.target===undefined) return
    // An existing fast shot must decelerate before it can reverse direction.
    const turn = (v:number, toward:number) => v + clamp(toward*1.5-v,1/32)
    q.vx = turn(q.vx,Math.sin(q.angle!))
    q.vy = turn(q.vy,-Math.cos(q.angle!))
  }
}

// Collision against a live projectile is fatal without a shield. Direct contact
// uses a different table. Small enemies cost 64 fuel and a shield absorbs them.
function impact(s:GameState, at:Point, heavy:number) {
  const p = s.player
  if (p.invulnerable>0 || p.launch>0 || p.fuel<=0) return
  const loss = p.shield ? heavy : heavy ? GAUGE : 64
  if (loss>0) {
    p.fuel = Math.max(0,p.fuel-p.maxFuel*loss/GAUGE)
    if (!p.shield) p.invulnerable=96
    event(s,'damage',p,{value:loss})
  } else event(s,'hit',at,{kind:'shield'})
  const angle = aim(s,at,p)
  if (p.shield) p.impact={tick:s.tick,shield:true,angle:angle+Math.PI}
  p.vx += Math.sin(angle)*.5
  p.vy -= Math.cos(angle)*.5
}
function drop(s:GameState, e:Enemy) {
  if (s.shots.filter(isDrop).length>=4) return
  s.shots.push({owner:'enemy',kind:e.variant===104?'reload':'prize',
    x:e.x,y:e.y,vx:0,vy:0,radius:4,damage:0,ttl:512})
}
function collect(s:GameState, q:Shot) {
  q.ttl=0
  const reward = q.kind==='reload' ? 25 : 50
  if (q.kind==='reload') s.progress.ammo=Math.min(100,s.progress.ammo+WEAPON_REFILL)
  awardPoints(s.progress,reward)
  event(s,'pickup',q,{kind:q.kind,value:reward})
}
function refill(s:GameState, q:Shot) {
  for (const c of s.cargo) {
    if (c.kind!=='orb' || c.delivered || c.delivering || c.hidden || !nearby(s,q,c,6)) continue
    if (s.player.tow===c.id) {
      s.player.tow=null
      s.player.tether=undefined
      event(s,'release',c,{id:c.id,kind:c.kind})
    }
    s.player.fuel = s.player.maxFuel
    c.delivered=true
    event(s,'pickup',c,{kind:'fuel'})
  }
  for (const prize of s.shots) if (isDrop(prize) && prize.ttl>0 && nearby(s,q,prize,6)) collect(s,prize)
}
function ricochet(e:Enemy, q:Shot) {
  // Retracted Limpets and shuttered Crystal Snappers deflect fire.
  const v = e.variant
  if (armoredLimpet(e)) return true
  if (v===94) return e.cooldown>32
  if (v===18 || v===23 || v===24 || v===71) return (q.vx<0)===(v===71)
  if (v===33) return (q.vx<0)!==(e.vx<0)
  if (v===34) return (q.vy<0)!==(e.vy<0)
  return false
}
function strike(s:GameState, e:Enemy, q:Shot) {
  const v = e.variant ?? 0
  const bounce = ricochet(e,q)
  event(s,'hit',q,{kind:bounce?'armor':e.kind,id:e.id})
  if (bounce) {
    if (e.kind==='turret') {
      // A wide mount can catch a vertical shot far from its center. Reflect
      // off the face it crossed, reversing both axes at a corner or if the
      // muzzle was already inside the casing.
      const crossedX=!touches(s,e,{x:q.x-q.vx,y:e.y},2,2)
      const crossedY=!touches(s,e,{x:e.x,y:q.y-q.vy},2,2)
      if (crossedX || !crossedY) q.vx *= -1
      if (crossedY || !crossedX) q.vy *= -1
      q.deflectedBy=e.id
    } else if (Math.abs(dx(s,e,q)) > Math.abs(q.y-e.y)) q.vx *= -1
    else q.vy *= -1
    if (q.kind!=='star' && q.kind!=='multi') q.ttl = Math.min(q.ttl,32)
    q.target=undefined
    return
  }
  e.flash=6
  if (v===102 || v===104) drop(s,e)
  if (e.kind==='turret' || v===18 || v===23 || v===24 || v===71) e.hp=0
  else if (v===94) e.hp--
  else if (v<19 || v>22) e.hp-=q.damage
  if (e.hp<=0) kill(s,e)
  else if (e.kind==='saucer' || e.kind==='drone' || v===74) {
    e.vx = Math.sign(q.vx)*3
    e.vy = Math.sign(q.vy)*3
  }
  if (q.kind!=='star' && q.kind!=='multi') q.ttl=0
}
function shots(s:GameState) {
  const p=s.player
  const n=s.shots.length
  for (let index=0;index<n;index++) {
    const q=s.shots[index]
    if (q.ttl<=0) continue
    if (q.owner==='player') guide(s,q)
    advance(s,q)
    q.age=(q.age??0)+1
    if (q.kind!=='star') q.ttl--
    if (q.kind==='timed' && q.ttl===0) { detonate(s,q,false); continue }
    if (!inWindow(s,q,144)) { q.ttl=0; continue }
    if (isDrop(q)) {
      if (nearby(s,p,q,8)) collect(s,q)
    } else if (q.owner==='enemy') {
      if (nearby(s,p,q,(p.pilot?2:3)+q.radius,3+q.radius)) {
        impact(s,q,q.kind==='laser'?32:8)
        q.ttl=0
      }
    } else {
      refill(s,q)
      for (const e of s.enemies) {
        // A slow round can overlap a shell for several ticks, even after
        // it opens. Only a fresh approach can hit the same mount again.
        if (q.deflectedBy===e.id) {
          if (!touches(s,e,q,2,2)) q.deflectedBy=undefined
          continue
        }
        if (e.dead || spawner(e) || !touches(s,e,q,2,2) || !active(s,e)) continue
        // Skip a reflected round until it clears the casing.
        if (q.kind==='bullet' && q.ttl<=32 && q.vx*dx(s,e,q)+q.vy*(q.y-e.y)>0) continue
        strike(s,e,q)
        break
      }
    }
  }
  s.shots = s.shots.filter(q=>q.ttl>0)
}

function shoot(s:GameState, e:Enemy, angle:number, speed:number, laser=false, muzzle?:Point) {
  if (count(s,'enemy')>=MAX_SHOTS) return
  const ux = Math.sin(angle), uy = -Math.cos(angle)
  const q:Shot = {owner:'enemy',kind:laser?'laser':'enemy',angle,
    x:e.x+(muzzle?.x ?? ux*e.radius),y:e.y+(muzzle?.y ?? uy*e.radius),
    vx:ux*speed,vy:uy*speed,damage:laser?32:8,radius:2,ttl:laser?256:384}
  if (e.variant===102) q.vy+=e.vy
  s.shots.push(q)
  event(s,'enemyShot',q,{kind:q.kind,angle})
}

function summon(s:GameState, e:EnemySpawn, variant:number, phase=0) {
  // The original generators refill a finite set of mobile-enemy slots.
  // Recycle those slots without changing any placed enemy IDs.
  const start = s.level.enemies.length
  const limit = variant===101 || variant===102 ? 4 : 5
  let index = s.enemies.length
  let live = 0
  for (let j=start;j<s.enemies.length;j++) {
    const other=s.enemies[j]
    if (!other.dead) live++
    else if (index===s.enemies.length) index=j
  }
  if (live>=limit) return
  const kind = variant===101?'drone':variant===102?'saucer':variant===103?'mine':'drone'
  const child = createEnemy({kind,variant,x:e.x,y:e.y},index)
  if (variant===103) {
    const side = e.variant===26 || (e.variant===27 && phase%256<128) || spawner(e) ? 1 : -1
    if (!spawner(e)) child.y += side*16
    child.vy=side
    child.hp=1
  }
  if (variant===104) child.hp=1
  s.enemies[index]=child
}

// A roaming supply carrier enters from outside the original play area.
// It appears more often while a heavy object is under tow.
function incursion(s:GameState) {
  if (s.level.id>13 || s.elapsed===0 || s.elapsed%256!==0) return
  const n=s.elapsed/256
  const item=s.player.tow===null ? undefined : s.cargo.find(c=>c.id===s.player.tow)
  const seed=(Math.imul(n+13*s.level.id, 1103515245)+12345)>>>0
  if ((item?.mass??0)<2 && (n%4!==3 || (seed&256)!==0)) return
  if (s.enemies.some(e=>!e.dead && e.variant===104)) return
  const p=s.player
  const origin=s.warpState?.origin ?? {x:p.x-128,y:p.y-96}
  let x=p.x+((seed>>>8)&63)-32, y=p.y+((seed>>>16)&127)-64
  if (seed&2) x=origin.x+((seed&4)?-32:288)
  else y=origin.y+((seed&4)?-48:208)
  if (x<0 || x>=s.level.width) x=p.x+(x<0?160:-160)
  if (y<0 || y>=s.level.height) y=p.y+(y<0?112:-144)
  summon(s,{kind:'drone',x,y},104)
}

function groundCannon(s:GameState, e:Enemy, v:number) {
  if (e.cooldown>0) return
  if (v>=1 && v<=16) {
    const bore=cannon(v)
    shoot(s,e,e.angle,Math.hypot(bore.vx,bore.vy),false,bore)
  } else shoot(s,e,e.angle,1)
  e.timer=-LIMPET_RECOVERY
  e.cooldown = 82 + 2*(variation(e)%48)
}

function orbit(s:GameState, e:Enemy, v:number) {
  const angle = TAU*((v-35)%16/16 + e.timer/512)
  e.x = e.home.x + 64*Math.sin(angle)
  e.y = e.home.y - 64*Math.cos(angle)
  e.angle=angle
  wrap(s,e)
  if (v>=51 && e.cooldown<=0) {
    shoot(s,e,angle,1)
    e.cooldown=2*(1+variation(e))
  }
}

function field(s:GameState, e:Enemy) {
  const p=s.player
  const x=dx(s,p,e),y=e.y-p.y
  if (Math.abs(x)+Math.abs(y)>=191 || p.anti || p.launch>0) return
  // Blue attracts, red repels. Forces are calculated per axis, then divided
  // by four when translating acceleration from 30 to 60 updates per second.
  const sign = e.variant===32 ? -1 : 1
  const axis = (d:number) => Math.sign(d)*sign*Math.floor((192-Math.abs(d))/8)/1024
  p.vx += axis(x)
  p.vy += axis(y)
}

function pursue(s:GameState, e:Enemy, v:number) {
  const x=dx(s,e,s.player), y=s.player.y-e.y
  const steer = (v:number, direction:number, rate:number) => clamp(v+Math.sign(direction)*rate,1.5)
  if (v===101) {
    // The small climbing enemy closes gradually. A shot flings it away and
    // it must turn back under its own thrust even when inside the rock.
    const rate = 1/128
    e.vx=steer(e.vx,x,rate)
    e.vy=steer(e.vy,y,rate)
  } else if (v===103) {
    if (e.timer>=32 && (e.timer-32)%36===0) {
      const angle=aim(s,e,s.player)
      e.vx=Math.sin(angle)*1.5
      e.vy=-Math.cos(angle)*1.5
    }
  } else if (v===104) {
    const rate = s.player.tow===null ? 1/512 : 1/64
    e.vx=steer(e.vx,x,rate)
    e.vy=steer(e.vy,y,rate)
    if (e.timer%128===0 && (e.timer&256)!==0) {
      shoot(s,e,aim(s,e,s.player),Math.max(.5,Math.hypot(e.vx,e.vy)))
    }
  } else {
    // Side-firing saucers manoeuvre to within 24 px of the pod's altitude.
    e.vx=steer(e.vx,x,.012)
    e.vy=steer(e.vy,y-24*e.vy,.014)
    e.angle=Math.sign(x)*Math.PI/2
    if (e.cooldown<=0 && Math.abs(y)<24 && x*e.vx>=0) {
      shoot(s,e,e.angle,2)
      e.cooldown=v===102 ? 16 : 64
    }
  }
  advance(s,e)
}
function snap(s:GameState, e:Enemy) {
  if (e.timer<254) return
  if (e.timer===254 || e.cooldown<=0) {
    const x = dx(s,e,s.player), y = s.player.y-e.y
    const horizontal=Math.abs(x)>Math.abs(y)
    e.vx=horizontal ? Math.sign(x) : 0
    e.vy=horizontal ? 0 : Math.sign(y)
    e.angle = Math.atan2(e.vx,-e.vy)
    e.cooldown=128+variation(e)%32
  }
  advance(s,e)
}

function move(s:GameState, e:Enemy) {
  const v = e.variant ?? 0
  e.timer++
  if (e.cooldown>0) e.cooldown--
  if (e.flash>0) e.flash--
  if (spawner(e)) {
    const period = v===73 || v===76 || v===77 ? 16 : 2
    if (e.timer%period===0 && (s.elapsed&256)===0 && variation(e)<4) {
      const type = v<74 ? 101 : v<77 ? 103 : v<79 ? 102 : 104
      summon(s,e,type)
    }
  } else if (e.kind==='turret') {
    groundCannon(s,e,v)
  } else if (v>=35 && v<=66) {
    orbit(s,e,v)
  } else if (v>=67 && v<=70) {
    snap(s,e)
  } else if (v===94) {
    if (e.cooldown<=0) e.cooldown=64+variation(e)%224
  } else if (v===28 || v===29) {
    if (e.cooldown<=0) {
      shoot(s,e,aim(s,e,s.player),1)
      e.cooldown=64
    }
  } else if (e.kind==='generator') {
    if (e.cooldown<=0 || e.timer===1) {
      summon(s,e,103,e.timer)
      e.cooldown=v===27 ? 128 : 256
    }
  } else if (e.kind==='gravity') {
    field(s,e)
  } else if (e.kind==='piston') {
    e.y=e.home.y-16-24*(1-Math.cos(TAU*e.timer/256))
    if (e.cooldown<=0) {
      shoot(s,e,-Math.PI/2,1.5)
      shoot(s,e,Math.PI/2,1.5)
      e.cooldown = v===19 || v===21 ? 32 : 64
    }
  } else if (e.kind==='laser') {
    if (e.cooldown<=0) {
      e.angle = v===24 ? Math.PI : 0
      shoot(s,e,e.angle,4,true)
      e.cooldown=64
    }
  } else if (v===96) {
    e.vx=clamp(e.vx+Math.sign(dx(s,e,s.player))*.003,.25)
    e.vy=clamp(e.vy+Math.sign(s.player.y-e.y)*.015,1)
    advance(s,e)
    if (e.cooldown===0) {
      shoot(s,e,Math.sign(dx(s,e,s.player))*Math.PI/2,3)
      e.cooldown=32+variation(e)%64
    }
  } else if (v===97) {
    const base=s.enemies.find(b=>b.variant===96 && !b.dead)
    if (base) {
      e.x=base.x+24*Math.sin(e.timer*TAU/128)
      e.y=base.y+24*Math.cos(e.timer*TAU/128)
    } else pursue(s,e,103)
  } else if (e.kind==='guardian' || e.kind==='boss') {
    if (v===33) { e.y=e.home.y+40*Math.sin(e.timer*TAU/256); e.vx=Math.cos(e.timer*TAU/256) }
    if (v===34) { e.x=e.home.x+40*Math.sin(e.timer*TAU/256); e.vy=Math.cos(e.timer*TAU/256) }
    e.angle=aim(s,e,s.player)
    if (e.cooldown<=0) {
      if (v===17 || v===30) {
        shoot(s,e,e.angle+(variation(e)-128)/1024,1)
        if (v===17 && variation(e)<64) summon(s,e,103)
        e.cooldown=64
      } else {
        shoot(s,e,e.angle-.14,1)
        shoot(s,e,e.angle+.14,1)
        e.cooldown=80
      }
    }
  } else if (e.kind==='asteroid') {
    if (e.timer===32) { e.vx=-1; e.vy=Math.sign(s.player.y-e.y) }
    advance(s,e)
  } else if (e.kind==='saucer' || e.kind==='drone' || v===103 || e.kind==='snapper') {
    pursue(s,e,v)
  }
}

function contact(s:GameState,e:Enemy) {
  const p=s.player, v=e.variant ?? 0
  if (v===95 || spawner(e) || p.invulnerable>0 || p.launch>0 || p.fuel<=0) return
  if (!touches(s,e,p,p.pilot?2:3,3)) return
  const heavy = v>=35 && v<=50 ? 32 :
    e.kind==='guardian' || (v>=51 && v<=70) ? 8 : 0
  impact(s,e,heavy)
  if (armoredLimpet(e)) return
  if (v===103 || (v>=79 && v<=88)) kill(s,e)
  else if (!(v>=19 && v<=24) && v!==18 && v!==71 && v!==94) {
    if (--e.hp<=0) kill(s,e)
  }
  if (e.variant===101 || e.variant===102 || e.variant===104) {
    e.vx=-Math.sign(dx(s,e,p))
    e.vy=Math.sign(e.y-p.y)
  }
}

/** One fixed display frame. Recovery, docking and pilot death are resolved
 * by the game after combat so that an impact never deducts two lives. */
export function combat(s:GameState, input:Input, pressed:Input):void {
  fire(s,input,pressed)
  incursion(s)
  const n=s.enemies.length
  for (let j=0;j<n;j++) {
    const e=s.enemies[j]
    if (active(s,e)) move(s,e)
    else if ((e.variant??0)>=100) e.dead=true
  }
  shots(s)
  for (const e of s.enemies) if (active(s,e)) contact(s,e)
}
