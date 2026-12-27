import * as T from 'three'
import { Parts } from './craftParts'
import { makeDock } from './craftDock'
export { pod } from './craftPod'
export { cargo } from './craftCargo'
export { shield, warp } from './craftFields'

const ice=0xe9f5ff, navy=0x112540, blue=0x2062cf, grey=0x91a4c1, copper=0xcc6a1e
const gold=0xffb82d, ivory=0xffed92, bronze=0xa74a1b

/** Origin at the middle of the landing deck. Pods pass in front of the deck. */
export function mothership():T.Group {
  const base=makeDock()
  const group=new T.Group()
  base.position.set(0,38,-10)
  group.add(base)
  group.userData.tick=base.userData.tick
  return group
}

/** Right-facing pilot. Mirror in X when steering left. */
export function pilot():T.Group {
  const p=new Parts()
  // Jet pack with two strapped oxygen tanks.
  p.box(navy,-2.9,2,0,2.95,4.9,3.65)
  for (const z of [-1.18,1.18]) {
    p.cyl(ice,-4,2,z,1.08,1.08,3.9,16)
    p.ball(grey,-4,3.94,z,1.11,.74,1.11)
    p.cyl(blue,-4,2.8,z,1.16,1.16,.65,12)
    p.cyl(navy,-4,-.34,z,.67,1.04,1.03,14)
    p.cyl('#ff9239',-4,-.97,z,.97,.69,.31,14)
  }
  // Knees drawn up for the floating pose.
  p.rod(blue,[0,-1,-1],[2.22,-3.31,-1],1.04)
  p.rod(grey,[2.22,-3.31,-1],[1.32,-6.66,-1],1.01)
  p.ball(ice,2.24,-3.37,-1,1.09,1.14,1.09)
  p.box(blue,1.93,-6.86,-1,3.28,1.61,2.17)
  p.box(navy,1.93,-7.68,-1,3.38,.41,2.26)
  p.rod(ice,[-.66,-.99,1],[-.53,-3.66,1],1.18)
  p.rod(ice,[-.53,-3.66,1],[-2.69,-5.46,1],1.09)
  p.ball(blue,-.51,-3.66,1.56,1.19,1.05,.9)
  p.box(ice,-2.48,-5.93,1,3.24,1.72,2.23,-.68)
  p.box(navy,-3.01,-6.71,1,3.52,.56,2.37,-.68)
  // Flight suit and forward hand gripping the sidearm.
  p.ball(ice,-.19,1,0,2.26,3.06,2.14)
  p.cyl(blue,-.16,-.79,0,2.15,1.97,.74)
  p.rod(grey,[1,2.03,-1.08],[3.84,.26,-1.14],.84)
  p.ball(ice,3.98,.4,-.42,.91,.97,1.07)
  p.box(navy,5.03,.71,0,4.11,1.36,1.25)
  p.box(blue,3.79,.09,0,1.19,2.05,1.29,-.22)
  p.box(grey,5.76,.94,0,2.26,.67,1.37)
  p.cyl('#ffd17c',7.19,.71,0,.43,.51,.47,12,Math.PI/2)
  p.rod(blue,[-.49,2.24,1.66],[.76,0,2.12],1.04)
  p.ball(ice,-.55,2.13,1.65,1.36,1.26,1.11)
  p.rod(ice,[.76,0,2.12],[2.79,.24,1.5],.96)
  p.ball(blue,3.19,.32,1.27,1.02,.95,.86)
  p.rod(copper,[2.03,.16,1.78],[2.34,.19,1.66],1.01)
  p.cyl(blue,-.59,2.16,2.77,.52,.6,.23,16,0,Math.PI/2)
  p.box('#ffce6c',-.6,2.14,2.92,.67,.19,.13)
  // Helmet, inset visor and its two reflected highlights.
  p.cyl(navy,.43,3.4,0,2.21,2,.59)
  p.ball(ice,.66,5.69,0,3.04,2.72,2.66)
  const band=(a:number,b:number)=>{
    const points=Array.from({length:11},(_,i)=>{
      const t=a+(b-a)*i/10
      return new T.Vector2(Math.cos(t),Math.sin(t))
    })
    return new T.LatheGeometry(points,32).rotateX(Math.PI/2).rotateY(.93)
      .scale(3.47,2.88,3.07).translate(.66,5.69,0)
  }
  p.add(copper,band(.62,.74))
  p.add(navy,band(.74,.86))
  p.add(0x08537d,band(.86,Math.PI/2))
  p.ball('#aeffff',2.24,6.64,2.6,.79,.22,.15)
  p.ball('#53d2fd',3.24,6.37,2.03,.24,.32,.13)
  p.cyl(blue,-.97,5.56,2.17,.96,1.09,.74,16,0,Math.PI/2)
  p.cyl('#c5faff',-.97,5.56,2.61,.56,.56,.13,16,0,Math.PI/2)
  const model=p.build()
  model.name='Jetman'
  return model
}

