import * as T from 'three'
import { limpetPose } from '../limpet'
import { HEIGHT, WIDTH, type Enemy, type EnemyKind, type GameState, type Shot } from '../types'

// A few small articulated pieces per creature. Bake plating, bolts, blades and
// illuminated trim into the piece, so they don't each cost a separate draw.
const ink = 0x101831, steel = 0x586483, silver = 0xbad5ee, blue = 0x496dff
const leaf = 0x49b342, lime = 0xbcf642, fire = 0xff532a, lamp = 0xffdc79
const PI = Math.PI, TAU = PI*2
const shellSteps=24

class Part {
  private xyz:number[] = []
  private normal:number[] = []
  private tint:number[] = []
  private emission:number[] = []
  private triangles:number[] = []

  private add(g:T.BufferGeometry, color:number, x:number, y:number, z:number, angle=0, light=0.08) {
    if (angle) g.rotateZ(angle)
    const p = g.getAttribute('position'), n = g.getAttribute('normal')
    const c = new T.Color(color), offset = this.xyz.length/3
    for (let i=0; i<p.count; i++) {
      this.xyz.push(p.getX(i)+x, p.getY(i)+y, p.getZ(i)+z)
      this.normal.push(n.getX(i), n.getY(i), n.getZ(i))
      this.tint.push(c.r, c.g, c.b)
      this.emission.push(light)
    }
    if (g.index) for (let i=0; i<g.index.count; i++) this.triangles.push(g.index.getX(i)+offset)
    else for (let i=0; i<p.count; i++) this.triangles.push(i+offset)
    g.dispose()
  }
  oval(c:number,x:number,y:number,z:number,w:number,h:number,d:number,angle=0,light?:number) {
    this.add(new T.SphereGeometry(1,16,10).scale(w,h,d),c,x,y,z,angle,light)
  }
  ring(c:number,x:number,y:number,z:number,r:number,w:number,light?:number) {
    this.add(new T.TorusGeometry(r,w,6,20),c,x,y,z,0,light)
  }
  box(c:number,x:number,y:number,z:number,w:number,h:number,d:number,angle=0,light?:number) {
    this.add(new T.BoxGeometry(w,h,d),c,x,y,z,angle,light)
  }
  cone(c:number,x:number,y:number,z:number,tip:number,base:number,h:number,angle=0,light?:number) {
    this.add(new T.CylinderGeometry(tip,base,h,10),c,x,y,z,angle,light)
  }
  // Build both shutters in paired strips from the socket to the center seam.
  // As the valves roll back under the rim, uncover the bore one strip at a
  // time. The arc and specular highlights keep their radius throughout.
  limpetShell() {
    const step=(PI/2-.045)/shellSteps
    const bands=[
      [0,.67,0x2139ce,.26],[.67,.74,0x4668ff,.32],
      [.74,.98,0xabbfff,.38],[.98,1.06,0xe0efff,.46],
      [1.06,1.38,0x294aff,.4],[1.38,PI/2,0x131d78,.28]
    ]
    for(let i=0;i<shellSteps;i++) for(const side of [-1,1]){
      const start=side===1 ? PI+step*i : -step*(i+1)
      for(const [from,to,color,light] of bands) {
        const g=new T.SphereGeometry(1,3,3,start,step,from,to-from)
        g.rotateX(PI/2).scale(9.1,8.6,6.8)
        this.add(g,color,side*.09,0,0,0,light)
      }
    }
  }
  stone(c:number,x:number,y:number,z:number,w:number,h:number,d:number,angle=0) {
    const rock = new T.IcosahedronGeometry(1,2), pos = rock.getAttribute('position')
    // Sample the direction, not the vertex index, to keep coincident edges shut.
    for (let i=0; i<pos.count; i++) {
      const a=pos.getX(i), b=pos.getY(i), f=pos.getZ(i)
      const r=0.91+0.09*Math.sin(a*17+b*9+f*3)+0.05*Math.cos(a*5-f*11)
      pos.setXYZ(i,a*r*w,b*r*h,f*r*d)
    }
    rock.computeVertexNormals()
    this.add(rock,c,x,y,z,angle)
  }
  lens(x:number,y:number,z:number,r:number,color:number) {
    this.ring(ink,x,y,z,r*0.95,r*0.34)
    this.oval(color,x,y,z,r,r,r*0.7,0,0.8)
    this.oval(0xfffadd,x-r*0.23,y+r*0.28,z+r*0.56,r*0.36,r*0.31,r*0.18,0,1)
  }
  build() {
    const g = new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(this.normal,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.tint,3))
    g.setAttribute('heat',new T.Float32BufferAttribute(this.emission,1))
    g.setIndex(this.triangles)
    return g
  }
}

