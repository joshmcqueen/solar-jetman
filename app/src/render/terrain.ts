import * as T from 'three'
import { HEIGHT, WIDTH, type GameState, type Level } from '../types'
import { RockField, type Ledge } from './rockField'
import { RockBatch, lightMaterial, type P } from './rockBatch'
import { crystals } from './rockCrystals'
import { flora } from './rockFlora'
import { reservoir, water } from './rockWater'
import { grain, rockMaterial } from './rockShader'
import { panel } from './rockPanels'

// Bedrock, exposed stratum, moss, blossom, primary and secondary crystals,
// shadow color, reflected light, vegetation fraction, geological inclination.
const biomes = [
  [0x385963, 0xb48039, 0x83c72a, 0xf05264, 0x21edff, 0xffa80b, 0x082433, 0x84efea, .47, .22],
  [0x424973, 0x6992b8, 0x40b9a9, 0xff78cf, 0x5cfbff, 0xb6a5ff, 0x191739, 0x9bdcff, .21, -.24],
  [0x5e386e, 0xa366ad, 0x8294eb, 0xfcba49, 0xfe4ac8, 0x92deff, 0x281035, 0xffb9d9, .15, .63],
  [0x28354d, 0x385385, 0x55a2de, 0xfe998d, 0x427aff, 0x98edff, 0x081229, 0x5c9eff, .07, -.18],
  [0x702a39, 0xc05938, 0xf6a347, 0xf33b16, 0xff6e07, 0xffc715, 0x310d18, 0xffbc73, .08, -.53],
  [0x335440, 0x8d903e, 0x95de56, 0xe2ef53, 0xcfff26, 0x21ffa8, 0x0b2b24, 0xa1fd9f, .67, .04],
  [0x29557a, 0x41958e, 0x51d9da, 0xd972ff, 0x33ffff, 0x2ca8ff, 0x0a233d, 0x74effa, .32, .29],
  [0x683668, 0xb3599a, 0xaf73ef, 0x6cfbfc, 0x7c9aff, 0xff59bf, 0x291137, 0xff98f7, .21, -.7],
  [0x71283d, 0xc73229, 0xe77562, 0xffb937, 0xff2c33, 0xff8e51, 0x300e1a, 0xff7489, .11, .41],
  [0x3f496c, 0xba8741, 0xc9a042, 0x83beff, 0xffb420, 0x749dff, 0x0f1b32, 0xffe99a, .13, -.08],
  [0x30594f, 0x4b8b78, 0x53c89a, 0xff9866, 0x29ff8e, 0x6afffc, 0x082626, 0x74fdb6, .55, .56],
  [0x444d76, 0x846db8, 0x66a3c7, 0x98fefd, 0x9672ff, 0x96bdff, 0x101936, 0xbbaefe, .07, -.43],
  [0x5b365c, 0xb47142, 0xeb8e44, 0xef8af0, 0xffb727, 0xff5ebe, 0x230d25, 0xffd098, .28, .14],
]
const warpship = [0x51465d, 0x7f423a, 0, 0, 0xd69064, 0xff5f2c, 0x14101c, 0xf4c07e, 0, -.24]
const cyberzone = [0, 0, 0, 0, 0, 0, 0x06121c, 0x45eaff, 0, 0]
const size = 128
const margin = 25 // rocks and plants can extend beyond their tile
const lookahead = 24
const cacheLimit = 46
const seedFor = (x: number, y: number) => Math.imul(7253 + x, 0x3b543295) ^ Math.imul(y + 1691, 0x6a54c011)
function stream(seed: number) {
  return () => {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    return (seed >>> 0) / 4294967296
  }
}

/** An irregular fracture plane with a chipped rim and tilted crown. */
function stone(b: RockBatch, rng: () => number, rx: number, ry: number, dz: number, color: number, light: number) {
  const n = 5 + Math.floor(rng() * 3)
  const start = rng()
  const crown: P = [(rng() - .5) * rx * .68, (rng() - .5) * ry * .76, dz]
  const foot: P[] = [], lip: P[] = []
  for (let i = 0; i < n; ++i) {
    const a = start + (i + .41 * rng()) * Math.PI * 2 / n
    const radius = .72 + .37 * rng()
    const x = Math.cos(a) * radius * rx, y = Math.sin(a) * radius * ry
    const cut = .47 + .45 * rng()
    foot.push([x, y, -.46 * dz])
    lip.push([cut * x, cut * y, (.26 + .67 * rng()) * dz])
  }
  for (let i = 0; i < n; ++i) {
    const j = (i + 1) % n
    b.tri(foot[i], foot[j], lip[i], color, light * .53)
    b.tri(foot[j], lip[j], lip[i], color, light * (.49 + rng() * .41))
    b.tri(lip[i], lip[j], crown, color, light * (.72 + rng() * .58))
  }
}

