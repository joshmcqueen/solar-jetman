import { Color, Float32BufferAttribute, Group, Mesh, PlaneGeometry, ShaderMaterial } from 'three'
import type { Level, Rect } from '../types'
import type { RockField } from './rockField'

// These reservoirs stop the pod on contact. On the other worlds the water
// plane is a boundary between two traversable regions.
export const reservoir = (id: number) => id === 2 || id === 6 || id === 9 || id === 11

/** Keep solid headlands between exposed stretches of the same lake. */
function stretches(rect: Rect, field: RockField): Rect[] {
  const { x, y, width, height } = rect
  const result: Rect[] = []
  let start = -1
  for (let i = 0; i <= width; i += 2) {
    const open = i < width && field.at(x + i + 1, y - 2) < 0
    if (open && start < 0) start = i
    if (!open && start >= 0) {
      result.push({ x: x + start, y, width: i - start, height })
      start = -1
    }
  }
  return result
}

export function water(level: Level, time: { value: number }, field: RockField): Group {
  const group = new Group()
  if (!level.water.length) return group

  // Fit whole cycles to the map so adjoined copies have matching wave crests.
  const span = level.width || 192
  const solid = reservoir(level.id)
  const repeats = Math.max(1, Math.round(span / 192))
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    defines: solid ? { RESERVOIR: 1 } : {},
    uniforms: {
      seconds: time,
      scaleX: { value: 192 * repeats / span },
      cycles: { value: repeats },
      reef: { value: new Color(level.id === 6 ? 0x42ffd5 : level.id === 12 ? 0x81d1ff : 0x43ebfa) },
      deep: { value: new Color(level.id === 6 ? 0x07385a : 0x092b61) },
    },
    vertexShader: `
      uniform float scaleX;
      varying vec2 pool;
      attribute vec3 edges;
      varying vec3 bank;
      void main() {
        // Positions are baked in level coordinates. UV.y stores depth below
        // the collision surface in world units, independent of pool size.
        pool = vec2(position.x * scaleX, uv.y);
        bank = edges;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      varying vec2 pool;
      varying vec3 bank;
      uniform float seconds, cycles;
      uniform vec3 reef, deep;

      float bubbles(vec2 p, float t) {
        p.x += .07 * sin(p.y * 7. + t);
        vec2 cell = floor(p);
        // One rising bead per cell. Only repeat after a full planet wrap.
        vec3 h = fract(vec3(mod(cell.x, 8. * cycles), cell.y, cell.y) * vec3(.1031,.1137,.0973));
        h += dot(h, h.yzx + 33.33);
        h = fract((h.xxy + h.yzz) * h.zyx);
        vec2 v = fract(p) - (.19 + .62 * h.xy);
        v.y *= 1.25;
        float radius = .011 + .025 * h.z * h.z;
        float rim = 1. - smoothstep(.001, .012, abs(length(v) - radius));
        return rim * (.38 + .62 * smoothstep(.0, .022, -v.y - v.x));
      }

      void main() {
        float t = seconds;
        float phase = pool.x * .0327249235;
        float drift = sin(phase * (2. + 1. / cycles) + .44 * t);
        float swell = .53 * sin(phase * 3. + .82 * t + drift)
                    + .23 * sin(phase * 8. - 1.3 * t)
                    + .10 * sin(phase * 19. + t * 2.1 - drift);
        float d = pool.y - swell;
        float soft = max(.11, .55 * fwidth(d));
        if (d < -soft) discard;
        float depth = max(0., d);
        float crest = 1. - smoothstep(.04, .24 + soft, abs(d));
        float wave = sin(phase * 5. - depth * .062 + t * .67 + 1.6 * drift);
        float light = .5 + .5 * sin(phase * 11. - depth * .13 - t * .37 + wave + drift);
        float beam = light * light * (.6 + .4 * wave);
        float glint = .5 + .5 * sin(depth * 5. + wave * 2.5 + phase * 3. + t
                                     + 1.9 * sin(phase * 16. + .72 * depth - t));
        float reflection = glint * glint * (.17 + beam) * exp2(-depth * .23);
        float near = exp2(-depth * .06);
        float beads = bubbles(vec2(pool.x / 24., (pool.y + t * 5.2) / 30.), t)
                    * smoothstep(0., 2., depth);
        float shimmer = .24 * near + .28 * beam + .86 * reflection;
        vec3 color = mix(deep, reef, min(1., shimmer));
        color = mix(color, reef + vec3(.58), clamp(crest + reflection + beads, 0., 1.));
        float opacity = .21 + .10 * near + .21 * reflection + .43 * crest + .28 * beads;
        #ifdef RESERVOIR
          float cut = depth * (.28 + .09 * sin(depth * .18) + .05 * sin(depth * .41));
          float side = min(bank.x, bank.y) - cut;
          float away = smoothstep(0., 1. + depth * .24, side) * smoothstep(0., 18., bank.z);
          color *= .84 + .16 * away;
          opacity = (.77 + .13 * near + .15 * crest + .2 * reflection) * away;
        #endif
        gl_FragColor = vec4(color, min(1., opacity) * smoothstep(-soft, soft, d));
        #include <colorspace_fragment>
      }
    `,
  })

  const pools = solid ? level.water.flatMap(rect => stretches(rect, field)) : level.water
  for (const { x, y, width, height } of pools) {
    if (width <= 0 || height <= 0) continue
    // Extend the top only, allowing the crest to oscillate around y.
    const geometry = new PlaneGeometry(width, height + 2)
    geometry.translate(x + width / 2, -y - height / 2 + 1, solid ? 25 : 10)
    const uv = geometry.getAttribute('uv')
    const banks = []
    for (let i = 0; i < uv.count; ++i) {
      const across = uv.getX(i) * width
      const depth = uv.getY(i) ? -2 : height
      banks.push(across, width - across, height - depth)
      uv.setY(i, depth)
    }
    geometry.setAttribute('edges', new Float32BufferAttribute(banks, 3))
    group.add(new Mesh(geometry, material))
  }
  return group
}