// The same collision family can represent several very different silhouettes.
type Form = EnemyKind|'warpOrb'|'repeller'|'spinner'|'gunwheel'|'pincer'|'pump'|'barrier'|'cache'
function form(e:Enemy):Form|null {
  const v=e.variant??0
  if(v>=72 && v<=78 && v!==74) return null // spawn points
  if(v>=19 && v<=22) return 'pump'
  if(v===32) return 'repeller'
  if(v>=35 && v<=50) return 'spinner'
  if(v>=51 && v<=66) return 'gunwheel'
  if(v>=67 && v<=70) return 'pincer'
  if(v===95) return 'warpOrb'
  if(v===96) return 'barrier'
  if(v===104) return 'cache'
  return e.kind
}

function monster(kind:Form) {
  // Coordinates in local model space. Forward is +Y, toward the viewer is +Z.
  const body = new Part(), joint = new Part(), extra = new Part()
  const pieces = [body]
  switch(kind) {
    case 'turret': {
      // Recess the mounting struts so they only show in gaps above the rock.
      body.cone(ink,0,-8,-30,5.9,7.1,16)
      for(const side of [-1,1]) {
        body.box(steel,side*4,-8,-24,2.2,15,2,side*-.08)
        body.box(silver,side*4,-8,-22.9,.52,14,.44,side*-.08)
      }
      for(let i=0;i<6;i++) body.box(steel,0,-3-2*i,-22,5,1,1)
      body.cone(ink,0,-1.45,0,9.3,7.6,3.1)
      body.cone(0x3b54bc,0,-1.8,0,8.8,8.4,1.05)
      body.box(ink,0,-.48,6.6,16.5,1.4,1)
      for(const side of [-1,1]){
        body.oval(ink,side*6.9,-.6,5.2,1.82,1.82,1.8)
        body.oval(silver,side*6.9,-.6,6.86,1.12,1.12,.64)
        body.oval(0x242f80,side*6.9,-.6,7.44,.54,.54,.24)
      }
      joint.limpetShell()
      // A coral tube telescopes out between the shutters. Its muzzle
      // lights up only at full extension, when the gun can be hit.
      extra.cone(ink,0,1,0,2.68,3.7,2.6)
      extra.cone(0xa00c24,0,4.1,0,1.8,2.65,6.7,0,.35)
      extra.cone(0xff3826,0,5.3,.4,1.82,2.13,5.6,0,.75)
      extra.box(0xff9677,-.7,5.35,2.35,.71,4.74,.25,0,.93)
      extra.cone(0xff6548,0,8.12,0,2.12,2.3,1.35,0,.74)
      extra.cone(0xffedbc,0,8.99,0,1.46,1.66,.54,0,1)
      pieces.push(joint,extra)
      break
    }
    case 'laser': {
      body.oval(fire,0,0,0,7.8,6.2,5.5)
      body.box(ink,0,-1.7,1,16,3.6,7)
      body.box(steel,0,-2,4.6,14,2,0.6)
      for (const d of [-1,1]) {
        body.oval(silver,d*5.8,1,1,1.2,4,3,-d*0.5)
        body.box(lamp,d*5,-1.8,5,2,0.6,0.3,0,0.78)
      }
      for (const x of [-3.2,3.2]) {
        joint.cone(ink,x,5,3.5,1.2,2.1,7)
        joint.cone(0xff1e54,x,8,3.5,1,1.45,4,0,0.24)
        joint.cone(silver,x,6.3,3.5,1.6,1.6,0.85)
        joint.box(0xff8b83,x,9.8,4.1,1.7,0.9,0.9,0,0.9)
      }
      body.lens(0,0,5.6,2.15,0xff1635)
      pieces.push(joint)
      break
    }
    case 'saucer':
      body.oval(ink,0,0,0,9.3,3.4,6.6)
      body.oval(leaf,0,1.6,0,7.9,4.1,5.8)
      body.oval(0x344bb4,0,3,1,4.6,3.3,4.5)
      body.oval(0xd4faff,-1.2,4.6,4.5,1.8,0.6,0.35,0.22,0.7)
      body.oval(lime,0,-1.5,0,8.8,2.7,6.6)
      body.oval(ink,0,-1,0,9.1,1.6,7.2)
      for(let i=-2;i<=2;i++) body.oval(lamp,i*3.5,-1,7.1-i*i*0.53,0.83,0.55,0.65,0,1)
      body.cone(blue,0,-4.3,0,4.5,2,2.2)
      body.oval(0x54eeff,0,-5.2,0,2.1,0.72,1,0,0.9)
      break
    case 'snapper':
      body.oval(ink,0,0,0,5.8,4.6,4.5)
      body.lens(0,0,4.6,1.7,fire)
      for (const d of [-1,1]) {
        const jaw=d===1?joint:extra
        jaw.oval(leaf,0,2.7*d,0,7.7,3.25,5.1)
        jaw.oval(lime,0,2.35*d,1,7.1,2,4.75)
        for (const i of [-1,1]) {
          jaw.oval(0x388220,i*5,3.15*d,4,0.66,1.36,0.65,-i*d*0.62)
          jaw.cone(silver,i*5.45,0,2.7,0,1.4,3.7,d>0?PI:0)
        }
        pieces.push(jaw)
      }
      break
    case 'cache': case 'drone':
      body.oval(0x205646,0,0,0,5.1,5.65,4.5)
      body.oval(kind==='cache'?blue:leaf,0,1.6,1.5,5,3.9,4.1)
      body.oval(kind==='cache'?silver:lime,0,2,3.5,3.3,2.9,2.5)
      for (const d of [-1,1]) {
        body.lens(d*1.95,-0.3,5,1.25,fire)
        body.cone(lime,d*2.6,4.7,0,0,1.2,4,-d*0.47)
        joint.oval(leaf,d*5.7,-1.5,0,1.55,3.3,1.5,d*0.45)
        joint.cone(lime,d*5.9,-5.2,0,1.3,0,4.65,d*0.64)
        joint.cone(silver,d*1.45,-4.95,3,0.85,0,2.8,d*0.3)
      }
      pieces.push(joint)
      break
    case 'spinner': case 'gunwheel': {
      const armed=kind==='gunwheel', count=armed?3:4
      body.oval(ink,0,0,0,4,4,3.5)
      body.lens(0,0,3.6,2.5,lime)
      for(let j=0;j<count;j++) {
        const a=TAU*j/count, x=-Math.sin(a), y=Math.cos(a)
        joint.oval(armed?leaf:blue,5.8*x,5.8*y,0,2.3,4,2.2,a+0.56)
        joint.oval(armed?lime:silver,6.1*x,6.1*y,1,1.32,3.16,1.46,a+0.73)
      }
      if(armed) {
        body.cone(steel,0,6,1,0.7,1.5,6)
        body.cone(fire,0,8.75,1,0.9,0.9,1,0,0.7)
      }
      pieces.push(joint)
      break
    }
    case 'pincer':
      body.box(ink,0,-2,0,13,8,7)
      body.cone(leaf,0,-4,0,6.8,9,4.8)
      body.lens(0,-3,3.6,2.7,fire)
      for(const d of [-1,1]) {
        body.box(lime,6.5*d,-3,3.9,3,7,1)
        for(let i=0;i<3;i++) body.box(ink,6.5*d,-5+i*2,4.4,2.2,0.7,0.42)
        const arm=d===1?joint:extra
        arm.oval(blue,4*d,5,0,2.5,5,3,-0.63*d)
        arm.cone(silver,7*d,9,0,0.2,2.3,5,-0.34*d)
        pieces.push(arm)
      }
      break
    case 'pump':
      body.box(ink,0,0,0,15,9,8)
      body.cone(0xb950ed,0,1,0,8.5,5,6.5)
      body.lens(0,0,5,2.7,lamp)
      for(const d of [-1,1]) {
        body.box(steel,8*d,0,0,4,5,5)
        body.box(fire,10*d,0,0,1.4,4,4,0,0.7)
        joint.box(steel,1.8*d,-0.5,-1,1.65,1,2)
        joint.box(0xa6ff72,1.8*d,-0.5,0.07,0.44,1,0.31,0,0.6)
      }
      extra.box(ink,0,0,0,15,5,7)
      extra.cone(0x954cb3,0,0,1,6,9,4)
      extra.box(silver,0,-2.2,4.4,16,1.2,1.1)
      pieces.push(joint,extra)
      break
    case 'barrier':
      body.oval(blue,0,0,0,9,9,7)
      body.lens(0,0,6,5,0x67c4ff)
      for(const d of [-1,1]) {
        body.box(ink,11*d,0,0,7,6,7)
        body.box(lime,13*d,0,0,3,11,6)
        body.box(steel,0,9*d,0,13,5,8)
        body.cone(silver,0,13*d,0,5.7,9.6,5,d<0?PI:0)
      }
      for(let j=-3;j<=3;j++) joint.box(0x74bbff,0,j*2,6.5,12,0.7,0.7,0,0.7)
      pieces.push(joint)
      break
    case 'piston':
      body.box(ink,0,-2,0,15,15,8)
      for(const d of [-1,1]) {
        body.box(blue,d*7.6,-3,0,3.9,13,10)
        body.box(silver,d*7.6,1,5,1.9,2,0.7)
        body.box(fire,d*5.4,-4.5,5,1,7,0.6,0,0.75)
      }
      joint.cone(silver,0,0,0,4.2,4.2,14)
      for(let i=0;i<4;i++) joint.cone(steel,0,0.5+i*1.5,0,5,5,0.8)
      joint.cone(fire,0,8,0,6.9,11,3.5)
      joint.cone(lamp,0,10,0,6.9,7,0.65,0,0.7)
      pieces.push(joint)
      break
    case 'repeller': case 'gravity':
    case 'generator': {
      const magnet = kind!=='generator', color=kind==='repeller'?0xff542b:magnet?0x5ba5ff:lime
      body.ring(ink,0,0,0,8,3)
      body.ring(kind==='repeller'?0xa02122:magnet?blue:leaf,0,0,2,8,1.8)
      body.ring(color,0,0,3,6.45,0.5,0.8)
      body.oval(ink,0,0,0,5,5,4)
      body.lens(0,0,3.5,3.8,color)
      for(let i=0;i<4;i++) {
        const a=i*PI/2, x=-Math.sin(a), y=Math.cos(a)
        joint.box(ink,x*10,y*10,1,7.5,6,6,a)
        joint.box(steel,x*10.6,y*10.6,3,6,4.6,4,a)
        joint.box(color,x*10.5,y*10.5,5,4.7,1.6,0.8,a,0.85)
        joint.cone(silver,x*6,y*6,4,2.5,0.15,4,kind==='repeller'?a+PI:a)
      }
      pieces.push(joint)
      break
    }
    case 'guardian':
      body.oval(ink,0,0,0,11,14,7)
      body.oval(0x832632,0,2,2,10,12,7)
      body.oval(fire,0,5,4,7,8,6)
      body.oval(ink,0,3,8.4,7.3,3.2,2.4)
      body.lens(0,3,10.4,2.6,lamp)
      for(const d of [-1,1]) {
        body.cone(silver,d*6,11,3,0.2,3.3,10,-d*0.43)
        body.box(steel,d*11.4,0,0,6,10,8,-d*0.55)
        body.cone(0xc23538,d*14,2,0,2.8,4.8,14,-d*0.25)
        body.lens(d*14.5,1,3.35,2,fire)
        joint.oval(fire,d*10,-7,2,4.3,6,4,d*0.84)
        joint.cone(silver,d*10,-12.8,0,3.5,0,11,d*0.84)
      }
      pieces.push(joint)
      break
    case 'warpOrb':
      body.oval(0x32cc55,0,0,0,5.7,5.7,5.7,0,0.5)
      body.ring(0xa6ff74,0,0,0,5.9,0.52,0.9)
      body.oval(0xefffcc,-1.4,1.8,4.85,1.72,1.32,1.21,0.74,0.9)
      break
    case 'mine':
      for(let i=0;i<8;i++) {
        const a=i*PI/4
        body.cone(silver,-5.4*Math.sin(a),5.4*Math.cos(a),0,0,1.5,4,a)
      }
      body.oval(ink,0,0,0,5,5,4)
      body.ring(fire,0,0,2,4,0.85,0.4)
      body.lens(0,0,4,2.5,0xff3131)
      break
    case 'asteroid':
      body.stone(0x526cb2,0,0,0,10.5,10,9)
      body.stone(0x829ad5,-3,-2,5,4.7,4.5,3.6,0.42)
      body.stone(0x364683,4,4,3,4.9,4,4)
      body.ring(0x334882,-1.7,3,7.3,2.5,0.47)
      break
    case 'boss':
      // The sockets grow out of the left edge of the rock mass. Only the
      // exposed iris (the origin of this model) can actually take damage.
      for (const d of [-1,1]) {
        body.stone(0x4b343b,14,d*3.6,-3,12,6.2,5,d*0.14)
        body.stone(0x49343f,23,d*5,-4,9,4.6,4,d*0.21)
        body.oval(0x451b42,14,d*2.7,0,11,2.7,3,d*0.13)
        body.oval(0x9a3964,13,d*3.7,2,8.25,0.76,1,d*0.17,0.17)
        body.oval(0x672548,18,d*6.5,0,8,1.7,2,d*0.32)
      }
      body.oval(0x321633,14,0,-2,12,5,4)
      body.oval(0x943259,14,0,2,9,1.22,0.92)
      for(let j=0;j<4;j++) body.oval(0x573056,9+3*j,0,2,1.15,5.7-j,1.8)
      for(let i=0;i<10;i++) {
        const a=i*TAU/10, r=8+(i%3)*0.42
        body.stone(i%2?0x552657:0x49386b,-Math.sin(a)*r,Math.cos(a)*r,1,4,3.6,4,a)
      }
      body.oval(0x23112d,0,0,0,10,9,5)
      body.ring(0x882452,0,0,4,8,1.1)
      joint.oval(0xb04cf3,0,0,4,8.6,7.9,5.2,0,0.34)
      joint.oval(0xff96ee,0.5,0.65,6,6.4,5.1,3.7,0,0.4)
      extra.ring(0xff4ba9,0,0,9,3.7,0.9,0.75)
      extra.oval(0x1c0a39,0,0,9,3.7,4.2,2)
      extra.oval(0xff2648,0,0,10.8,1.13,3,0.7,0,0.76)
      extra.oval(0xffffff,-1.4,1.9,11.1,1.1,0.9,0.6,0,1)
      pieces.push(joint,extra)
      break
  }
  return pieces.map(part=>part.build())
}

