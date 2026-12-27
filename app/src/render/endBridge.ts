import * as T from 'three'
import { Parts } from './craftParts'
import { smooth } from './endAssembly'

const navy=0x0b1732, blue=0x165cce, joint=0x22355a, grey=0x91adc4, white=0xeaf7ff
const gold=0xffb51c, bronze=0xae5214, cream=0xffde74, dark=0x411f21, bright='#95f9ff'
const skin=0xffb47d, tan=0xd7764a, hair=0x38181b, chestnut=0x713929

function path(p:Parts,color:number,points:[number,number,number][],r:number){
  const spline=new T.CatmullRomCurve3(points.map(q=>new T.Vector3(...q)))
  p.add(color,new T.TubeGeometry(spline,12,r,6))
}

export function portrait(){
  const p=new Parts()
  p.ball(skin,0,1,0,10.9,12,9.7)
  p.ball(skin,.2,-4.7,.88,9.2,8.6,8.3)
  p.ball(skin,0,-10,3.2,5,3.75,4.6)
  for(const side of [-1,1]){
    p.ball(skin,side*10.2,-.6,.1,2.6,3.8,2.25)
    p.ball(tan,side*11,-.8,2,1.05,1.93,.42)
    p.ball(hair,side*9.4,4.3,1.7,1.95,5.1,4.9)
    p.ball(skin,side*4.8,-2.6,6.8,4.2,3.4,2.5)
    path(p,dark,[[side*1.95,.2,9.65],[side*4.3,1.96,9.22],[side*7.1,.86,7.48]],.34)
    path(p,hair,[[side*1.8,4.9,9.3],[side*4.6,6.15,7.8],[side*7.4,5.1,6.25]],.8)
    p.ball(tan,side*5.55,-2.82,9.1,1.5,.48,.16)
  }
  p.ball(skin,.08,-.45,9.7,1.7,3.29,1.7)
  p.ball(tan,.26,-2.5,10.9,2.34,1.12,1.95)
  p.ball(skin,.27,-1.95,11.15,2.22,1.43,2)
  p.plate(dark,[[-5.95,-4.1],[-2.5,-5],[2.3,-5],[5.9,-3.95],[4.65,-6.5],[2.8,-8],[.8,-8.82],[-1.2,-8.61],[-3.7,-7.4]],9.1,1.11,.26)
  p.plate(white,[[-5.33,-4.69],[-2.4,-5.47],[2.46,-5.47],[5.3,-4.6],[3.2,-6.73],[1.59,-7.09],[-.91,-7.12],[-3.05,-6.54]],9.8,.41,.17)
  p.ball(0xe66a62,-.25,-8.06,9.65,1.97,.46,.16)
  // Swept hair with a single curl over the brow.
  p.ball(hair,-1.7,8.7,-1.7,11,6.2,10.7)
  p.ball(hair,3.4,10,-.42,8.38,6.41,9.3)
  p.ball(hair,-4.2,10.2,4.92,8.85,5.8,5.77)
  p.ball(hair,-9.6,13.25,1.37,5.19,3.81,6.39)
  path(p,chestnut,[[-12.88,14.91,7.38],[-7.42,13.51,10.23],[-1,13.6,10.27],[3.64,11.66,8.97]],.47)
  path(p,hair,[[3.9,11.5,7.46],[8.31,10.7,7.13],[8.6,7.17,6.05],[6.32,7.38,7.54]],1.22)
  // Keep the warm complexion diffuse under the bridge's reflected light.
  const g=p.build()
  for(const m of g.children) if(m instanceof T.Mesh)
    m.material=new T.MeshPhongMaterial({vertexColors:true,specular:0x39251a,shininess:24,emissive:0x1a0c05})
  return g
}

