import { event, has, type Cargo, type GameState, type Input, type Point, type Warp } from './types'

interface Gate extends Warp {
  // All per-flight changes live here. Level templates can be reused after a restart.
  activated?: number
  spent?: boolean
  blocked?: boolean
  warned?: boolean
  cargoId?: number
}
export interface WarpState {
  room: number
  gates: Gate[]
  origin: Point
  cooldown: number
}
declare module './types' {
  interface GameState { warpState?: WarpState }
}

function state(s: GameState): WarpState {
  if (s.warpState?.room === s.level.id) return s.warpState
  const { id, warps, dock } = s.level
  return s.warpState = {
    room: id,
    gates: warps.map(w => ({ ...w })),
    origin: { x: Math.max(0, dock.x - 155), y: Math.max(0, dock.y - 96) },
    cooldown: 0,
  }
}

/** Stable array indices let the renderer retain meshes, including hidden gates. */
export function displayWarps(s: GameState): Warp[] {
  return s.warpState?.room === s.level.id ? s.warpState.gates : s.level.warps
}

function dx(s: GameState, a: Point, b: Point) {
  const delta = Math.floor(a.x) - Math.floor(b.x)
  return s.level.wrap ? delta - Math.round(delta / s.level.width) * s.level.width : delta
}

function inside(s: GameState, a: Point, b: Point, range: number) {
  return Math.abs(dx(s, a, b)) < range && Math.abs(Math.floor(a.y) - Math.floor(b.y)) < range
}

/** Keep the native activation window separate from the 16:9 view. Preludon's
 * orb starts just three pixels beyond the right edge of its activation window. */
function track(s: GameState, origin: Point) {
  const { x, y } = s.player
  origin.x = Math.max(0, Math.min(s.level.width - 256,
    Math.max(Math.floor(x) - 155, Math.min(origin.x, Math.floor(x) - 112))))
  origin.y = Math.max(0, Math.min(s.level.height - 192,
    Math.max(Math.floor(y) - 95, Math.min(origin.y, Math.floor(y) - 64))))
}
function active(origin: Point, g: Gate, margin: number) {
  const x = g.x - origin.x, y = g.y - origin.y
  return x >= -margin && x < 256 + margin && y >= -margin && y < 256 + margin
}

/** Preserve consumed secrets in cached rooms. Allow the craft to leave the
 * arrival aperture before the return trip becomes possible. */
export function resetWarps(s: GameState) {
  const w = state(s)
  track(s, w.origin)
  for (const g of w.gates) {
    g.blocked = g.kind === 'portal' && inside(s, s.player, g, 21)
    g.warned = false
  }
  w.cooldown = 0
  moveWormholes(s, w)
}

function moveWormholes(s: GameState, w: WarpState) {
  // Nippon pods can relocate a receiver. Reuse the ordinary rope, inertia
  // and terrain response. The receiver itself remains a warp in the renderer.
  if (s.progress.pod !== 'nippon' && !w.gates.some(g => g.cargoId !== undefined)) return
  for (let n = 0; n < w.gates.length; n++) {
    const g = w.gates[n]
    if (g.kind !== 'wormhole') continue
    let c = g.cargoId === undefined ? undefined : s.cargo.find(c => c.id === g.cargoId)
    if (!c && s.progress.pod === 'nippon') {
      g.cargoId = -1 - n
      c = { id: g.cargoId, kind: 'wormhole', x: g.x, y: g.y, home: { x: g.x, y: g.y },
        vx: 0, vy: 0, delivered: false, cooldown: 0, mass: 2 }
      s.cargo.push(c)
    }
    if (c) {
      g.x = c.x
      g.y = c.y
      c.hidden = s.progress.pod !== 'nippon'
    }
  }
}

function receive(s: GameState, g: Gate, c: Cargo | undefined) {
  if (!c || c.delivered || c.kind === 'life' || c.kind === 'orb' || c.kind === 'wormhole') return false
  if (!inside(s, c, g, 16)) return false
  c.delivered = true
  s.player.tow = null
  s.player.tether = undefined
  event(s, 'deliver', g, { id: c.id, kind: c.kind })
  return true
}

function jump(s: GameState, w: WarpState, exit: Point) {
  const p = s.player
  if (p.tow !== null) {
    const tow = s.cargo.find(c => c.id === p.tow)
    if (tow) {
      tow.x += exit.x - p.x
      tow.y += exit.y - p.y
    }
  }
  p.x = exit.x
  p.y = exit.y
  w.cooldown = 128
  track(s, w.origin)
  s.shots.length = 0
  event(s, 'warp', exit)
}

