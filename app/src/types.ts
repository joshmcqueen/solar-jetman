/** World units are NES pixels and simulation ticks (60 Hz). +y points down. */
export const HEIGHT = 192, WIDTH = HEIGHT*16/9
export interface Point {x:number; y:number}
export interface Body extends Point {vx:number; vy:number}
export interface Input {left:boolean;right:boolean;up:boolean;down:boolean;thrust:boolean;fire:boolean;select:boolean;start:boolean;back:boolean}
export const idle = ():Input => ({left:false,right:false,up:false,down:false,thrust:false,fire:false,select:false,start:false,back:false})
export type Pod = 'standard'|'nippon'|'italian'
export type Weapon = 'homing'|'timed'|'multi'|'anti'|'star'|'smart'
export type Gear = 'shield'|'booster'|'map'|'navigator'|'engine'|'superShield'|'killer'|'double'|'bullets'|'powerBullets'|Weapon|'nippon'|'italian'|'life'|'fuel'
export interface Progress {
  planet:number; lives:number; score:number; money:number; parts:number[]
  crystals?:number
  owned:Partial<Record<Gear,number>>; equipped:Gear[]; pod:Pod; weapon:Weapon|null; ammo:number
}
export type CargoKind = Gear|'wormhole'|'part'|'cell'|'gem'|'treasure'|'crystal'|'orb'
export interface CargoSpawn extends Point {kind:CargoKind;value?:number;mass?:number; color?:string; hidden?:boolean}
export interface Cargo extends CargoSpawn, Body {id:number;home:Point;delivered:boolean;cooldown:number;delivering?:number}
export type EnemyKind='turret'|'saucer'|'piston'|'snapper'|'gravity'|'generator'|'guardian'|'drone'|'mine'|'laser'|'asteroid'|'boss'
export interface EnemySpawn extends Point {kind:EnemyKind;angle?:number;hp?:number;radius?:number;variant?:number}
export interface Enemy extends EnemySpawn, Body {id:number;home:Point;angle:number;hp:number;radius:number;timer:number;cooldown:number;flash:number;dead:boolean}
export interface Shot extends Body {kind:'bullet'|'enemy'|Weapon|'shard'|'laser'|'prize'|'reload'; owner:'player'|'enemy'; ttl:number;damage:number;radius:number;age?:number;angle?:number;remaining?:number;target?:number;deflectedBy?:number}
export interface Warp extends Point {kind:'wormhole'|'warp'|'bonus'|'portal'|'cyberzone';to?:number;exit?:Point;hidden?:boolean;time?:number;requires?:Gear;radius?:number}
export interface Rect extends Point {width:number;height:number}
export interface Level {
  id:number;name:string;width:number;height:number;gravity:number;dock:Point; // deck center
  solids:Point[][];water:Rect[];cargo:CargoSpawn[];enemies:EnemySpawn[];warps:Warp[]
  cells:number;activation?:number;wrap?:boolean;brief?:string;partName?:string
}
export interface Player extends Body {
  flightInput?:Input
  tether?:{id:number;angle:number;speed:number;armed?:boolean;swings?:number}
  // Time and direction of the last visible impact. Separate from immunity
  // granted by travel, launch or recovery. Angle is clockwise from up.
  impact?:{tick:number;angle:number;shield:boolean}
  angle:number;fuel:number;maxFuel:number;shield:boolean;pilot:boolean;thrusting:boolean;boosting:boolean
  tow:number|null;invulnerable:number;cooldown:number;launch:number;underwater:boolean;anti?:boolean
}
export type Mode='title'|'intro'|'controls'|'about'|'password'|'briefing'|'landing'|'equipment'|'shop'|'flight'|'pause'|'map'|'dock'|'depart'|'bonus'|'assembly'|'finale'|'gameover'|'ending'
export interface GameEvent {type:string; x?:number;y?:number;id?:number;value?:number;kind?:string;text?:string;angle?:number}
export interface GameState {
  mode:Mode;tick:number;elapsed:number;level:Level;progress:Progress;player:Player
  cargo:Cargo[];enemies:Enemy[];shots:Shot[];events:GameEvent[];camera:Point
  cells:number;part:boolean;message:string;messageTicks:number
  recovery?:number;bonus?:BonusState;finale?:FinaleState
}
export interface BonusState {
  time:number;collected:number;total:number;kind:'bonus'|'cyberzone';wrecked?:boolean
}
export interface FinaleState {
  health:number;phase:'scroll'|'boss'|'won'|'lost';scroll:number
}
export const event=(s:GameState,type:string, at?:Point, data?:Partial<GameEvent>)=>{
  s.events.push({type,x:at?.x,y:at?.y,...data})
}
export const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y)
export const has=(s:GameState,g:Gear)=>s.progress.equipped.includes(g)
