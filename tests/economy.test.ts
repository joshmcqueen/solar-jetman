import assert from 'node:assert/strict'
import test from 'node:test'
import {
  advance, award, awardPoints, buy, canEquip, decode, deserialize, encode, equip, gear,
  losePod, newProgress, serialize, stock, unload,
} from '../app/src/economy.ts'
import type { Gear } from '../app/src/types.ts'
import { Game } from '../app/src/game.ts'

function shop(planet: number) {
  const p = newProgress()
  advance(p, planet)
  awardPoints(p, 100_000)
  return p
}

test('Trading Posts alternate pods and maps, in cartridge display order', () => {
  const first = ['homing', 'timed', 'bullets', 'engine']
  const second = ['homing', 'anti', 'timed', 'multi', 'bullets', 'superShield', 'engine']
  const third = ['homing', 'anti', 'timed', 'star', 'multi', 'bullets', 'superShield', 'killer', 'engine', 'double']
  const last = ['homing', 'anti', 'smart', 'timed', 'star', 'multi', 'bullets', 'powerBullets',
    'superShield', 'killer', 'engine', 'double']
  const pods = ['nippon', 'italian']
  const maps = ['map', 'navigator']
  for (const id of [1, 3, 5, 7, 9, 11, 13]) assert.deepEqual(stock(shop(id)), [])
  assert.deepEqual(stock(shop(2)), [...first, 'map'])
  assert.deepEqual(stock(shop(4)), [...second, ...pods])
  assert.deepEqual(stock(shop(6)), [...second, ...maps])
  assert.deepEqual(stock(shop(8)), [...third, ...pods])
  assert.deepEqual(stock(shop(10)), [...last, ...maps])
  assert.deepEqual(stock(shop(12)), [...last, ...pods])
  assert.deepEqual(stock(shop(12)).map(g => gear[g].price), [
    400, 1000, 2500, 150, 400, 400, 800, 1600, 500, 800, 500, 1000, 10000, 25000,
  ])
  assert.deepEqual(stock(shop(6)).slice(-2).map(g => gear[g].price), [1500, 5000])
})

test('One points account, no overspending, off-catalog purchases or tenth pack', () => {
  const p = newProgress()
  advance(p, 2)
  assert.equal(p.lives, 4)
  assert.equal(buy(p, 'map'), false)
  assert.equal(buy(p, 'multi'), false)
  assert.equal(buy(p, 'shield'), false)
  assert.equal(p.score, 1000)
  assert.ok(buy(p, 'homing'))
  assert.equal(p.score, 600)
  assert.ok(buy(p, 'homing'))
  assert.equal(p.money, 200)
  assert.equal(buy(p, 'homing'), false)
  awardPoints(p, 2800)
  for (let i = 0; i < 7; i++) assert.ok(buy(p, 'homing'))
  assert.equal(p.score, 200)
  assert.equal(p.owned.homing, 9)
  awardPoints(p, 200)
  assert.equal(buy(p, 'homing'), false)
  assert.equal(p.score, 400)
  assert.equal(p.score, p.money)
  assert.deepEqual(canEquip(p), ['homing'])
})

test('Permanent gear takes effect immediately, survives ejection and hides obsolete offers', () => {
  const p = shop(4)
  award(p, { kind: 'shield' })
  award(p, { kind: 'booster' })
  assert.ok(buy(p, 'nippon'))
  assert.equal(p.pod, 'nippon')
  assert.equal(buy(p, 'nippon'), false)
  assert.ok(buy(p, 'italian'))
  assert.equal(p.pod, 'italian')
  assert.equal(buy(p, 'nippon'), false)
  advance(p, 6)
  assert.ok(buy(p, 'navigator'))
  assert.equal(buy(p, 'map'), false)
  assert.equal(buy(p, 'navigator'), false)
  losePod(p, true)
  assert.deepEqual(p.equipped, ['shield', 'booster', 'italian', 'navigator'])
  assert.deepEqual(canEquip(p), [])
  assert.equal(p.score, 61000)
})

test('Mexomorf approach and game over show the balance after shopping', () => {
  const p = newProgress()
  advance(p, 2)
  let local = ''
  const saves = { read: () => local, write: (value: string) => { local = value } }
  const choose = (g: Game, label: string) => {
    const index = g.view().items.findIndex(x => x.label === label)
    assert.notEqual(index, -1, label)
    g.choose(index)
  }
  const game = new Game(saves)
  game.begin(p, true)
  choose(game, 'Homing Missiles')
  choose(game, 'Continue')
  // The same code was visible after a 400-point purchase on both screens.
  const code = 'KBBGMBBBKKBB'
  assert.equal(game.view().password, code)
  game.s.mode = 'gameover'
  assert.equal(game.view().password, code)
  const restored = new Game(saves)
  choose(restored, 'Continue')
  assert.equal(restored.view().password, code)
  assert.equal(restored.s.progress.owned.homing, 1)
  const byCode = new Game()
  choose(byCode, 'Password')
  for (const key of code) byCode.type(key)
  choose(byCode, 'Load')
  assert.equal(byCode.s.mode, 'shop')
  assert.equal(byCode.s.progress.money, 600)
  assert.equal(byCode.s.progress.owned.homing, undefined)
})