function updateSecret(s: GameState, w: WarpState, g: Gate) {
  if (g.spent) return
  // Shooting the green orb creates a permanent exit. Destroying it by
  // timeout instead must never count as a shot, even after a room reload.
  if (g.kind === 'warp' && g.hidden) {
    const orb = s.enemies.find(e => e.variant === 95)
    if (!orb) return
    if (g.activated === undefined && active(w.origin, g, 144)) g.activated = s.elapsed
    if (s.elapsed >= (g.time ?? 1280) || (g.activated !== undefined && s.elapsed - g.activated >= 128)) {
      g.spent = orb.dead = true
    } else if (orb.dead) {
      g.hidden = false
      g.time = undefined
      event(s, 'warp', g)
    }
    return
  }
  if (g.time !== undefined && s.elapsed >= g.time) {
    g.spent = g.hidden = true
    return
  }
  if ((g.kind === 'bonus' && (g.to ?? 0) >= 30) || (g.kind === 'warp' && g.to === 13)) {
    if (g.activated === undefined && active(w.origin, g, 48)) g.activated = s.elapsed
    if (g.activated === undefined) return
    // The gate accelerates upwards by 4/256 px per physics update and
    // vanishes when its velocity reaches 224/256, on the 56th update.
    const steps = Math.floor((s.elapsed - g.activated + 1) / 2)
    if (steps >= 56) g.hidden = g.spent = true
    else g.y = Math.floor(s.level.warps[w.gates.indexOf(g)].y - steps * (steps + 1) / 128)
  }
}

function junction(s: GameState, g: Gate) {
  const x = dx(s, s.player, g)
  const y = Math.floor(s.player.y) - g.y
  if (x < -4 || x >= 4) return false
  if (g.to === 29) return y >= -8 && y < 8
  if (g.to !== 28 || y < -4 || y >= 4) return false
  // The cartridge counts live orbiting guards in the activation area.
  return s.enemies.filter(e => !e.dead && e.variant !== undefined &&
    e.variant >= 51 && e.variant <= 66 && inside(s, e.home, g, 32)).length >= 4
}

function locked(s: GameState, g: Gate, text: string) {
  if (!g.warned) {
    event(s, 'deny', g, { text })
    g.warned = true
  }
}

export function warps(s: GameState, _input: Input, _pressed: Input) {
  if (s.mode !== 'flight') return
  const w = state(s)
  const p = s.player
  track(s, w.origin)
  if (w.cooldown > 0) w.cooldown--
  moveWormholes(s, w)
  for (const g of w.gates) {
    updateSecret(s, w, g)
    if (g.blocked && !inside(s, p, g, 21)) g.blocked = false
  }
  if (p.fuel <= 0 || p.launch > 0 || s.events.some(e => e.type === 'dock')) return

  const tow = p.tow === null ? undefined : s.cargo.find(c => c.id === p.tow)
  // A tethered load can arrive before its pilot. Award exactly once.
  for (const g of w.gates) {
    if (g.kind === 'wormhole' && receive(s, g, tow)) return
  }
  for (const g of w.gates) {
    if (g.spent || g.blocked) continue
    if (g.kind === 'wormhole') {
      if (p.pilot && s.level.id <= 13 && inside(s, p, g, 16)) {
        event(s, 'warp', g)
        event(s, 'dock', g)
        return
      }
      if (!p.pilot && s.progress.pod === 'italian' && g.exit && inside(s, p, g, 14)) {
        if (w.cooldown > 0) w.cooldown = 128
        else {
          jump(s, w, g.exit)
          return
        }
      }
      continue
    }
    if (g.hidden) {
      if (g.kind !== 'bonus' || !junction(s, g)) continue
    } else if (!inside(s, p, g, g.radius ?? 14)) {
      g.warned = false
      continue
    }
    if (g.requires && !has(s, g.requires) && !s.progress.owned[g.requires]) continue
    if (g.exit && !g.to) {
      jump(s, w, g.exit)
      return
    }
    if (!g.to) continue

    const drifting = g.kind === 'bonus' && g.to >= 30 || g.to === 13 && g.kind === 'warp'
    if (!drifting && (p.shield || p.tow !== null)) {
      if (!g.hidden) locked(s, g, p.shield ? 'Lower shields to enter' : 'Release cargo to enter')
      continue
    }
    if (g.kind === 'portal' && s.level.id <= 13 && s.cells < s.level.cells) {
      if (Math.abs(dx(s, p, g)) > Math.abs(p.y - g.y)) p.vx = Math.sign(dx(s, p, g) || 1) * Math.max(.2, Math.abs(p.vx))
      else p.vy = Math.sign(p.y - g.y || -1) * Math.max(.2, Math.abs(p.vy))
      locked(s, g, 'Fuel the mothership first')
      continue
    }
    if (drifting) g.spent = g.hidden = true
    const done = g.kind === 'portal' && s.level.id >= 14 && s.level.id <= 26 && s.part
    const kind = done ? 'cyberzone' : g.hidden && g.kind === 'bonus' && g.to < 30 ? 'portal' : g.kind
    event(s, 'travel', undefined, { value: done ? g.to + 29 : g.to, kind })
    return
  }
}
