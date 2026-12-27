import { collide, solid } from './collision'
import { awardPoints } from './economy'
import { event, has, type Cargo, type GameState, type Input, type Level, type Player } from './types'

export { solid }

const TURN = Math.PI / 16
export const SWING = Math.PI / 64
export const CABLE = 32
// One unit of impulse is 1/256 pixel per physics update. Body velocities
// use pixels per display tick, with two display ticks per physics update.
const UNIT = 1 / 512
const TANK = 224 * 256
const limit = (x:number,max:number) => Math.max(-max,Math.min(max,x))
const approachZero = (x:number,step:number) => Math.sign(x)*Math.max(0,Math.abs(x)-step)
const wrap = (x:number,width:number) => x - Math.floor(x/width)*width
const lateral = (l:Level,x:number) => l.wrap ? x - Math.round(x/l.width)*l.width : x

export function launch(s:GameState) {
  const p=s.player
  Object.assign(p,{
    x:s.level.dock.x,y:s.level.dock.y-1,vx:0,vy:-.75,angle:0,launch:36,
    pilot:false,thrusting:false,boosting:false,shield:false,underwater:false,
    fuel:p.maxFuel,tow:null,tether:undefined,flightInput:undefined,impact:undefined,anti:false,cooldown:0,
  })
  event(s,'launch',p)
}

// Gravity is signed. Some worlds have a second field at depth. The soft
// upper boundary pushes even an inverted pod back into the atmosphere.
export function gravity(s:GameState) {
  const {level:l,player:p}=s
  if(p.anti && s.progress.weapon==='anti' && s.progress.ammo>0) return 0
  const y=Math.floor(p.y)
  if(l.id<=13 && y<64) return Math.floor((65-y)/2)
  if(l.id===4 && y>=1280) return -2
  if(l.id===7 && y>=2560) return 0
  if(l.id===12 && y>=2048) return y>=3584 ? 8 : -6
  if(l.id===6 && y>=3328 && y<3436 && p.x>=2876 && p.x<2884) return 31
  return l.gravity*1024
}

function pilot(p:Player,i:Input,g:number) {
  const dir=Number(i.right)-Number(i.left)
  if(dir) p.angle=dir*Math.PI/2
  p.shield=p.boosting=false
  p.thrusting=i.thrust&&!i.down
  p.vx=approachZero(p.vx+dir*40*UNIT,2*UNIT)
  const down=g<0?-1:1
  p.vy+=down*(i.down ? (p.vy*down<0 ? 40:38) : p.thrusting ? -36:12)*UNIT
}

function release(s:GameState,c:Cargo) {
  const p=s.player
  p.tow=null
  p.tether=undefined
  c.vx=c.vy=0
  event(s,'release',c,{id:c.id,kind:c.kind})
}

/** The beam may pass through a cliff while swinging. Drop the object back
 * along that beam to keep a released objective within reach of the pilot. */
export function dropTow(s:GameState,ejected=false) {
  const {player:p,level:l}=s
  if(p.tow===null) return
  const c=s.cargo.find(c=>c.id===p.tow)
  if(!c || c.delivered || c.delivering){
    p.tow=null
    p.tether=undefined
    return
  }
  const step=ejected ? 5:3
  const dx=approachZero(lateral(l,c.x-p.x),step),dy=approachZero(c.y-p.y,step)
  for(let i=CABLE;i>=0;i--){
    const x=p.x+dx*i/CABLE
    c.x=l.wrap ? wrap(x,l.width):x
    c.y=p.y+dy*i/CABLE
    if(!solid(l,c.x,c.y,5))break
  }
  release(s,c)
}

function mass(c:Cargo) {
  if(c.mass!==undefined) return c.mass
  switch(c.kind){
    case 'cell':case 'gem':case 'crystal':return 0
    case 'map':case 'part':case 'wormhole':case 'life':return 2
    default:return 1
  }
}

