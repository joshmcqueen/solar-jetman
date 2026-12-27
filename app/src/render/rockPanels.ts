import { RockBatch, type P } from './rockBatch'

/** The Cyberzone and warp junctions use machined panels in place of rock.
 * Recessed split vents alternate with illuminated relay strips. */
export function panel(b: RockBatch, x: number, y: number, accent: number, variant: number) {
  const dark = 0x0a1829, navy = 0x203458, alloy = 0x3b5978
  b.frame(x, -y, 12, (variant % 4) * Math.PI / 2)
  function plate(r: number, cut: number, z: number): P[] {
    const d = r - cut
    return [[-d,r,z],[-r,d,z],[-r,-d,z],[-d,-r,z],[d,-r,z],[r,-d,z],[r,d,z],[d,r,z]]
  }
  function frame(a: P[], c: P[], color: number, light = 1, e = 0) {
    for (let i = 0; i < 8; ++i) {
      const j = (i + 1) % 8
      b.tri(a[i], a[j], c[i], color, light, e)
      b.tri(a[j], c[j], c[i], color, light, e)
    }
  }
  function strip(x: number, y: number, w: number, h: number, z: number, c: number, e = 0) {
    const left: P = [x,y,z], right: P = [x+w,y+h,z]
    b.tri(left, [x+w,y,z], right, c, 1, e)
    b.tri(left, right, [x,y+h,z], c, 1, e)
  }
  const edge = plate(15.6, 3, 0), rim = plate(14.1, 2.4, 2), center = plate(11.7, 2.4, 2)
  const inner = plate(10.8, 2, 1), bed = plate(10.5, 2, 1)
  frame(edge, rim, alloy)
  frame(rim, center, navy)
  frame(center, inner, dark)
  frame(inner, bed, accent, .25, .86)
  for (let i = 0; i < 8; ++i) b.tri(bed[i], bed[(i + 1) % 8], [0, 0, 1], dark)
  if (variant % 3) {
    for (let i = -6; i <= 6; i += 3) {
      strip(-7, i, 14, 1.6, 1.1, navy)
      strip(-7, i + 1.5, 14, .28, 1.2, alloy)
    }
    strip(12.6, -6, .56, 12, 2.1, accent, .92)
  } else {
    frame(plate(7, 2, 1.4), plate(5.7, 1.5, 1.6), alloy)
    strip(-3.6, -2, 7.2, .6, 1.2, accent, .95)
    strip(-3.6, .2, 7.2, .6, 1.2, accent, .95)
    strip(-3.6, 2.4, 7.2, .6, 1.2, accent, .95)
  }
}
