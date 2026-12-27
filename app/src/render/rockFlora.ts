import type { P, RockBatch } from './rockBatch'

function blend(a: number, b: number, amount: number) {
  const channel = (n: number) => Math.round(
    ((a >> n) & 255) * (1 - amount) + ((b >> n) & 255) * amount
  )
  return (channel(16) << 16) | (channel(8) << 8) | channel(0)
}

/** Add a rosette or a trailing vine to the rock's static triangle batch. */
export function flora(
  b: RockBatch, seed: number, s: number, leaf: number, flower: number, hanging: boolean
) {
  let state = seed | 0
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296)
  const point = (x: number, y: number, z: number): P => [x * s, y * s, z * s]

  // Each blade is a folded ribbon. Follow the tangent of the curled blade
  // with the cross sections so even the drooping tips retain some volume.
  function blade(
    root: P, tip: P, arch: number, width: number,
    tint: number, exposure: number, petal = false
  ) {
    const dx = tip[0] - root[0], dy = tip[1] - root[1], dz = tip[2] - root[2]
    const sections = petal ? 6 : 3
    const bright = blend(tint, petal ? 0xffe4a1 : 0xfffc90, petal ? .34 : .19)
    const shadow = blend(tint, petal ? 0x511348 : 0x03443c, .36)
    let mid = root, left = root, right = root
    for (let i = 1; i <= sections; ++i) {
      const t = i / sections
      const shade = (.32 + .96 * t) * exposure
      const lightOnLeft = dx >= 0
      const light = i === sections || (petal && i === sections - 1) ? bright : tint
      const dark = i === sections ? tint : shadow
      const lc = lightOnLeft ? light : dark, rc = lightOnLeft ? dark : light
      if (i === sections) {
        b.tri(mid, tip, left, lc, shade, .12)
        b.tri(mid, right, tip, rc, shade, .12)
        break
      }
      const x = root[0] + dx * t
      const y = root[1] + dy * t + arch * s * 4 * t * (1 - t)
      const z = root[2] + dz * t
      const w = width * s * Math.sin(Math.PI * t) * (petal ? 1.38 - .78 * t : 1)
      const slope = dy + 4 * arch * s * (1 - 2 * t)
      const k = w / Math.max(.0001, Math.hypot(dx, slope))
      const crest: P = [x, y, z + w * .48]
      const l: P = [x - slope * k, y + dx * k, z]
      const r: P = [x + slope * k, y - dx * k, z]
      b.tri(mid, crest, l, lc, shade)
      b.tri(mid, r, crest, rc, shade)
      if (i > 1) {
        b.tri(mid, l, left, lc, shade * .87)
        b.tri(mid, right, r, rc, shade * .88)
      }
      mid = crest
      left = l
      right = r
    }
  }

  function stem(a: P, c: P, width: number, color: number) {
    const offset = (p: P): P => [p[0] + width * s, p[1], p[2]]
    b.tri(a, offset(a), c, color, .84)
    b.tri(offset(a), offset(c), c, color, 1.08)
  }

  if (hanging) {
    const stemColor = blend(leaf, 0x17401d, .58)
    const count = Math.min(9, Math.max(5, Math.round(.4 * s)))
    const phase = random() * 6.28
    const lean = (random() - .5) * .17
    const branched = count > 5 && random() < .5
    for (let branch = branched ? 1 : 0; branch >= 0; --branch) {
      const n = branch ? Math.round(.45 * count) : count
      const step = .88 / count
      const spread = branch ? (lean < 0 ? .21 : -.21) : lean
      const vine = (t: number) => point(
        spread * t + .034 * (Math.sin(phase + t * 8) - Math.sin(phase)),
        .02 - t, .06 + .025 * Math.sin(t * 7) - .1 * branch
      )
      for (let i = 0; i < n; ++i) {
        const t = i * step
        const size = step * (1.32 - .54 * i / n) * (branch ? .77 : 1)
        stem(vine(t + step), vine(t), step * .082, stemColor)
        for (const sign of [-1, 1]) {
          const root = vine(t + (sign > 0 ? .39 : .1) * step)
          const end: P = [
            root[0] + s * size * sign * (.61 + random() * .39),
            root[1] - s * size * (.9 + random() * .5),
            root[2] + s * size * (.14 + random() * .53)
          ]
          blade(root, end, size * .14, size * .29, leaf, (branch ? .42 : .6) + random() * .48)
        }
      }
      const end = vine(n * step)
      blade(end, [end[0] + spread * s * .1, end[1] - step * s, end[2] + step * s * .3],
        0, step * .26, leaf, .96)
    }
    return
  }

  const heart = point(0, .01, 0)
  const pollen = blend(0xffbe31, flower, .13)
  const lean = (random() - .5) * .42
  const stamens = 1 + Math.floor(random() * 3)
  for (let i = 0; i < stamens; ++i) {
    const h = i === 0 ? .98 : .55 + .28 * random()
    const reach = i === 0 ? lean : (i === 1 ? 1 : -1) * (.36 + .19 * random())
    const bud = point(reach, h, -.02)
    const bend = point(reach * .27, h * .59, -.025)
    stem(heart, bend, .022, pollen)
    stem(bend, bud, .014, pollen)
    const radius = i === 0 ? .067 : .045
    const top = point(reach, h, radius - .02)
    const rim = (v: number) => point(
      reach + radius * Math.cos(Math.PI * v / 3), h + radius * Math.sin(Math.PI * v / 3), -.02
    )
    for (let j = 0; j < 6; ++j)
      b.tri(top, rim(j), rim(j + 1), j === 1 ? 0xfffddd : pollen, j < 3 ? 1.5 : .78, .94)
    b.glow(bud, s * radius * 4.3, pollen, .46)
  }

  const tint = blend(flower, 0xff9c7d, random() * .22)
  for (const sign of [-1, 1]) {
    blade(heart, point(sign * (.7 + .3 * random()), .09, -.14), .28, .113, leaf, .77)
    blade(heart, point(sign * (.26 + .34 * random()) + lean * .5, .48 + random() * .3, .04),
      .11, .103, tint, 1.08, true)
    blade(heart, point(sign * (.65 + .18 * random()), .25 + random() * .1, .12),
      .24 + .12 * random(), .108, flower, .94, true)
    blade(heart, point(sign * (.5 + .27 * random()), .043, .18), .2 + .1 * random(), .088, flower, .89, true)
    blade(heart, point(sign * (.68 + .33 * random()), -.02, .2), .128, .077, leaf, .77)
    blade(heart, point(sign * (.21 + .23 * random()), .02, .245), .099, .066, leaf, 1.05)
  }
}
