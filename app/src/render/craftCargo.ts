import * as T from 'three'
import type { Cargo } from '../types'
import { Parts } from './craftParts'
import { pod } from './craftPod'

const cobalt=0x154cca, enamel=0x327bfb, midnight=0x0b214c
const alloy=0xc5e1f1, pale='#d4faff', bronze=0xb15720, gold=0xffb939, warm='#fff0af'
const red=0xd21a39, jade=0x17a75b, lime=0xb0ee54

function eye(p:Parts,y:number) {
  p.ring(gold,0,y,0,1.11,.47)
  p.cyl(bronze,0,y-1.36,0,.91,1.29,.82,12)
}

function emitter(p:Parts,y:number,z:number,r:number) {
  p.cyl(midnight,0,y,z,r*1.17,r*1.12,r*.57,8,0,Math.PI/2)
  p.cyl(alloy,0,y,z+.21*r,r*1.06,r*1.2,r*.59,8,0,Math.PI/2)
  p.cyl(red,0,y,z+.59*r,r*.79,r*.97,r*.5,8,0,Math.PI/2)
  p.cyl('#ff2942',0,y,z+.85*r,r*.64,r*.73,r*.15,8,0,Math.PI/2)
  p.cyl(warm,0,y,z+.96*r,r*.29,r*.47,r*.13,8,0,Math.PI/2)
}

/** Blue diamond yoke with a cut-through centre and a low hanging red emitter. */
function shieldCargo(p:Parts,upgraded:boolean) {
  const light=upgraded?gold:enamel, dark=upgraded?bronze:cobalt
  p.cyl(gold,0,7.03,0,.59,.82,1.56,16)
  p.ring(gold,0,8.07,0,.89,.41)
  p.box(alloy,0,6.63,0,4.6,.81,2.47)
  for(const d of [-1,1]) {
    p.plate(dark,[[.76*d,7.65],[14.68*d,1.12],[.56*d,-8.55],[.56*d,-5.01],
      [9.52*d,1.1],[.76*d,5.67]],0,2.82,.29)
    p.plate(light,[[1*d,7.61],[14.38*d,1.14],[10.16*d,1.14],[1*d,5.96]],1.55,.47,.07)
    p.plate(light,[[1*d,-5.3],[9.97*d,.97],[11.81*d,.97],[1*d,-6.77]],1.55,.46,.05)
    p.rod(pale,[1.38*d,7.72,1.84],[14.47*d,1.33,1.84],.19)
    p.rod('#83d9ff',[1.03*d,-5.19,1.85],[10.03*d,1.07,1.85],.17)
    p.rod(alloy,[10.15*d,1.12,1.81],[14.55*d,1.12,1.81],.14)
    p.add(alloy,new T.OctahedronGeometry(1.2),1.4*d,6.77,1.03)
  }
  emitter(p,-6.58,1.13,2.97)
}

function fuel(p:Parts) {
  eye(p,7.5)
  // A short pressure cylinder with armoured end caps and raised block lettering.
  p.cyl(cobalt,0,0,0,7.4,7.4,23.6,24,Math.PI/2)
  for (const d of [-1,1]) {
    p.ball(enamel,d*11.3,0,0,3.83,7.34,7.34)
    for(const [x,r,l,c] of [[11.1,7.66,1.27,midnight],[11.86,7.57,.73,alloy],[13.79,5.79,.5,alloy]])
      p.cyl(c,d*x,0,0,r,r,l,24,Math.PI/2)
  }
  p.box(midnight,0,0,7.25,20.55,9.96,.87)
  for (const d of [-1,1]) p.box('#789dff',0,4.53*d,7.87,19.86,.31,.12)
  const label='#ff7348'
  for(const x of [-8.56,-3.6,-.56,1.46,6.56]) p.box(label,x,0,7.93,1.1,6.83,.31)
  for(const x of [-7.04,2.98]) {
    p.box(label,x,2.94,7.93,3.4,1.09,.31)
    p.box(label,x,0,7.93,2.99,1.04,.31)
  }
  for(const x of [-2.08,2.98,8.08]) p.box(label,x,-2.94,7.93,3.65,1.12,.31)
}

