import { solid } from './collision'
import { awardPoints } from './economy'
import { distance, event, WIDTH, HEIGHT, type GameState, type Input, type Enemy, type Point } from './types'

// Keyframes of the original autoscroll, measured in NES pixels from the upper
// left of its 256 × 192 playfield. Each leg advances one x pixel per video
// frame. Keep the same center in widescreen, exposing both sides of the cave.
const route = [
  [0,928], [640,928], [1152,416], [1632,416], [1856,640], [1664,832],
  [1792,960], [1728,1024], [1792,1088], [3456,1088], [3584,960], [3328,704],
  [3456,576], [3328,448], [3456,320], [3712,320], [3776,256], [4352,256],
  [4544,448], [5056,448], [5568,960], [5504,1024], [5568,1088], [5888,1088],
  [6400,576], [6656,576],
] as const
export const BOSS_FRAME = route.reduce((sum, [x], i) => sum + Math.abs(x-route[Math.max(0,i-1)][0]), 0)

export function scrollCamera(frame: number): Point {
  for (let n=1; n<route.length; n++) {
    const [x,y] = route[n-1]
    const [endX,endY] = route[n]
    const length = Math.abs(endX-x)
    if (frame <= length) return {
      x:x + 128 + Math.sign(endX-x)*frame,
      y:y + HEIGHT/2 + Math.sign(endY-y)*frame,
    }
    frame -= length
  }
  return {x:6784, y:672}
}

const clamp = (value:number, low:number, high:number) => Math.max(low,Math.min(value,high))
const turnTo = (a:Point,b:Point) => Math.atan2(b.x-a.x, a.y-b.y)
const within = (a:Point,b:Point,x:number,y:number) => Math.abs(a.x-b.x) <= x && Math.abs(a.y-b.y) <= y
const sizes = [6,8,10,12,15]

export function startFinale(s: GameState) {
  s.finale = {phase:'scroll', health:4, scroll:0}
  s.progress.lives = 0
  s.camera = scrollCamera(0)
  s.shots = []
  s.cargo = []
  Object.assign(s.player,s.level.dock,{
    angle:Math.PI/2, fuel:100, maxFuel:100, shield:false, pilot:false, underwater:false,
    thrusting:false, boosting:false, anti:false, cooldown:0, tow:null, launch:0,
    invulnerable:0, vx:0, vy:-.75, flightInput:undefined, tether:undefined,
  })
  for (const e of s.enemies) {
    e.timer = e.cooldown = e.flash = 0
    if (e.kind === 'boss' || e.variant === 94) {
      e.kind = 'boss'
      e.hp = 10
      e.radius = 8
      e.variant = 0
    } else {
      e.kind = 'asteroid'
      e.hp = 1
      e.radius = sizes[((e.variant ?? 80)-79)%5] ?? 7
    }
  }
  event(s,'finaleStart',s.player)
}

// The ship moves in world coordinates. Letting go biases it toward the
// scroll direction without locking it in the center of the screen.
function axis(speed:number, direction:number, pan:number, horizontal:boolean) {
  const drive = horizontal ? .25 : 255/512
  const brake = horizontal ? 255/512 : .25
  const limit = horizontal ? 2.5 : 1.5
  if (direction && speed*direction >= 0) return clamp(speed + direction*drive,-limit,limit)
  const slowed = Math.sign(speed)*Math.max(0, Math.abs(speed)-brake)
  if (direction || !pan) return slowed
  const tide = Math.sign(pan)
  if (slowed*tide < 0) return Math.sign(slowed)*Math.max(0,Math.abs(slowed)-1/16)
  return tide * Math.max(Math.abs(slowed), horizontal ? .5 : .6875)
}

function control(s: GameState, input: Input, pressed: Input, old: Point) {
  const p = s.player, c = s.camera
  if (p.invulnerable > 0) p.invulnerable--
  if (p.cooldown > 0) p.cooldown--
  const h = Number(input.right)-Number(input.left)
  const v = Number(input.down)-Number(input.up)
  p.thrusting = !!(h || v)
  if (s.finale!.scroll % 2) {
    p.vx = axis(p.vx, h, c.x-old.x, true)
    p.vy = axis(p.vy, v, c.y-old.y, false)
  }
  // The original clamps the cockpit before the camera advances.
  const rail = s.finale!.phase === 'scroll' ? old.x : c.x
  p.x = clamp(p.x+p.vx,rail-104,rail+104)
  p.y = clamp(p.y+p.vy,c.y-80,c.y+80)
  if (pressed.fire || (input.fire && p.cooldown === 0)) {
    p.cooldown = 12
    s.shots.push({x:p.x+11, y:p.y+2, vx:3.5, vy:0, angle:Math.PI/2, age:0,
      kind:'bullet', owner:'player', ttl:90, damage:1, radius:1.5})
    event(s,'shot',p,{angle:p.angle, kind:'bullet'})
  }
}

function hitShip(s: GameState) {
  const f = s.finale!, p = s.player
  if (p.invulnerable) return
  f.health--
  p.fuel = Math.max(0, 25*f.health)
  p.invulnerable = 96
  event(s,'damage',p,{value:25})
}

