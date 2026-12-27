import { type GameState, type Mode, type Point, type Player, type Progress, type Input, type Level, type GameEvent, type Gear, idle, event, WIDTH, HEIGHT, has } from './types'
import { levels } from './levels'
import { flight, launch, dropTow } from './flight'
import { combat, createEnemy } from './combat'
import { warps, resetWarps } from './warps'
import { startBonus, bonus } from './bonus'
import { startFinale, finale } from './finale'
import { alphabet as abc, newProgress, award, advance, buy, equip, canEquip, gear, stock, unload, losePod, encode, decode, serialize, deserialize } from './economy'
import type { MenuView, MenuItem } from './menu-types'

const controls = Object.keys(idle()) as (keyof Input)[]
const live = (mode:Mode)=>mode==='flight'||mode==='bonus'||mode==='finale'
const menu = (...labels:string[]):MenuItem[] => labels.map(label=>({label}))
const padded = (n:number)=>String(n).padStart(2,'0')
const clamp = (n:number,lo:number,hi:number)=>lo>hi?(lo+hi)/2:Math.max(lo,Math.min(hi,n))
const mod = (n:number,w:number)=>(n%w+w)%w
type Room = Pick<GameState,'level'|'cargo'|'enemies'|'elapsed'|'warpState'>

function player(at:Point):Player {
  return {x:at.x,y:at.y,vx:0,vy:0,angle:0,fuel:100,maxFuel:100,shield:false,pilot:false,thrusting:false,boosting:false,
    tow:null,invulnerable:0,cooldown:0,launch:0,underwater:false}
}

function room(level:Level):Room {
  const cargo=level.cargo.map((c,id)=>({...c,home:{x:c.x,y:c.y},id,vx:0,vy:0,cooldown:0,delivered:false}))
  return {level,cargo,enemies:level.enemies.map((e,id)=>createEnemy(e,id)),elapsed:0,warpState:undefined}
}

function initial(p:Progress):GameState {
  const level=levels[p.planet-1]
  return {...room(level),mode:'title',progress:p,player:player(level.dock),tick:0,camera:{x:level.dock.x,y:level.dock.y-40},
    shots:[],events:[],cells:0,part:false,message:'',messageTicks:0}
}

export interface Saves {read():string|null;write(data:string):void}

