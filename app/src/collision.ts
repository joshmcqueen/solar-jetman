import type { Body, Level, Point } from './types.ts'

// The level editor uses disjoint solid polygons. A row index serves both the
// horizontal point-in-rock ray and nearby circle/segment distance queries.
const ROW = 16
const EPS = 1e-6
interface Edge extends Point {
  dx: number
  dy: number
  invLength2: number
  nx: number
  ny: number
}
interface Index {
  rows: Map<number, Edge[]>
  edges: Edge[]
}
const indices = new WeakMap<Point[][], Index>()

function geometry(level: Level): Index {
  const existing = indices.get(level.solids)
  if (existing) return existing
  const index: Index = { rows: new Map(), edges: [] }
  for (const polygon of level.solids) {
    if (polygon.length < 3) continue
    let area = 0
    let a = polygon[polygon.length - 1]
    for (const b of polygon) {
      area += a.x * b.y - a.y * b.x
      a = b
    }
    if (!area) continue
    for (const b of polygon) {
      const dx = b.x - a.x, dy = b.y - a.y
      const len2 = dx * dx + dy * dy
      if (len2) {
        const scale = Math.sign(area) / Math.sqrt(len2)
        const edge = { x: a.x, y: a.y, dx, dy, invLength2: 1 / len2, nx: dy * scale, ny: -dx * scale }
        index.edges.push(edge)
        const last = Math.floor(Math.max(a.y, b.y) / ROW)
        for (let row = Math.floor(Math.min(a.y, b.y) / ROW); row <= last; row++) {
          let bucket = index.rows.get(row)
          if (!bucket) index.rows.set(row, bucket = [])
          bucket.push(edge)
        }
      }
      a = b
    }
  }
  indices.set(level.solids, index)
  return index
}

function inside(index: Index, x: number, y: number): boolean {
  const row = index.rows.get(Math.floor(y / ROW))
  if (!row) return false
  let hit = false
  for (const e of row) {
    if ((e.y > y) !== (e.y + e.dy > y) && x < e.x + (y - e.y) * e.dx / e.dy) hit = !hit
  }
  return hit
}

function wrap(x: number, width: number) {
  return x >= 0 && x < width ? x : x - Math.floor(x / width) * width
}

interface Contact { nx: number; ny: number; depth: number }

function rock(level: Level, x: number, y: number, radius: number, testOnly = false): Contact | undefined {
  const index = geometry(level)
  const buried = inside(index, x, y)
  if (testOnly && buried) return { nx: 0, ny: 0, depth: radius }
  // Only a teleport, spawn or radius change should bury a body's center. Find
  // the closest exposed surface even if it lies outside its original radius.
  const first = buried ? 0 : Math.floor((y - radius) / ROW)
  const last = buried ? 0 : Math.floor((y + radius) / ROW)
  const left = level.wrap && (buried || x + radius >= level.width) ? -1 : 0
  const right = level.wrap && (buried || x - radius <= 0) ? 1 : 0
  let best = buried ? Infinity : radius * radius
  let nearest: Edge | undefined, dx = 0, dy = 0
  for (let row = first; row <= last; row++) {
    const bucket = buried ? index.edges : index.rows.get(row)
    if (!bucket) continue
    for (let copy = left; copy <= right; copy++) {
      const cx = x + copy * level.width
      for (const edge of bucket) {
        const ax = cx - edge.x, ay = y - edge.y
        const t = Math.max(0, Math.min(1, (ax * edge.dx + ay * edge.dy) * edge.invLength2))
        const vx = ax - t * edge.dx, vy = ay - t * edge.dy
        const d2 = vx * vx + vy * vy
        if (d2 > best) continue
        if (testOnly) return { nx: 0, ny: 0, depth: radius }
        if (buried || d2 < EPS * EPS) {
          // Splits around cavities share internal edges. Reject them, along
          // with surfaces leading out of bounds, when recovering from inside.
          const ox = cx - vx + edge.nx * EPS, oy = y - vy + edge.ny * EPS
          if (oy < 0 || oy > level.height || (!level.wrap && (ox < 0 || ox > level.width))) continue
          if (inside(index, level.wrap ? wrap(ox, level.width) : ox, oy)) continue
        }
        best = d2
        nearest = edge
        dx = vx
        dy = vy
      }
    }
  }
  if (!nearest) return
  const length = Math.sqrt(best)
  if (length < EPS) return { nx: nearest.nx, ny: nearest.ny, depth: radius }
  const signed = buried ? -length : length
  return { nx: dx / signed, ny: dy / signed, depth: radius - signed }
}

/** True on terrain, at a closed boundary, or beyond the playable area. */
export function solid(level: Level, x: number, y: number, radius = 0): boolean {
  if (level.wrap) x = wrap(x, level.width)
  if (y <= radius || y >= level.height - radius) return true
  if (!level.wrap && (x <= radius || x >= level.width - radius)) return true
  return !!rock(level, x, y, radius, true)
}

/** Resolve a circle in place. Return the largest incident normal speed in
 * pixels per simulation tick, so damage and sound are assessed once. */
export function collide(level: Level, body: Body, radius: number): number {
  let impact = 0
  function resolve(nx: number, ny: number, depth: number) {
    body.x += nx * (depth + EPS)
    body.y += ny * (depth + EPS)
    const inward = -(body.vx * nx + body.vy * ny)
    if (inward > 0) {
      impact = Math.max(impact, inward)
      body.vx += nx * 1.5 * inward
      body.vy += ny * 1.5 * inward
    }
  }
  // Most contacts take one correction. Acute wedges can require alternating
  // projections onto both walls. Keep the solver bounded for impossible gaps.
  for (let i = 0; i < 32; i++) {
    if (level.wrap) body.x = wrap(body.x, level.width)
    else if (body.x <= radius) resolve(1, 0, radius - body.x)
    else if (body.x >= level.width - radius) resolve(-1, 0, body.x + radius - level.width)
    if (body.y <= radius) resolve(0, 1, radius - body.y)
    else if (body.y >= level.height - radius) resolve(0, -1, body.y + radius - level.height)
    const hit = rock(level, body.x, body.y, radius)
    if (!hit) break
    resolve(hit.nx, hit.ny, hit.depth)
  }
  if (level.wrap) body.x = wrap(body.x, level.width)
  return impact
}