const shotColor: Record<Shot['kind'],number> = {
  bullet:0xff9722, enemy:0x508bff, laser:0xff1744, homing:0xfe6439, timed:0xffbc15,
  multi:0x7ce9f9, anti:0xea4cff, star:0xfce958, smart:0x65ffa5, shard:0xffbf5c,
  prize:0xffce3b, reload:0x72ffab
}
function projectile(kind:Shot['kind']) {
  const p=new Part(), c=shotColor[kind]
  switch(kind) {
    case 'prize': case 'reload':
      p.oval(ink,0,0,0,0.9,0.9,0.52)
      p.ring(c,0,0,0,0.85,0.16,0.85)
      if(kind==='reload') {
        for(let i=-1;i<=1;i++) p.box(c,i*0.33,0,0.55,0.21,0.84,0.15,0,0.83)
      } else {
        p.box(c,0,0,0.49,0.72,0.72,0.32,PI/4,0.84)
        p.oval(0xfffcef,-0.11,0.12,0.72,0.16,0.16,0.12,0,1)
      }
      break
    case 'homing': case 'multi':
      p.cone(silver,0,0,0,0.37,0.49,1.9)
      p.cone(c,0,1.08,0,0.05,0.44,0.77,0,0.45)
      for(const d of [-1,1]) p.box(c,d*0.5,-0.59,0,0.33,0.8,0.45,d*0.44,0.42)
      p.oval(lamp,0,-1.1,0,0.28,0.38,0.28,0,1)
      break
    case 'timed': case 'anti': case 'smart':
      p.oval(ink,0,0,0,0.91,0.91,0.8)
      p.ring(c,0,0,0.32,0.81,0.14,0.74)
      p.lens(0,0,0.81,0.46,c)
      for(let i=0;i<4;i++) p.box(silver,0.87*Math.cos(i*PI/2),0.87*Math.sin(i*PI/2),0.2,0.34,0.34,0.5)
      break
    case 'star':
      for(let i=0;i<6;i++) p.cone(c,-0.55*Math.sin(i*PI/3),0.55*Math.cos(i*PI/3),0,0,0.33,1.1,i*PI/3,0.8)
      p.oval(0xfffee2,0,0,0,0.55,0.55,0.6,0,0.94)
      break
    default: {
      const length=kind==='laser'?3.9:1.05
      p.oval(c,0,0,0,1,length,0.86,0,0.86)
      p.oval(kind==='enemy'?0xc6f5ff:0xfff4bd,0,length*0.16,0.66,0.65,length*0.73,0.55,0,1)
    }
  }
  return [p.build()]
}

