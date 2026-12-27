import * as T from 'three'
import { Parts } from './craftParts'
import { wormhole } from './craftCargo'
import type { Warp } from '../types'

const projected = `
  varying vec3 n;
  varying vec2 coord;
  void main() {
    n = normalMatrix * normal;
    coord = uv*2.-1.;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
  }
`

/** Four hot orange plates rotate on the edge of a translucent force field. */
export function shield():T.Group {
  const p=new Parts()
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2 + .47
    p.add('#ff651d',new T.TorusGeometry(12,.62,6,18,.63),0,0,0,0,0,a)
    p.add('#fffac0',new T.TorusGeometry(12,.31,6,18,.52),0,0,.52,0,0,a+.055)
  }
  const arcs=p.build()
  const field = new T.ShaderMaterial({
    uniforms:{clock:{value:0}}, transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    vertexShader:projected,fragmentShader:`
      uniform float clock;
      varying vec3 n;
      void main(){
        vec3 d=normalize(n);
        float fresnel=pow(1.-abs(d.z),2.1);
        float scan=pow(abs(cos(d.y*6.+clock*3.2)),28.);
        float spark=pow(max(0.,dot(d,normalize(vec3(-.7,.85,.4)))),42.);
        gl_FragColor=vec4(.23,.81,1.,fresnel*(.68+.28*scan)+.39*spark+.013);
        #include <colorspace_fragment>
      }`
  })
  const group=new T.Group()
  group.add(new T.Mesh(new T.SphereGeometry(11.88,40,24),field),arcs)
  group.userData.tick=(t:number)=>{
    field.uniforms.clock.value=t
    arcs.rotation.z=.29*Math.sin(4*t)
  }
  return group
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