function boot(){
  const p=new Parts()
  p.ball(white,0,0,0,8.5,12.5,7.83)
  p.ball(blue,0,3,1.45,8.79,10.23,6.41)
  p.plate(grey,[[-6.1,-10],[-7,-3],[-8,3],[-8,9],[-4,13],[4,13],[8,9],[8,3],[7,-3],[6.1,-10],[3.2,-12],[-3.2,-12]],6,3.1,.93)
  p.plate(navy,[[-5.6,-9],[-6.6,-3],[-7.25,3],[-7.25,8],[-3.8,12],[3.8,12],[7.25,8],[7.25,3],[6.6,-3],[5.6,-9],[3,-11],[-3,-11]],7.71,2.17,.72)
  for(let j=-3;j<=3;j++){
    const y=j*2.98
    const w=5.8-Math.abs(j)*.5
    for(const d of [-1,1])p.box(j===-1?blue:joint,d*(w*.5+.44),y,9,w,1.49,.79,d*.22)
  }
  return p.build()
}

function bridge(){
  const p=new Parts()
  // Recessed window surround, pressure bolts and status lights.
  p.ring(navy,0,-1,-27,51,7.2)
  p.ring(gold,0,-1,-22,51.55,5.22)
  p.ring(cream,0,-1,-17.9,54.45,.79)
  p.ring(bronze,0,-1,-17.8,48.7,1.02)
  p.ring('#4fbfe9',0,-1,-18.9,46.6,.51)
  for(let j=0;j<36;j++){
    const a=j*Math.PI/18
    const x=Math.cos(a)*51.5,y=Math.sin(a)*51.5-1
    p.cyl(bronze,x,y,-16.98,1.3,1.3,.99,12,0,Math.PI/2)
    p.cyl(cream,x,y,-16.3,.85,.85,.91,6,0,Math.PI/2)
    if(j%6===3){
      p.box(navy,x,y,-15.74,7.8,12,2.9,a)
      p.box(bright,x,y,-14.1,2,8,.35,a)
    }
  }
  // Shock chair and safety harness.
  p.cyl(joint,-20,-42,-8,5.5,8,13)
  p.cyl(grey,-20,-46,-8,7,13,4)
  p.plate(navy,[[-46,17],[-35,18],[-28,6],[-20,-27],[1,-26],[-1,-37],[-25,-42],[-40,-36],[-48,-4]],-11,13,2)
  p.plate(blue,[[-44,14],[-36,14],[-24,-25],[-2,-30],[-17,-35],[-34,-32],[-43,-9]],-4,4,1.22)
  p.box(grey,-45,-7,-4,1.4,28,4,.22)
  // Gold starboard console with inset scanner and guarded launch buttons.
  p.plate(bronze,[[0,-8],[21,2],[47,1],[56,-12],[64,-37],[35,-51],[-4,-49]],4,20,2)
  p.plate(gold,[[-1,-8],[21,1],[47,0],[55,-12],[62,-36],[35,-48],[-4,-46]],16,3,1.25)
  p.plate(cream,[[0,-8],[19,0],[46,-1],[51,-7],[33,-13],[9,-12]],18,1.1,.65)
  p.plate(navy,[[4,-17],[53,-12],[58,-30],[5,-36]],18,2,.71)
  p.plate(0x084574,[[9,-19],[35,-16.1],[37,-29.25],[10,-32]],19.4,1,.39)
  for(let j=0;j<10;j++){
    const h=3+5*(1+Math.sin(j*1.68))*.5
    p.box(j>7?'#ffbd34':bright,12.5+j*2.3,-30+j*.23+h*.5,20.13,1.17,h,.39,-.12)
  }
  for(let j=0;j<3;j++)for(let k=0;k<2;k++){
    const x=40+5.68*k+1.19*j,y=-16.87-5.2*j+.5*k
    p.cyl(grey,x,y,19.96,2.44,2.44,1.43,16,0,Math.PI/2)
    p.cyl(k===1?'#ff6128':bright,x,y,21,1.72,1.72,1.33,16,0,Math.PI/2)
  }
  for(let j=0;j<7;j++) p.box(bronze,j*4.6+11,-41+j*.2,18.1,2.56,4.34,.78,-.29)
  p.cyl(navy,43,1,6,3.4,5.36,3.4,24)
  return p.build()
}