function jewel(p:Parts,orange:boolean,color?:string) {
  const c=color?new T.Color(color).getHex():orange?0xff8408:0x5174ff
  const shine=orange?'#ffe05d':'#b5edff', highlight=orange?'#fff8be':'#edffff'
  // Triangular facets taper to a point below the stone's broad shoulder.
  const top=new T.CylinderGeometry(4.26,6.8,4.65,6,1,false,Math.PI/6)
  const base=new T.ConeGeometry(6.8,10.24,6,1,false,Math.PI/6).rotateX(Math.PI)
  // Keep edges sharp at the small play scale.
  const crown=top.toNonIndexed(), cone=base.toNonIndexed()
  crown.computeVertexNormals()
  cone.computeVertexNormals()
  p.add(c,crown,0,4.03,0)
  p.add(c,cone,0,-3.41,0)
  // Carry the edge highlights around the full perimeter as the gem spins.
  const point=(i:number,r:number,y:number):[number,number,number]=>{
    const a=(i+.5)*Math.PI/3
    return [r*Math.sin(a),y,r*Math.cos(a)]
  }
  for(let i=0;i<6;i++) {
    const a=point(i,4.26,6.355), b=point(i,6.8,1.705)
    p.rod(highlight,a,point(i+1,4.26,6.355),.19,5)
    p.rod(shine,b,point(i+1,6.8,1.705),.18,5)
    p.rod(i%2?shine:highlight,a,b,.2,5)
    p.rod(shine,b,[0,-8.53,0],.18,5)
  }
  p.add('#ffffff',new T.OctahedronGeometry(1).scale(.68,1.66,.62),-2.64,4.62,4.66)
}

function bottle(p:Parts) {
  p.cyl(jade,0,1,0,4.48,4.48,8.77)
  p.ball(lime,0,5.36,0,4.41,2.6,4.41)
  p.cyl(bronze,0,-3.53,0,5.13,5.13,7.17)
  p.cyl(gold,0,-3.46,0,5.23,5.23,5.17)
  p.box(warm,-2.2,-3.36,4.97,.84,4.78,.49)
  p.box('#edff9e',-1.77,3.25,4.25,.84,4.29,.64)
  p.cyl(alloy,0,7.63,0,1.67,1.91,1.55)
}

function treasure(p:Parts, value?:number) {
  if (value===750) {
    eye(p,7.67)
    p.cyl(bronze,0,0,0,7.55,7.55,4.6,8,0,Math.PI/2)
    p.cyl(gold,0,0,2.7,6.8,7.47,1.11,8,0,Math.PI/2)
    for (let i=0;i<3;i++) {
      p.add(midnight,new T.RingGeometry(2,5.91,12,1,Math.PI/3+i*Math.PI*2/3,Math.PI/3),0,0,3.34)
    }
    p.cyl(midnight,0,0,3.38,1.26,1.26,.24,16,0,Math.PI/2)
    return
  }
  eye(p,6.95)
  p.plate(0x086343,[[-11.1,4.18],[-9.56,6.75],[9.56,6.75],[11.1,4.18],[11.1,-3.71],
    [8.62,-6.65],[-8.62,-6.65],[-11.1,-3.71]],0,8.67,.5)
  p.box(jade,0,-3.27,4.57,19.6,4.63,.76)
  p.cyl(lime,0,2.82,1.54,4.25,4.25,20.68,12,Math.PI/2)
  p.box(gold,0,.07,5.56,22.87,.72,.88)
  for (const d of [-1,1]) p.box(bronze,d*7.55,0,5.83,1.26,12.05,.77)
  p.cyl(gold,0,.02,6.39,2.27,2.53,.89,8,0,Math.PI/2)
  p.cyl(warm,0,.02,6.98,1.24,1.4,.54,8,0,Math.PI/2)
}

function booster(p:Parts) {
  eye(p,11.42)
  p.cyl(midnight,0,3,0,2.71,6.33,13.66)
  for (let i=0;i<5;i++) {
    const r=3.36+i*.89
    p.cyl(cobalt,0,8.65-i*2.09,0,r,r+.45,1.21,16)
  }
  for(const d of [-1,1]) {
    p.rod(enamel,[d*2,9.33,2.36],[d*6.65,1.12,3.2],.68)
    p.rod(alloy,[d*.91,9.34,2.66],[d*2.49,-1.28,5.97],.41)
  }
  p.cyl(enamel,0,-2.31,0,7.71,7.71,2.17)
  p.cyl(0xa71e87,0,-7.21,0,6.56,9.52,8.11)
  for(let i=0;i<4;i++) {
    const r=7.91+i*1.12
    p.cyl(0xe045ab,0,-4.82-i*2.25,0,r,r+.37,1.42)
    p.cyl('#ffdf9f',0,-4.28-i*2.25,0,r+.01,r+.08,.47)
  }
}

