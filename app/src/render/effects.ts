import * as T from 'three'
import type { Cargo, GameEvent, GameState, Level } from '../types'
import { gravity } from '../flight'
import { Enemies } from './enemies'
import type { Frame } from './motion'

const TAU=Math.PI*2, GOLD=0xffb635, HOT=0xff6325, ICE=0x6ceaff, WHITE=0xfff7db

// Couple to the top eyelet of the corresponding model in craftCargo.
function eyelet(load:Cargo) {
  switch(load.kind) {
    case 'shield': case 'superShield': return 8
    case 'part': return 11.85
    case 'map': case 'navigator': return 14.56
    case 'booster': case 'double': case 'engine': return 11.42
    case 'fuel': case 'cell': return 7.5
    case 'treasure': return load.value===1000?8.06:load.value===750?7.67:6.95
    case 'gem': case 'crystal': return 6.35
    case 'life': case 'nippon': case 'italian': case 'wormhole': return 6
    default: return 8.5
  }
}

/** Tapered plasma jet. Local +Y is forward and the origin is the nozzle rim. */
export function makeFlame() {
  const g=new T.PlaneGeometry(11,12).translate(0,-6,0)
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{time:{value:0}, boost:{value:0}},
    vertexShader:`
      varying vec2 coord;
      void main(){
        coord = vec2((uv.x*2.0-1.0)*1.375, 1.0-uv.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
      }`,
    fragmentShader:`
      varying vec2 coord;
      uniform float time;
      uniform float boost;
      void main(){
        float y = coord.y;
        float wave = sin(time*43.0-y*11.0)+0.6*sin(time*85.0-y*17.0);
        float reach = 0.79 + 0.04*wave + 0.03*sin(time*66.0);
        float pressure = sin(y*32.0-time*2.0);
        float w = (0.39 + 0.115*sin(y*8.0)+0.025*pressure) * max(0.0, 1.0-y/reach);
        float x = abs(coord.x + wave * (0.008 + 0.048*y*y));
        float turbulence = sin(x*55.0-y*19.0+time*41.0)*sin(x*15.0+y*36.0-time*33.0);
        float d = x/(w+0.0001)+turbulence*y*0.18;
        float core = max(d*0.88+y*0.5, y*1.53)+0.055*pressure+0.045*turbulence;
        vec3 hot = mix(vec3(1.0,0.22,0.016),vec3(0.14,0.54,1.0),boost);
        vec3 edge = mix(vec3(1.0,0.032,0.001),vec3(0.22,0.035,1.0),boost);
        vec3 c = mix(hot,edge,smoothstep(0.62,1.12,core));
        c = mix(c,vec3(1.0,1.0,0.8),1.0-smoothstep(0.32,0.68,core));
        float alpha = 1.0-smoothstep(0.73,1.25,d);
        alpha += 0.48*exp(-3.4*x*x/(w+0.01));
        alpha *= 1.0-smoothstep(reach*0.68,reach,y);
        // Faint radiating corona around the hot throat and short streamers
        // advecting along the sides of the plume. Visible on the title model.
        alpha += 0.38*exp(-2.7*x*x-5.0*y);
        for(int i=0; i<7; i++) {
          float f = float(i);
          float age = fract(2.68*time + f*0.41);
          float sy = 0.2 + age*0.8;
          float sx = sin(f*11.4+2.2) * (0.36+0.29*sy) + 0.016*wave;
          vec2 offset = vec2((coord.x-sx)*115.0,(y-sy)*33.0);
          float fleck = exp(-dot(offset,offset)) * sin(age*3.14159);
          alpha += fleck;
          c += fleck * vec3(1.0,0.54,0.13);
        }
        alpha *= 1.0 - smoothstep(0.39,0.6,x)*(1.0-smoothstep(0.0,0.09,y));
        gl_FragColor = vec4(c, min(1.0,alpha));
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(g,material)
  mesh.name='Thruster plasma'
  mesh.renderOrder=4
  return mesh
}

// All flares, embers, droplets and shock fronts share one instanced draw.
// Coordinates remain in simulation space until written to the instance buffer.
const HALO=0, STREAK=1, RING=2, GLINT=3
class Sprites {
  private limit=768
  private data=new T.InstancedInterleavedBuffer(new Float32Array(this.limit*10),10)
  private geo=new T.InstancedBufferGeometry()
  private color=new T.Color()
  private material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
    vertexShader:`
      attribute vec3 origin;
      attribute vec3 shape;
      attribute vec4 tint;
      varying vec2 uvLocal;
      varying vec4 radiance;
      varying float kind;
      void main() {
        uvLocal = position.xy;
        vec2 axis = shape.xy;
        vec2 xy = origin.xy + position.x*axis + position.y*vec2(-axis.y,axis.x)*origin.z;
        radiance = tint;
        kind = shape.z;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(xy,40.0,1.0);
      }`,
    fragmentShader:`
      varying vec2 uvLocal;
      varying vec4 radiance;
      varying float kind;
      void main(){
        vec2 q = abs(uvLocal);
        float r = length(q);
        float a;
        if (kind<0.5) {
          a = max(0.,exp(-4.3*r*r)-0.014) * (1.-smoothstep(0.65,1.0,r));
        } else if (kind<1.5) {
          a = 1.0-smoothstep(0.2,0.9,r);
        } else if (kind<2.5) {
          float width = max(0.025, fwidth(r));
          a = 1.0-smoothstep(0.,width*1.8,abs(r-0.91));
          a += 0.15*smoothstep(0.72,0.9,r)*(1.-smoothstep(0.9,0.94,r));
        } else {
          a = exp(-42.*q.x-3.*q.y)+exp(-38.*q.y-3.*q.x)+exp(-44.*r*r);
        }
        gl_FragColor = vec4(radiance.rgb, min(1.0,a*radiance.a));
        #include <colorspace_fragment>
      }`
  })
  readonly mesh=new T.Mesh(this.geo,this.material)
  private count=0
  constructor() {
    this.geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0],3))
    this.geo.setIndex([0,1,2,0,2,3])
    this.data.setUsage(T.DynamicDrawUsage)
    this.geo.setAttribute('origin',new T.InterleavedBufferAttribute(this.data,3,0))
    this.geo.setAttribute('shape',new T.InterleavedBufferAttribute(this.data,3,3))
    this.geo.setAttribute('tint',new T.InterleavedBufferAttribute(this.data,4,6))
    this.mesh.frustumCulled=false
    this.mesh.name='Embers and lens flares'
    this.mesh.renderOrder=6
    this.geo.instanceCount=0
  }
  add(x:number,y:number,w:number,h:number,angle:number,type:number,color:number,power:number) {
    if(this.count>=this.limit || power<=0 || w<=0 || h<=0) return
    const i=this.count++*10,a=this.data.array,c=this.color.setHex(color)
    a[i]=x; a[i+1]=-y; a[i+2]=h/w
    a[i+3]=w*Math.cos(angle); a[i+4]=-w*Math.sin(angle); a[i+5]=type
    a[i+6]=c.r; a[i+7]=c.g; a[i+8]=c.b; a[i+9]=power
  }
  glow=(x:number,y:number,r:number,color:number,power:number)=>{
    this.add(x,y,r,r,0,HALO,color,power)
  }
  finish() {
    this.mesh.visible=this.count>0
    this.geo.instanceCount=this.count
    if(this.count) {
      this.data.clearUpdateRanges()
      this.data.addUpdateRange(0,this.count*10)
      this.data.needsUpdate=true
    }
    this.count=0
  }
  dispose() {
    this.geo.dispose()
    this.material.dispose()
  }
}

interface Particle {
  x:number; y:number; vx:number; vy:number; gravity:number
  type:number; color:number; age:number; life:number; size:number; power:number
}
const MAX_PARTICLES=600
const particle=():Particle=>({x:0,y:0,vx:0,vy:0,gravity:0,type:0,color:0,age:0,life:0,size:0,power:0})

export class Effects {
  private group=new T.Group()
  private enemies=new Enemies(this.group)
  private particles=Array.from({length:MAX_PARTICLES},particle)
  private cursor=0
  private sprites=new Sprites()
  private flame=makeFlame()
  private exhaust=new T.PointLight(0xff6a1d,0,43,2)
  private cable=new T.Mesh(
    new T.CylinderGeometry(0.4,0.4,1,12),
    new T.ShaderMaterial({
      transparent:true,
      vertexShader:`
        varying float facing;
        void main(){
          facing = abs(normalize(normalMatrix*normal).z);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
        }`,
      fragmentShader:`
        varying float facing;
        void main(){
          vec3 gold = mix(vec3(0.3,0.046,0.007),vec3(1.0,0.38,0.02),smoothstep(0.16,0.82,facing));
          gl_FragColor=vec4(mix(gold,vec3(1.0,0.86,0.54),pow(facing,12.0)),1.0);
          #include <colorspace_fragment>
        }`
    })
  )
  private terminal=new T.Mesh(new T.SphereGeometry(0.97,12,8),new T.MeshPhongMaterial({color:GOLD,emissive:0x8f3200}))
  private previousLevel?:Level
  private tick=-1
  private recovery=0
  private nozzleRate=0

  constructor(scene:T.Scene) {
    this.group.name='Flight effects and hostiles'
    // Match the vehicle and cargo plane. The foreground rock reaches z=24.
    this.group.position.z=30
    this.cable.name='Tow cable'
    // Preserve the gold highlight against both dark rock and exhaust bloom.
    this.cable.renderOrder=7
    this.terminal.name='Tow coupling'
    this.group.add(this.cable,this.terminal,this.flame,this.exhaust,this.sprites.mesh)
    this.cable.visible=this.terminal.visible=this.flame.visible=false
    scene.add(this.group)
  }

  private spawn(type:number,x:number,y:number,color:number,size:number,life:number,power=1,vx=0,vy=0,gravity=0) {
    const p=this.particles[this.cursor]
    this.cursor=(this.cursor+1)%MAX_PARTICLES
    p.type=type; p.x=x; p.y=y; p.color=color; p.size=size; p.life=life; p.age=0
    p.power=power; p.vx=vx; p.vy=vy; p.gravity=gravity
  }

  private burst(x:number,y:number,color:number,count:number,speed:number,gravity=78) {
    for(let i=0;i<count;i++) {
      const a=Math.random()*TAU, velocity=speed*(0.25+Math.random()*0.75)
      this.spawn(STREAK,x,y,i%5?color:WHITE,0.34+Math.random()*0.45,0.15+Math.random()*0.35,1.3,
        velocity*Math.cos(a),velocity*Math.sin(a),gravity)
    }
  }

  private event(e:GameEvent,s:GameState) {
    const x=e.x??s.player.x, y=e.y??s.player.y, v=e.value??0
    switch(e.type) {
      case 'shot': case 'enemyShot': {
        const enemy=e.type==='enemyShot'
        this.spawn(GLINT,x,y,enemy?ICE:WHITE,enemy?6:7,0.085,1.35)
        this.spawn(HALO,x,y,enemy?0x427aff:HOT,8,0.105,0.64)
        break
      }
      case 'special':
        this.spawn(RING,x,y,0x94eeff,e.kind==='smart'?104:18,0.34,0.81)
        this.burst(x,y,ICE,12,61,0)
        break
      case 'damage': case 'impact': {
        const hit=s.player.impact
        if(hit?.shield && s.player.shield){
          // Let the field carry the impact, with sparks at the point of contact.
          this.burst(x+12*Math.sin(hit.angle),y-12*Math.cos(hit.angle),ICE,9,43)
          break
        }
        const wall=e.type==='impact'&&v>0
        const tint=s.player.shield?ICE:wall?HOT:GOLD
        if(wall){
          this.spawn(GLINT,x,y,WHITE,12,.12,1.5)
          this.spawn(HALO,x,y,GOLD,18,.17,.86)
        }
        this.burst(x,y,tint,8+Math.min(9,Math.max(0,v)),61)
        this.spawn(HALO,x,y,tint,15,0.14,0.52)
        break
      }
      case 'hit': case 'bossHit':
        this.burst(x,y,e.kind==='shield'||e.kind==='armor'?ICE:GOLD,5,39)
        this.spawn(GLINT,x,y,WHITE,6,0.09)
        break
      case 'explode': case 'explosion': case 'eject': case 'death': {
        const big=e.type==='eject'||e.type==='death'||e.kind==='boss'||e.kind==='warpship'||e.kind==='guardian'
        const r=big?42:23
        this.burst(x,y,HOT,big?51:26,r*3)
        this.burst(x,y,GOLD,14,r*2.1)
        this.spawn(HALO,x,y,WHITE,r*0.5,0.1,1.3)
        this.spawn(HALO,x,y,HOT,r,0.36,0.53)
        this.spawn(RING,x,y,0xff9864,r,0.33,0.79)
        for(let i=0;i<9;i++) {
          const a=TAU*i/9,dist=r*(0.48+Math.random()*0.27)
          const vx=Math.cos(a)*dist*2.7,vy=Math.sin(a)*dist*2.7
          this.spawn(HALO,x,y,i%2?HOT:GOLD,r*0.31,0.18+Math.random()*0.23,0.54,vx,vy)
          if(big) this.spawn(RING,x,y,HOT,r*0.19,0.37,0.74,vx,vy)
        }
        break
      }
      case 'hook': case 'release':
        this.burst(x,y,GOLD,e.type==='hook'?11:5,28)
        this.spawn(GLINT,x,y,WHITE,11,0.23,1.15)
        break
      case 'splash':
        for(let i=0;i<21;i++){
          this.spawn(STREAK,x,y,i%2?ICE:WHITE,0.53,0.35+Math.random()*0.18,0.9,
            (Math.random()-0.5)*87,-Math.random()*69,224)
        }
        this.spawn(HALO,x,y,ICE,13,0.21,0.55)
        break
      case 'warp': case 'deliver': case 'dock': case 'pickup': case 'launch':
        this.burst(x,y,e.type==='deliver'?GOLD:ICE,21,64,0)
        this.spawn(RING,x,y,ICE,29,0.4,0.76)
        this.spawn(GLINT,x,y,WHITE,23,0.39,1.1)
        break
    }
  }

  private advanceParticles(dt:number) {
    if(!dt) return
    for(const p of this.particles) {
      if(p.age>=p.life) continue
      p.x+=p.vx*dt
      p.y+=(p.vy+p.gravity*dt/2)*dt
      p.vy+=p.gravity*dt
      p.age+=dt
    }
  }

  private drawParticles(wrap:(x:number)=>number) {
    for(const p of this.particles) {
      if(p.age>=p.life) continue
      const t=p.age/p.life, fade=1-t, x=wrap(p.x), y=p.y
      if(p.type===STREAK) {
        const length=p.size*(1.3+Math.hypot(p.vx,p.vy)*0.024)
        this.sprites.add(x,y,length,p.size,Math.atan2(p.vy,p.vx),STREAK,p.color,p.power*fade)
      } else {
        const r=p.type===RING?p.size*(1-fade*fade):p.size*(1-t*0.45)
        this.sprites.add(x,y,r,r,0,p.type,p.color,p.power*fade)
      }
    }
  }

  private drawCable(s:Frame,t:number,wrap:(x:number)=>number) {
    const p=s.player
    const load=p.tow==null?undefined:s.cargo.find(c=>c.id===p.tow&&!c.delivered)
    this.terminal.visible=this.cable.visible=!!load
    if(!load) return
    const x=wrap(p.x), y=p.y
    const lean=load.lean??0,height=eyelet(load)
    const endX=wrap(load.x-height*Math.sin(lean)),endY=load.y-height*Math.cos(lean)
    const dx=endX-x,dy=endY-y,len=Math.hypot(dx,dy)
    if(len<0.1 || len>100) {
      this.terminal.visible=this.cable.visible=false
      return
    }
    this.cable.scale.y=len
    this.cable.position.set(x+dx*0.5,-y-dy*0.5,-3)
    this.cable.rotation.z=Math.atan2(dx,dy)
    this.terminal.position.set(endX,-endY,0.65)
    this.sprites.glow(endX,endY,3.7,GOLD,0.58)
    this.sprites.add(endX,endY,3.35,3.35,0,GLINT,WHITE,0.86)
    const f=(t*0.96)%1
    this.sprites.add(x+dx*f,y+dy*f,2.3,0.48,Math.atan2(dy,dx),STREAK,WHITE,Math.sin(f*Math.PI)*0.9)
  }

  private drawEngine(s:GameState,t:number,dt:number,wrap:(x:number)=>number) {
    const p=s.player, pilot=p.pilot, warship=!!s.finale
    if(p.anti) {
      const pulse=(t*1.8)%1
      const r=9+7*pulse
      this.sprites.add(wrap(p.x),p.y+6-12*pulse,r,0.29*r,0,RING,0xd98dff,0.75*Math.sin(pulse*Math.PI))
    }
    const lit=p.thrusting||warship
    this.flame.visible=lit
    this.exhaust.intensity=0
    if(!lit) return
    const a=pilot?(gravity(s)<0?Math.PI:0):p.angle
    const dx=-Math.sin(a),dy=Math.cos(a)
    const offset=pilot?1:warship?13.6:8
    const x=wrap(p.x)+dx*offset+(pilot?(Math.sin(p.angle)<0?4:-4):0), y=p.y+dy*offset
    const scale=pilot?0.65:warship?1.29:1
    const boost=p.boosting?1.6:1
    const brightness=0.92+0.08*Math.sin(t*62)
    const color=p.boosting?0x56afff:HOT
    // The plasma can line up with the entire tether on a vertical boost.
    // Render it just behind the wire and above the highest terrain lip.
    this.flame.position.set(x,-y,-4.5)
    this.flame.rotation.z=-a
    this.flame.scale.set(scale,scale*boost,1)
    this.flame.material.uniforms.time.value=t%2048
    this.flame.material.uniforms.boost.value=p.boosting?1:0
    this.exhaust.color.setHex(color)
    this.exhaust.position.set(x+dx*3,-y-dy*3,6)
    this.exhaust.intensity=brightness*210*scale*boost
    this.sprites.glow(x+dx*2,y+dy*2,10*scale*boost,color,0.63*brightness)
    this.sprites.glow(x,y,4.3*scale,WHITE,0.53)
    // Accumulate fractional emissions so slow and fast displays get equal density.
    this.nozzleRate+=dt*58*boost
    while(this.nozzleRate>=1) {
      this.nozzleRate--
      const d=(4+Math.random()*3)*scale, speed=(30+Math.random()*49)*boost
      const scatter=(Math.random()-0.5)*25
      const vx=dx*speed+dy*scatter+p.vx*14,vy=dy*speed-dx*scatter+p.vy*14
      if(p.underwater&&Math.random()<0.45) {
        this.spawn(RING,x+dx*d,y+dy*d,ICE,0.8+Math.random()*0.83,0.49,0.78,vx*0.28,vy*0.28,-89)
      } else {
        this.spawn(STREAK,x+dx*d,y+dy*d,Math.random()<0.55?color:p.boosting?ICE:GOLD,
          0.29+Math.random()*0.22,0.1+Math.random()*0.19,1.16,vx,vy)
      }
    }
  }

  update(s:Frame,events:GameEvent[],time:number) {
    this.group.visible=!['landing','dock','depart','equipment'].includes(s.mode)
    if(!this.group.visible) return
    if(this.previousLevel!==s.level || s.tick<this.tick) {
      this.previousLevel=s.level
      this.tick=s.tick-1
      this.recovery=0
      this.nozzleRate=0
      for(const p of this.particles) p.life=0
    }
    // A destroyed pod freezes normal simulation ticks during the explosion.
    // The independent recovery countdown still advances, except while paused.
    const recovery=s.recovery??0
    const dt=Math.max(s.tick-this.tick,this.recovery-recovery)/60
    this.recovery=recovery
    this.tick=s.tick
    const wrap=(x:number)=>s.level.wrap?x+Math.round((s.camera.x-x)/s.level.width)*s.level.width:x
    this.enemies.update(s,time,wrap,this.sprites.glow)
    this.drawCable(s,time,wrap)
    this.advanceParticles(dt)
    this.drawEngine(s,time,Math.min(0.1,dt),wrap)
    for(const e of events) this.event(e,s)
    this.drawParticles(wrap)
    this.sprites.finish()
  }

  dispose() {
    this.group.removeFromParent()
    this.enemies.dispose()
    this.sprites.dispose()
    for(const m of [this.cable,this.terminal,this.flame]) {
      m.geometry.dispose()
      m.material.dispose()
    }
    this.exhaust.dispose()
    this.group.clear()
  }
}