/** Side elevation of the assembled ship. The model's +Y axis is the bow. */
export function golden():T.Group {
  const p=new Parts()
  // Draft in right-facing profile to keep the swept hull and underslung
  // cannon aligned, then rotate into the same local frame as the jetpod.
  // Cross sections give the pressure hull a rounded top and tapered nose.
  // Trim and the cockpit wrap the same curve rather than floating over it.
  const hull = [
    [-5.74,0,4.39,4.12],[-4.9,.16,4.78,4.27],[-3.3,.21,5.09,4.34],
    [1,.32,5.12,4.24],[4.71,.21,4.2,3.86],[6.44,.19,3.52,3.39],
    [9.22,-.12,2.48,2.55],[12.18,-.48,1.48,1.61],[14.26,-.72,.51,.54],[14.7,-.76,.02,.02]
  ]
  const skin=(color:number|string,low:number,high:number,from=0,to=hull.length-1,lift=0)=>{
    const pos:number[]=[],idx:number[]=[]
    const n=Math.max(2,Math.ceil((high-low)*8))
    for(let j=from;j<=to;j++){
      const [x,y,ry,rz]=hull[j]
      for(let i=0;i<=n;i++){
        const a=low+(high-low)*i/n
        const prev=pos.length/3-n-1
        pos.push(x,y+(ry+lift)*Math.sin(a),(rz+lift)*Math.cos(a))
        if(i&&j>from) idx.push(prev-1,prev+n,prev+n+1,prev-1,prev+n+1,prev)
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setIndex(idx)
    p.add(color,g)
  }
  skin(gold,-.29,Math.PI+.29)
  skin(bronze,Math.PI+.29,2*Math.PI-.29)
  const band=(color:number|string,low:number,high:number,from:number,to:number,lift:number)=>{
    skin(color,low,high,from,to,lift)
    skin(color,Math.PI-high,Math.PI-low,from,to,lift)
  }
  band(ivory,.92,1.02,0,8,.05)
  band(0xc47623,1.09,1.14,0,8,.05)
  band(0x73402d,-.065,.65,1,5,.08)
  band(navy,-.012,.56,1,5,.12)
  band(0x0369a2,.042,.54,2,4,.16)
  band('#a7feff',.41,.49,2,4,.21)
  // The cockpit braces follow its curved glass.
  for (const x of [-2,.68]){
    const point=(t:number):[number,number,number]=>{
      const a=.025+.54*t
      return [x+.7*t,.29+5.3*Math.sin(a),(x<0?4.53:4.46)*Math.cos(a)]
    }
    for(let i=0;i<6;i++) p.rod(bronze,point(i/6),point((i+1)/6),x<0?.105:.17)
  }
  p.plate(gold,[[1,-3.67],[6,-2.06],[13,-2.29],[10,-4.21],[2,-5.01]],1.31,1.58,.19)
  p.rod(navy,[6,-2.84,2.21],[13.87,-2.46,2.21],.63)
  p.rod(grey,[10.72,-2.59,2.21],[12.12,-2.53,2.21],.72)
  p.cyl('#fff8b2',14.01,-2.46,2.21,.55,.73,.49,16,Math.PI/2)
  for(const d of [-1,1]){
    p.plate(copper,[[-8.2,-.26],[-4,-.41],[9,-1.19],[-3,-4.86],[-9,-5.27]],d*4.09,1.26,.25)
    p.plate(gold,[[-8.06,-.64],[-4,-.88],[7,-1.36],[-4,-4.11],[-8.57,-4.75]],d*4.85,.6,.13)
    p.rod(ivory,[-8,-.52,d*5.23],[7,-1.34,d*5.23],.13)
    for(let i=0;i<4;i++){
      const x=-5+i*1.29, h=2.22-i*.32
      p.box(bronze,x,-2.44,d*5.22,.69,h,.16,-.36)
      p.box(ivory,x+.2,-2.44,d*5.32,.19,h-.23,.14,-.36)
    }
    p.add('#ffe9a7',new T.OctahedronGeometry(.46),-7.29,-3.41,d*5.22)
  }
  for(const [x,r,l,c] of [[-12.2,2.27,2.9,navy],[-12.85,2.58,.41,grey],[-10.58,3.4,1.63,0x079d89],
      [-10.98,3.62,.21,navy],[-8,4.55,3.61,0x02624f],[-9.52,4.65,.33,bronze],[-5.69,4.56,1.04,gold]]){
    p.cyl(c,x,0,0,r,r,l,32,Math.PI/2)
  }
  for(let i=0;i<14;i++) {
    const a=i*Math.PI/7
    p.add('#74ffbe',new T.BoxGeometry(1.83,.51,.19).rotateX(-a),-8.02,4.56*Math.sin(a),4.56*Math.cos(a))
  }
  p.cyl('#61deff',-13.71,0,0,1.64,1.95,.71,24,Math.PI/2)
  p.ball('#f4fffd',-14.01,0,0,.49,1.4,1.4)
  const model=p.build()
  for (const mesh of model.children) mesh.rotation.z=Math.PI/2
  model.name='Golden Warpship'
  return model
}