function moveAsteroid(s: GameState, e: Enemy) {
  const variant = e.variant ?? 80
  // Activation follows the old playfield, separately from 16:9 visibility.
  if (!e.timer) {
    if (!within(e,s.camera,148,116)) return
    const a = turnTo(e,s.player) + ((e.id*13%7)-3)*.18
    const speed = .7 + (variant%5)*.11
    e.vx = Math.sin(a)*speed
    e.vy = -Math.cos(a)*speed
  }
  e.timer++
  if (variant >= 85) {
    const a = turnTo(e,s.player)
    const force = variant >= 89 ? .012 : .005
    e.vx = clamp(e.vx+Math.sin(a)*force,-1.5,1.5)
    e.vy = clamp(e.vy-Math.cos(a)*force,-1.5,1.5)
  }
  e.x += e.vx
  e.y += e.vy
  e.angle += (e.id%2 ? .025 : -.025)
  if (!within(e,s.camera,WIDTH/2+60,HEIGHT/2+64)) e.dead = true
  else if (!s.player.invulnerable && distance(e,s.player) < e.radius+4) {
    hitShip(s)
    e.dead = true
    event(s,'explode',e,{kind:'asteroid'})
  }
}

function split(s: GameState, e: Enemy) {
  e.dead = true
  const count = sizes.indexOf(e.radius)
  awardPoints(s.progress, count > 0 ? 15 : 10)
  event(s,'explode',e,{kind:'asteroid'})
  if (count <= 0) return
  // Every remaining lobe becomes a single destructible rock.
  for (let n=0; n<=count; n++) {
    const angle = e.angle + n*2*Math.PI/(count+1)
    const x = e.x+Math.sin(angle)*5, y = e.y-Math.cos(angle)*5
    s.enemies.push({...e,id:s.enemies.length, variant:79, x, y, home:{x,y},
      dead:false, timer:1, radius:sizes[0], angle,
      vx:e.vx*.35 + Math.sin(angle)*1.25, vy:e.vy*.35 - Math.cos(angle)*1.25})
  }
}

function bossCamera(frame:number): Point {
  // The rock is part of the terrain. Oscillate the view so its upper and
  // lower sockets come into firing range as it advances and retreats.
  return {x:6812-28*Math.cos(frame*.019), y:616+56*Math.cos(frame*.015)}
}

function eyeTick(s: GameState, eye: Enemy, frame: number) {
  eye.angle = turnTo(eye,s.player)
  if (eye.flash > 0) eye.flash--
  // Eight frames opening, forty fully exposed and eight closing.
  const period = 122 + 8*(eye.id%5)
  const phase = (frame + eye.id*31)%period
  eye.variant = clamp(Math.min(phase,56-phase)/8,0,1)
  if (eye.cooldown > 0) eye.cooldown--
  if (!eye.cooldown && phase === 28 && within(eye,s.camera,140,97)) {
    eye.cooldown = 96
    const a = eye.angle
    s.shots.push({x:eye.x, y:eye.y, owner:'enemy', kind:'shard', angle:a, radius:6,
      ttl:200, damage:1, age:0, vx:Math.sin(a)*1.5, vy:-Math.cos(a)*1.5})
    event(s,'enemyShot',eye,{kind:'asteroid', angle:a})
  }
}

function projectiles(s: GameState) {
  for (const shot of s.shots) {
    shot.x += shot.vx
    shot.y += shot.vy
    shot.age = (shot.age ?? 0)+1
    if (--shot.ttl <= 0 || !within(shot,s.camera,WIDTH/2+20,HEIGHT/2+20)) {
      shot.ttl = 0
      continue
    }
    if (shot.owner === 'enemy') {
      // Boss debris cannot be shot down.
      if (distance(shot,s.player) < shot.radius+4) {
        hitShip(s)
        shot.ttl = 0
      }
      continue
    }
    for (const e of s.enemies) {
      if (e.dead || distance(shot,e) > e.radius+shot.radius) continue
      if (e.kind === 'boss') {
        if (s.finale!.phase !== 'boss') continue
        if (e.variant === 1) {
          e.hp--
          e.flash = 6
          event(s,'bossHit',e,{id:e.id,value:e.hp})
          if (e.hp <= 0) {
            e.dead = true
            event(s,'explode',e,{kind:'boss'})
          }
        } else event(s,'impact',shot)
      } else split(s,e)
      shot.ttl = 0
      break
    }
    // Some eyes sit a few pixels inside the boss silhouette.
    if (shot.ttl && s.finale!.phase !== 'boss' && solid(s.level,shot.x,shot.y)) shot.ttl = 0
  }
  s.shots = s.shots.filter(shot => shot.ttl > 0)
}

export function finale(s: GameState, input: Input, pressed: Input):'won'|'lost'|void {
  const f = s.finale!
  if (f.phase === 'won' || f.phase === 'lost') return f.phase
  const old = s.camera
  const frame = ++f.scroll - BOSS_FRAME
  if (frame === 0) {
    f.phase = 'boss'
    event(s,'bossStart')
  }
  s.camera = frame >= 0 ? bossCamera(frame) : scrollCamera(f.scroll)
  control(s,input,pressed,old)
  for (const e of s.enemies) {
    if (e.dead) continue
    if (e.kind === 'asteroid') moveAsteroid(s,e)
    if (e.kind === 'boss' && f.phase === 'boss') eyeTick(s,e,frame)
  }
  projectiles(s)
  // Calibrated against the first unsteered wall hit at x=250.
  if (f.health <= 0 || solid(s.level,s.player.x,s.player.y,7.5)) {
    f.phase = 'lost'
    s.player.fuel = f.health = 0
    event(s,'explode',s.player,{kind:'warpship'})
    event(s,'death',s.player)
    return 'lost'
  }
  if (f.phase === 'boss' && !s.enemies.some(e=>e.kind==='boss' && !e.dead)) {
    f.phase = 'won'
    s.shots = []
    event(s,'victory',s.player)
    return 'won'
  }
}