function tether(s:GameState,c:Cargo):NonNullable<Player['tether']> {
  const p=s.player
  if(p.tether?.id===c.id) return p.tether
  const x=lateral(s.level,c.x-p.x)
  const tilt=Math.round(Math.asin(limit(x/CABLE,1))/SWING)
  return p.tether={id:c.id,angle:wrap(c.y<p.y ? tilt:64-tilt,128),speed:0}
}

// Moving the same unspent gem from the lower-left to the upper-left arc
// repeatedly builds a combo. Dropping the cable abandons the current count.
const SWING_POINTS=[25,50,100,200,400,1000,2000,5000]
function gemSwing(s:GameState,c:Cargo,t:NonNullable<Player['tether']>) {
  if(t.angle>=64 && t.angle<80)t.armed=true
  if(!t.armed || t.angle<112)return
  t.armed=false
  const index=t.swings??0
  t.swings=index+1
  if(index<SWING_POINTS.length){
    const value=SWING_POINTS[index]
    awardPoints(s.progress,value)
    event(s,'pickup',c,{kind:'gem',value})
  }else{
    c.kind='crystal'
    s.progress.lives++
    event(s,'upgrade',c,{kind:'life',text:'Gem bonus  ·  +1 life'})
  }
}

function attach(s:GameState,down:boolean) {
  const {player:p,level:l,progress}=s
  if(s.bonus || p.tow!==null || p.shield || down) return
  for(const c of s.cargo){
    if(c.delivered || c.delivering || c.hidden || c.cooldown>0) continue
    const dx=lateral(l,Math.floor(c.x)-Math.floor(p.x)),dy=Math.floor(c.y)-Math.floor(p.y)
    if(Math.abs(dx)>=CABLE || Math.abs(dy)>=CABLE || dx*dx+dy*dy>CABLE*CABLE) continue
    if(p.pilot) {
      if(c.kind==='life' && Math.abs(dx)<14 && Math.abs(dy)<14){
        c.delivered=true
        p.pilot=false
        p.fuel=p.maxFuel
        p.angle=0
        p.invulnerable=96
        event(s,'upgrade',p,{kind:'life',text:'Replacement pod recovered'})
        return
      }
      continue
    }
    if(c.kind==='life' && progress.pod!=='italian') continue
    if(c.kind==='orb' && progress.pod==='standard') continue
    if(c.kind==='wormhole' && progress.pod!=='nippon') continue
    p.tow=c.id
    p.tether=undefined
    tether(s,c)
    event(s,'hook',c,{id:c.id,kind:c.kind})
    return
  }
}

// Keep the angular state on the player, independent of the camera and
// rendering. A turn spans 128 steps. The angle itself retains 8 sub-bits.
function swing(s:GameState,c:Cargo,g:number) {
  const p=s.player,t=tether(s,c)
  const a=Math.floor(t.angle)*SWING
  const torque=g*8*Math.trunc(128*Math.sin(a))/256
  const kick=p.thrusting ? Math.trunc(8*Math.sin(a-p.angle)) : 0
  const speed=limit(t.speed+torque+kick,256)
  t.angle=wrap(t.angle+Math.trunc(speed)/256,128)
  t.speed=approachZero(speed,1)
  // Keep pickup, unloading and warp tests on the original whole-pixel grid.
  // The visible cable uses the continuous angle in render/motion.ts.
  const phase=Math.floor(t.angle)
  const near=Math.round(CABLE*Math.sin((phase%32)*SWING))
  const far=Math.round(CABLE*Math.sin((31-phase%32)*SWING))
  const odd=phase%64>=32
  const x=p.x+(phase<64?1:-1)*(odd?far:near)
  const y=p.y+(phase>=32 && phase<96?1:-1)*(odd?near:far)
  c.vx=lateral(s.level,x-c.x)/2
  c.vy=(y-c.y)/2
  c.x=s.level.wrap ? wrap(x,s.level.width):x
  c.y=y
  if(c.kind==='gem') gemSwing(s,c,t)
}

