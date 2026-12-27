import * as T from 'three'
import { Parts } from './craftParts'
import type { Player, Pod } from '../types'

// Stations along the spindle from exhaust to nose. Interpolating the radius
// of the hull lets every armour panel and trim strip follow the same surface.
const profile = [
  [-5.8,1.66],[-5.4,2.42],[-4.7,3.3],[-3.5,4.15],[-2,4.72],
  [-.45,4.94],[1,4.81],[2.7,4.31],[4.2,3.58],[5.6,2.65],[6.9,1.4],[7.6,.49]
]
function radius(y:number) {
  let i = 0
  while (i < profile.length-2 && y > profile[i+1][0]) ++i
  const [x0,a] = profile[i], [x1,b] = profile[i+1]
  const [xp,p] = profile[Math.max(i-1,0)], [xn,n] = profile[Math.min(i+2,profile.length-1)]
  const h=x1-x0, t=(y-x0)/h
  return a+(b-a)*t*t*(3-2*t)+h*t*(1-t)*((b-p)/(x1-xp)*(1-t)-(n-a)/(xn-x0)*t)
}

function patch(y0:number,y1:number, a0:number,a1:number, lift:number, sweep=0) {
  const pos:number[]=[], norm:number[]=[], idx:number[]=[]
  const u=Math.ceil((a1-a0)*10), v=Math.ceil((y1-y0)*2)
  for (let j=0;j<=v;j++) {
    const y=y0+(y1-y0)*j/v, r=radius(y)+lift
    const slope=(radius(y-.002)-radius(y+.002))/.004
    for (let i=0;i<=u;i++) {
      const a=a0+(a1-a0)*i/u+sweep*j/v
      const x=Math.sin(a), z=Math.cos(a)
      pos.push(x*r,y,z*r)
      const l=Math.hypot(1,slope)
      norm.push(x/l,slope/l,z/l)
      if (j && i) {
        const p=j*(u+1)+i
        idx.push(p-u-2,p-u-1,p,p,p-1,p-u-2)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
  g.setIndex(idx)
  return g
}

const titanium=0x94abc3, space=0x0a1a39, alloy=0xd8e3e9, bronze=0xe58635
const tau=Math.PI*2

function canopy(parts:Parts) {
  // The canopy sits on the starboard shoulder. Its eccentricity is important
  // at flight scale: from most angles it's the pilot's best cue to orientation.
  // Each concentric ring shares a section with its neighbour, from the
  // gasket through the polished lip and right up to the curved glass.
  type Section=[number,number]
  const shell=(profile:Section[])=>{
    const g=new T.LatheGeometry(profile.map(([r,z])=>new T.Vector2(r,z-4.5)),80)
    return g.rotateX(Math.PI/2).scale(3.07,3.98,1)
      .rotateX(-.17).translate(0,1.17,4.5).rotateY(.52)
  }
  parts.add(space,shell([[.96,3.17],[1,3.98],[.99,4.36],[.956,4.64],[.922,4.83]]))
  parts.add(titanium,shell([[.922,4.83],[.905,5.02],[.879,5.25]]))
  parts.add(alloy,shell([[.879,5.25],[.845,5.43],[.812,5.52],[.796,5.54]]))
  parts.add(0x0f1f38,shell([[.796,5.54],[.768,5.54],[.747,5.56],[.735,5.61]]))
  const lens:Section[]=[]
  for(let i=0;i<=20;i++){
    const a=i*Math.PI/40
    lens.push([.735*Math.cos(a),5.61+1.37*Math.sin(a)])
  }
  const glass = new T.MeshPhongMaterial({color:0xfff5d7, specular:0xffffff, shininess:96})
  glass.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float facing=clamp(normal.z,0.,1.);
      float rim=pow(1.-facing,3.);
      vec3 reflected=reflect(vec3(0.,0.,-1.),normal);
      vec3 sky=mix(vec3(.021,.08,.14),vec3(.16,.32,.47),smoothstep(-.98,-.12,reflected.y));
      sky=mix(sky,vec3(.96,.86,.66),smoothstep(-.21,.24,reflected.y));
      sky=mix(sky,vec3(.41,.68,.91),smoothstep(.74,1.,reflected.y));
      float sun=pow(max(0.,dot(normal,normalize(vec3(-.08,.54,.86)))),80.);
      float glint=pow(max(0.,dot(normal,normalize(vec3(.34,.64,.73)))),168.);
      float stripe=dot(normal.xy,vec2(.22,.98));
      sky+=vec3(.84,.92,1.)*(1.-smoothstep(.0,.092,abs(stripe-.58)))*facing*.67;
      sky+=vec3(.84,.92,1.)*(1.-smoothstep(.0,.024,abs(stripe-.7)))*facing*.55;
      outgoingLight=sky*(.42+.34*facing)+.21*outgoingLight;
      outgoingLight+=vec3(.49,.76,1.)*rim + sun*1.8 + glint*.57;
      #include <opaque_fragment>`)
  }
  return new T.Mesh(shell(lens),glass)
}

// After the eight-tick burst, show the pod for six ticks and hide it for
// two. Normal paint returns partway through the fourth visible pulse.
export function podImpact(tick:number,hit?:Player['impact']){
  if(!hit || hit.shield) return 'normal'
  const age=tick-hit.tick
  if(age<0 || age>=88) return 'normal'
  if(age<8 || age%8>=6) return 'hidden'
  return age<34?'red':'normal'
}

export function pod(kind:Pod) {
  const p=new Parts()
  const [shell,light,shadow,accent] = ({
    standard:[0x1857d7,0x268aff,0x103b97,0xf7b840],
    nippon:[0xe0ebfc,0xffffff,0x8299be,0xec2a47],
    italian:[0xf33527,0xff6840,0x941233,0xf4d562]
  } as const)[kind]
  p.add(space,patch(-5.8,7.6,0,tau,-.038))
  // Tight dark rebates between panels. Each band has a narrow bright lip.
  for (let i=0;i<8;i++) {
    const a=i*Math.PI/4-.42, b=a+Math.PI/4-.024
    const upper=i===1 || i===2
    p.add(upper?light:shell,patch(4.45,7.38,a,b,0,.17))
    p.add(upper?light:shell,patch(.92,4.34,a,b,0))
    p.add(i===6?shadow:shell,patch(-3.72,.81,a-.13,b-.13,0,.13))
    p.add(i===7?shadow:shell,patch(-5.28,-3.83,a-.13,b-.13,0))
    p.add(light,patch(-3.72,-3.64,a-.13,b-.13,.012))
    p.add(light,patch(.92,1,a,b,.01))
    p.add(upper?alloy:light,patch(4.45,4.51,a,b,.012))
    for (const y of [-3.43,.51,4.08]) {
      const theta = a + .054 - (y < 0 ? .13 : 0)
      const r = radius(y)
      p.add(titanium,new T.OctahedronGeometry(.073),r*Math.sin(theta),y,r*Math.cos(theta))
    }
    for(let j=0;j<3;j++){
      const y=-4.12-.32*j
      p.add(space,patch(y-.19,y,a-.01,b-.23,.038))
      p.add(titanium,patch(y-.05,y,a-.01,b-.23,.05))
    }
  }
  // Split tail stabilizers on the racing models.
  if (kind!=='standard') {
    for (const d of [-1,1]) {
      const tip=kind==='italian'?6.6:6.2
      p.plate(shadow,[[3*d,1],[tip*d,-3.4],[tip*d,-5.9],[3*d,-4.7]],0,1.05,.17)
      p.plate(shell,[[3*d,1],[(tip-.25)*d,-3.35],[(tip-.25)*d,-5.35],[3*d,-4.3]],.61,.41,.08)
      p.box(accent,(tip-.45)*d,-4,.91,.48,1.85,.1)
    }
    p.add(accent,patch(-3.6,4.29,-.7,-.5,.07))
    if (kind==='italian') p.add(alloy,patch(-3.6,4.29,-.83,-.75,.07))
  }
  // Side inspection covers, ceramic marker bands and running lights.
  for(const a of [-1.17,1.94]) {
    const lens=(color:number|string,z:number,r1:number,r2:number,d:number)=>{
      const g=new T.CylinderGeometry(r1,r2,d,24).rotateX(Math.PI/2).rotateY(a)
      p.add(color,g,z*Math.sin(a),-.65,z*Math.cos(a))
    }
    lens(space,4.94,.96,1.24,.22)
    lens(titanium,5.11,.78,.92,.1)
    lens(shadow,5.21,.63,.7,.15)
    lens('#8eefff',5.31,.32,.48,.1)
    lens('#eefaff',5.39,.17,.17,.05)
    p.add(accent,patch(1.23,1.6,a-.19,a+.42,.029,.06))
    p.add(alloy,patch(1.78,1.9,a-.10,a+.53,.029,.02))
  }
  // Forward cannon and thermal breaks.
  p.cyl(bronze,0,7.39,0,.62,.91,.34,32)
  p.cyl(titanium,0,7.72,0,.44,.56,.41,24)
  p.cyl(space,0,7.95,0,.34,.43,.18,24)
  p.cyl('#b6f6ff',0,8.04,0,.24,.24,.08)
  // Exhaust bell, strakes and luminous annulus.
  p.cyl(0x162942,0,-5.86,0,2.58,1.33,1,32)
  p.cyl(bronze,0,-5.65,0,2.44,2.22,.21,36)
  p.cyl('#fc5d23',0,-6.26,0,1.6,1.43,.36,32)
  p.cyl(0x3b5169,0,-7.02,0,1.36,1.87,1.26,32)
  for (let i=0;i<16;i++){
    const a=i*tau/16,s=Math.sin(a),c=Math.cos(a)
    p.rod(i%2?0x8398ad:0x213148,[s*1.35,-6.46,c*1.35],[s*1.8,-7.62,c*1.8],.095)
  }
  p.cyl(0xb05d28,0,-7.71,0,1.88,2,.27,32)
  p.cyl('#f45315',0,-7.94,0,1.82,1.58,.26,32)
  p.cyl('#ffce71',0,-8.11,0,1.49,1.14,.32,32)
  p.ball('#ffffd6',0,-8.22,0,1.05,.37,1.05)
  const window=canopy(p)
  const model=p.build()
  model.add(window)
  model.name=kind+' jetpod'
  // Remap the lit paint and glass together, retaining the seams and the
  // reflections that distinguish the nose from the exhaust during a blink.
  const flash=new T.Uniform(false)
  for(const part of model.children){
    if(!(part instanceof T.Mesh) || !(part.material instanceof T.MeshPhongMaterial)) continue
    const m=part.material
    const shade=m.onBeforeCompile.bind(m), key=m.customProgramCacheKey()
    m.customProgramCacheKey=()=>key+'-pod-impact'
    m.onBeforeCompile=(shader,renderer)=>{
      shade(shader,renderer)
      shader.uniforms.hullHit=flash
      shader.fragmentShader='uniform bool hullHit;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        if(hullHit){
          float value=dot(outgoingLight,vec3(.29,.44,.27));
          vec3 hot=mix(vec3(.35,.002,.002),vec3(1.,.052,.008),smoothstep(.01,.32,value));
          outgoingLight=mix(hot,vec3(1.,.69,.12),smoothstep(.32,.93,value));
        }
        #include <opaque_fragment>`)
    }
  }
  return Object.assign(model,{flash})
}
