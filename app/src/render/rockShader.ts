import * as T from 'three'
import { WIDTH, type Level } from '../types'

/** A tileable mineral grain. The RGBA channels carry coarse planar shading,
 * fracture lines, reflected glints and fine pitting respectively. */
export function grain() {
  const size = 256
  const map = new Uint8Array(size * size * 4)
  let seed = 0x4821c3
  const rnd = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296
  const jitter = Array.from({ length: 256 }, () => [.13 + rnd() * .74, .13 + rnd() * .74, rnd()])
  for (let y = 0; y < size; ++y) for (let x = 0; x < size; ++x) {
    const u = x / 16, v = y / 16
    let gap = 10, dist = 10, tone = 0, offset = 0
    for (let j = (v | 0) - 1; j <= (v | 0) + 1; ++j) for (let i = (u | 0) - 1; i <= (u | 0) + 1; ++i) {
      const p = jitter[(j & 15) * 16 + (i & 15)]
      const dx = u - i - p[0], dy = v - j - p[1]
      const d = dx * dx + dy * dy
      if (d < dist) {
        gap = dist
        dist = d
        tone = p[2]
        offset = dy
      } else if (d < gap) gap = d
    }
    const k = (y * size + x) * 4
    map[k] = tone * 255
    map[k + 1] = 255 * Math.min(1, (gap - dist) * 6)
    map[k + 2] = Math.max(0, 255 * Math.min(1, offset * 2.7) * (1 - Math.abs(.15 - (gap - dist)) * 6))
    map[k + 3] = rnd() * 255
  }
  const tex = new T.DataTexture(map, size, size)
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.needsUpdate = true
  return tex
}

export function rockMaterial(level: Level, relief: boolean, map: T.Texture, mask: T.Texture,
  furnace: T.Vector3, shade: number, rim: number) {
  return new T.ShaderMaterial({
    defines: relief ? {
      STONE: 1,
      ...(level.id >= 28 ? { PANEL: 1 } : {}),
      ...(!level.wrap && level.width < WIDTH ? { SIDEWALLS: 1 } : {}),
    } : {},
    side: T.DoubleSide,
    uniforms: {
      furnace: { value: furnace },
      up: { value: level.gravity < 0 ? -1 : 1 },
      grain: { value: map },
      field: { value: mask },
      bounds: { value: new T.Vector2(level.width, level.height) },
      shadowTint: { value: new T.Color(shade) },
      rimTint: { value: new T.Color(rim) },
    },
    vertexShader: `
      attribute vec4 tint;
      varying vec4 pigment;
      varying vec3 face;
      varying vec2 samplePoint;
      varying vec2 world;
      void main() {
        vec4 p = modelMatrix * vec4(position,1.);
        samplePoint = vec2(position.x, -position.y);
        world = p.xy;
        face = normal;
        pigment = tint;
        gl_Position = projectionMatrix * viewMatrix * p;
      }
    `,
    fragmentShader: `
      varying vec4 pigment;
      varying vec3 face;
      varying vec2 samplePoint;
      varying vec2 world;
      uniform vec3 furnace, shadowTint, rimTint;
      uniform float up;
      uniform vec2 bounds;
      uniform sampler2D grain, field;
      void main() {
        vec3 n = gl_FrontFacing ? face : -face;
        n.y *= up;
        float top = max(dot(n, vec3(.42,.85,.32)),0.);
        float glint = max(dot(n, vec3(.25,.68,.68)),0.);
        vec3 base = pigment.rgb;
        vec3 c = base * (.35 + 1.6 * top) + vec3(1.,.89,.56) * pow(glint,14.) * .1;
        #ifdef STONE
          vec2 uv = samplePoint / bounds;
          #ifdef SIDEWALLS
          uv.x = clamp(uv.x, 0., 1.);
          #endif
          if (min(uv.x,uv.y) < 0. || max(uv.x,uv.y) > 1.) discard;
          float dist = (texture2D(field, uv).r - .5) * 40.;
          #ifdef SIDEWALLS
          dist += max(0.,max(-samplePoint.x,samplePoint.x - bounds.x));
          #endif
          if (dist < -.015) discard;

          #ifdef PANEL
          c += rimTint * (.45 * (1. - smoothstep(.6,1.4,dist)) + .12 * (1. - smoothstep(.1,5.,dist)));
          #else
          vec2 plane = vec2(world.x - .46 * world.y, 1.48 * world.y);
          vec4 flakes = texture2D(grain,plane / 61.);
          vec4 veins = texture2D(grain,plane / 152. + (flakes.a - .5) * .0018);
          float surface = 1. - smoothstep(0.,19.,dist);
          float seam = 1. - smoothstep(.05,1.05 + flakes.a,dist);
          float fissure = (.44 + .56 * veins.g) * (.64 + .36 * flakes.g);
          float grainLight = .33 + .38 * veins.r + .29 * flakes.r + .41 * flakes.a;
          float soft = smoothstep(.1,.86,top);
          float roughSpec = pow(glint,13.) * (.10 + .40 * veins.b + .48 * flakes.b);
          c = base * (.11 + .16 * n.z + 1.62 * top * top);
          c = mix(shadowTint, c, .32 + .64 * surface);
          c *= (.55 + .86 * surface) * grainLight * fissure;
          c += (shadowTint + base * .10) * (.44 - .44 * n.y);
          c += (mix(rimTint, vec3(1.,.81,.54), soft) * roughSpec +
                rimTint * (.17 * veins.b + .12 * flakes.b) * (.1 + soft))
             * (.075 + surface);
          c += (rimTint * .18 + base * .66) * seam * (.7 + grainLight * top);
          #endif
        #endif
        float glow = max(0., 1. - length(world - furnace.xy) * .025);
        c += vec3(1.,.29,.055) * furnace.z * glow * glow * (.7 + base);
        gl_FragColor = vec4(mix(c, base, pigment.a), 1.);
        #include <colorspace_fragment>
      }
    `
  })
}