function towForce(s:GameState,c:Cargo,g:number) {
  const p=s.player,t=tether(s,c),phase=Math.floor(t.angle)
  const spin=Math.trunc(Math.abs(t.speed)/32)
  const weight=2**mass(c)
  const pull=(step:number)=>spin*weight*Math.trunc(128*Math.sin(step*SWING))/256
  // Original cable tension resets its two components at quadrant boundaries.
  p.vx+=(phase<64?1:-1)*pull((32-phase)&31)*UNIT
  p.vy+=(phase>=32 && phase<96?1:-1)*pull(phase&31)*UNIT
  const load=Math.trunc(g*weight*Math.trunc(128*Math.sin((phase%64+.5)*SWING))/4)
  p.vy+=(p.vy<0 || phase%64===0?-1:1)*load*UNIT/256
}

function dockable(s:GameState) {
  return s.level.id<=13 && !s.bonus && s.level.dock.y>=0
}

function unload(s:GameState,c:Cargo) {
  const {level:l}=s
  if(c.kind==='wormhole' || c.kind==='life' || c.kind==='orb' || !dockable(s)) return
  if(c.delivering){
    c.y+=1
  }else{
    const dy=c.y-l.dock.y
    if(Math.abs(lateral(l,c.x-l.dock.x))>=8 || dy < -208 || dy>=32) return
    release(s,c)
    c.x=l.dock.x
    c.delivering=1
  }
  if(c.y>=l.dock.y-6){
    c.delivering=undefined
    c.delivered=true
    event(s,'deliver',c,{id:c.id,kind:c.kind})
  }
}

function thrust(s:GameState,c:Cargo|undefined) {
  const p=s.player,doubled=has(s,'double')
  const heading=Math.round(p.angle/TURN)&15
  const factor=c ? (56+32*(2-mass(c))+4*heading)/256:1
  const impulse=(axis:number)=>{
    const power=Math.trunc(axis*64)
    const result=p.boosting ? power*(doubled?2:1)
      : doubled ? 2*Math.trunc(power/2) : Math.trunc(power/4)
    return result*UNIT*factor
  }
  const fx=impulse(Math.sin(p.angle)),fy=-impulse(Math.cos(p.angle))
  // On vertical reversal the original integrator changes the sign bit and
  // applies thrust once more. The signed horizontal accumulator only flips.
  const reverse=p.vy*fy<0 && Math.abs(p.vy)<Math.abs(fy)
  const borrow=Math.abs(fy/UNIT)%1 > Math.abs(p.vy/UNIT)%1 ? 1:0
  p.vx=limit(p.vx+fx,1.5)
  p.vy=limit(reverse ? Math.sign(fy)*(
    Math.floor(Math.abs(fy/UNIT))-Math.floor(Math.abs(p.vy/UNIT))+2*borrow+Math.abs(fy/UNIT)
  )*UNIT : p.vy+fy,1.5)
}

function pod(s:GameState,i:Input,c:Cargo|undefined,g:number) {
  const p=s.player
  const turn=Number(i.right)-Number(i.left)
  p.angle=((Math.round(p.angle/TURN)+turn)&31)*TURN
  p.thrusting=i.thrust && p.fuel>0
  p.boosting=p.thrusting && i.select && has(s,'booster')
  if(!s.bonus){
    const burn=p.thrusting ? (p.boosting ? 16:2)/(has(s,'engine')?2:1):0
    p.fuel=Math.max(0,p.fuel-(burn+Number(p.shield))*p.maxFuel/TANK)
  }
  if(!p.thrusting && has(s,'killer')){
    p.vx=approachZero(p.vx,32*UNIT)
    p.vy=approachZero(p.vy,32*UNIT)
  }
  p.vy+=g*UNIT
  if(c) towForce(s,c,g)
}

