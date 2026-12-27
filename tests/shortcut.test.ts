import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Game } from '../app/src/game'
import { idle, type Input } from '../app/src/types'

// The orb stays open while we recover the shield. On Chorlton we have no
// booster. Drop a cell in the high passage, turn around and grab it at speed
// to clear the ridge. Save the new thrusters for Urownd after the second warp.
test('From title through both planet skips to victory with the standard pod', () => {
  const game = new Game()
  const planets = [1]
  const skips: number[] = []
  const cells: number[] = []
  const parts: number[] = []
  const perfect: number[] = []
  let hits = 0
  for (const name of ['shortcut','victory']) {
    const path = new URL('./replays/' + name + '.json', import.meta.url)
    const route: [number,string][] = JSON.parse(readFileSync(path, 'utf8'))
    for (const [duration, chord] of route) {
      assert.ok(Number.isInteger(duration) && duration > 0)
      const input = idle()
      if (chord) for (const key of chord.split('+')) {
        assert.ok(Object.hasOwn(input, key))
        input[key as keyof Input] = true
      }
      for (let frame = 0; frame < duration; frame++) {
        game.step(input)
        const { progress, events } = game.s
        if (progress.planet !== planets.at(-1)) {
          planets.push(progress.planet)
          assert.equal(progress.pod, 'standard')
          assert.deepEqual(progress.equipped, ['shield'])
          assert.equal(progress.parts.length, progress.planet === 13 ? 10 : progress.planet - 1)
        }
        for (const e of events) {
          if (e.type === 'travel' && e.kind === 'warp') skips.push(e.value!)
          if (e.type === 'deliver' && e.kind === 'cell') cells.push(progress.planet)
          if (e.type === 'deliver' && e.kind === 'part') {
            parts.push(progress.planet)
            assert.equal(progress.equipped.includes('double'), progress.planet !== 7)
          }
          if (e.type === 'bonusComplete' && e.value === 2000) perfect.push(progress.planet)
          if (e.type === 'bossHit') hits++
          if (e.type === 'eject' || e.type === 'death') assert.fail('Lost the pod on planet ' + progress.planet)
        }
      }
    }
    if (name === 'shortcut') {
      assert.equal(game.s.mode, 'assembly')
      assert.equal(game.s.progress.lives, 4)
      assert.deepEqual(game.s.progress.parts, [1,2,3,4,5,6,7,8,9,10,11,12])
    }
  }
  assert.deepEqual(planets, [1,7,8,13,12])
  assert.deepEqual(skips, [7,13])
  assert.deepEqual(cells, [7,7,7,13,13,13,13,12,12,12,12])
  assert.deepEqual(parts, [7,13,12])
  assert.deepEqual(perfect, [7,13])
  assert.equal(hits, 50)
  assert.equal(game.s.mode, 'ending')
  assert.equal(game.s.progress.score, 4940)
})