interface Cell { mesh: T.Group; last: number }

// Recessed stones behind the final asteroid's interior sockets. This is a
// second depth layer so the collision outline and projectile paths stay intact.
const sockets = [
  [6840,536], [6888,552], [6808,584], [6856,584], [6824,600], [6904,616],
  [6840,632], [6856,664], [6888,696], [6872,712], [6872,728], [6888,728],
]
function backplate(batch: RockBatch, x: number, y: number) {
  for (const [cx, cy] of sockets) {
    if (cx < x || cy < y || cx >= x + size || cy >= y + size) continue
    const r = stream(seedFor(cx, cy))
    batch.frame(cx, -cy, -14)
    batch.tri([-9,-9,0], [9,-9,0], [9,9,0], 0x150923)
    batch.tri([-9,-9,0], [-9,9,0], [9,9,0], 0x150923)
    // Raised, chipped rims break up the square outline of the empty tiles.
    for (let i = 0; i < 9; ++i) {
      const a = i * Math.PI / 4
      const d = i === 8 ? 0 : 8.5
      batch.frame(cx + d * Math.cos(a), -cy + d * Math.sin(a), i === 8 ? -5 : 21, a + r())
      stone(batch, r, 7.2, 6.5, 4, i === 8 ? 0x85336b : 0x503949, .62)
    }
    batch.glow([0,0,8], 8, 0xb412cc, .13)
  }
}

function disposeGeometry(g: T.Group) {
  g.traverse(o => { if (o instanceof T.Mesh) o.geometry.dispose() })
  g.removeFromParent()
}

export class Terrain {
  private readonly group = new T.Group()
  private readonly palette: number[]
  private readonly field: RockField
  private readonly stone: T.ShaderMaterial
  private readonly plants: T.ShaderMaterial
  private readonly glow = lightMaterial()
  private readonly dust = grain()
  private readonly furnace = new T.Vector3()
  private readonly time = { value: 0 }
  private readonly cache = new Map<number, Cell>()
  private readonly seams = new Map<number, Ledge[]>()
  private readonly pools: T.Group
  private frame = 0

  constructor(scene: T.Scene, private readonly level: Level) {
    this.group.name = 'Exposed geology'
    scene.add(this.group)
    const palette = this.palette = level.id >= 28 ? cyberzone : level.id === 27 ? warpship :
      biomes[(level.id - 1) % biomes.length] ?? biomes[0]
    this.field = new RockField(level)
    const shader = (rock: boolean) => rockMaterial(level, rock, this.dust, this.field.texture, this.furnace, palette[6], palette[7])
    this.stone = shader(true)
    this.plants = shader(false)
    this.pools = water(level, this.time, this.field)
    this.group.add(this.pools)
    if (level.wrap && this.pools.children.length) for (const dir of [-1, 1]) {
      const clone = this.pools.clone()
      clone.position.x = level.width * dir
      this.group.add(clone)
    }
    for (const side of this.field.surface) {
      const { x, y, dx, dy } = side
      for (let j = Math.floor(Math.min(y, y + dy) / size); j <= Math.floor(Math.max(y, y + dy) / size); ++j) {
        for (let i = Math.floor(Math.min(x, x + dx) / size); i <= Math.floor(Math.max(x, x + dx) / size); ++i) {
          const key = i + j * 1024
          if (!this.seams.has(key)) this.seams.set(key, [])
          this.seams.get(key)!.push(side)
        }
      }
    }
  }

