import * as T from 'three'
import type { Level, Point } from '../types'

export type Ledge = {
  x: number; y: number; dx: number; dy: number; // world, +y down
  nx: number; ny: number; length: number
}

const border = 20 // width of the illuminated seam, in world pixels
const range = 127 / border

/** Signed distance to the exposed collision surface. This trims overlapping
 * boulders exactly at the gameplay silhouette, even on thin walls and concave
 * bends. Edges shared by adjacent solid polygons don't receive rim light. */
export class RockField {
  readonly surface: Ledge[] = []
  readonly texture: T.DataTexture
  private readonly mask: Uint8Array
  private readonly pitch: number
  private readonly w: number
  private readonly h: number

  constructor(level: Level) {
    // Keep texture cost bounded even on the largest planets.
    // All world dimensions are multiples of eight. Use a power-of-two pitch so
    // texel centers stay registered at both ends of a long tunnel.
    const limit = Math.max(1, Math.max(level.width, level.height) / 4096,
      Math.sqrt(level.width * level.height / 6_000_000))
    const pitch = this.pitch = 2 ** Math.ceil(Math.log2(limit))
    const w = this.w = Math.ceil(level.width / pitch)
    const h = this.h = Math.ceil(level.height / pitch)
    const mask = this.mask = new Uint8Array(w * h)
    const scan: number[][] = Array.from({length: h}, () => [])
    const sides = new Map<string, Ledge>()

    function edge(a: Point, b: Point, sign: number) {
      const dx = b.x - a.x, dy = b.y - a.y
      const length = Math.hypot(dx, dy)
      if (!length) return
      const x = a.x, y = a.y
      const key = x < b.x || (x === b.x && y < b.y) ?
        [x, y, b.x, b.y].join() : [b.x, b.y, x, y].join()
      if (!sides.delete(key)) sides.set(key, {x, y, dx, dy, nx: sign * dy / length, ny: -sign * dx / length, length})
      const start = Math.max(0, Math.ceil(Math.min(a.y, b.y) / pitch - .5))
      const end = Math.min(h, Math.ceil(Math.max(a.y, b.y) / pitch - .5))
      for (let row = start; row < end; ++row) {
        const cross = (x + ((row + .5) * pitch - y) * dx / dy) / pitch
        scan[row].push(Math.min(w, Math.max(0, Math.ceil(cross - .5))))
      }
    }
    for (const poly of level.solids) {
      const sign = Math.sign(poly.reduce((sum, a, i) => {
        const b = poly[(i + 1) % poly.length]
        return sum + a.x * b.y - b.x * a.y
      }, 0))
      for (let i = 0; i < poly.length; ++i) edge(poly[i], poly[(i + 1) % poly.length], sign)
    }
    for (let y = 0; y < h; ++y) {
      const points = scan[y].sort((a, b) => a - b)
      for (let i = 1; i < points.length; i += 2) {
        mask.fill(255, y * w + points[i - 1], y * w + points[i])
      }
    }

    // Evaluate the true point-to-edge distance only in a narrow band.
    for (const side of sides.values()) {
      const {x, y, dx, dy, length} = side
      if ((!dx && (x === 0 || x === level.width)) || (!dy && (y === 0 || y === level.height))) continue
      this.surface.push(side)
      const n = Math.ceil(length / 32)
      const inv = 1 / (length * length)
      for (let part = 0; part < n; ++part) {
        const ax = x + dx * part / n, ay = y + dy * part / n
        const bx = ax + dx / n, by = ay + dy / n
        const left = Math.max(0, Math.floor((Math.min(ax, bx) - border) / pitch))
        const right = Math.min(w, Math.ceil((Math.max(ax, bx) + border) / pitch))
        const top = Math.max(0, Math.floor((Math.min(ay, by) - border) / pitch))
        const bottom = Math.min(h, Math.ceil((Math.max(ay, by) + border) / pitch))
        for (let j = top; j < bottom; ++j) {
          const v = (j + .5) * pitch - y
          for (let i = left; i < right; ++i) {
            const u = (i + .5) * pitch - x
            const t = Math.max(0, Math.min(1, (u * dx + v * dy) * inv))
            const rx = u - dx * t, ry = v - dy * t
            const dist = Math.sqrt(rx * rx + ry * ry)
            const k = j * w + i, old = mask[k]
            const f = Math.round(dist * range)
            if (old >= 128 && 128 + f < old) mask[k] = 128 + f
            if (old < 128 && 127 - f > old) mask[k] = 127 - f
          }
        }
      }
    }
    this.texture = new T.DataTexture(mask, w, h, T.RedFormat)
    this.texture.minFilter = this.texture.magFilter = T.LinearFilter
    this.texture.needsUpdate = true
  }

  at(x: number, y: number) {
    const i = Math.min(this.w - 1, Math.max(0, Math.floor(x / this.pitch)))
    const j = Math.min(this.h - 1, Math.max(0, Math.floor(y / this.pitch)))
    return (this.mask[j * this.w + i] - 127.5) / range
  }
}
