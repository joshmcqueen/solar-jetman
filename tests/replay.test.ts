import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { FixedClock } from '../app/src/clock'
import { Game } from '../app/src/game'
import { idle, type Input } from '../app/src/types'

// One [duration in 60 Hz ticks, held buttons] pair per input change.
// A search over possible controls produced the replay. It starts at the
// title and supplies ordinary button presses only, including menu choices.
const replay: [number, string][] = JSON.parse(
  readFileSync(new URL('./replays/preludon.json', import.meta.url), 'utf8')
)

function play(refreshRate: 60 | 120) {
  const game = new Game()
  const clock = new FixedClock()
  const deliveries: string[] = []
  const hooks: string[] = []
  let gems = 0, bonus = 0
  for (const [duration, chord] of replay) {
    const input = idle()
    if (chord) for (const key of chord.split('+')) {
      assert.ok(Object.hasOwn(input, key))
      input[key as keyof Input] = true
    }
    for (let frame = 0; frame < duration * refreshRate / 60; frame++) {
      clock.advance(1 / refreshRate, () => {
        game.step(input)
        for (const event of game.s.events) {
          if (event.type === 'deliver') deliveries.push(event.kind!)
          if (event.type === 'hook') hooks.push(event.kind!)
          if (event.type === 'pickup' && event.kind === 'crystal') gems++
          if (event.type === 'bonusComplete') bonus = event.value!
          assert.notEqual(event.type, 'eject')
        }
      })
    }
  }
  assert.deepEqual(hooks, ['shield', 'cell', 'part'])
  assert.deepEqual(deliveries, hooks)
  assert.equal(gems, 10)
  assert.equal(bonus, 2000)
  assert.equal(game.s.mode, 'shop')
  assert.equal(game.s.progress.planet, 2)
  assert.equal(game.s.progress.money, 3000)
  assert.deepEqual(game.s.progress.parts, [1])
  return game
}

test('Preludon from title to a perfect Cyberzone and Mexomorf using only buttons', () => {
  const game = play(60)
  assert.deepEqual(game.s, play(120).s)
  const tap = (key: keyof Input, ticks = 1) => {
    for (let n = 0; n < ticks; n++) game.step({ ...idle(), [key]: true })
    game.step(idle())
  }
  tap('start') // Homing Missiles
  for (let i = 0; i < 4; i++) tap('down')
  tap('start') // Mapping Device
  tap('back')
  assert.equal(game.s.progress.money, 1100)
  tap('start') // Land
  tap('start') // Skip descent
  tap('start') // Equip pod
  tap('start') // Mount missiles
  tap('back')  // Launch
  assert.equal(game.s.mode, 'flight')
  assert.equal(game.s.level.name, 'Mexomorf')
  assert.equal(game.s.progress.weapon, 'homing')
  tap('start')
  tap('select')
  assert.equal(game.s.mode, 'map')
  tap('select')
  tap('start')
  tap('down', 36)
  assert.ok(game.s.player.shield)
  tap('up')
  assert.ok(!game.s.player.shield)
  game.step({ ...idle(), select: true, fire: true })
  assert.ok(game.s.shots.some(s => s.kind === 'homing'))
})

test('Fly both planets from title, tow Mexomorf’s map past the waterline and leave with two parts', () => {
  const game = play(60)
  const route: [number, string][] = JSON.parse(
    readFileSync(new URL('./replays/mexomorf.json', import.meta.url), 'utf8')
  )
  const deliveries: string[] = []
  let deepest = 0, lifted = false, perfect = false
  for (const [count, chord] of route) {
    const input = idle()
    if (chord) for (const key of chord.split('+')) input[key as keyof Input] = true
    for (let i = 0; i < count; i++) {
      game.step(input)
      const { player, cargo, events, level } = game.s
      const tow = cargo.find(c => c.id === player.tow)
      if (tow?.kind === 'map') {
        deepest = Math.max(deepest, tow.y - level.water[0].y)
        if (player.boosting && player.vy < 0) lifted = true
      }
      for (const e of events) {
        if (e.type === 'deliver') {
          deliveries.push(e.kind!)
          if (e.kind === 'map') {
            assert.ok(level.warps.some(w => w.kind === 'wormhole' && e.x === w.x && e.y === w.y))
          }
        }
        if (e.type === 'bonusComplete' && e.value === 2000) perfect = true
        assert.notEqual(e.type, 'eject')
      }
    }
  }
  assert.deepEqual(deliveries, ['booster', 'cell', 'cell', 'cell', 'map', 'part'])
  assert.ok(deepest > 0 && lifted && perfect)
  assert.equal(game.s.mode, 'briefing')
  assert.equal(game.s.level.name, 'Omebru')
  assert.deepEqual(game.s.progress.parts, [1, 2])
  assert.equal(game.s.progress.lives, 4)
  assert.equal(game.s.progress.money, 4500)
  for (const item of ['engine', 'booster', 'map', 'shield'] as const) {
    assert.ok(game.s.progress.equipped.includes(item))
  }
})

// Each segment starts exactly where the last stops. This checks planet handoffs,
// including the loadout presented after a shop, without loading checkpoints.
const opening = ['preludon', 'mexomorf', '03', '04', '05', '06', '07']
function campaign(files: string[], expectedScore: number) {
  const game = new Game()
  let underwater = false
  let hits = 0
  for (const name of files) {
    const route: [number, string][] = JSON.parse(
      readFileSync(new URL('./replays/' + name + '.json', import.meta.url), 'utf8')
    )
    const planet = game.s.progress.planet
    const quota = game.s.level.cells
    let cells = 0, parts = 0, perfect = false
    for (const [count, chord] of route) {
      assert.ok(Number.isInteger(count) && count > 0)
      const input = idle()
      if (chord) for (const key of chord.split('+')) {
        assert.ok(Object.hasOwn(input, key))
        input[key as keyof Input] = true
      }
      for (let n = 0; n < count; n++) {
        game.step(input)
        const { player, events } = game.s
        if (player.underwater && player.tow !== null) underwater = true
        for (const e of events) {
          if (e.type === 'deliver' && e.kind === 'cell') cells++
          if (e.type === 'deliver' && e.kind === 'part') parts++
          if (e.type === 'bonusComplete' && e.value === 2000) perfect = true
          if (e.type === 'bossHit') hits++
          if (e.type === 'eject') assert.fail('Pod lost during ' + name)
        }
      }
    }
    if (name === 'victory') continue
    if (name === '08-warp') {
      assert.equal(game.s.progress.planet, 13)
      assert.equal(game.s.progress.parts.length, 10)
      continue
    }
    assert.equal(cells, quota, 'Fuel cells on ' + name)
    assert.equal(parts, 1, 'Ship part on ' + name)
    if (planet === 12) assert.equal(game.s.mode, 'assembly')
    else {
      assert.ok(perfect, 'Ten gems on ' + name)
      assert.equal(game.s.progress.planet, planet === 13 ? 12 : planet + 1)
    }
  }
  assert.ok(underwater)
  assert.equal(hits, 50)
  assert.equal(game.s.mode, 'ending')
  assert.equal(game.s.progress.score, expectedScore)
}

test('Button replay clears all 12 regular planets, every Cyberzone gem and the final boss', () => {
  campaign([...opening, '08', '09', '10', '11', '12', 'victory'], 23425)
})

test('Button replay catches the drifting portal on planet 8 and clears Urownd, Miplezur and the finale', () => {
  campaign([...opening, '08-warp', '13', '12', 'victory'], 17350)
})