function suit(){
  const p=new Parts()
  p.rod(joint,[-18,-25,0],[-29,7,0],10.43,20)
  p.ball(white,-25,-8,.32,13.82,17.1,9.9)
  p.cyl(blue,-28,3,0,11.4,11.4,5.1,24,.29)
  p.cyl(grey,-28.5,4,0,11.8,11.8,2.5,24,.29)
  p.cyl(skin,-29.12,6.8,0,5.91,5.91,6.8,20,.29)
  p.box(blue,-24.8,-7.53,10.3,14.3,7.2,1.24,.23)
  for(let j=0;j<3;j++)p.box(j===2?'#ffc937':bright,-29+j*3.4,-6.8+j*.79,11.13,2.3,1.38,.51,.23)
  p.rod(white,[-15,-7,-2],[-9,-15,5],5.63,18)
  // Relaxed forearms and gloves.
  p.rod(white,[-35,-5,2],[-36.4,-22,9],5.81,18)
  p.ball(blue,-35,-6,2,6.84,6.41,6.35)
  p.cyl(cream,-35,-6,7.82,3,3,1.84,24,0,Math.PI/2)
  p.cyl(blue,-35,-6,9,2,2,.87,24,0,Math.PI/2)
  p.ball(joint,-36.4,-22,9,6.45,6.51,6.51)
  p.rod(white,[-36.4,-22,9],[-24,-16.3,17],5.4,18)
  p.rod(blue,[-27,-18,15],[-24,-16.3,17],5.6,18)
  p.ball(grey,-20,-15,17.52,5.28,4.24,4.76)
  for(let j=0;j<4;j++)p.ball(white,-20.8+j*1.55,-15-j*.53,21.56,1.14,2.85,.98)
  p.ball(white,-19,-12,19.45,3.11,1.54,2.11)
  p.rod(joint,[-19,-29,2],[2,-18,7],8.3,18)
  p.rod(white,[-11,-22,2],[8,-14,4],7.5,18)
  p.rod(white,[8,-14,4],[27,9,10],6.21,18)
  p.rod(white,[-17,-24,9],[-2,-21,22],7.53,18)
  p.ball(blue,-2,-21,22,8.12,7.49,8.12)
  p.rod(white,[-2,-21,22],[12,-4,25],7.17,18)
  p.rod(blue,[7,-10,24],[9,-7,25],7.54,18)
  return p.build()
}

// Tiny spring-loaded mascot attached to the starboard console.
function lever(){
  const p=new Parts()
  p.rod(grey,[0,0,0],[0,9,0],.69)
  p.ball(gold,0,10,0,4.34,4.49,4.34)
  p.ball(navy,0,10,3,3.93,2.4,1.71)
  for(const d of [-1,1]){
    p.ball(bright,d*1.54,10,4.55,.62,1.11,.44)
    p.rod(cream,[d*2,12,0],[d*4,15,0],.59)
    p.ball('#ff7455',d*4,15,0,1,.97,1)
  }
  return p.build()
}

export class Bridge {
  root=new T.Group()
  private head=portrait()
  private lever=lever()
  constructor(){
    const far=boot(),near=boot()
    far.position.set(25,10,13)
    far.rotation.set(.37,.7,-.26,'ZYX')
    near.position.set(13,.5,28)
    near.rotation.set(.09,.14,-.89,'ZYX')
    near.scale.setScalar(1.24)
    this.head.position.set(-28.65,18.74,2.34)
    this.lever.position.set(43,2,6)
    this.root.add(bridge(),suit(),this.head,this.lever,far,near)
  }
  update(frame:number,t:number){
    this.root.scale.setScalar(.75+.25*smooth(frame/50))
    this.root.rotation.set(.035*Math.cos(.7*t),.076*Math.sin(.45*t),0)
    this.head.rotation.set(-.055+.05*Math.sin(2.5*t),.315+.075*Math.sin(t),.13+.045*Math.cos(.83*t))
    const k=frame%220
    this.lever.scale.y=.74+.58*smooth(k/36)*(1-smooth((k-56)/47))
    this.lever.rotation.z=.16*Math.sin(t*6.2)
  }
}
