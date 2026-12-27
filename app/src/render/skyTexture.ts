import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three'

// Both atlases are periodic. Mipmapping keeps the glints and ridgelines stable
// when playing at fractional device scales.
function tiled(pixels:Uint8Array, size:number) {
  const tex = new DataTexture(pixels,size,size)
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.magFilter = LinearFilter
  tex.minFilter = LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  return tex
}

function prng(seed:number) {
  return () => {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    return (seed >>> 0) / 4294967296
  }
}

/** Bake several octaves of noise once, shared by the gas, rock and light. */
export function clouds() {
  const n = 512
  const data = new Uint8Array(n*n*4)
  const sum = new Float32Array(n*n)
  const rng = prng(7193)
  const cell = new Float32Array(n*n)
  for (let channel=0; channel<3; channel++) {
    sum.fill(0)
    let amplitude = channel===2 ? 100 : 87
    for (let m = channel===2 ? 32 : 4; m<=n; m*=2) {
      for (let i=0; i<m*m; i++) cell[i] = (rng()*2-1)*amplitude
      const mask=m-1, step=m/n
      for (let y=0; y<n; y++) {
        const sy=y*step, cy=sy|0, ya=cy*m, yb=((cy+1)&mask)*m
        const t = sy-cy, w=t*t*(3-2*t)
        for (let x=0; x<n; x++) {
          const sx=x*step, xa=sx|0, xb=(xa+1)&mask
          const a = cell[xa+ya]*(1-w)+cell[xa+yb]*w
          const b = cell[xb+ya]*(1-w)+cell[xb+yb]*w
          const u = sx-xa
          sum[x+y*n] += a+(b-a)*u*u*(3-2*u)
        }
      }
      amplitude *= 0.62
    }
    for (let j=0; j<sum.length; j++) data[j*4+channel] = Math.max(0,Math.min(255,127+sum[j]))
  }
  for (let i=3; i<data.length; i+=4) data[i]=rng()*256
  return tiled(data,n)
}

export function stars() {
  const n = 1024
  const pixels = new Uint8Array(n*n*4)
  const rng = prng(5093)
  // Independent channels let nearby motes twinkle out of phase with stars.
  for (let i=0; i<4250; i++) {
    const x=(rng()*n)|0, y=(rng()*n)|0, a=rng()
    const channel = i<1550 ? 0 : i<3000 ? 1 : i<3056 ? 2 : 3
    const glint = channel===2
    const reach = glint ? 25 : 3
    const size = glint ? 1.65 : 0.72
    const light = (0.13+a*a*0.87)*(glint ? 1.9 : 1)
    for (let dy=-reach; dy<=reach; dy++) {
      for (let dx=-reach; dx<=reach; dx++) {
        const r2 = dx*dx+dy*dy
        let v = Math.exp(-r2/(size*size))
        if (glint) {
          v += 0.11*Math.exp(-r2/80)
          v += 0.43*Math.exp(-r2/52 - 1.6*Math.abs(dx*dy))
        }
        const k=(((y+dy)&(n-1))*n+((x+dx)&(n-1)))*4+channel
        pixels[k] = Math.min(255,pixels[k]+v*light*255)
      }
    }
  }
  return tiled(pixels,n)
}
