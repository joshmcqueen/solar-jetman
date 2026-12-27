import * as T from 'three'

export type P = [number, number, number]
type Tint = number | T.Color

/** Local surface frames let flora and crystals share their terrain chunk's draw calls. */
export class RockBatch {
  private readonly vertices: number[] = []
  private readonly colors: number[] = []
  private readonly luminous: number[] = []
  private readonly radials: number[] = []
  private readonly halos: number[] = []
  private readonly rgb = new T.Color()
  private x = 0
  private y = 0
  private z = 0
  private c = 1
  private s = 0

  frame(x: number, y: number, z: number, angle = 0) {
    this.x = x
    this.y = y
    this.z = z
    this.c = Math.cos(angle)
    this.s = Math.sin(angle)
  }

  private add(v: number[], p: P) {
    v.push(this.x + p[0] * this.c - p[1] * this.s, this.y + p[0] * this.s + p[1] * this.c, this.z + p[2])
  }

  tri(a: P, b: P, c: P, color: Tint, shade = 1, emission = 0) {
    this.add(this.vertices, a)
    this.add(this.vertices, b)
    this.add(this.vertices, c)
    const { r, g, b: blue } = typeof color === 'number' ? this.rgb.setHex(color) : color
    for (let i = 0; i < 3; ++i) this.colors.push(r * shade, g * shade, blue * shade, emission)
  }

  glow(center: P, radius: number, color: Tint, power = .5) {
    const { r, g, b } = typeof color === 'number' ? this.rgb.setHex(color) : color
    for (const [u, v] of corners) {
      this.add(this.luminous, [center[0] + u * radius, center[1] + v * radius, center[2]])
      this.radials.push(u, v)
      this.halos.push(r * power, g * power, b * power)
    }
  }

  mesh(group: T.Group, material: T.Material, glowMaterial?: T.Material) {
    if (this.vertices.length) {
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(this.vertices, 3))
      geo.setAttribute('tint', new T.Float32BufferAttribute(this.colors, 4))
      geo.computeVertexNormals()
      group.add(new T.Mesh(geo, material))
    }
    if (this.luminous.length && glowMaterial) {
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(this.luminous, 3))
      geo.setAttribute('uv', new T.Float32BufferAttribute(this.radials, 2))
      geo.setAttribute('hue', new T.Float32BufferAttribute(this.halos, 3))
      const aura = new T.Mesh(geo, glowMaterial)
      aura.renderOrder = -1
      group.add(aura)
    }
  }
}

const corners = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]

export function lightMaterial() {
  return new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false,
    vertexShader: `
      attribute vec3 hue;
      varying vec3 light;
      varying vec2 spot;
      void main() {
        light = hue;
        spot = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec3 light;
      varying vec2 spot;
      void main() {
        float d = length(spot);
        gl_FragColor = vec4(light, pow(max(0., 1. - d), 2.8));
        #include <colorspace_fragment>
      }
    `
  })
}