test('One slot each for missiles, bullets and utility gear, with spare packs returned on swap', () => {
  const p = shop(10)
  for (const g of stock(p)) assert.ok(buy(p, g))
  for (const g of canEquip(p)) {
    assert.ok(equip(p, g))
    assert.equal(p.owned[g], 0)
    assert.equal(p.equipped.filter(x => gear[x].slot === gear[g].slot).length, 1)
  }
  assert.equal(p.weapon, 'multi')
  assert.deepEqual(p.equipped, ['map', 'navigator', 'multi', 'powerBullets', 'double'])
  assert.equal(p.owned.smart, 1)
  assert.equal(p.owned.bullets, 1)
  assert.equal(p.owned.engine, 1)
  assert.equal(equip(p, 'multi'), false)
  assert.equal(p.weapon, 'multi')
  assert.equal(equip(p, 'map'), false)
  unload(p)
  assert.deepEqual(p.equipped, ['map', 'navigator'])
  assert.ok(canEquip(p).every(g => p.owned[g] === 1))
  assert.ok(buy(p, 'multi'))
  assert.ok(equip(p, 'multi'))
  assert.ok(equip(p, 'multi'))
  assert.equal(p.weapon, null)
  assert.equal(p.owned.multi, 2)
})

test('Ejection loses mounted special and module, death loses the gun, spares stay aboard', () => {
  const p = shop(2)
  for (const g of ['homing', 'bullets', 'engine'] as const) {
    assert.ok(buy(p, g))
    assert.ok(buy(p, g))
    assert.ok(equip(p, g))
  }
  losePod(p)
  assert.equal(p.weapon, null)
  assert.deepEqual(p.equipped, ['bullets'])
  losePod(p, true)
  assert.deepEqual(p.equipped, [])
  assert.deepEqual(p.owned, { homing: 1, bullets: 1, engine: 1 })
})

test('Both crystal colors count, across planets, and the seventh grants a life and 2,000 points', () => {
  const p = newProgress()
  for (let i = 0; i < 6; i++) award(p, { kind: i % 2 ? 'gem' : 'crystal' })
  advance(p, 2)
  assert.equal(p.score, 4000)
  assert.equal(p.crystals, 6)
  award(p, { kind: 'gem' })
  assert.equal(p.score, 6000)
  assert.equal(p.crystals, 0)
  assert.equal(p.lives, 5)
  assert.match(award(p, { kind: 'treasure', value: 1 }), /Absolutely nothing/)
  assert.match(award(p, { kind: 'treasure', value: 4872 }), /pile of gems/)
  assert.equal(p.money, 10873)
})

test('Regular and alternate routes fill all twelve component sockets without duplicates', () => {
  for (const route of [[1, 7, 8, 13, 12], Array.from({ length: 12 }, (_, i) => i + 1)]) {
    const p = newProgress()
    for (const destination of route) {
      advance(p, destination)
      assert.equal(p.parts.length, destination === 13 ? 10 : destination - 1)
      award(p, { kind: 'part' })
      award(p, { kind: 'part' })
      assert.equal(p.parts.length, destination === 13 ? 11 : destination)
    }
    assert.deepEqual(p.parts, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
  }
})

// Independently observed outputs of the US checkpoint formatter, including carry and life cap.
const fixtures = [
  [1, 4, 1000, [], 'KBBKBBDBBDBB'],
  [2, 4, 3010, ['shield'], 'KBBLBDHBKLGB'],
  [3, 4, 9785, ['shield','booster','map'], 'KLBWNPQBRBHB'],
  [4, 4, 19478, ['shield','booster','map','nippon'], 'KPBBKNQDXDNB'],
  [7, 4, 13271, ['shield','booster','map','navigator','nippon'], 'KDDTGNHDTRNB'],
  [12, 9, 88999, ['booster','navigator','italian'], 'QQGKQQPPWKQB'],
  [13, 16, 999999, ['shield','booster','map','navigator','italian'], 'ZQHRQQQQHDTQ'],
  [11, 14, 222333, ['shield','booster','map','navigator','italian'], 'XHGZHHGGTGTG'],
] as const satisfies ReadonlyArray<readonly [number, number, number, readonly Gear[], string]>

test('US twelve-letter checkpoints match independently sampled codes, in both directions', () => {
  for (const [planet, lives, score, items, code] of fixtures) {
    const p = newProgress()
    advance(p, planet)
    awardPoints(p, score - p.score)
    p.lives = lives
    for (const kind of items) award(p, { kind })
    assert.equal(encode(p), code)
    assert.deepEqual(decode(code), { ...p, lives: Math.min(15, lives) })
  }
  assert.equal(decode('kbdlbb bbtvnb')?.planet, 7)
  assert.equal(decode('KBBKBBDBBDB'), null)
  assert.equal(decode('KBBKBB-DBBDBD'), null)
  assert.equal(decode('KBBKBBOBBDBB'), null)
})

test('Local checkpoint retains precise inventory, while cartridge codes retain permanent upgrades', () => {
  const p = shop(4)
  for (const g of ['homing','nippon','bullets','superShield','timed'] as const) assert.ok(buy(p, g))
  for (const g of ['bullets','timed','superShield'] as const) assert.ok(equip(p, g))
  award(p, { kind: 'crystal' })
  p.ammo = 41.25
  const saved = serialize(p)
  const local = deserialize(saved)
  assert.deepEqual(local, p)
  assert.notEqual(local?.owned, p.owned)
  const short = decode(encode(p))
  assert.equal(short?.money, p.money)
  assert.deepEqual(short?.equipped, ['nippon'])
  assert.equal(short?.pod, 'nippon')
  assert.equal(short?.crystals, 0)
  for (const corrupt of [undefined, null, true, {}, { ...p, money: -1 }, { ...p, weapon: null },
    { ...p, planet: 14 }, { ...p, owned: { ...p.owned, unknown: 1 } }, { ...p, parts: [1, 1] }]) {
    assert.equal(deserialize(JSON.stringify({ version: 1, progress: corrupt })), null)
  }
  assert.equal(deserialize('no save'), null)
})