  private make(x: number, y: number, sides: Ledge[]) {
    const group = new T.Group()
    if (!sides.length && this.field.at(x + size / 2, y + size / 2) < 0) return group
    const batch = new RockBatch(), plants = new RockBatch()
    const [base, sun, leaf, flower, aqua, gold, dark, , greenery, tilt] = this.palette
    const gravity = this.level.gravity < 0 ? -1 : 1
    const upright = gravity < 0 ? Math.PI : 0
    const rng = stream(seedFor(x, y))
    const d = this.field
    const seedZone = (u: number, v: number) =>
      Math.sin(u * .032 + v * .017) + Math.cos(v * .055 + u * .019)
    const a: P = [x, -y, 10.1], b: P = [x + size, -y, 10.1]
    const c: P = [x + size, -y - size, 10.1], e: P = [x, -y - size, 10.1]
    batch.tri(a, b, c, dark)
    batch.tri(c, e, a, dark)
    if (this.level.id >= 28) {
      for (let v = y + 16; v < y + size; v += 32) for (let u = x + 16; u < x + size; u += 32) {
        if (d.at(u, v) < -15) continue
        const variant = seedFor(u >> 5, v >> 5) >>> 0
        const home = biomes[this.level.id - 30] ?? biomes[0]
        panel(batch, u, v, variant % 6 ? home[4] : home[5], variant)
      }
      batch.mesh(group, this.stone)
      this.group.add(group)
      return group
    }
    // The bed is covered in fractured slabs that interlock across chunk edges.
    for (let j = 0; j < 10; ++j) for (let i = 0; i < 7; ++i) {
      const u = x + (i + rng()) * size / 7
      const v = y + (j + rng()) * size / 10
      const dist = d.at(u, v)
      if (dist < -12) continue
      const warm = seedZone(u, v) > .63
      batch.frame(u, -v, 10 + 3 * rng(), tilt + .81 * (rng() - .5))
      stone(batch, rng, 12 + 10 * rng(), 7 + 8 * rng(), 3 + rng() * 5,
        warm && rng() < .68 ? sun : base, .56 + rng() * .46)
    }

    for (const { x: ax, y: ay, dx, dy, nx, ny, length } of sides) {
      const count = Math.ceil(length / 10)
      const angle = Math.atan2(-nx, -ny)
      for (let i = 0; i < count; ++i) {
        const u = ax + (i + .5) * dx / count
        const v = ay + (i + .5) * dy / count
        if (u < x || u >= x + size || v < y || v >= y + size) continue
        const seed = seedFor(Math.round(71 * u), Math.round(71 * v))
        const r = stream(seed)
        const sky = gravity * ny < -.32
        const warm = seedZone(u, v) > .29
        const moss = greenery > .3 && sky && !warm
        const color = moss ? leaf : warm ? sun : base

        batch.frame(u - nx * 5, -v + ny * 5, 16 + r() * 2, angle + .42 * (r() - .5))
        stone(batch, r, length / count * (.75 + r() * .45), 4 + r() * 4, 3 + 2 * r(),
          warm ? sun : base, (sky ? 1.24 : .76) * (.67 + r() * .56))
        // Rind, loose stones and cushions of moss at the lit edge.
        for (let k = 0; k < 3; ++k) {
          const t = (k - 1) / 3 * length / count
          const off = .22 + r() * 2
          batch.frame(u - nx * off + dx / length * t, -v + ny * off - dy / length * t, 21 + r(), angle)
          stone(batch, r, 1.55 + r() * 3.08, 1.08 + r() * (moss ? 2.92 : 1.55), 1.63, color, sky ? 1.32 : .68)
        }
        // Decoration sits behind the flight plane and leaves the dock unobscured.
        const {dock} = this.level
        if (this.level.id === 27) continue
        if (reservoir(this.level.id) && this.level.water.some(w => v === w.y && u >= w.x && u <= w.x + w.width)) continue
        if (this.level.id <= 13 && Math.abs(u - dock.x) < 116 && Math.abs(v - dock.y) < 76) continue
        if (this.level.enemies.some(e => (e.x - u) ** 2 + (e.y - v) ** 2 < 16 ** 2)) continue
        if (d.at(u + nx * 12, v + ny * 12) > -5) continue
        const pick = r()
        if (sky && pick < greenery * .34) {
          plants.frame(u, -v, -5, upright + .45 * Math.atan2(-nx * gravity, -ny * gravity))
          flora(plants, seed, 5 + r() * 6, leaf, r() < .26 ? leaf : flower, false)
        } else if (gravity * ny > .5 && pick < greenery * .41) {
          plants.frame(u, -v + .74 * gravity, -8, upright)
          flora(plants, seed, 10 + r() * 14, leaf, flower, true)
        } else if (pick > (sky ? .79 : gravity * ny < .5 ? .92 : .975)) {
          plants.frame(u, -v, -6, angle + .35 * (r() - .5))
          const hue = warm ? gold : aqua
          const h = 5 + 8 * r()
          crystals(plants, seed, h, hue)
          plants.glow([0, 0, 34], h * 1.8, hue, .087)
        }
      }
    }
    if (this.level.id === 27) backplate(plants, x, y)
    batch.mesh(group, this.stone)
    plants.mesh(group, this.plants, this.glow)
    this.group.add(group)
    return group
  }

