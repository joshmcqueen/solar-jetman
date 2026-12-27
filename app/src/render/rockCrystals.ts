import { Color } from 'three'
import type { P, RockBatch } from './rockBatch'

const white = new Color(0xffffff)

/** A druse rooted at the local rock surface. All facets share the terrain batch. */
export function crystals(b: RockBatch, seed: number, s: number, color: number) {
  let state = Math.imul(Math.trunc(seed * 65537) ^ 0x31771, 1597334677)
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) | 0) >>> 0) / 4294967296
  const gem = new Color(color)
  const glass = gem.clone().lerp(white, .13)
  const edge = gem.clone().lerp(white, .76)
  // Preserve saturation in the dark refractions even when the input hue is pastel.
  const shadow = gem.clone().multiply(gem).lerp(gem, .34)
  const lean = (random() - .5) * .73

  function prism(x: number, z: number, tilt: number, length: number, hero = false) {
    const dx = Math.sin(tilt), dy = Math.cos(tilt)
    const radius = length * (.15 + random() * .07)
    const phase = (random() - .5) * .58
    const point = (u: number, v: number, w: number): P => [
      s * x + dx * v * length + dy * u * radius,
      dy * v * length - dx * u * radius,
      s * z + w * radius,
    ]
    const tip = point(random() * .6 - .3, 1, random() * .56 - .28)
    const foot: P[] = [], shoulder: P[] = [], base: P[] = []
    const crown = .69 + random() * .1
    for (let i = 0; i < 6; i++) {
      const a = phase + i * Math.PI / 3
      const u = Math.cos(a), w = Math.sin(a)
      foot.push(point(.84 * u, hero ? .14 + .21 * random() : -.18, .84 * w))
      shoulder.push(point(u, crown - .1 * w + .08 * random(), w))
      if (hero) base.push(point(.62 * u, -.12, .62 * w))
    }

    // The bevels are thin ribbons along actual prism edges. Lift them in Z to
    // keep the bright lines stable even at the sides of steeply tilted spires.
    function bevel(a: P, c: P, width: number) {
      const vx = c[0] - a[0], vy = c[1] - a[1]
      const k = width * .5 / Math.max(.01, Math.hypot(vx, vy))
      const offset = (p: P, side: number): P =>
        [p[0] - side * vy * k, p[1] + side * vx * k, p[2] + width * 1.4]
      const left = offset(a, -1), right = offset(c, 1)
      b.tri(left, offset(c, -1), right, edge, 1, 1)
      b.tri(left, right, offset(a, 1), edge, 1, 1)
    }
    const width = Math.min(.22, .062 + length * .012)
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6
      const a = foot[i], c = foot[j], d = shoulder[i], e = shoulder[j]
      const tint = i === 0 ? glass : i === 1 ? gem : shadow
      const shade = (i === 0 ? .94 : i === 1 ? .68 : .4) + .19 * random()
      b.tri(a, d, e, tint, shade, .93)
      b.tri(a, e, c, tint, shade * 1.38, .96)
      b.tri(d, tip, e, i === 1 ? glass : tint, i === 0 ? 1.85 : .76, 1)
      if (hero) {
        b.tri(base[i], a, c, i === 1 ? glass : gem, 1.32, 1)
        b.tri(base[i], c, base[j], glass, 1.56, 1)
      }
      if (i < 4) {
        bevel(a, d, width)
        bevel(d, tip, width)
        if (i < 3) bevel(d, e, width * .86)
      }
    }
  }

  prism(0, 0, lean, s, true)
  const longSide = random() < .5 ? 1 : -1
  for (const side of [-1, 1]) {
    const angle = lean * .52 + side * (.39 + .52 * random())
    const height = longSide === side ? .42 + .31 * random() : .16 + .38 * random()
    prism(.13 * side, .126, angle, s * height)
    // Short, irregular, chipped crystals where the larger shafts meet the ledge.
    const x = side * s * (.108 + height * .23 + .03 * random())
    const tip: P = [x + side * s * .14, s * (.082 + .14 * random()), s * .22]
    const left: P = [x - s * .085, -.05 * s, s * .2]
    const right: P = [x + s * .085, -.05 * s, s * .2]
    const ridge: P = [x + side * s * .07, s * .073, s * .29]
    b.tri(left, right, ridge, glass, 1.25, 1)
    b.tri(left, ridge, tip, gem, .79, .94)
    b.tri(ridge, right, tip, edge, .95, 1)
  }
  b.glow([0, s * .14, s * .34], s * .99, gem, .62)
  if (s > 7) b.glow([Math.sin(lean) * s * .7, s * .67, s * .26], s * .65, gem, .19)
}
