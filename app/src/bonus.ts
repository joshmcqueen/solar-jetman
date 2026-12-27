import { flight } from './flight'
import { awardPoints } from './economy'
import { event, type BonusState, type GameState, type Input, type Player } from './types'

// Each numbered tick in the Cyberzone lasts 128 video frames, including zero.
// The hidden gem runs use a different clock: accelerate for 1,024 frames,
// decelerate for 1,024 and hand off on the following tick.
export const CYBER_FRAMES = 11 * 128
export const BONUS_FRAMES = 2049

// Lane numbers and lateral targets measured in the three hidden runs. A mine
// ends collection. The smaller rocks knock the pod sideways without killing it.
interface Run {
  gems: Record<number, number>
  rocks: Record<number, number>
  mines: Record<number, number>
}
const runs: Record<number, Run> = {
  1: {
    gems: {0:240, 3:16, 4:240, 5:16, 8:240, 11:47, 14:135, 16:224, 18:40, 22:146},
    rocks: {1:16, 2:240, 6:240, 7:16, 9:16, 10:62, 12:151, 13:22, 15:131, 17:52,
      19:22, 20:48, 21:120, 23:22, 24:85, 25:49, 26:152, 27:67, 28:103, 29:201, 30:163, 31:69},
    mines: {},
  },
  5: {
    gems: {1:64, 3:64, 6:147, 7:98, 10:152, 12:250, 15:51, 17:164, 18:51, 19:120},
    rocks: {0:128, 2:192, 4:192, 5:72, 8:51, 9:120, 11:146},
    mines: {13:21, 14:135, 16:216, 20:69, 21:150, 22:148, 23:34, 24:83, 25:180,
      26:226, 27:23, 28:99, 29:168, 30:148, 31:136},
  },
  9: {
    gems: {2:148, 4:148, 7:136, 8:179, 9:195, 13:152, 19:69, 22:52, 24:179, 26:86},
    rocks: {5:40, 12:103, 15:52, 16:137, 17:149, 18:118, 23:144},
    mines: {0:69, 1:131, 3:240, 6:87, 10:36, 11:25, 14:86, 20:120, 21:86, 25:40,
      27:35, 28:136, 29:114, 30:69, 31:195},
  },
}

const apex = 1024
const distance = apex * apex / 64
const startY = distance + 160

function startRun(s: GameState) {
  const planet = s.progress.planet
  const run = runs[planet] ?? runs[1]
  s.level = {
    id: planet === 9 ? 45 : planet === 5 ? 44 : 43,
    name:'Gem run', width: 256, height: distance + 192, cells:0, gravity:0,
    solids:[], cargo:[], enemies:[], warps:[], water:[], dock:{x:128, y:startY},
  }
  Object.assign(s.player, {x:128, y:startY, pilot:false})
  s.camera = {x:128, y:startY - 64}
  // Targets approach at one quarter of the backdrop's scroll rate. The first
  // target is already above the top edge when the player enters.
  const target = (row: string, x: number) => ({x, y:startY - 192 - (Number(row) ? Number(row)*128 - 58 : 0)})
  s.cargo = Object.entries(run.gems).map(([row, x], id) => {
    const home = target(row, x)
    return {...home, home, id, kind:'gem', value:100, vx:0, vy:0, delivered:false, cooldown:0}
  })
  s.enemies = []
  for (const kind of ['asteroid', 'mine'] as const) {
    const lanes = kind === 'mine' ? run.mines : run.rocks
    for (const [row, x] of Object.entries(lanes)) {
      const home = target(row, x)
      s.enemies.push({...home, home, kind, id:s.enemies.length, vx:0, vy:0,
        radius:7, angle:0, hp:1, timer:0, cooldown:0, flash:0, dead:false})
    }
  }
}

export function startBonus(s: GameState, kind: BonusState['kind']='cyberzone') {
  Object.assign(s.player, s.level.dock, {
    angle:0, shield:false, invulnerable:0, launch:0, tow:null, cooldown:0,
    underwater:false, thrusting:false, boosting:false, anti:false, vx:0, vy:0,
  })
  s.shots = []
  if (kind === 'bonus') startRun(s)
  else for (const c of s.cargo) c.value = 100
  s.bonus = {kind, time:kind === 'bonus' ? BONUS_FRAMES : CYBER_FRAMES, total:s.cargo.length, collected:0}
  event(s,'bonusStart', s.player, {kind})
}

function steer(p: Player, input: Input) {
  const direction = Number(input.right) - Number(input.left)
  if (!direction || p.vx*direction < 0) {
    const braking = direction ? 1/4 : 3/8
    p.vx = Math.sign(p.vx) * Math.max(0, Math.abs(p.vx) - braking)
  } else p.vx += direction * 5/32
  p.x += p.vx
  if (p.x <= 16 || p.x >= 240) {
    p.x = Math.max(16, Math.min(240,p.x))
    p.vx = 0
  }
  p.angle = direction * Math.PI/16
}

function runTick(s: GameState, input: Input, b: BonusState) {
  const p = s.player
  const frame = BONUS_FRAMES - b.time
  const speed = Math.min(frame, apex*2 - frame) / 64
  p.vy = -speed
  p.y -= speed
  s.camera.y = p.y - 64
  if (!b.wrecked) steer(p, input)
  for (const c of s.cargo) c.y = c.home.y - (startY - p.y)*.75
  for (const e of s.enemies) {
    e.y = e.home.y - (startY - p.y)*.75
    e.angle += .05
    if (e.dead || b.wrecked || Math.abs(p.y-e.y) >= 12 || Math.abs(p.x-e.x) >= 12) continue
    e.dead = true
    if (e.kind === 'mine') {
      b.wrecked = true
      p.invulnerable = b.time
      p.vx = 0
      s.message = 'Pod lost  ·  ' + b.collected + (b.collected === 1 ? ' gem secured' : ' gems secured')
      s.messageTicks = b.time
      event(s,'explode',p)
    } else {
      p.vx = p.vx < 0 ? -3 : 3
      event(s,'damage',p)
    }
  }
}

export function bonus(s: GameState, input: Input, pressed: Input):'done' | void {
  const b = s.bonus!
  if (b.time <= 0) return 'done'
  if (b.kind === 'bonus') runTick(s, input, b)
  // The normal flight integrator disables towing, shields and fuel costs
  // during a bonus. Combat stays suspended for the duration.
  else flight(s, input, pressed)
  const reach = b.kind === 'bonus' ? 12 : 14
  for (const c of s.cargo) {
    if (b.wrecked || c.delivered || Math.abs(s.player.x-c.x) >= reach || Math.abs(s.player.y-c.y) >= reach) continue
    c.delivered = true
    b.collected++
    event(s,'pickup',c,{kind:'crystal',id:c.id})
  }
  if (--b.time > 0) return
  const perfect = b.collected === 10
  const amount = 100*b.collected + (perfect ? 1000 : 0)
  awardPoints(s.progress, amount)
  event(s, perfect ? 'bonusComplete' : 'bonusTimeout', s.player, {value:amount})
  return 'done'
}
