import * as T from 'three'
import { Parts } from './craftParts'
import { portrait } from './endBridge'
import { smooth } from './endAssembly'

// Names and production roles shown in the US cartridge's ending.
const original = [
  ['Concept', 'Rare'],
  ['Software', 'Steve Hughes'],
  ['Graphics', 'Lyndon Brooke', 'Ste Pickford'],
  ['Sound effects', 'Mark Betteridge'],
  ['Music', 'Dave Wise'],
  ['Critiquing', 'Simon Farmer', 'Gregg Mayles', 'Stephen Stamper', 'Huw Ward'],
  ['Additional material', 'John Pickford', 'Tim Stamper'],
  ['Produced by', 'Rare Ltd'],
  ['A Trade West production']
]

function surface(w:number,h:number,paint:(ctx:CanvasRenderingContext2D)=>void){
  const canvas=document.createElement('canvas')
  canvas.width=w*8
  canvas.height=h*8
  const c=canvas.getContext('2d')!
  c.scale(8,8)
  c.translate(w/2,h/2)
  c.textBaseline='middle'
  c.textAlign='center'
  paint(c)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const m=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false})
  return new T.Mesh(new T.PlaneGeometry(w,h),m)
}

function medal(){
  const p=new Parts()
  p.cyl(0xe99b0c,0,0,0,29,29,5,96,0,Math.PI/2)
  p.cyl(0x10204e,0,0,2.3,27.4,27.4,1.5,96,0,Math.PI/2)
  p.cyl(0xe77128,0,0,3.25,18.3,18.3,.8,96,0,Math.PI/2)
  p.ring(0xffed92,0,0,3.7,18.6,.79)
  p.ring(0xffc52d,0,0,3.2,27.5,.77)
  const group=p.build()
  const emblem=surface(58,58,c=>{
    c.font='900 4.85px system-ui,sans-serif'
    c.fillStyle='#ffe296'
    const line='FEDERATION OF SPACE LOONIES'
    for(let j=0;j<line.length;j++){
      c.save()
      c.rotate((j-(line.length-1)*.5)*.181)
      c.fillText(line[j],0,-23.12)
      c.restore()
    }
    for(let j=-1;j<=1;j++){
      c.save()
      c.rotate(j*.33)
      c.beginPath()
      for(let k=0;k<=10;k++){
        const r=(k%2?1.16:2.81)*(j===0?1.22:1)
        c.lineTo(Math.sin(k*Math.PI/5)*r,23-Math.cos(k*Math.PI/5)*r)
      }
      c.fill()
      c.restore()
    }
  })
  emblem.position.z=3.7
  const head=portrait()
  head.position.set(.2,-1,7.6)
  head.rotation.set(.1,.26,.16)
  group.add(head,emblem)
  return group
}

export class Credits {
  root = new T.Group()
  private medal = medal()
  private rows: {mesh:ReturnType<typeof surface>, y:number}[]=[]
  private length=0
  constructor(){
    const backdrop=surface(156,84,c=>{
      c.scale(1,.53)
      const g=c.createRadialGradient(0,0,3,0,0,78)
      g.addColorStop(0,'rgba(1,9,27,.97)')
      g.addColorStop(.58,'rgba(1,9,27,.78)')
      g.addColorStop(1,'rgba(1,9,27,0)')
      c.fillStyle=g
      c.fillRect(-78,-80,156,160)
    })
    backdrop.position.set(0,-36,-1)
    backdrop.renderOrder=1
    this.root.add(this.medal,backdrop)
    const heading=surface(122,10,c=>{
      c.font='900 5.2px system-ui,sans-serif'
      c.fillStyle='#ffda6b'
      c.fillText('ORIGINAL GAME CREDITS',0,0)
      for(const x of [-54,40])c.fillRect(x,0,14,.32)
    })
    heading.position.set(0,-9,1)
    heading.renderOrder=2
    this.root.add(heading)
    for(const names of original){
      names.forEach((name,i)=>{
        const role=i===0
        const line=surface(112,10,c=>{
          c.font=role?'800 4.45px system-ui,sans-serif':'750 6.5px system-ui,sans-serif'
          c.fillStyle=role?'#8be2ff':'#ffffff'
          c.shadowColor='#030b20'
          c.shadowBlur=6
          c.fillText(role?name.toUpperCase():name,0,0)
        })
        this.rows.push({mesh:line,y:this.length})
        this.root.add(line)
        line.renderOrder=2
        this.length+=role?8:9
      })
      this.length+=5
    }
  }
  update(frame:number,t:number){
    const enter=smooth(frame/56)
    this.root.scale.setScalar(.45+.55*enter)
    this.medal.position.y=33+Math.sin(t*1.12)*.87
    this.medal.rotation.set(.06*Math.cos(t),.11*Math.sin(t)+(1-enter)*Math.PI*2,.03*Math.sin(t*.8))
    const shift=(frame-20)/2460*(this.length+33)
    for(const {mesh,y} of this.rows){
      const h=-55+shift-y
      mesh.position.set(0,h,1)
      mesh.material.opacity=smooth((h+64)/11)*smooth((-14-h)/9)
      mesh.visible=mesh.material.opacity>0
    }
  }
}
