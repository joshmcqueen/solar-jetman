import * as THREE from 'three'
import { Parts } from './craftParts'

// Local dimensions are measured from the tips of the two landing beacons.
// The docking deck is 38 units below the tips and the feet are 102 below.
const ink = 0x0c1728, navy = 0x203653, steel = 0x54718c, alloy = 0x96afc6
const white = 0xe4f1f8, frost = 0xf6fcff, copper = 0xb15c27, gold = 0xffac40
const ice = '#b5faff', blue = '#20c9fb', amber = '#ffad37', hot = '#fff5b5'
type Paint = number | string

/** The bloom on the port windows is a single mesh. It doesn't require a
 * full-screen post-processing pass, or a point light per lamp. */
function portLights() {
  const vertices: number[] = [], colors: number[] = [], indices: number[] = []
  const segments = 24
  const light = (hex: string, x: number, y: number, rx: number, ry: number) => {
    const c = new THREE.Color(hex)
    const center = vertices.length / 3
    vertices.push(x, -y, 7.9)
    colors.push(c.r, c.g, c.b, .87)
    for (const [scale, alpha] of [[.24,.53], [.45,.21], [.68,.066], [.87,.014], [1,0]]) {
      const base = vertices.length / 3
      for (let i = 0; i < segments; i++) {
        const a = i * 2 * Math.PI / segments
        vertices.push(x + rx * scale * Math.cos(a), -y + ry * scale * Math.sin(a), 7.9)
        colors.push(c.r, c.g, c.b, alpha)
        const u = base + i, v = base + (i + 1) % segments
        if (base === center + 1) indices.push(center, u, v)
        else indices.push(u - segments, u, v, v, v - segments, u - segments)
      }
    }
  }
  function build() {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4))
    geo.setIndex(indices)
    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, toneMapped: false
    })
    return new THREE.Mesh(geo, mat)
  }
  return { light, build }
}

