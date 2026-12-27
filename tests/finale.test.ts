import assert from 'node:assert/strict'
import test from 'node:test'
import { Game } from '../app/src/game'
import { BOSS_FRAME, scrollCamera } from '../app/src/finale'
import { idle } from '../app/src/types'
import { flyFinale } from './fixtures/finale'

function launch() {
  const game = new Game()
  game.travel(27,'finale')
  return game
}

test('The 25 scrolling legs preserve measured turn positions and duration', () => {
  assert.equal(BOSS_FRAME, 8064)
  assert.deepEqual(scrollCamera(0),{x:128,y:1024})
  assert.deepEqual(scrollCamera(1152),{x:1280,y:512})
  assert.deepEqual(scrollCamera(2048),{x:1792,y:928})
  assert.deepEqual(scrollCamera(2304),{x:1920,y:1184})
  assert.deepEqual(scrollCamera(4352),{x:3456,y:800})
  assert.deepEqual(scrollCamera(BOSS_FRAME),{x:6784,y:672})
  for (let f=0; f<BOSS_FRAME; f++) {
    const a = scrollCamera(f), b = scrollCamera(f+1)
    assert.equal(Math.abs(b.x-a.x),1)
    assert.ok(Math.abs(b.y-a.y)<=1)
  }
})

test('The first second of Warpship steering follows the measured flight paths', () => {
  // Each pair of directions lasts 30 ticks per direction. The coordinates
  // are measured after tick 60 of the supplied US game's flight sequence.
  const paths: [string, string, number, number][] = [
    ['', '', 125.11328125, 1019.5],
    ['R', 'R', 223.5, 1019.5],
    ['L', 'L', 82.5, 1019.5],
    ['D', 'D', 125.11328125, 1097.4765625],
    ['U', 'U', 125.11328125, 944.50390625],
    ['UR', 'UR', 223.5, 944.50390625],
    ['UL', 'UL', 82.5, 944.50390625],
    ['DL', 'DL', 82.5, 1097.4765625],
    ['R', 'L', 136.05859375, 1019.5],
    ['R', '', 169.58203125, 1019.5],
    ['U', 'D', 125.11328125, 992.98046875],
    ['D', '', 125.11328125, 1059.9765625],
    ['UR', 'DR', 223.5, 992.98046875],
    ['R', 'UR', 223.5, 977.5234375],
  ]
  for (const [first, second, x, y] of paths) {
    const g = launch()
    for (const key of [first,second]) {
      const input = {...idle(), up:key.includes('U'), down:key.includes('D'),
        left:key.includes('L'), right:key.includes('R')}
      for (let i=0; i<30; i++) g.step(input)
    }
    assert.equal(g.s.mode,'finale')
    assert.ok(Math.abs(g.s.player.x-x) <= 1, first+'/'+second+' x')
    assert.ok(Math.abs(g.s.player.y-y) <= 1, first+'/'+second+' y')
  }
})

test('The unsteered Warpship reaches the first wall on tick 227', () => {
  const game = launch(), s = game.s
  for (let tick=1; tick<227; tick++) game.step()
  assert.equal(s.mode,'finale')
  game.step()
  assert.equal(s.mode,'gameover')
  assert.equal(s.finale?.scroll,227)
  assert.equal(s.player.x,250)
  assert.equal(s.player.y,1019.5)
})

test('A collision with rock is fatal even within the post-hit protection window', () => {
  const game = launch()
  const s = game.s
  assert.equal(s.progress.lives, 0)
  Object.assign(s.player,{x:224,y:1096,invulnerable:60})
  game.step()
  assert.equal(s.mode,'gameover')
  assert.equal(s.finale?.health,0)
})

test('All four damage ticks count and no fifth life is available', () => {
  const game = launch()
  const s = game.s
  for (let i=0; i<4; i++) {
    s.player.invulnerable = 0
    for (let n=0; n<2; n++) {
      s.shots.push({x:s.player.x, y:s.player.y, vx:0, vy:0, ttl:5, kind:'shard', owner:'enemy', damage:1, radius:6})
    }
    game.step()
    assert.equal(s.finale?.health,3-i)
    assert.equal(s.mode,i===3 ? 'gameover' : 'finale')
  }
})

test('Debris splits into destructible fragments, while closed eyes and boss shots survive a hit', () => {
  const g = launch(), s = g.s
  const rock = s.enemies.find(e=>e.kind === 'asteroid' && e.radius===10)!
  Object.assign(rock, {x:154,y:s.player.y+2,vx:0,vy:0,timer:1})
  for (let f=0; f<18; f++) g.step({...idle(),fire:f===0})
  const fragments = s.enemies.filter(e=>e.variant===79)
  assert.equal(rock.dead,true)
  assert.equal(fragments.length,3)
  s.finale!.scroll = BOSS_FRAME-1
  s.camera = scrollCamera(BOSS_FRAME-1)
  Object.assign(s.player,{x:6730,y:620,vx:0,vy:0})
  const eye = s.enemies.find(e=>e.kind==='boss' && e.id===0)!
  const bolt = {x:eye.x,y:eye.y,vx:0,vy:0,ttl:20,radius:2,damage:1}
  s.shots.push({...bolt,kind:'bullet',owner:'player'}, {...bolt,kind:'shard',owner:'enemy'})
  g.step()
  assert.equal(s.finale?.phase,'boss')
  assert.equal(eye.variant,0)
  assert.equal(eye.hp,10)
  assert.ok(s.shots.some(shot=>shot.kind==='shard'))
})

test('An uninterrupted replay through Game.step clears the tunnel and five eyes using only steering and fire', () => {
  const game = launch(), s = game.s
  const eyeHits = new Map<number,number>()
  let victories = 0, shots = 0
  flyFinale(game, input => {
    game.step(input)
    for (const e of s.events) {
      if (e.type==='bossHit') eyeHits.set(e.id!, (eyeHits.get(e.id!) ?? 0)+1)
      if (e.type==='shot') shots++
      if (e.type==='victory') victories++
    }
  })
  assert.equal(s.mode,'ending')
  assert.equal(s.finale?.phase,'won')
  assert.equal(s.finale?.scroll,9504)
  assert.equal(s.finale?.health,4)
  assert.equal(shots,792)
  assert.deepEqual([...eyeHits.values()],[10,10,10,10,10])
  assert.equal(victories,1)
})