function navigator(p:Parts) {
  eye(p,14.56)
  for(const d of [-1,1]){
    p.cyl(midnight,0,d*10,0,1.69,1.69,8.06)
    p.cyl(midnight,d*10,0,0,1.69,1.69,8.06,16,Math.PI/2)
    for(let i=0;i<4;i++) {
      const r=3.61-i*.51
      p.cyl(i%2?enamel:cobalt,0,d*(8.72+i*1.73),0,r,r,.95,16)
      p.cyl(i%2?0xff8bd9:0xc4339a,d*(8.72+i*1.73),0,0,r,r,.95,16,Math.PI/2)
    }
  }
  p.ring(alloy,0,0,0,6.16,1.78)
  p.ring(pale,0,0,1.61,6.69,.36)
  p.ball(cobalt,0,0,.55,4.66,4.66,4.66)
  p.ball(pale,-1.56,1.67,4.56,1.31,.47,.29)
  p.ring('#60baff',0,0,1.03,4.74,.21,1.27,.46)
}

function crate(p:Parts,small:boolean) {
  const shell=small?gold:cobalt, edge=small?warm:pale
  eye(p,11.85)
  for(const d of [-1,1]) {
    p.rod(alloy,[0,10.53,0],[11.37*d,-.01,0],.61)
    p.rod(shell,[0,10.53,0],[5.47*d,-.01,3.85],.88)
    p.rod(edge,[0,10.53,.41],[5.5*d,-.01,4.47],.31)
  }
  p.add(shell,new T.OctahedronGeometry(3.73),0,2.06,-.71)
  p.box(midnight,0,-5.38,0,22.6,10.44,8.12)
  for(let i=-4;i<=4;i++) p.box(shell,i*2.43,-5.31,4.21,2.01,9.61,.85)
  for(const d of [-1,1]) p.box(alloy,0,-5.49+d*5.26,.2,23.3,1.03,9.62)
  p.box(edge,0,-.07,5.04,23.26,.42,.3)
  p.box(alloy,0,-4.72,4.91,5.8,7.06,1.18)
  p.box(midnight,0,-4.21,5.64,4.49,4.82,.61)
  p.add(warm,new T.OctahedronGeometry(1.8),0,-4.19,6.31)
}

export function wormhole(p:Parts) {
  p.ring(bronze,0,0,0,6.21,1.71)
  p.ring(warm,0,0,1.61,5.92,.33)
  p.ring('#ff803a',0,0,1.3,7.13,.36)
  for(const d of [-1,1]) {
    p.box(gold,0,d*6.16,1.71,4.46,1.67,1.73)
    p.box(gold,d*6.16,0,1.71,1.67,4.46,1.73)
    p.box('#ffbb54',0,d*2.53,.14,6.46,.65,.67)
    p.rod(gold,[d*3.1,2.59,.1],[-d*2.94,-2.54,.1],.33)
  }
}

export function cargo(c:Cargo):T.Group {
  const p=new Parts()
  let scale=1
  switch(c.kind){
    case 'shield': case 'superShield': shieldCargo(p,c.kind==='superShield'); break
    case 'cell': case 'fuel': fuel(p); break
    case 'part': crate(p,false); break
    case 'orb': bottle(p); break
    case 'gem': case 'crystal': jewel(p,c.kind==='gem',c.color); break
    case 'treasure':
      if (c.value===1000) {crate(p,true);scale=.68}
      else treasure(p,c.value)
      break
    case 'booster': case 'engine': case 'double': booster(p); break
    case 'map': case 'navigator': navigator(p); break
    case 'wormhole': wormhole(p); break
    case 'life': case 'nippon': case 'italian': {
      const group=new T.Group(), craft=pod(c.kind==='life'?'standard':c.kind)
      craft.rotation.z=1.09
      group.add(craft)
      return group
    }
    default: crate(p,true);scale=.72
  }
  const model=p.build()
  model.name=c.kind
  for(const mesh of model.children) mesh.scale.setScalar(scale)
  return model
}