/** One fixed step per display tick of the original machine. Menus freeze the world clock. */
export class Game {
  s=initial(newProgress())
  previous=idle()
  index=0
  frame=0
  muted=false
  gamepad=false
  password=''
  error=''
  private checkpoint:Progress|null=null
  private cached=new Map<number,Room>()
  private bonusReturn?:Player
  private pausedFrom:Mode='flight'
  private controllerReturn:Mode='title'
  private next=0
  private saves?:Saves
  private entryPassword=''
  private failedFinale=false
  private repeat=0
  private pending:GameEvent[]=[]
  constructor(saves?:Saves) {
    this.saves=saves
    try { const data=saves?.read(); if(data) this.checkpoint=deserialize(data) } catch { /* Storage may be disabled in private windows. */ }
  }
  private mode(value:Mode,index=0){
    this.s.mode=value;this.frame=0;this.index=index;this.error='';this.repeat=0
  }
  private signal(type:string){this.pending.push({type})}
  private alert(text:string,ticks=165){this.s.message=text;this.s.messageTicks=ticks}
  private save(){
    this.checkpoint=structuredClone(this.s.progress)
    this.entryPassword=encode(this.s.progress)
    try {this.saves?.write(serialize(this.s.progress))}catch { /* In-memory Continue still works. */ }
  }
  begin(p:Progress,shop=false){
    advance(p,p.planet)
    this.s=initial(p)
    this.failedFinale=false
    this.cached.clear();this.bonusReturn=undefined
    this.save()
    if(shop && stock(p).length && p.planet%2===0){unload(p);this.mode('shop')}
    else this.mode('briefing')
  }
  fly(){
    const s=this.s
    s.player=player(s.level.dock);s.shots=[];s.progress.ammo=100
    this.mode('flight')
    launch(s)
    this.camera(true)
  }
  private depart(id:number){
    this.next=id;this.mode('depart')
    this.signal('depart')
  }
  private arrive(){
    const p=this.s.progress
    advance(p,this.next)
    this.begin(p,true)
  }
  private cacheRoom(){
    const {level,cargo,enemies,elapsed,warpState}=this.s
    this.cached.set(level.id,{level,cargo,enemies,elapsed,warpState})
  }
  travel(id:number,kind:string,x?:number,y?:number){
    const s=this.s,p=s.player
    if(!levels[id-1])return
    event(s,'warp',p)
    if(kind==='warp'&&id<=13){this.depart(id);return}
    if(kind==='bonus')this.bonusReturn={...p,tow:null,impact:undefined}
    if(s.level.id<=29)this.cacheRoom()
    Object.assign(s,this.cached.get(id)??room(levels[id-1]))
    const dock=s.level.dock
    s.bonus=undefined;s.shots=[];s.messageTicks=0
    Object.assign(p,{x:x??dock.x,y:y??(id<=13?Math.max(10,dock.y-129):dock.y),
      vx:0,vy:0,launch:0,invulnerable:90,tow:null,thrusting:false,boosting:false,impact:undefined})
    resetWarps(s)
    if(id>=30){
      this.mode('bonus');startBonus(s,kind==='bonus'?'bonus':'cyberzone')
    }else if(id===27){
      this.mode('finale');startFinale(s)
    }else{
      this.mode('flight')
      if(id>=14&&id<=26)this.alert('Tow the ship part into the wormhole')
      if(id===28||id===29)this.alert('Choose a warp destination')
    }
    this.camera(true)
  }
  private camera(snap=false){
    const s=this.s,c=s.camera,p=s.player,l=s.level
    if(s.finale||s.bonus?.kind==='bonus')return
    // A short tracking window permits steering without constant camera motion.
    if(l.wrap)c.x+=Math.round((p.x-c.x)/l.width)*l.width
    c.x=snap?(p.launch?p.x-27:p.x):clamp(c.x,p.x-27,p.x+16)
    c.y=snap?(p.launch?p.y+1:p.y+10):clamp(c.y,p.y+1,p.y+32)
    if(!l.wrap)c.x=clamp(c.x,WIDTH/2,l.width-WIDTH/2)
    c.y=clamp(c.y,HEIGHT/2,l.height-HEIGHT/2)
  }
  private damage(){
    const s=this.s,p=s.player
    dropTow(s,true)
    p.tow=null;p.shield=false;p.invulnerable=192;p.thrusting=false;p.boosting=false
    p.impact=undefined
    p.anti=false
    s.recovery=p.pilot?344:22
    if(!p.pilot){
      losePod(s.progress)
      p.vx=p.vy=0
      event(s,'eject',p)
    }else{
      losePod(s.progress,true)
      event(s,'death',p)
      p.vx=p.vy=0
    }
  }
  private resolve(events:GameEvent[]){
    const s=this.s
    for(const e of events){
      if(e.type==='deliver'){
        const c=s.cargo.find(c=>c.id===e.id)
        if(!c)continue
        c.delivered=true
        if(s.player.tow===c.id)s.player.tow=null
        const reward=award(s.progress,c)
        if(c.kind==='cell'){
          s.cells++
          this.alert(s.cells>=s.level.cells?'Mothership fueled  ·  Wormhole open':'Fuel cell  '+s.cells+' / '+s.level.cells)
        } else if(c.kind==='part'){
          s.part=true
          if(s.progress.planet===12){this.mode('assembly');return}
          this.alert('Ship part recovered  ·  Enter the wormhole')
        } else {
          this.alert(reward || 'Cargo recovered')
          event(s,'upgrade',s.player,{kind:c.kind})
        }
      }else if(e.type==='travel'&&e.value){
        this.travel(e.value,e.kind??'portal',e.x,e.y);return
      }else if(e.type==='dock'){
        s.player=player(s.level.dock);s.progress.ammo=100;s.shots=[]
        s.messageTicks=0
        s.camera={x:s.level.dock.x,y:s.level.dock.y-26};this.mode('dock');return
      }else if(e.text)this.alert(e.text)
    }
  }
  pause(){
    if(!live(this.s.mode))return
    this.pausedFrom=this.s.mode;this.mode('pause')
    this.signal('pause')
  }
  private resume(){this.mode(this.pausedFrom);this.signal('resume')}
  private hasMap(){return has(this.s,'map')||has(this.s,'navigator')||!!this.s.progress.owned.map||!!this.s.progress.owned.navigator}
  private finishBonus(){
    const pos=this.bonusReturn
    this.bonusReturn=undefined
    const count=this.s.bonus?.collected??0
    this.travel(this.s.progress.planet,'portal',pos?.x,pos?.y)
    if(pos)Object.assign(this.s.player,pos)
    this.alert(count+' gems collected')
  }
  step(input:Input=idle()){
    const s=this.s
    s.events=this.pending;this.pending=[]
    const pressed=idle()
    for(const key of controls)pressed[key]=input[key]&&!this.previous[key]
    this.previous={...input}
    this.frame++
    if(!live(s.mode)){
      this.menuTick(input,pressed)
      return
    }
    if(pressed.start||pressed.back){this.pause();return}
    if(s.recovery){
      s.recovery--
      // The pilot counter changes 192 frames after death. The replacement
      // takes another 152 frames to reach the player.
      if(s.player.pilot&&s.recovery===152){
        if(--s.progress.lives===0){this.mode('gameover');return}
      }
      if(s.recovery===0){
        const p=s.player
        if(p.pilot){
          s.player={...player(p),invulnerable:120}
          this.alert('Replacement pod deployed')
        }else{
          p.pilot=true;p.angle=Math.PI/2;p.vy=-.5;p.fuel=p.maxFuel
          this.alert('Pod lost  ·  Return to the mothership')
        }
      }
      return
    }
    s.tick++;s.elapsed++
    if(s.messageTicks>0)s.messageTicks--
    if(s.mode==='finale'){
      const outcome=finale(s,input,pressed)
      if(outcome==='won')this.mode('ending')
      if(outcome==='lost'){this.failedFinale=true;this.mode('gameover')}
      return
    }
    if(s.mode==='bonus'){
      if(bonus(s,input,pressed)==='done')this.finishBonus()
    }else{
      flight(s,input,pressed)
      combat(s,input,pressed)
      warps(s,input,pressed)
      this.resolve(s.events.slice())
      if(s.mode==='flight'&&s.player.fuel<=0)this.damage()
    }
    if(live(s.mode))this.camera()
  }
  private menuTick(i:Input,p:Input){
    const m=this.s.mode
    const timed:Partial<Record<Mode,number>>={intro:540,landing:1080,depart:320,assembly:490,ending:3600}
    if(timed[m]&&this.frame>=timed[m]!){this.choose(0);return}
    if(p.back){this.back();return}
    if(p.select&&(m==='map'||m==='pause')){
      if(m==='map')this.mode('pause')
      else if(this.hasMap())this.mode('map')
      else this.signal('deny')
      return
    }
    if(p.start||p.fire||p.thrust){
      if(m==='map'){this.mode('pause');return}
      if(m==='password'&&p.start&&this.password.length===12){this.choose(17);return}
      this.choose(this.index);return
    }
    const dir=i.up||i.down||i.left||i.right
    if(!dir){this.repeat=0;return}
    if(!(p.up||p.down||p.right||p.left)&&++this.repeat<18)return
    if(this.repeat>=18)this.repeat=13
    const n=this.view().items.length
    if(!n)return
    this.error=''
    const d=i.up||i.left?-1:1
    if(m==='password'&&(i.up||i.down)){
      const row=Math.floor(this.index/4),col=this.index%4
      const next=mod(row+d,5)
      this.index=next===4?16+(col>=2?1:0):next*4+col
    }else this.index=mod(this.index+d,n)
    this.signal('move')
  }
  hover(index:number){if(index!==this.index)this.error='';this.index=index}
  back(){
    switch(this.s.mode){
      case 'password':this.mode('title',2);break
      case 'about':this.mode('title',4);break
      case 'controls':this.mode(this.controllerReturn);break
      case 'map':this.mode('pause');break
      case 'pause':this.resume();break
      case 'equipment':this.fly();break
      case 'shop':this.save();this.mode('briefing');break
      case 'intro':case 'landing':case 'assembly':case 'depart':this.choose(0);break
      case 'gameover':case 'ending':this.mode('title');break
      default:this.pause()
    }
  }
  type(key:string){
    if(this.s.mode!=='password')return false
    const k=key.toUpperCase()
    if(k==='BACKSPACE'){this.password=this.password.slice(0,-1);this.error=''}
    else if(abc.includes(k)){
      if(this.password.length<12)this.password+=k
      if(this.password.length===12)this.index=17
      this.error=''
    }else{this.error='Use the letters shown below';this.signal('deny')}
    return true
  }
  private sound(){this.muted=!this.muted}
  private controls(){this.controllerReturn=this.s.mode;this.mode('controls')}
  choose(index:number){
    const s=this.s,p=s.progress
    const option=this.view().items[index]
    if(option?.disabled){this.signal('deny');return}
    this.signal('confirm')
    switch(s.mode){
      case 'title':
        if(index===0)this.mode('intro')
        if(index===1&&this.checkpoint)this.begin(structuredClone(this.checkpoint))
        if(index===2){this.password='';this.mode('password')}
        if(index===3)this.controls()
        if(index===4)this.mode('about')
        if(index===5)this.sound()
        break
      case 'intro':this.begin(newProgress());break
      case 'controls':case 'about':this.back();break
      case 'password':
        if(index<16)this.type(abc[index])
        else if(index===16)this.type('Backspace')
        else{
          const progress=decode(this.password)
          if(progress)this.begin(progress,true)
          else{this.error='Invalid password';this.signal('deny')}
        }
        break
      case 'briefing':s.camera={x:s.level.dock.x,y:s.level.dock.y-14};this.mode('landing');break
      case 'landing':if(canEquip(p).length)this.mode('dock',1);else this.fly();break
      case 'dock':
        if(index===1&&s.part)this.depart(p.planet===13?12:p.planet+1)
        else if(option?.label==='Equip pod'){unload(p);this.mode('equipment')}
        else this.fly()
        break
      case 'equipment':case 'shop':{
        const shop=s.mode==='shop',items=shop?stock(p):canEquip(p),g=items[index]
        if(!g){this.back();break}
        const ok=shop?buy(p,g):equip(p,g)
        this.error=ok?'':shop?((p.owned[g]??0)>=9?'Stores full':'Insufficient points'):'Unavailable'
        this.signal(ok?'upgrade':'deny')
        this.index=Math.min(index,this.view().items.length-1)
        break
      }
      case 'pause':
        if(index===0)this.resume()
        if(index===1&&this.hasMap())this.mode('map')
        if(index===2)this.controls()
        if(index===3)this.sound()
        if(index===4)this.mode('title')
        break
      case 'map':this.back();break
      case 'depart':this.arrive();break
      case 'assembly':this.travel(27,'finale');break
      case 'gameover':
        if(index===0&&this.checkpoint)this.begin(structuredClone(this.checkpoint))
        else this.mode('title')
        break
      case 'ending':this.mode('title');break
    }
  }
  private objective(){
    const s=this.s,l=s.level
    if(s.finale)return 'Destroy all five targets on the asteroid.'
    if(s.bonus)return 'Collect every gem before time runs out.'
    if(l.id>=28)return 'Enter a wormhole to warp to another planet.'
    if(l.id>13)return s.part?'Enter the wormhole to reach the Cyberzone.':'Tow the ship part into the wormhole.'
    if(s.player.pilot)return 'Return to the mothership for a fresh pod.'
    if(s.part)return 'Dock and select Blast off to leave this planet.'
    if(s.cells>=l.cells)return 'Enter the large wormhole to find the ship part.'
    return 'Tow fuel cells to the mothership to open the wormhole.  '+s.cells+' / '+l.cells
  }
  view():MenuView {
    const s=this.s,p=s.progress,l=levels[p.planet-1]
    const base:MenuView={heading:'',items:[],index:this.index,muted:this.muted,gamepad:this.gamepad,error:this.error}
    if(live(s.mode))return base
    const sound=this.muted?'Sound off':'Sound on'
    const planet='Planet '+padded(l.id),title=planet+'   /   '+l.name
    const skip=this.gamepad?'A  Skip':'Enter  Skip'
    const view=(heading:string,items:MenuItem[],extra:Partial<MenuView>={}):MenuView=>({...base,heading,items,...extra})
    switch(s.mode){
      case 'title':return view('Solar Jetman',[{label:'Play'},{label:'Continue',disabled:!this.checkpoint,detail:this.checkpoint?levels[this.checkpoint.planet-1].name:undefined},...menu('Password','Controls','About',sound)])
      case 'about':return view('About Solar Jetman',menu('Back'),{canBack:true})
      case 'intro':return view('The Golden Warpship',menu('Begin'),{subtitle:'Mission briefing',text:'The Golden Warpship lies scattered across twelve worlds. Pilot your jetpod into the caverns, bring fuel back to the mothership and recover the missing parts.'})
      case 'controls':return view('Controls',menu('Back'),{canBack:true})
      case 'password':return view('Password',menu(...abc,'Delete','Load'),{password:this.password,canBack:true})
      case 'briefing':{
        const system=['Zandor','Frobof','Mugrim','Shobas','Xexorm'][Math.floor((l.id-1)/3)]
        return view(l.name,menu('Land'),{subtitle:planet+'  /  '+system,text:l.id===12&&!has(s,'booster')?'Gravity exceeds standard thrust. Equip Double Strength Thrusters or use Anti-Gravity to climb.':l.brief,objective:this.objective(),password:this.entryPassword,
          hint:'Gravity '+(l.gravity*4096)+'  ·  Diameter '+(l.width/128-1)})
      }
      case 'landing':return view(l.name,[],{subtitle:planet,hint:skip})
      case 'pause':return view('Paused',[{label:'Resume'},{label:'Map',disabled:!this.hasMap(),detail:this.hasMap()?undefined:'Not acquired'},...menu('Controls',sound,'Title screen')],{subtitle:title,password:this.entryPassword,objective:this.objective(),canBack:true})
      case 'map':return view(l.name,menu('Back'),{subtitle:planet,canBack:true})
      case 'dock':return view('Mothership',menu('Explore',...s.part?['Blast off']:[],...canEquip(p).length?['Equip pod']:[]),{subtitle:title,objective:this.objective(),password:this.entryPassword})
      case 'shop':case 'equipment':{
        const shop=s.mode==='shop'
        const rows=(shop?stock(p):canEquip(p)).map((g:Gear):MenuItem=>({
          label:gear[g].name,description:gear[g].description,price:shop?gear[g].price:undefined,
          selected:!shop&&p.equipped.includes(g),detail:!shop&&p.equipped.includes(g)?'Equipped':'× '+(p.owned[g]??0)
        }))
        const warning=shop&&p.planet===12&&!has(s,'booster')&&!p.owned.double&&!p.owned.anti
          ?'High gravity ahead. Buy Double Strength Thrusters or Anti-Gravity before leaving.' : undefined
        return view(shop?'Trading Post':'Equip pod',[...rows,...menu(shop?'Continue':'Launch')],{subtitle:title,text:warning,hint:shop?'Continue to planet':'Launch pod',canBack:true})
      }
      case 'depart':return view('Blast off',[],{subtitle:l.name,text:'Next stop  ·  '+levels[this.next-1]?.name,hint:skip})
      case 'assembly':return view('Golden Warpship',menu('Launch'),{subtitle:'Assembly complete',text:'Fly through the asteroid belt. Fire into the open eyes of the guardian. A single collision with the cavern wall will destroy the ship.'})
      case 'gameover':return view('Game over',menu('Retry','Title screen'),{subtitle:title,password:this.entryPassword,text:this.failedFinale?'The Golden Warpship was lost. Retry from Miplezur.':'Your last pilot was lost. Retry from the start of this planet.'})
      case 'ending':return view('Mission complete',menu('Title screen'),{subtitle:'Golden Warpship recovered',text:'The guardian has fallen. The Federation of Space Loonies welcomes Jetman and the Golden Warpship home.   '+p.score.toLocaleString('en-US')+' points'})
      default:return base
    }
  }
}