function towers(s:GameState) {
  if(!dockable(s)) return 0
  const {player:p,level:l}=s
  const dy=Math.floor(p.y)-l.dock.y
  if(dy < -21 || dy>1) return 0
  const x=lateral(l,Math.floor(p.x)-l.dock.x)
  const side=x>=-10 && x<=-3 ? -1 : x>=12 && x<=19 ? 1:0
  if(!side || p.vx*side<=0) return 0
  const speed=Math.abs(p.vx)
  p.x-=side
  p.vx=-Math.trunc(p.vx/(2*UNIT))*UNIT
  return speed
}

function move(s:GameState) {
  const {player:p,level:l}=s
  const wet=l.water.some(r=>p.x>=r.x && p.x<r.x+r.width && p.y>=r.y && p.y<r.y+r.height)
  if(wet!==p.underwater){
    p.underwater=wet
    event(s,'splash',p,{value:Number(wet)})
  }
  p.vx=limit(p.vx,1.5)
  p.vy=limit(p.vy,1.5)
  p.x+=Math.trunc(p.vx/UNIT)/256
  p.y+=Math.trunc(p.vy/UNIT)/256
  const {vx,vy}=p
  const impact=Math.max(collide(l,p,p.pilot ? 5:7.75),towers(s))
  if(impact<=.03) return
  const reduction=p.shield ? (has(s,'superShield')?16:8) : 1
  const damage=s.bonus || p.pilot || p.invulnerable>0 ? 0 : impact*32*p.maxFuel/(224*reduction)
  if(damage>0){
    p.fuel=Math.max(0,p.fuel-damage)
    if(!p.shield)p.invulnerable=96
  }
  // The change in velocity gives the wall normal even for a glancing hit.
  if(damage>0 || p.shield){
    p.impact={tick:s.tick,shield:p.shield,angle:Math.atan2(vx-p.vx,p.vy-vy)}
  }
  event(s,'impact',p,{value:damage})
}

/** Advance flight once per display tick. Retain short input pulses that
 * arrive between the two-frame physics updates, including Select chords. */
export function flight(s:GameState,input:Input,pressed:Input) {
  const p=s.player
  if(p.launch>0) p.launch--
  if(p.invulnerable>0)p.invulnerable--
  const old=p.shield
  if(!p.pilot && !s.bonus && (input.down || pressed.down)){
    dropTow(s)
    if(has(s,'shield'))p.shield=true
  }
  if(input.up || pressed.up || p.pilot || s.bonus) p.shield=false
  if(old!==p.shield){
    p.impact=undefined
    event(s,'shield',p,{value:Number(p.shield)})
  }
  if(s.tick&1){
    p.flightInput={...input}
    return
  }
  const i={...input}
  if(p.flightInput){
    for(const key of ['left','right','thrust','select','down'] as const)i[key] ||= p.flightInput[key]
    p.flightInput=undefined
  }
  let c=p.tow===null ? undefined:s.cargo.find(c=>c.id===p.tow && !c.delivered && !c.delivering)
  if(c && (p.pilot||p.shield||s.bonus)){
    release(s,c)
    c=undefined
  }
  if(!c){ p.tow=null; p.tether=undefined }
  const g=gravity(s)
  if(p.pilot) pilot(p,i,g)
  else pod(s,i,c,g)
  move(s)
  // Gravity affects the current step. Thrust applies to the next step.
  if(!p.pilot && p.thrusting) thrust(s,c)
  for(const item of s.cargo){
    if(item.cooldown>0) item.cooldown=Math.max(0,item.cooldown-2)
    if(item.delivering && !item.delivered) unload(s,item)
  }
  if(c){
    swing(s,c,g)
    unload(s,c)
  }else attach(s,i.down)
  if(dockable(s) && !p.launch && !s.cargo.some(c=>c.delivering)){
    const dy=p.y-s.level.dock.y
    if(Math.abs(lateral(s.level,p.x-s.level.dock.x))<14 && dy>=2 && dy<36){
      event(s,'dock',p)
    }
  }
}
