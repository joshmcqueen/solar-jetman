import { CABLE, SWING } from '../flight'
import type { Cargo, GameState, Level, Player, Point } from '../types'

const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const nearest=(x:number,origin:number,period:number)=>x-period*Math.round((x-origin)/period)
const ease=(t:number)=>t*t*(3-2*t)
const tau=2*Math.PI

// Presentation samples advance on the fixed clock, including every intermediate
// step of a slow browser frame. Only coordinates are copied, never game logic.
class Path {
  x:number
  y:number
  oldX:number
  oldY:number
  constructor(p:Point){
    this.x=this.oldX=p.x
    this.y=this.oldY=p.y
  }
  advance(x:number,y:number,period:number,half=false){
    this.oldX=period?nearest(this.x,x,period):this.x
    this.oldY=this.y
    this.x=half?(this.oldX+x)/2:x
    this.y=half?(this.oldY+y)/2:y
  }
  at<T extends Point>(p:T,t:number):T {
    if(this.x===this.oldX && this.y===this.oldY && this.x===p.x && this.y===p.y)return p
    return {...p,x:mix(this.oldX,this.x,t),y:mix(this.oldY,this.y,t)}
  }
}

interface CargoPose extends Cargo { lean?:number }
export interface Frame extends GameState { cargo:CargoPose[]; fraction?:number }

// A hinged load has its own angular inertia. The restoring torque follows the
// lateral pull of the cable and damps away after release, in radians/second.
class Rig extends Path {
  private angle=0
  private speed=0
  private lean=0
  private oldLean=0
  private start:Point
  private drift={x:0,y:0}
  private duration=0
  private age=0
  attached=false

  constructor(c:Cargo){
    super(c)
    this.start=c
  }
  step(c:Cargo,p:Path,tether:Player['tether'],period:number,half:boolean){
    let x=c.x,y=c.y,torque=0
    const changed=this.attached!==!!tether
    if(tether){
      const a=tether.angle*SWING
      this.angle=half && !changed ? (nearest(this.angle,a,tau)+a)/2 : a
      x=p.x+CABLE*Math.sin(this.angle)
      y=p.y-CABLE*Math.cos(this.angle)
      if(c.kind==='part'||c.kind==='cell'||c.kind==='treasure')torque=32*Math.sin(this.angle)
    }else if(c.delivering && half && !changed)y-=.5

    if(changed){
      this.attached=!!tether
      this.start={x:this.x,y:this.y}
      this.drift={x:this.x-this.oldX,y:this.y-this.oldY}
      const gap=Math.hypot((period?nearest(x,this.x,period):x)-this.x,y-this.y)
      this.duration=Math.min(16,5+Math.ceil(gap/2))
      this.age=tether?0:1
    }
    // Take up slack from the actual hook location. A drop can move an item
    // back out of rock or into a docking chute, so ease that correction too.
    if(this.age<=this.duration && this.duration){
      const phase=this.age/this.duration
      const f=ease(phase)
      // Preserve the incoming velocity, bringing it to rest at the drop point.
      const coast=this.age*(1-phase)**2
      x=mix(period?nearest(this.start.x,x,period):this.start.x,x,f)+coast*this.drift.x
      y=mix(this.start.y,y,f)+coast*this.drift.y
      this.age++
    }
    this.advance(x,y,period)
    this.oldLean=this.lean
    this.speed+=(torque-105*this.lean-14*this.speed)/60
    this.lean+=this.speed/60
  }
  get settled(){
    return !this.attached && this.age>this.duration && Math.abs(this.lean)+Math.abs(this.speed)<.001
  }
  pose(c:Cargo,t:number):CargoPose {
    return {...this.at(c,t),lean:mix(this.oldLean,this.lean,t)}
  }
}

/** Reconstruct 60 Hz flight samples from 30 Hz movement, then sample those
 * at display refresh. The authoritative positions, inputs and hit tests stay
 * independent of refresh rate. A discontinuity starts a fresh pair of poses. */
export class Motion {
  private level?:Level
  private player?:Player
  private tick=-1
  private pilot=false
  private heading=0
  private oldHeading=0
  private camera=new Path({x:0,y:0})
  private paths=new WeakMap<Point,Path>()
  private rigs=new Map<Cargo,Rig>()
  private alpha=0

  step(s:GameState){
    const {level,player:p,camera,mode,tick}=s
    if(mode==='pause'||mode==='map')return
    if((mode!=='flight' && mode!=='bonus' && mode!=='finale') || s.recovery){
      this.player=undefined
      return
    }
    if(this.player===p && this.tick===tick)return
    const period=level.wrap?level.width:0
    const prev=this.paths.get(p)
    const jump=!prev || Math.abs((period?nearest(p.x,prev.x,period):p.x)-prev.x)>16 || Math.abs(p.y-prev.y)>16
    const reset=this.level!==level || this.player!==p || this.pilot!==p.pilot || this.tick+1!==tick ||
      jump || s.events.some(e=>e.type==='warp'||e.type==='launch'||e.type==='travel')
    if(reset){
      this.paths=new WeakMap()
      this.rigs.clear()
      this.heading=p.angle
      this.camera=new Path(camera)
    }
    this.level=level
    this.player=p
    this.pilot=p.pilot
    this.tick=tick

    // On even ticks the integrator has just moved two ticks' distance.
    // The next (odd) tick fills in the other half, including camera motion.
    const half=!(tick&1) && (mode==='flight'||s.bonus?.kind==='cyberzone')
    const follow=(body:Point,midpoint=false)=>{
      let path=this.paths.get(body)
      if(!path)this.paths.set(body,path=new Path(body))
      path.advance(body.x,body.y,period,midpoint)
      return path
    }
    const pod=follow(p,half)
    // The finale creates a new camera point on each tick.
    this.camera.advance(camera.x,camera.y,period,half)
    this.oldHeading=p.pilot?p.angle:nearest(this.heading,p.angle,tau)
    this.heading=half?(this.oldHeading+p.angle)/2:p.angle
    for(const e of s.enemies)if(!e.dead)follow(e)
    for(const shot of s.shots)follow(shot)
    if(s.bonus?.kind==='bonus')for(const c of s.cargo)follow(c)

    const load=p.tow===null?undefined:s.cargo.find(c=>c.id===p.tow)
    if(load && !this.rigs.has(load))this.rigs.set(load,new Rig(load))
    for(const [c,rig] of this.rigs){
      if(c.delivered || (rig.settled && !c.delivering && c!==load)){
        this.rigs.delete(c)
        continue
      }
      rig.step(c,pod,c===load?p.tether:undefined,period,half)
    }
  }

  view(s:GameState,alpha:number):Frame {
    if(this.player!==s.player || this.level!==s.level || s.tick!==this.tick)return s
    if(s.mode!=='pause' && s.mode!=='map')this.alpha=alpha
    const t=this.alpha
    const sample=<T extends Point>(p:T)=>this.paths.get(p)?.at(p,t)??p
    const player={...sample(s.player),angle:mix(this.oldHeading,this.heading,t)}
    const cargo=this.rigs.size || s.bonus?.kind==='bonus' ?
      s.cargo.map(c=>this.rigs.get(c)?.pose(c,t)??sample(c)):s.cargo
    return {...s,player,camera:this.camera.at(s.camera,t),cargo,enemies:s.enemies.map(sample),shots:s.shots.map(sample),fraction:t}
  }
}
