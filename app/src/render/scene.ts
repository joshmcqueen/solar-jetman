import * as T from 'three'
import { WIDTH, HEIGHT, type GameState, type Level, type GameEvent, type Point } from '../types'
import { gravity } from '../flight'
import { displayWarps } from '../warps'
import { Ending } from './ending'
import { Sky } from './sky'
import { Terrain } from './terrain'
import { Effects, makeFlame } from './effects'
import { pod, golden, pilot, shield, mothership, cargo, warp } from './models'
import { podImpact } from './craftPod'
import type { Frame } from './motion'

const smooth = (t:number)=>{const f=Math.max(0,Math.min(1,t));return f*f*(3-2*f)}
function release(group:T.Object3D) {
  group.removeFromParent()
  group.traverse(o=>{
    if(o instanceof T.Mesh || o instanceof T.Line || o instanceof T.Points) {
      o.geometry.dispose()
      for(const m of [o.material].flat()) m.dispose()
    }
  })
}

class Scenery {
  readonly level: Level
  terrain: Terrain
  objects = new Map<string,T.Group>()
  scene=new T.Scene()
  constructor(parent:T.Scene,s:GameState){
    this.level=s.level
    parent.add(this.scene)
    this.terrain=new Terrain(this.scene,s.level)
  }
  private show(id:string,pos:Point,build:()=>T.Group,s:GameState,t:number,margin=30){
    const {camera,level}=s
    const x=level.wrap?pos.x+Math.round((camera.x-pos.x)/level.width)*level.width:pos.x
    if(Math.abs(x-camera.x)>WIDTH/2+margin||Math.abs(pos.y-camera.y)>HEIGHT/2+margin)return
    let model=this.objects.get(id)
    if(!model){
      model=build()
      this.objects.set(id,model);this.scene.add(model)
    }
    model.visible=true
    model.position.set(x,-pos.y,id==='dock'?0:id.startsWith('w')?20:30)
    model.userData.tick?.(t)
    return model
  }
  update(s:Frame,t:number,frame:number){
    this.terrain.update(s,t)
    for(const m of this.objects.values())m.visible=false
    const l=s.level
    if(l.id<=13) {
      const dock=this.show('dock',l.dock,mothership,s,t,145)
      if(dock){
        const falling=s.mode==='landing'
        const climbing=s.mode==='depart'
        const offDeck=falling?1-smooth(frame/960):climbing?smooth(frame/310):0
        dock.position.y+=204*offDeck
        dock.scale.setScalar(1-.48*offDeck)
        if(!dock.userData.jets){
          dock.userData.jets=[-96,-48,48,96].map(x=>{
            const jet=makeFlame()
            jet.position.set(x,-64,-13)
            dock.add(jet)
            return jet
          })
        }
        for(const jet of dock.userData.jets){
          jet.visible=falling||climbing
          jet.material.uniforms.time.value=t+jet.position.x
          const power=falling?smooth(offDeck*8):smooth(frame/45)
          jet.scale.set(5,Math.max(.01,power*(3+.34*Math.sin(12*t))),1)
        }
      }
    }
    for(const c of s.cargo) {
      if(c.delivered||c.hidden||c.kind==='wormhole')continue
      const model=this.show('c'+c.id+c.kind,c,()=>cargo(c),s,t)
      if(model){
        model.rotation.order='ZYX'
        model.rotation.z=c.lean??0
        model.rotation.y=c.kind==='cell'?0:.23*Math.sin(t*2.6+c.id)
        if(c.kind==='gem'||c.kind==='crystal')model.rotation.y=t*1.35+c.id
      }
    }
    const visible=displayWarps(s)
    for(let i=0;i<visible.length;i++){
      const w=visible[i]
      if(w.hidden)continue
      // A Nippon receiver shares its interpolated position with the tow line.
      const id=s.warpState?.gates[i]?.cargoId
      const pos=id===undefined?w:s.cargo.find(c=>c.id===id)??w
      this.show('w'+i+w.kind,pos,()=>warp(w),s,t)
    }
  }
  dispose(){
    this.terrain.dispose()
    for(const m of this.objects.values())release(m)
    this.scene.removeFromParent()
  }
}