  private load(i: number, j: number, offset: number, key: number) {
    const mesh = this.make(i * size, j * size, this.seams.get(i + j * 1024) ?? [])
    mesh.position.x = offset
    const cell = { mesh, last: this.frame }
    this.cache.set(key, cell)
    return cell
  }

  update(s: GameState, time: number) {
    this.time.value = time
    const p = s.player, {x, y} = s.camera
    this.furnace.set(p.x - Math.sin(p.angle) * 9, -p.y - Math.cos(p.angle) * 9,
      p.thrusting ? (p.boosting ? 2.3 : 1.1) + Math.sin(40 * time) * .11 : .035)
    const { width, height, wrap } = this.level
    const tick = ++this.frame
    for (const { mesh } of this.cache.values()) mesh.visible = false
    // Crossing a tile boundary used to build a whole row of rocks in one
    // frame. Stage the nearest missing tile just outside the visible margin.
    // Jumps and room changes still build everything in view immediately.
    const top = y - HEIGHT / 2 - margin, bottom = y + HEIGHT / 2 + margin
    let next: { i: number; j: number; offset: number; key: number; gap: number } | undefined
    let built = false
    for (const offset of wrap ? [-width, 0, width] : [0]) {
      // Short vaults occupy less than the widescreen viewport. Continue their
      // solid sidewalls to the frame edges, with no change to playable area.
      const pad = !wrap && width < WIDTH ? 1 : 0
      const left = x - offset - WIDTH / 2 - margin, right = x - offset + WIDTH / 2 + margin
      const first = Math.max(-pad, Math.floor((left - lookahead) / size))
      const last = Math.min(Math.ceil(width / size) - 1 + pad, Math.floor((right + lookahead) / size))
      const from = Math.max(0, Math.floor((top - lookahead) / size))
      const to = Math.min(Math.ceil(height / size) - 1, Math.floor((bottom + lookahead) / size))
      for (let j = from; j <= to; ++j) for (let i = first; i <= last; ++i) {
        const key = i + j * 1024 + offset * 1048576
        const u = i * size, v = j * size
        const visible = u + size > left && u <= right && v + size > top && v <= bottom
        let cell = this.cache.get(key)
        if (!cell && !visible) {
          const gap = Math.max(left - u - size, u - right, top - v - size, v - bottom)
          if (!next || gap < next.gap) next = { i, j, offset, key, gap }
          continue
        }
        if (!cell) {
          cell = this.load(i, j, offset, key)
          built = true
        }
        cell.last = tick
        cell.mesh.visible = visible
      }
    }
    if (next && !built) {
      const { mesh } = this.load(next.i, next.j, next.offset, next.key)
      mesh.visible = false
      // Three otherwise computes these together on first visibility.
      mesh.traverse(o => { if (o instanceof T.Mesh) o.geometry.computeBoundingSphere() })
    }
    // Evict only the oldest excess tiles, avoiding a burst of disposals.
    while (this.cache.size > cacheLimit) {
      let oldest = tick, evict: number | undefined
      for (const [key, cell] of this.cache) if (cell.last < oldest) {
        oldest = cell.last
        evict = key
      }
      if (evict === undefined) break
      disposeGeometry(this.cache.get(evict)!.mesh)
      this.cache.delete(evict)
    }
  }

  dispose() {
    disposeGeometry(this.group)
    this.pools.traverse(o => { if (o instanceof T.Mesh) o.material.dispose() })
    this.glow.dispose()
    this.plants.dispose()
    this.stone.dispose()
    this.dust.dispose()
    this.field.texture.dispose()
    this.cache.clear()
    this.seams.clear()
  }
}