const nominal:Record<Form,number> = {
  turret:8,laser:10,drone:7,saucer:8,snapper:8,mine:6,piston:11,
  generator:12,gravity:13,guardian:17,boss:10,asteroid:10,
  warpOrb:6,repeller:13,spinner:9,gunwheel:9,pincer:10,pump:10,barrier:15,cache:7
}
type Model = T.Mesh<T.BufferGeometry,T.Material>
function pose(m:Model,e:Enemy,kind:Form,time:number) {
  const t=time+e.id*0.493, a=e.angle
  m.scale.setScalar(e.radius/nominal[kind])
  const [sub,other]=m.children
  switch(kind) {
    case 'turret': {
      m.rotation.z=-a
      const {open,vulnerable}=limpetPose(e)
      const shell=(sub as Model).geometry
      const strips=shellSteps-Math.round(open*(shellSteps-4))
      shell.setDrawRange(0,shell.index!.count/shellSteps*strips)
      other.visible=open>.2
      other.scale.y=vulnerable ? 1 : Math.max(.01,open*.78)
      break
    }
    case 'laser':
      m.rotation.z=-a
      break
    case 'piston':
      m.rotation.z=e.variant===29?PI:-a
      if(e.variant===28||e.variant===29) m.scale.y*=0.58
      sub.position.y=Math.sin(t*6)*1.3
      break
    case 'pump':
      // Only the head translates. Leave the foot at the original mount and
      // telescope the two rods across the gap.
      sub.scale.y=Math.max(0.01,(e.home.y-e.y)/m.scale.y)
      other.position.y=-sub.scale.y
      break
    case 'pincer': {
      const split=e.timer<254?0.56:2.35+Math.sin(8*t)
      m.rotation.z=e.timer<254?((e.variant??67)-67)*PI*0.5:-a
      sub.position.x=split
      other.position.x=-split
      break
    }
    case 'barrier': sub.position.y=Math.sin(6*t)*1.7; break
    case 'spinner': case 'gunwheel':
      m.rotation.z=-a
      sub.rotation.z=t*(kind==='spinner'?3.4:-3.4)
      break
    case 'cache': case 'drone': case 'guardian':
      m.rotation.z=Math.sin(t*3)*0.14
      sub.scale.x=1+Math.cos(6*t)*0.14
      sub.position.y=Math.sin(6*t)*0.5
      break
    case 'snapper':
      sub.position.y=e.variant===94?(e.cooldown<=32?2.3:-1.2):1.3+1.15*Math.sin(7*t)
      other.position.y=-sub.position.y
      m.rotation.z=Math.sin(t*2.1)*0.2
      break
    case 'gravity': case 'generator': case 'repeller':
      sub.rotation.z=kind==='gravity'?t*1.7:kind==='repeller'?-t*1.7:PI*0.25
      break
    case 'boss': {
      const open=Math.max(0.01,Math.min(1,e.variant??1))
      sub.scale.y=other.scale.y=open
      other.position.set(1.5*Math.sin(a),open*1.5*Math.cos(a),0)
      break
    }
    case 'asteroid': m.rotation.set(0.61*t,0.43*t,t*0.67); break
    case 'saucer': m.rotation.z=Math.sin(2.4*t)*0.18; break
    case 'mine': m.rotation.z=t*0.66; break
  }
}