/** A real orthographic scene. Simulation coordinates stay in the original downward-Y plane. */
export class Display {
  readonly renderer:T.WebGLRenderer
  private scene=new T.Scene()
  private camera=new T.OrthographicCamera(-WIDTH/2,WIDTH/2,HEIGHT/2,-HEIGHT/2,.1,640)
  private sky=new Sky(this.scene)
  private world=new T.Scene()
  private scenery?:Scenery
  private effects=new Effects(this.world)
  private vehicles={standard:pod('standard'),nippon:pod('nippon'),italian:pod('italian'),pilot:pilot(),golden:golden()}
  private shield=shield()
  private art=new T.Group()
  private hero=pod('standard')
  private ending=new Ending(this.art)
  private flame=makeFlame()
  private lastTime=0
  constructor(canvas:HTMLCanvasElement){
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
    this.renderer.setClearColor(0x061329)
    const key=new T.DirectionalLight(0xfffcf5,2.1)
    key.position.set(-.6,.85,.9)
    const back=new T.DirectionalLight(0xffddaa,1.3)
    back.position.set(.8,.6,-.5)
    this.scene.add(new T.HemisphereLight(0xdfedff,0xa3c3fc,1.5),key,back,this.art,this.world)
    this.world.add(...Object.values(this.vehicles),this.shield)
    this.art.add(this.hero)
    this.hero.add(this.flame);this.flame.position.y=-7.9
    this.resize()
  }
  resize(){
    const rect=this.renderer.domElement.getBoundingClientRect()
    const scale=Math.min(window.devicePixelRatio||1,1920/Math.max(1,rect.width))
    this.renderer.setSize(Math.round(rect.width*scale),Math.round(rect.height*scale),false)
  }
  private showHero(s:GameState,t:number,frame:number){
    const golden=s.mode==='ending'||s.mode==='assembly'||s.mode==='intro'
    const {x,y}=s.camera
    this.hero.visible=!golden
    this.ending.update(s,t,frame)
    this.art.position.set(x+72+Math.cos(t*.77)*2,-y+11+Math.sin(t*.96)*3,15)
    if(!golden){
      this.hero.rotation.set(.10+.06*Math.sin(t),.2+.12*Math.sin(.7*t),1.035+.038*Math.cos(.92*t),'ZYX')
      this.hero.scale.setScalar(6.76)
      this.flame.material.uniforms.time.value=t
    }else {
      this.art.position.y-=10
    }
  }
  draw(s:Frame,events:GameEvent[],time:number,frame:number){
    const {level:l,player:p,mode,camera:c}=s
    const hero=['title','intro','controls','about','password','briefing','shop','assembly','ending','gameover'].includes(mode)
    const frozen=mode==='pause'||mode==='map'
    if(!frozen)this.lastTime=time
    const t=this.lastTime
    this.camera.position.set(c.x,-c.y,300)
    this.art.visible=hero;this.world.visible=!hero
    this.sky.update(s,t,hero||!!s.finale)
    if(hero)this.showHero(s,t,frame)
    else{
      if(this.scenery?.level!==l){
        this.scenery?.dispose()
        this.scenery=new Scenery(this.world,s)
      }
      this.scenery.update(s,t,frame)
      const key=s.finale?'golden':p.pilot?'pilot':s.progress.pod
      for(const v of Object.values(this.vehicles))v.visible=false
      const v=this.vehicles[key]
      v.visible=!s.recovery&&!s.bonus?.wrecked&&!['landing','depart','dock','equipment'].includes(mode)
      if('flash' in v){
        const phase=podImpact(s.tick,p.impact)
        v.flash.value=phase==='red'
        if(phase==='hidden')v.visible=false
      }
      v.position.set(p.x,-p.y,31)
      if(key==='pilot')v.scale.set(Math.sin(p.angle)<0?-1:1,gravity(s)<0?-1:1,1)
      else v.rotation.z=-p.angle
      this.shield.visible=p.shield&&v.visible
      if(this.shield.visible){
        this.shield.position.copy(v.position)
        this.shield.update(s.tick+(s.fraction??0),p.impact)
      }
      if(p.pilot&&s.recovery&&s.recovery<=152&&s.progress.lives>0){
        const replacement=this.vehicles[s.progress.pod]
        replacement.visible=true
        replacement.flash.value=false
        replacement.rotation.z=0
        replacement.position.set(p.x,-p.y+160*smooth(s.recovery/152),31)
      }
      this.effects.update(s,events,t)
    }
    this.renderer.render(this.scene,this.camera)
  }
}
