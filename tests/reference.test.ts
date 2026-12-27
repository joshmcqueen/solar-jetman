import assert from 'node:assert/strict'
import test from 'node:test'
import { FixedClock } from '../app/src/clock'
import { Game } from '../app/src/game'
import { newProgress } from '../app/src/economy'
import { idle } from '../app/src/types'

// Measurements from controlled launch maneuvers. All coordinates are in
// world pixels. Each duration is a count of two-frame physics updates.
// L and R steer, B thrusts, and a bare duration means coast.
type Sample = [path:string, x:number, y:number, vx:number, vy:number, heading:number, fuelSpent:number]
const maneuvers: Sample[] = [
  ['30',                635,          149.6328125,    0, -324,  0,    0],
  ['B30',               635,          122.5625,       0, -768,  0,   60],
  ['R30',               635,          149.6328125,    0, -324, 30,    0],
  ['L8 B22',            620.5625,     149.6328125, -352, -324, 24,   44],
  ['RB30',              644.73828125, 150.5,          3, -293, 30,   60],
  ['R5 B5 2 BL10 8',    640.828125,   139.75,        52, -494, 27,   30],
  ['BL7 5 BR8 R10',     624.9609375,  137.359375,  -122, -492, 11,   30],
  ['L16 B14',           635,          155.37109375,   0,  -99, 16,   28],
  ['R12 B14 L4',        641.31640625, 156.015625,   154, -169,  8,   28],
  ['B4 L6 B8 R6 B6',    628.21875,    138.9140625, -112, -532,  0,   36],
  ['R4 B26',            648.96484375, 135.66796875, 286, -610,  4,   52],
  ['R8 B6 16',          641.9375,     149.6328125,   96, -324,  8,   12],
  ['BR2 BL10 10 BR8',   628.078125,   136.0859375, -144, -540,  0,   40],
  // Clips the left docking tower before leaving the bay.
  ['BL10 B6 BR10 4',    628.84375,    143.27734375,-128, -432,  0, 1892],
]

function launch(planet=1) {
  const game = new Game()
  game.begin({...newProgress(), planet})
  game.fly()
  return game
}

function replay(path:string, hz:number) {
  const game = launch()
  const clock = new FixedClock()
  for (const segment of path.split(' ')) {
    const steps = Number(segment.replace(/[LRB]/g, ''))
    const input = {
      ...idle(), left:segment.includes('L'), right:segment.includes('R'), thrust:segment.includes('B'),
    }
    for (let frame=0; frame<steps*hz/30; frame++) clock.advance(1/hz, () => game.step(input))
  }
  assert.equal(game.s.tick, 60, path)
  return game.s.player
}

test('Preludon launch paths stay within one pixel after one second at both refresh rates', () => {
  for (const [path,x,y,vx,vy,heading,fuelSpent] of maneuvers) {
    const p = replay(path, 60)
    assert.deepEqual(replay(path, 120), p, path)
    assert.ok(Math.abs(p.x-x)<=1 && Math.abs(p.y-y)<=1, path+' position')
    // Velocity uses 1/256 pixel per physics update. Fuel uses a 224 x 256 tank.
    assert.ok(Math.abs(p.vx*512-vx)<=1 && Math.abs(p.vy*512-vy)<=1, path+' velocity')
    assert.equal(Math.round(p.angle*16/Math.PI)&31, heading, path+' heading')
    assert.equal(Math.round((1-p.fuel/p.maxFuel)*224*256), fuelSpent, path+' fuel')
  }
})

test('All thirteen launches match one second of coasting, including the inverted planet', () => {
  const coordinates = [
    [635,149.6328125], [1659,156.8984375], [379,153.265625], [507,149.6328125],
    [1915,160.53125], [1659,548.1640625], [1915,160.53125], [1531,135.1015625],
    [1019,540.8984375], [1275,31.5234375], [2299,171.4296875], [635,1202.6953125],
    [2939,160.53125],
  ]
  coordinates.forEach(([x,y], index) => {
    const game = launch(index+1)
    for (let frame=0; frame<60; frame++) game.step()
    assert.deepEqual([game.s.player.x,game.s.player.y], [x,y], game.s.level.name)
  })
})

test('Unassisted return to the Preludon dock takes 323 physics updates', () => {
  const game = launch()
  for (let frame=0; frame<645; frame++) game.step()
  assert.equal(game.s.mode,'flight')
  game.step()
  assert.equal(game.s.mode,'dock')
})