type Pool = { models:Model[]; geo:T.BufferGeometry[]; used:number }
type Glow = (x:number,y:number,size:number,color:number,power:number)=>void

/** Models are pooled by kind and culled only for drawing. */
export class Enemies {
  private pools = new Map<string,Pool>()
  private metal = new T.MeshPhongMaterial({vertexColors:true,shininess:32,specular:0x56677b})
  private flash = new T.MeshBasicMaterial({color:0xffebcb})

  constructor(private group:T.Group) {
    // Per-vertex emissive strength shares a material with ordinary lit metal.
    this.metal.onBeforeCompile=shader=>{
      shader.vertexShader='attribute float heat; varying float vHeat;\n'+shader.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\nvHeat = heat;')
      shader.fragmentShader='varying float vHeat;\n'+shader.fragmentShader
        .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vHeat;')
    }
  }

  private get(kind:Form|Shot['kind'],shot:boolean,flashing=false) {
    const key=(shot?'shot-':'')+kind
    let pool=this.pools.get(key)
    if(!pool) {
      const geo=shot?projectile(kind as Shot['kind']):monster(kind as Form)
      pool={models:[],geo,used:0}
      this.pools.set(key,pool)
    }
    let m=pool.models[pool.used++]
    if(!m) {
      m=new T.Mesh(pool.geo[0],this.metal)
      for(let i=1;i<pool.geo.length;i++) {
        // Shutters on adjacent mounts can be at different points in a cycle.
        const part=kind==='turret' && i===1 ? pool.geo[i].clone() : pool.geo[i]
        m.add(new T.Mesh(part,this.metal))
      }
      m.name=key
      this.group.add(m)
      pool.models.push(m)
    }
    m.visible=true
    m.material=flashing?this.flash:this.metal
    for(const sub of m.children) (sub as Model).material=m.material
    return m
  }

