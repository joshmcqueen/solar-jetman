import assert from 'node:assert/strict'
import test from 'node:test'
import { solid } from '../app/src/collision'
import { levels } from '../app/src/levels'
import type { Level, Point } from '../app/src/types'

function inBounds(l:Level, p:Point) {
  return p.x >= 0 && p.x <= l.width && p.y >= 0 && p.y <= l.height
}

test('All room records have stable IDs, open arrivals and in-bounds game objects', () => {
  assert.equal(levels.length, 42)
  for (const [index, l] of levels.entries()) {
    assert.equal(l.id, index + 1)
    assert.ok(l.activation && l.activation > 0, l.name)
    assert.ok(Number.isFinite(l.gravity))
    assert.ok(!solid(l, l.dock.x, l.dock.y, 7), l.name + ' arrival')
    for (const p of [...l.cargo, ...l.warps]) {
      assert.ok(!solid(l, p.x, p.y), l.name + ' buried ' + p.kind)
    }
    for (const e of l.enemies) {
      assert.ok(inBounds(l, e), l.name + ' ' + e.kind)
      assert.ok(e.variant && e.variant > 0)
    }
    for (const w of l.warps) {
      assert.ok(w.exit || (w.to && levels[w.to - 1]), l.name + ' invalid warp')
      if (w.exit) assert.ok(!solid(l, w.exit.x, w.exit.y), l.name + ' blocked warp exit')
    }
  }
})

test('Rock polygons have unique vertices, consistent winding and no duplicate directed edges', () => {
  for (const l of levels) {
    const edges = new Set<string>()
    for (const ring of l.solids) {
      const points = new Set<string>()
      let area = 0
      let prev = ring[ring.length - 1]
      for (const p of ring) {
        assert.ok(inBounds(l, p), l.name)
        const key = p.x + ',' + p.y
        assert.ok(!points.has(key), l.name + ' repeated vertex ' + key)
        points.add(key)
        const edge = prev.x + ',' + prev.y + '>' + key
        assert.ok(!edges.has(edge), l.name + ' duplicate edge ' + edge)
        edges.add(edge)
        area += prev.x * p.y - prev.y * p.x
        prev = p
      }
      assert.ok(area > 0, l.name + ' reversed or degenerate polygon')
    }
  }
})

test('The three submerged regions allow entry and the nine reservoir surfaces stop the pod', () => {
  let submerged = 0, reservoirs = 0
  for (const l of levels.slice(0, 13)) {
    for (const r of l.water) {
      assert.ok(inBounds(l, r) && inBounds(l, { x:r.x+r.width, y:r.y+r.height }))
      let open = false
      for (let x = r.x + 8; x < r.x + r.width; x += 16) {
        if (!solid(l, x, r.y + 8, 7)) {
          open = true
          break
        }
      }
      if ([4, 7, 12].includes(l.id)) {
        assert.ok(open, l.name + ' sealed waterline')
        submerged++
      } else {
        assert.ok(!open, l.name + ' open reservoir')
        reservoirs++
      }
    }
  }
  assert.deepEqual([submerged, reservoirs], [3, 9])
})
