import * as T from 'three'

type Finish = number | string
type XYZ = [number, number, number]

/** A rigid assembly needs only one draw for enamel/metal and one for lights.
 * Numeric colors are lit. CSS hexadecimal strings mark self-lit lenses. */
class Surface {
  positions: number[] = []
  normals: number[] = []
  colors: number[] = []
  indices: number[] = []

  append(source: T.BufferGeometry, color: T.Color) {
    const p = source.getAttribute('position')
    if (!source.hasAttribute('normal')) source.computeVertexNormals()
    const n = source.getAttribute('normal')
    const start = this.positions.length / 3
    for (let i = 0; i < p.count; i++) {
      this.positions.push(p.getX(i), p.getY(i), p.getZ(i))
      this.normals.push(n.getX(i), n.getY(i), n.getZ(i))
      this.colors.push(color.r, color.g, color.b)
    }
    const index = source.index
    if (index) for (let i = 0; i < index.count; i++) this.indices.push(start + index.getX(i))
    else for (let i = 0; i < p.count; i++) this.indices.push(start + i)
  }

  geometry() {
    const g = new T.BufferGeometry()
    g.setIndex(this.indices)
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    return g
  }
}

function enamel() {
  const m = new T.MeshPhongMaterial({vertexColors:true, specular:0x778ba6, shininess:42})
  // A reflected blue horizon keeps the edge of dark machinery readable in a cave.
  m.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
    float edge = pow(1.0 - clamp(normal.z, 0.0, 1.0), 3.4);
    outgoingLight += edge * vec3(.09, .29, .44) * (.65 + .35 * normal.y);
    outgoingLight += diffuseColor.rgb * .09;
    #include <opaque_fragment>`)
  }
  return m
}

export class Parts {
  private body = new Surface()
  private lights = new Surface()

  add(color: Finish, geometry: T.BufferGeometry, x=0,y=0,z=0, rx=0,ry=0,rz=0) {
    if (rx) geometry.rotateX(rx)
    if (ry) geometry.rotateY(ry)
    if (rz) geometry.rotateZ(rz)
    if (x || y || z) geometry.translate(x,y,z)
    const layer = typeof color === 'string' ? this.lights : this.body
    layer.append(geometry, new T.Color(color))
  }
  box(color:Finish, x:number,y:number,z:number, width:number,height:number,depth:number, rz=0) {
    this.add(color,new T.BoxGeometry(width,height,depth),x,y,z,0,0,rz)
  }
  ball(color:Finish, x:number,y:number,z:number, rx:number,ry:number,rz:number) {
    this.add(color,new T.SphereGeometry(1,20,12).scale(rx,ry,rz),x,y,z)
  }
  cyl(color:Finish, x:number,y:number,z:number, top:number,bottom:number,height:number, segments=20, rz=0, rx=0) {
    this.add(color,new T.CylinderGeometry(top,bottom,height,segments),x,y,z,rx,0,rz)
  }
  ring(color:Finish, x:number,y:number,z:number, radius:number,tube:number, rx=0,ry=0) {
    this.add(color,new T.TorusGeometry(radius,tube,6,32),x,y,z,rx,ry)
  }
  rod(color:Finish, from:XYZ,to:XYZ,radius:number,segments=8) {
    const a = new T.Vector3(...from), b = new T.Vector3(...to), dir = b.clone().sub(a)
    if (!dir.lengthSq()) return
    const geom = new T.CylinderGeometry(radius,radius,dir.length(),segments)
    geom.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0), dir.normalize()))
    this.add(color,geom,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2)
  }
  plate(color:Finish, path:[number,number][], center:number,depth:number,bevel=.08) {
    const shape = new T.Shape(path.map(([x,y])=>new T.Vector2(x,y)))
    const trim = Math.min(bevel, depth * .45)
    const geometry = new T.ExtrudeGeometry(shape,{depth:depth-2*trim, bevelEnabled:trim>0,
      bevelThickness:trim, bevelSize:trim, bevelSegments:1, steps:1})
    this.add(color, geometry, 0,0,center-depth*.5+trim)
  }
  build() {
    const group = new T.Group()
    if (this.body.indices.length) group.add(new T.Mesh(this.body.geometry(),enamel()))
    if (this.lights.indices.length) group.add(new T.Mesh(this.lights.geometry(),
      new T.MeshBasicMaterial({vertexColors:true, toneMapped:false})))
    return group
  }
}