  update(s:GameState,time:number,wrap:(x:number)=>number,glow:Glow) {
    for(const pool of this.pools.values()) pool.used=0
    const near=(x:number,y:number)=>Math.abs(x-s.camera.x)<WIDTH/2+42 && Math.abs(y-s.camera.y)<HEIGHT/2+42
    for(const e of s.enemies) {
      const x=wrap(e.x)
      if(e.dead || !near(x,e.y)) continue
      const kind=form(e)
      if(!kind) continue
      const m=this.get(kind,false,e.flash>0)
      // The foot of a wall mount can sit inside the collision polygon. Keep
      // its casing in front of the sculpted surface, including boss sockets.
      const wall=e.kind==='turret'||e.kind==='laser'||e.kind==='boss'||e.kind==='piston'||
        e.kind==='generator'||e.kind==='gravity'||kind==='warpOrb'||e.variant===94
      m.position.set(x,-e.y,wall?-4:1)
      pose(m,e,kind,time)
      if(e.kind==='gravity' || e.kind==='mine') {
        glow(x,e.y,e.radius*1.65,kind==='warpOrb'?0x68ff25:kind==='gravity'?0x508bff:0xff210c,0.3+0.2*Math.sin(7*time))
      }
      if(kind==='turret' && limpetPose(e).vulnerable) {
        const reach=e.radius*1.12
        glow(x+reach*Math.sin(e.angle),e.y-reach*Math.cos(e.angle),7,0xff3511,.63+.37*Math.max(0,1-e.cooldown/12))
      }
    }
    for(const shot of s.shots) {
      const x=wrap(shot.x)
      if(!near(x,shot.y)) continue
      if(shot.kind==='shard' && shot.owner==='enemy') {
        const rock=this.get('asteroid',false)
        rock.position.set(x,-shot.y,13)
        rock.scale.setScalar(shot.radius/nominal.asteroid)
        rock.rotation.set(time,time*1.4,time*3)
        glow(x,shot.y,shot.radius*2,0x528aff,0.42)
        continue
      }
      // Rounds remain live across rock in regular flight. Never pop them out
      // of existence at the edges of the original 4:3 field of view.
      const m=this.get(shot.kind,true)
      m.position.set(x,-shot.y,13)
      m.scale.setScalar(shot.radius)
      if(shot.kind==='reload'||shot.kind==='prize') m.rotation.y=0.65*Math.sin(time*5)
      else m.rotation.z=shot.kind==='star'?time*9:-(shot.angle??Math.atan2(shot.vx,-shot.vy))
      glow(x,shot.y,Math.max(5,shot.radius*3.6),shotColor[shot.kind],0.51)
    }
    for(const pool of this.pools.values()) {
      for(let i=pool.used;i<pool.models.length;i++) pool.models[i].visible=false
    }
  }

  dispose() {
    for(const pool of this.pools.values()) {
      for(const g of pool.geo) g.dispose()
      for(const m of pool.models) {
        if(m.name==='turret') (m.children[0] as Model).geometry.dispose()
        m.removeFromParent()
      }
    }
    this.pools.clear()
    this.metal.dispose()
    this.flash.dispose()
  }
}