export function makeDock(): THREE.Group {
  const p = new Parts()
  const glows = portLights()
  // Turn a stepped metal profile around Y. Preserve its rounded highlights
  // while compressing depth so the landing craft can pass in front.
  function lathe(x: number, z: number, depth: number, y: number, r: number,
                 profile: [Paint, number, number][], n = 24) {
    for (const [paint, nextY, nextR] of profile) {
      const g = new THREE.CylinderGeometry(r, nextR, nextY - y, n, 1, true)
      // Compress only the positions. Keep the hull's round surface normals.
      const pos = g.getAttribute('position')
      for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getZ(i) * depth)
      p.add(paint, g, x, -(y + nextY) / 2, z)
      y = nextY
      r = nextR
    }
  }

  // The pressure hull and the central amber lift behind its guide rails.
  lathe(0, 0, .145, 38, 23, [
    [white, 39, 24], [steel, 40, 24], [alloy, 52, 31], [white, 53, 31.7],
    [navy, 55, 32], [ink, 70, 32], [steel, 72, 31], [alloy, 86, 17],
    [white, 87, 16], [navy, 88, 16], [steel, 93, 10], [ink, 94, 9]
  ], 40)
  for (const y of [55, 60, 65]) {
    lathe(0, 0, .145, y, 32, [
      [white, y + .6, 32.6], [alloy, y + 3.3, 32.6], [steel, y + 4.3, 32]
    ], 40)
  }
  p.box(navy, 0, -38.5, 1, 30, 1.4, 3)
  p.box(ice, 0, -37.55, 1, 27, .64, 3)
  glows.light(blue, 0, 37.6, 23, 5.5)
  p.plate(navy, [[-8,-38], [8,-38], [10,-53], [10,-84], [7,-92],
    [-7,-92], [-10,-84], [-10,-53]], 4.5, 1.2, .42)
  p.box(ink, 0, -69.8, 5.5, 14.8, 33, .5)
  p.box(copper, 0, -73.2, 5.84, 9.2, 24.8, .36)
  p.box('#fd6a13', 0, -73.2, 6.05, 6, 24.8, .18)
  p.box(amber, -.75, -73.2, 6.2, 2.95, 24.8, .18)
  p.box(hot, -2.45, -73.2, 6.25, .58, 24.8, .28)
  glows.light('#ff620d', 0, 73, 12, 23)
  for (let i = 0; i < 8; i++) {
    p.box(steel, 0, -54 - 4 * i, 6.5, 13.4, .5, .42)
    p.box(alloy, -5.9, -54 - 4 * i, 6.67, 2, .58, .44)
  }
  for (let i = 0; i < 4; i++) {
    p.box(steel, 0, -40 - 3.4 * i, 5.4, 13.8, 2.9, .5)
    p.box(white, 0, -39 - 3.4 * i, 5.7, 13.5, .71, .4)
  }
  p.box(ink, 0, -89.2, 5.9, 12, 2, .46)
  p.box(blue, 0, -89, 6.3, 8, .7, .36)

  // Radiators sweep outward from the twin spires. Both sides use the same
  // tooling, including the diagonal inlaid vanes and the armored leading edge.
  for (const s of [-1, 1]) {
    const plate = (paint: Paint, path: [number,number][], z: number, d: number, b = .14) =>
      p.plate(paint, path.map(([x,y]) => [s * x, -y] as [number,number]), z, d, b)
    const bar = (paint: Paint, x: number, y: number, z: number, w: number, h: number, d: number, a = 0) =>
      p.box(paint, x * s, -y, z, w, h, d, a * s)
    plate(ink, [[18,30], [80,30], [56,54], [31,54], [14,38]], -1, 3, .25)
    plate(steel, [[31,31], [78,31], [56,53], [42,53]], 1.1, .56)
    for (let i = 0; i < 9; i++) {
      const x = 35 + i * 4.25, h = Math.min(20, (74 - x) / 2)
      plate(i % 3 ? navy : ink, [[x,32], [x+2.65,32], [x+h+2.65,32+h], [x+h,32+h]], 1.53, .48)
    }
    plate(alloy, [[18,30], [34,30], [57,53], [31,53], [16,39]], 1.71, 1.05, .28)
    plate(white, [[19,31], [32,31], [53,52], [33,52], [23,44]], 2.43, .6)
    plate(alloy, [[27,33], [31,33], [39,41], [36,41]], 2.82, .28)
    plate(steel, [[34,47], [45,47], [49,51], [37,51]], 2.83, .3)
    for (let i = 0; i < 5; i++) bar(navy, 37+i*1.8, 49, 3.04, .93, 3.04, .32, .63)
    plate(gold, [[34,31], [37,31], [58,52], [55,52]], 2.56, .61)
    plate(ink, [[18,42], [35,42], [39,46], [19,46]], 3.18, 1)
    for (let i = 0; i < 5; i++) bar(i === 4 ? ice : blue, 20 + i * 3.4, 43.9, 3.78, 2.52, 1.15, .42)
    glows.light(blue, 26 * s, 43.9, 15, 4)
    bar(white, 58, 30.31, 1.88, 41, .81, .58)
    bar(gold, 75, 30.4, 2.3, 6, 1.16, .78)
    bar('#ff624a', 78.8, 30.4, 2.6, 1.7, 1.22, .89)
    glows.light('#ff4524', s * 79, 30.4, 5, 4)
    bar(white, 8.05, 70.1, 6.29, 1.22, 33.3, .85)
    bar(ink, 12.85, 62.8, 5.2, 5.4, 15.9, .8)
    for (let i = 0; i < 3; i++) bar(amber, 12.85, 58.3 + 4.6 * i, 5.85, 3.5, 1.5, .82, .43)
    plate(white, [[11,71], [30,71], [16,85], [11,85]], 4.4, 1.19)
    plate(steel, [[18,72], [28,72], [17,83], [17,80]], 5.15, .58)
    bar(gold, 13.4, 78.2, 5.38, 2, 12.2, .57)

    // Twin collector towers. A light between the stacked rings forms the
    // visual boundary of the tractor beam, leaving the landing lane open.
    const tower = s * 24
    lathe(tower, 0, .32, 0, .5, [
      [frost, 4.4, 7.77], [alloy, 5.6, 8], [ink, 6.7, 8], [gold, 7.4, 6.5],
      [steel, 10, 3.2], [blue, 11.14, 3.2], [navy, 13.3, 3.2],
      [white, 14.3, 6.45], [steel, 15.8, 6.45], [ink, 16.5, 6.45],
      [alloy, 18.35, 3.1], [ice, 19.55, 3.1], [navy, 21.8, 3.1],
      [alloy, 22.9, 5.7], [white, 28.2, 15.6], [alloy, 29.6, 16],
      [navy, 30.6, 16], [ink, 33.4, 14.55], [steel, 36.7, 11.2],
      [navy, 38.5, 9]
    ])
    bar(ice, 24, 30.53, 5.45, 24, .77, .62)
    bar(amber, 24, 6.21, 2.89, 13.75, .77, .63)
    p.ball(hot, tower, -.89, 1.2, 1.13, .94, .92)
    glows.light(blue, tower, 18.84, 11, 7)
    glows.light(amber, tower, .7, 7.6, 7.6)

    // Ribbed hoses behind the tanks and the pressure hull.
    for (const [a,b,y] of [[27,64,58],[22,62,74],[75,96,82]]) {
      p.cyl(navy, s * (a+b)/2, -y, -3, 3.35, 3.35, b-a, 12, Math.PI/2)
      for (let x = a+1; x <= b; x += 2.35)
        p.cyl(steel, s * x, -y, -3, 3.7, 3.7, 1.27, 12, Math.PI/2)
      bar(alloy, (a+b)/2, y-2.14, .05, b-a, .54, .34)
    }
    // The ground-contacting assemblies are three distinct rows at staggered
    // depths. Narrow bands and dark seams keep them legible at play size.
    const tank = s * 64
    lathe(tank, 0, .34, 54.5, 2.3, [
      [alloy, 60, 8.5], [ink, 61.5, 8.5], [white, 68.5, 15.5],
      [alloy, 70, 15.85], [navy, 72.3, 15.85], [ink, 96.7, 15.8],
      [ink, 99, 16], [navy, 102, 16]
    ])
    lathe(tank, 0, .34, 63.4, 10.6, [
      [navy, 64.5, 11.87], [steel, 65.8, 12.92], [white, 66.4, 13.36]
    ])
    for (let i = 0; i < 3; i++) bar(ice, 60+i*4, 71.2, 5.42, 2.75, .65, .36)
    for (let i = 0; i < 6; i++) {
      const y = 72.4 + 4 * i
      lathe(tank, 0, .34, y, 15.8, [
        [white, y+.6, 16.2], [i === 1 ? gold : alloy, y+3.3, 16.2], [navy, y+3.9, 15.8]
      ])
    }
    bar(navy, 64, 83, 5.53, 8.2, 26, .54)
    bar(ink, 64, 83, 5.96, 5.8, 21, .6)
    for (let i = 0; i < 7; i++) bar(i > 2 ? blue : steel, 64, 75.2 + i*2.61, 6.45, 3.51, 1.33, .5)
    glows.light(blue, tank, 87.4, 7, 13)
    lathe(s * 48, -3, .24, 78, 1.6, [
      [alloy, 85.5, 15.45], [navy, 87.2, 15.7], [steel, 100, 15.7], [ink, 102, 16]
    ])
    for (let y = 88; y < 100; y += 4)
      lathe(s * 48, -3, .24, y, 15.71, [[alloy, y+1.25, 16], [navy, y+2.3, 15.71]])
    lathe(s * 96, -2, .31, 78.5, 1.86, [
      [steel, 79.5, 3.65], [navy, 82.5, 4.78], [alloy, 86, 7.7],
      [ink, 87.4, 7.7], [white, 92.2, 15.8], [navy, 94.3, 15.8],
      [gold, 95.6, 12.4], [steel, 97, 9], [alloy, 100.5, 16], [ink, 102, 16]
    ])
    p.cyl(navy, s * 96, -82, 1.25, 3.24, 3.24, 1.1, 16, 0, Math.PI/2)
    p.cyl(alloy, s * 96, -82, 1.93, 2.52, 2.52, .71, 12, 0, Math.PI/2)
    p.cyl(gold, s * 96, -82, 2.52, 1.47, 1.47, .6, 6, 0, Math.PI/2)
    bar(amber, 96, 93.64, 3.1, 21, .72, .49)
  }
  const dock = p.build()
  dock.name = 'Mothership'
  const glow = glows.build()
  dock.add(glow)
  dock.userData.tick = (t: number) => {
    glow.material.opacity = .73 + .2 * Math.sin(t * 3.6)
  }
  return dock
}
