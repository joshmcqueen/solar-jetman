import assert from 'node:assert/strict'
import { test } from 'node:test'
import { collide, solid } from '../app/src/collision'
import type { Level, Point } from '../app/src/types'

function map(...solids: Point[][]): Level {
  return {
    id: 1, name: 'Test', width: 200, height: 100, gravity: 0,
    dock: {x: 16, y: 16}, solids, water: [], cargo: [], enemies: [], warps: [], cells: 0
  }
}
const box = (x: number, y: number, w: number, h: number) => [
  {x, y}, {x: x+w, y}, {x: x+w, y: y+h}, {x, y: y+h}
]
function near(a: number, b: number) {
  assert.ok(Math.abs(a-b) < 0.0001, `expected ${a} ≈ ${b}`)
}

test('circles hit wall faces and round corners at their true Euclidean radius', () => {
  const level = map(box(90, 32, 30, 40))
  assert.equal(solid(level, 95, 45), true)
  assert.equal(solid(level, 90, 45), true)
  assert.equal(solid(level, 120, 72), true)
  assert.equal(solid(level, 90, 26, 6), true)
  assert.equal(solid(level, 87, 28, 5), true)
  assert.equal(solid(level, 86, 28, 5), false)
  assert.equal(solid(level, 90, 25, 6), false)
})

test('wall impact halves only the normal velocity, no repeated rebound', () => {
  const level = map(box(90, 30, 30, 40).reverse())
  const b = { x: 86, y: 45, vx: 0.75, vy: -0.25 }
  assert.equal(collide(level, b, 6), 0.75)
  near(b.x, 84)
  assert.equal(b.y, 45)
  assert.equal(b.vx, -0.375)
  assert.equal(b.vy, -0.25)
  assert.equal(collide(level, b, 6), 0)
  b.x = 85
  assert.equal(collide(level, b, 6), 0)
  near(b.x, 84)
  assert.equal(b.vx, -0.375)
})

test('sloped rock reflects along its normal and returns incident speed', () => {
  const level = map([{ x: 60, y: 90 }, { x: 140, y: 10 }, { x: 140, y: 90 }])
  const b = { x: 100, y: 45, vx: 1, vy: 1 }
  near(collide(level, b, 6), Math.SQRT2)
  near(b.x + b.y, 150 - 6 * Math.SQRT2)
  near(b.vx, -0.5)
  near(b.vy, -0.5)
  assert.equal(solid(level, b.x, b.y, 6), false)
})

test('concave bend resolves both faces and reports the strongest hit once', () => {
  const level = map(box(100, 0, 100, 100), box(0, 50, 100, 50))
  const b = { x: 98, y: 47, vx: 0.5, vy: 1.5 }
  near(collide(level, b, 5), 1.5)
  near(b.x, 95)
  near(b.y, 45)
  near(b.vx, -0.25)
  near(b.vy, -0.75)
  assert.equal(solid(level, b.x, b.y, 5), false)
})

test('underground spawn exits across an exposed edge, never through a shared seam', () => {
  const level = map(box(20, 20, 60, 50), box(80, 20, 60, 50))
  const b = { x: 79, y: 24, vx: 0, vy: 0 }
  assert.equal(collide(level, b, 6), 0)
  near(b.x, 79)
  near(b.y, 14)
  assert.equal(solid(level, b.x, b.y, 6), false)
})

test('the acute notch in a vault cannot trap a suited pilot against either slope', () => {
  const level = map(
    [{x: 0, y: 0}, {x: 100, y: 0}, {x: 84, y: 32}, {x: 0, y: 32}],
    [{x: 100, y: 0}, {x: 200, y: 0}, {x: 200, y: 32}, {x: 116, y: 32}]
  )
  const b = { x: 99.3, y: 10.25, vx: -0.78, vy: -1.47 }
  assert.ok(collide(level, b, 5) > 0)
  assert.equal(solid(level, b.x, b.y, 5), false)
  assert.ok(b.vy > 0)
})

test('closed bounds bounce, wrapped boundaries preserve velocity and check adjacent terrain', () => {
  const level = map(box(1, 24, 24, 24))
  const b = { x: -1, y: 20, vx: -1.5, vy: 0 }
  assert.equal(collide(level, b, 2), 1.5)
  near(b.x, 2)
  near(b.vx, 0.75)
  level.wrap = true
  Object.assign(b, { x: -1, y: 20, vx: -1.5 })
  assert.equal(collide(level, b, 2), 0)
  near(b.x, 199)
  near(b.vx, -1.5)
  Object.assign(b, { x: 399, y: 32, vx: 1 })
  assert.equal(solid(level, -1, 32, 4), true)
  assert.equal(collide(level, b, 4), 1)
  near(b.x, 197)
  near(b.vx, -0.5)
  b.y = 99
  b.vy = 0.25
  assert.equal(collide(level, b, 4), 0.25)
  near(b.y, 96)
})
