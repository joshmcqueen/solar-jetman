import * as T from 'three'
import { Parts } from './craftParts'
import { wormhole } from './craftCargo'
import type { Player, Warp } from '../types'

const projected = `
  varying vec3 n;
  varying vec2 coord;
  void main() {
    n = normalMatrix * normal;
    coord = uv*2.-1.;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
  }
`

/** Four short, tapered gold arcs orbit clockwise, a quarter turn in eight
 * ticks. The sphere only lights up when something strikes the raised shield. */
export function shield() {
  const p=new Parts()
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2
    // Nested ribbons give each vane a copper edge and a hot leading tip.
    const vane=(color:string,r:number,z:number,span:number,offset:number)=>{
      const g=new T.TorusGeometry(12,r,10,24,span)
      const pos=g.getAttribute('position')
      for(let j=0;j<pos.count;j++){
        const f=(j%25)/24, theta=f*span
        const x=12*Math.cos(theta),y=12*Math.sin(theta)
        const taper=Math.pow(Math.sin(f*Math.PI),.55)*(1.17-.42*f)
        pos.setXYZ(j,x+taper*(pos.getX(j)-x),y+taper*(pos.getY(j)-y),taper*pos.getZ(j))
      }
      p.add(color,g,0,0,z,0,0,a-span/2+offset)
    }
    vane('#ff4e0b',1.12,0,.74,0)
    vane('#ffaf19',.82,.65,.59,-.035)
    vane('#fff8b3',.43,1.21,.43,-.08)
  }
  const arcs=p.build()
  arcs.name='Shield arcs'
  const field=new T.ShaderMaterial({
    uniforms:{phase:{value:0},source:{value:new T.Vector2()}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:projected,fragmentShader:`
      uniform float phase;
      uniform vec2 source;
      varying vec3 n;
      void main(){
        vec3 d=normalize(n);
        float rim=pow(1.-max(0.,d.z),1.6);
        float dist=length(d-vec3(source,0.));
        float front=dist-2.45*phase;
        float wave=exp(-60.*front*front);
        float flare=exp(-3.8*dist*dist-5.*phase);
        float falloff=1.-smoothstep(.07,1.,phase);
        vec3 blue=mix(vec3(.015,.27,1.),vec3(.23,.96,1.),rim+wave*.45);
        vec3 color=mix(blue,vec3(1.,.98,.77),flare);
        float light=.055+.94*rim+.51*flare+wave*(.08+.42*rim);
        gl_FragColor=vec4(color,min(1.,light*falloff));
        #include <colorspace_fragment>
      }`
  })
  const group=new T.Group(), bubble=new T.Mesh(new T.SphereGeometry(12.6,56,36),field)
  bubble.name='Shield impact'
  bubble.visible=false
  group.add(arcs,bubble)
  function update(tick:number,hit?:Player['impact']){
    arcs.rotation.z=-(tick%32)*Math.PI/16
    const age=hit?.shield ? tick-hit.tick : Infinity
    bubble.visible=age>=0 && age<22
    if(bubble.visible && hit){
      const phase=age/22
      field.uniforms.phase.value=phase
      field.uniforms.source.value.set(Math.sin(hit.angle),Math.cos(hit.angle))
      bubble.scale.setScalar(1+.075*Math.sin(Math.PI*phase))
    }
  }
  return Object.assign(group,{update})
}

export function warp(w:Warp):T.Group {
  const p=new Parts()
  if(w.kind==='wormhole'){
    wormhole(p)
    const group=new T.Group(), receiver=p.build()
    receiver.position.z=-4
    group.add(receiver)
    group.userData.tick=(t:number)=>{ receiver.rotation.y=.32*Math.sin(3*t) }
    return group
  }
  const warm=w.kind==='portal'||w.kind==='cyberzone'
  const main=warm?0xff872f:w.kind==='bonus'?0xc151ff:0x2a81e9
  const core=warm?'#fff49a':w.kind==='bonus'?'#ffcaff':'#c3faff'
  const trim=warm?0xffda66:0xbddeff
  p.ring(main,0,0,0,7.68,1.25)
  p.ring(core,0,0,1,7.08,.37)
  // Four tapered poles echo the characteristic four-point warp silhouette.
  for (let i=0;i<4;i++) {
    const a=i*Math.PI/2, x=Math.cos(a), y=Math.sin(a)
    p.add(main,new T.ConeGeometry(2.81,6,6),9.6*x,9.6*y,0,0,0,a-Math.PI/2)
    p.add(trim,new T.ConeGeometry(1.27,5,5),9.9*x,9.9*y,1.23,0,0,a-Math.PI/2)
    p.add(core,new T.OctahedronGeometry(1),8.63*x,8.63*y,2.12)
  }
  const frame=p.build()
  const field=new T.ShaderMaterial({
    uniforms:{clock:{value:0},tint:{value:new T.Color(main)}},
    transparent:true,depthWrite:false,vertexShader:projected,fragmentShader:`
      uniform float clock;
      uniform vec3 tint;
      varying vec2 coord;
      void main(){
        float r=length(coord);
        float angle=atan(coord.y,coord.x);
        float swirl=sin(5.*angle+12.*log(.01+r)-clock*3.5);
        float rim=exp(-abs(r-.58)*10.);
        float pulse=.8+.2*cos(clock*4.-r*8.);
        vec3 c=vec3(.005,.015,.043)+tint*(rim*pulse+.28*max(swirl,0.)*r);
        c+=vec3(.67,.85,.96)*rim*rim*rim;
        float opacity=(1.-smoothstep(.53,1.,r))*(.87-.17*swirl);
        gl_FragColor=vec4(c,opacity);
        #include <colorspace_fragment>
      }`
  })
  const group=new T.Group(), vortex=new T.Mesh(new T.CircleGeometry(12.5,42),field)
  frame.position.z=-6
  vortex.position.z=-7.54
  group.add(frame,vortex)
  const size=(w.radius??12)/12
  group.userData.tick=(t:number)=>{
    field.uniforms.clock.value=t
    frame.rotation.z=.086*Math.sin(t*2.5)
    frame.scale.setScalar(size*(1+.046*Math.sin(5*t)))
  }
  frame.scale.setScalar(size)
  vortex.scale.setScalar(size)
  return group
}
