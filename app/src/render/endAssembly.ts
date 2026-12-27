import * as T from 'three'
import { golden } from './models'
import { Parts } from './craftParts'

// The twelve recoveries unveil different rectangles of the completed side view.
// Clip the real model in its local XY plane, retaining interpolated normals and
// surface color. No additional art has to stay in sync with the playable ship.
const panels = [
  [-16,-9.5,-.6,7], [-3,3,-2.2,1.8], [3,9,1.8,7],
  [-16,-3,-7,-2.2], [9,16,-7,7], [3,9,-7,-2.2],
  [-9.5,-3,-2.2,1.8], [-9.5,-3,1.8,7], [3,9,-2.2,1.8],
  [-3,3,1.8,7], [-16,-9.5,-2.2,-.6], [-3,3,-7,-2.2],
]

type Vertex = number[]
function clip(p:Vertex[], axis:number, edge:number, sign:number):Vertex[] {
  if(!p.length) return p
  let a = p[p.length-1]
  const out:Vertex[]=[]
  for(const b of p){
    const inside=(b[axis]-edge)*sign>=0
    if(((a[axis]-edge)*sign>=0)!==inside) {
      const k=(edge-a[axis])/(b[axis]-a[axis])
      out.push(a.map((v,i)=>v+(b[i]-v)*k))
    }
    if(inside)out.push(b)
    a=b
  }
  return out
}

function pieces(){
  const roots=panels.map(()=>new T.Group())
  for(const child of golden().children){
    if(!(child instanceof T.Mesh))continue
    const geo:T.BufferGeometry=child.geometry
    const pos=geo.getAttribute('position'), n=geo.getAttribute('normal'), c=geo.getAttribute('color')
    const verts=Array.from({length:pos.count},(_,i)=>[pos.getX(i),pos.getY(i),pos.getZ(i),n.getX(i),n.getY(i),n.getZ(i),c.getX(i),c.getY(i),c.getZ(i)])
    const ix=geo.index!.array
    panels.forEach(([x1,x2,y1,y2],i)=>{
      const flat:number[]=[]
      for(let j=0;j<ix.length;j+=3) {
        const a=verts[ix[j]], b=verts[ix[j+1]], c=verts[ix[j+2]]
        if(Math.max(a[0],b[0],c[0])<x1||Math.min(a[0],b[0],c[0])>x2||
           Math.max(a[1],b[1],c[1])<y1||Math.min(a[1],b[1],c[1])>y2)continue
        const p=clip(clip(clip(clip([a,b,c],0,x1,1),0,x2,-1),1,y1,1),1,y2,-1)
        for(let k=2;k<p.length;k++)flat.push(...p[0],...p[k-1],...p[k])
      }
      if(!flat.length)return
      const g=new T.BufferGeometry()
      const buffer=new T.InterleavedBuffer(new Float32Array(flat),9)
      for(const [k,attr] of ['position','normal','color'].entries())
        g.setAttribute(attr,new T.InterleavedBufferAttribute(buffer,3,k*3))
      roots[i].add(new T.Mesh(g,child.material))
    })
    geo.dispose()
  }
  return roots
}

function dial(){
  const p=new Parts()
  p.ring('#207697',0,0,0,53,.17)
  p.ring('#174269',0,0,0,50,.28)
  for(let j=0;j<96;j++){
    const a=j*Math.PI/48, sector=j%8===0
    p.box(sector?'#ffdf8a':'#5acdec',54*Math.cos(a),54*Math.sin(a),0,sector?5:1.2,sector?.72:.28,.2,a)
  }
  for(let j=0;j<12;j++)p.add('#2d83ae',new T.TorusGeometry(58,.45,5,18,Math.PI/8),0,0,0,0,0,j*Math.PI/6)
  const ring=p.build()
  ring.position.z=-28
  return ring
}

export const smooth=(k:number)=>{ k=Math.max(0,Math.min(1,k));return k*k*(3-2*k) }

export class Assembly {
  root = new T.Group()
  private hull = new T.Group()
  private dial = dial()
  private pieces = pieces()
  private glint = new T.Group()
  constructor(){
    this.hull.add(...this.pieces)
    this.root.add(this.hull,this.dial,this.glint)
    const p=new Parts()
    for(const r of [0,Math.PI/2])p.box('#fffad4',0,0,0,8,.45,.2,r)
    p.ball('#fffbd8',0,0,0,1.45,1.45,1.45)
    this.glint.add(p.build())
  }
  update(frame:number,t:number){
    const ready=smooth((frame-149)/60)
    this.hull.rotation.set(.13+.06*Math.sin(t),.17*Math.cos(t),.05+.19*ready,'ZYX')
    this.hull.scale.setScalar(3.6+1.12*ready)
    this.dial.rotation.z=-frame*.0019
    this.dial.scale.setScalar(.8+.2*smooth(frame/35))
    this.pieces.forEach((part,i)=>{
      const lag=frame-10*i
      const distance=1-smooth(lag/43)
      const [a,b,c,d]=panels[i]
      part.visible=lag>=0
      part.position.set(.23*(a+b)*distance,(c+d>0?1:-1)*8*distance,distance*(i%2?1:-1)*6)
      part.rotation.y=.29*distance
    })
    const k=(frame-155)/65
    this.glint.visible=k>0&&k<1
    this.glint.position.set(-45+k*88,12+Math.sin(k*Math.PI)*7,29)
    this.glint.rotation.z=k*Math.PI
    this.glint.scale.setScalar(Math.max(.01,Math.sin(k*Math.PI)*2))
  }
}
