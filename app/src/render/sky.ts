import { Mesh, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three'
import { HEIGHT, WIDTH, type GameState } from '../types'
import { clouds, stars } from './skyTexture'

// Mist, ambient shadows, light slope, moon center, radius and ring slope.
const skies = [
  [0x32dfec, 0x063960,  0.43, -.41, .24, .157, 0], // Preludon
  [0x86baff, 0x202756, -0.27,  .54, .23, .126, .38],
  [0xf080d0, 0x371864,  0.26, -.45, .36, .243, 0],
  [0x496ccd, 0x111b3b, -0.56,  .28, .23, .085, 0],
  [0xff8b42, 0x601532,  0.65, -.39, .29, .145, -.19],
  [0xcce864, 0x0b4846, -0.31,  .34, .34, .057, 0],
  [0x63ffe1, 0x142b6b,  0.20, -.35, .18, .104, .42],
  [0xff68a0, 0x55195e, -0.36,  .70, .18, .250, -.57],
  [0xff5a3d, 0x4e1139, -0.64,  .40, .28, .163, 0],
  [0xffc075, 0x152f53,  0.47, -.31, .34, .113, .12],
  [0x8ffbca, 0x09445c, -0.50,  .48, .26, .127, 0],
  [0xc8acff, 0x172c68,  0.13, -.52, .42, .182, -.45],
  [0xffcf70, 0x451655,  0.52, -.63, .27, .272, 0],
]
const tunnelColors = [0x38fb87,0x508eff,0xff679f]

function planetFor(id:number) {
  if (id<=13) return id
  if (id<=26) return id-13 // Each vault keeps the palette of its parent planet.
  if (id===28 || id===29) return id===28 ? 5 : 9 // First exit from each junction.
  if (id>=30 && id<=42) return id-29
  return 1
}

const vertexShader = /* glsl */ `
  varying vec2 screen;
  void main() {
    screen = (uv - 0.5)*vec2(16./9.,1.);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
  }
`

const fragmentShader = /* glsl */ `
  varying vec2 screen;
  uniform sampler2D noiseMap;
  uniform sampler2D starMap;
  uniform vec2 offset;
  uniform vec3 mist, shadowColor;
  uniform vec4 moon;
  uniform float t, tilt, key, skyMode, reverse;
  const vec3 ice = vec3(.60,.88,1.);
  const vec3 warm = vec3(1.,.69,.38);

  vec4 cloud(vec2 p) { return texture2D(noiseMap,p); }
  float sat(float x) { return clamp(x,0.,1.); }

  // Diffuse sky radiance and clusters of stars are on independent planes.
  vec3 night(vec2 p) {
    vec2 v = p + vec2(0.002*t,0.);
    vec4 a = cloud(v*.56);
    vec4 b = cloud(v*1.21 + .14*a.rg);
    vec4 c = cloud(v*3.6 + .4*a.rg);
    float f = .12+(a.g*a.r+.12)*b.g+(.24*c.r+.16*c.b)*b.r;
    float band = exp(-5.*abs(p.y - .34*p.x + .16*a.r - .1));
    vec3 nebula = mix(vec3(.098,.16,.42),vec3(.035,.62,.9),b.g);
    nebula = mix(nebula,vec3(.6,.2,.4),sat(b.r*.9-.34*p.y-.3));
    vec3 col = vec3(.009,.02,.068)+ nebula*f*f*(.13+1.55*band);
    vec4 distant = texture2D(starMap, .79*p);
    vec4 near = texture2D(starMap, p*.51+.04);
    float sparkle = .78+.2*sin(2.*t+13.*b.r);
    col += (distant.r*ice+distant.g*vec3(.86,.8,.75))*(.2+1.4*f);
    col += (ice*near.b+.6*near.a*warm)*sparkle;
    col += warm*distant.b*.43;
    return col;
  }

  // Project a spherical body with turbulent cloud belts, a dark terminator
  // and a thin layer of atmosphere. Coordinates are in units of its radius.
  vec3 orb(vec3 col, vec2 p, vec3 light, vec3 hue, float seed) {
    float d = length(p);
    float air = max(0.,d-1.);
    float phase = sat(.45+.8*dot(p,light.xy));
    col += hue*phase*(.15*exp(-4.*air)+.72*exp(-45.*air));
    if (d<1.005) {
      float z = sqrt(max(0.,1.-d*d));
      vec3 n = vec3(p,z);
      vec2 q = mat2(.96,-.28,.28,.96)*p;
      q.x += z*.27+t*.008+seed;
      q.y += z*.22;
      vec4 a = cloud(q*.7);
      vec4 b = cloud(q*vec2(.74,2.8)+.11*a.rg);
      vec4 c = cloud(q*vec2(3.,11.)+.5*a.rg+.05*b.bg);
      float density = .38*a.g+.34*b.r+.2*c.g+.08*c.b;
      float lightness = dot(n,light);
      vec3 lit = mix(.27*hue,vec3(.97,.93,.85),sat((density-.32)*1.8));
      vec3 marine = vec3(.009,.024,.083) + hue*(.02+.045*density);
      vec3 face = mix(marine,lit,smoothstep(-.17,.78,lightness));
      face += phase*hue*(.8*exp(-7.*z)+.16*exp(-2.*z));
      col = mix(face,col,smoothstep(.992,1.005,d));
    }
    return col;
  }

  vec3 orbit(vec2 p) {
    bool title = skyMode==1.;
    vec2 drift = title ? .06*sin(vec2(.015,.023)*t) : offset*.014;
    vec2 v = p+drift;
    vec3 col = night(v);
    vec3 hue = title ? vec3(.20,.71,1.) : mix(ice,mist,.65);
    vec3 sun = normalize(vec3(-.62,.74,-.31));
    col = orb(col,(p-vec2(.58,.341)+drift*.2)/.059,sun,hue,6.);
    vec2 a = title ? vec2(.51,-.875) : vec2(-.47,-.954);
    vec2 q = p - a;
    q.y += .007*sin(.14*t);
    col = orb(col,q/(title ? 1.016 : .94),sun,hue,9.);
    if (title) {
      vec2 glow = q - vec2(-.438,.921);
      float d = length(glow);
      col += mix(hue,warm,.75)*(.6*exp(-9.*d)+.8*exp(-45.*d));
      col += vec3(.85,.96,1.)*.56*exp(-abs(glow.y)*540.-abs(glow.x)*5.);
      col *= mix(.24,1.,smoothstep(-.54,.16,p.x));
    }
    return col;
  }

  vec3 satellite(vec3 col, vec2 p) {
    vec2 q = (p-moon.xy)/moon.z;
    vec3 sun = normalize(vec3(-sign(moon.x)*.79,.59,-.29));
    col = orb(col,q,sun,mist,key);
    if (moon.w!=0.) {
      vec2 ring = mat2(1.,-moon.w,moon.w,1.)*q;
      float r = length(vec2(ring.x,ring.y*5.4));
      float edge = smoothstep(1.21,1.28,r)*(1.-smoothstep(1.79,1.96,r));
      float visible = max(smoothstep(.993,1.,length(q)),step(ring.y,0.));
      float bands = .34+.16*sin(r*20.)+.054*sin(r*94.)+.09*sin(r*171.);
      col += mix(mist,ice,.41)*visible*edge*bands;
    }
    return col;
  }

  // The mountain skyline and its adjacent strata are generated in parallax
  // space. They have no hard outlines or white highlights like solid terrain.
  vec3 landscape(vec3 col, vec2 p, float h, float fade) {
    vec2 v = p + vec2(offset.x*.075,key);
    vec4 cloudBank = cloud(v*vec2(.45,2.)+.003*t);
    vec3 haze = mix(shadowColor,mist,.7);
    col += haze*(.55+.26*cloudBank.g)*exp(-abs(h+.1)*3.);
    float ridges = cloud(vec2(v.x*.68,key)).r;
    float teeth = cloud(vec2(v.x*2.15,key)).g;
    float grit = cloud(vec2(v.x*7.,key)).b;
    float peak = ridges*.28+teeth*.075+grit*.021-.084;
    float side = h-peak;
    vec3 rock = mix(shadowColor*.47,haze,.16+.28*cloudBank.g);
    rock += mist*.25*exp(-abs(side)*60.)*teeth;
    col = mix(col,rock,1.-smoothstep(-.002,.002,side));
    return mix(col,shadowColor*.55,fade*.63);
  }

  // The exposed edges of the outcrops catch more light than the recesses.
  // Tilting the layers independently gives the walls a sense of scale.
  vec3 ridge(vec3 col, vec2 p, float strength, float aperture) {
    vec4 a = cloud(p*vec2(.39,1.7));
    vec4 b = cloud(p*vec2(1.61,3.)+.038*a.rg);
    float body = .5-.5*cos(9.3*p.x+.5*sin(7.*p.y)+1.1*a.g);
    float cut = .56*body+.31*a.r+.078*b.r+.052*b.b-aperture;
    float mask = smoothstep(-.004,.004,cut);
    float rim = exp(-36.*abs(cut));
    float vein = max(0.,b.g+.22*a.b-.39);
    vec3 face = mix(shadowColor*.55,shadowColor*.11,strength);
    face += mist*(.035*b.g*b.g+.43*rim*vein+.035*abs(a.g-.5));
    vec3 glow = mist*(.25*vein+.18*a.b)*exp(-14.*abs(cut));
    return mix(col+glow,face,mask);
  }

  vec3 land(vec2 p) {
    vec2 shift = offset;
    float h = p.y+.65*shift.y+.22;
    float fade = 1.-smoothstep(-.56,.23,h);
    vec2 v = p + vec2(.028*shift.x,.04*shift.y);
    vec3 col = shadowColor*.55;
    if (shift.y > -2.1) {
      vec2 uv = v + vec2(key,.29*key);
      col = night(uv)*.68;
      col = satellite(col,v);
      col = landscape(col,p,h,fade);
    }
    vec2 u = p+shift*.15+vec2(key*.27,key);
    vec4 fog = cloud(u*.62+vec2(.0014*t,0.));
    vec3 deep = shadowColor*.41+mist*(.021+.17*fog.g*fog.g+.045*fog.r);
    col = mix(col,deep,fade);
    vec2 near = p+shift*.25;
    near.x -= near.y*tilt;
    vec2 far = p+shift*.12;
    far.x += far.y*tilt*.72;
    col = ridge(col,far*vec2(.71,.26)+key,.3,1.2-.615*fade);
    col = ridge(col,near*vec2(.43,.17)-key,.9,1.3-.59*fade);
    vec4 vapor = cloud(.79*u+.13*fog.rg+vec2(.006*t,.008*t));
    float mistiness = vapor.g*vapor.r;
    col += mist*(.055+.30*(1.-smoothstep(-.62,-.13,p.y)))*mistiness*fade;
    float y = p.y*reverse;
    float k = (p.x-tilt*y+.008*sin(t*.5))/(1.22-.32*y)+.16*shift.x+.04*shift.y;
    vec4 beams = cloud(vec2(k,.029*key+.012*t));
    vec4 rays = cloud(vec2(k*2.2,.052*key+.005*t));
    float strength = beams.g*beams.g*(.13+.32*beams.b+.55*rays.g)*(1.+rays.b);
    float light = strength*(.05+.57*sat(y+.5))*(.08+.92*fade);
    col += mix(mist,ice,.43)*light;
    vec4 dust = texture2D(starMap,.58*(p+.33*shift)+vec2(-.008*t,-.012*t*reverse));
    col += (dust.a+.36*dust.r)*(.16+light+.68*mistiness)*mix(mist,ice,.52);
    return col;
  }

  vec3 cyberzone(vec2 p) {
    vec2 q = p+.15*offset;
    vec2 xy = mat2(.866,-.5,.5,.866)*q*8.;
    vec2 line = abs(fract(xy)-.5);
    float d = min(line.x,line.y);
    vec4 n = cloud(q*.63+.012*t);
    float flare = pow(.5+.5*sin(q.y*8.+q.x*6.-2.3*t),5.);
    vec3 neon = mix(vec3(.14,.62,1.),mist,.52);
    vec3 col = vec3(.018,.031,.105)+shadowColor*(.04+.36*n.r);
    col += neon*(.4+.9*flare)*(.04*exp(-d*7.)+.12*exp(-d*90.));
    col += ice*n.g*exp(-35.*length(line));
    col += night(p+.03*offset)*.32;
    return col;
  }

  vec3 tunnel(vec2 p) {
    vec2 q = p+offset*.23;
    vec4 n = cloud(vec2(q.x*.7,q.y*.065));
    float band = sin(10.*q.x+.7*q.y+n.g*2.);
    float ribbon = max(0.,band)*n.r+.4*n.b;
    // Keep the thin scan lines fixed during the high-speed part of the run.
    float bars = smoothstep(.55,.61,fract(p.y*48.));
    vec4 stars = texture2D(starMap,q*vec2(.88,.25));
    vec3 col = vec3(.009,.016,.06) + mist*(.08+.24*ribbon)*(.62+.38*bars);
    col += night(p+offset*.046)*.54;
    col += (stars.r+stars.a)*mix(ice,mist,.6)*.68;
    return col;
  }

  void main() {
    vec3 col;
    if (skyMode==0.) col = land(screen);
    else if (skyMode==3.) col = cyberzone(screen);
    else if (skyMode==4.) col = tunnel(screen);
    else col = orbit(screen);
    col *= 1.-.29*dot(screen,screen);
    // The palette is display-referred, convert once at the output boundary.
    gl_FragColor = sRGBTransferEOTF(vec4(max(col,vec3(0.)),1.));
    #include <colorspace_fragment>
  }
`

function rgb(v:Vector3,hex:number) {
  v.set((hex>>16)&255,(hex>>8)&255,hex&255).multiplyScalar(1/255)
}

export class Sky {
  private uniforms = {
    noiseMap: {value:clouds()}, starMap:{value:stars()}, offset:{value:new Vector2()},
    mist:{value:new Vector3()}, shadowColor:{value:new Vector3()}, moon:{value:new Vector4()},
    tilt:{value:0}, key:{value:0}, skyMode:{value:0}, reverse:{value:1}, t:{value:0}
  }
  private plane = new Mesh(new PlaneGeometry(WIDTH+0.03,HEIGHT+0.03),
    new ShaderMaterial({uniforms:this.uniforms, vertexShader,fragmentShader,depthWrite:false,toneMapped:false}))

  constructor(scene:Scene) {
    this.plane.name='Distant sky'
    this.plane.renderOrder=900 // Early depth tests skip pixels hidden behind solid rock.
    scene.add(this.plane)
  }

  update(s:GameState,time:number,space:boolean) {
    const u=this.uniforms, {level,camera}=s
    const id = level.id
    const vault = id>=14 && id<=26
    const [mist,shadow,tilt,mx,my,radius,ring]=skies[planetFor(id)-1]
    const tunnel = tunnelColors[id-43]
    rgb(u.mist.value,tunnel ?? mist)
    rgb(u.shadowColor.value,shadow)
    u.moon.value.set(mx,my,radius,ring)
    u.tilt.value=tilt
    u.reverse.value=level.gravity<0 ? -1 : 1
    u.t.value=time
    const finale = id===27 && (s.mode==='finale' || s.mode==='pause')
    // The title can resume while the last room is still present.
    u.skyMode.value = space && !finale ? 1 : id>=43 ? 4 : id>=30 ? 3 : id>=27 ? 2 : 0
    u.key.value=(id-1)*.721
    const horizon=vault ? -3*HEIGHT : level.dock.y
    u.offset.value.set((camera.x-level.dock.x)/HEIGHT,(horizon-camera.y)/HEIGHT)
    this.plane.position.set(camera.x,-camera.y,-228)
  }

  dispose() {
    this.plane.removeFromParent()
    this.plane.geometry.dispose()
    this.plane.material.dispose()
    this.uniforms.noiseMap.value.dispose()
    this.uniforms.starMap.value.dispose()
  }
}
