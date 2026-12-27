import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../app/src/game'
import { BONUS_FRAMES, CYBER_FRAMES } from '../app/src/bonus'
import { idle } from '../app/src/types'
import { cyberzone, gemRuns } from './fixtures/bonus'

function replay(g: Game, directions:string, duration:number) {
  let pickups = 0
  const timer = g.s.bonus!.time
  for (let i=0; i<timer; i++) {
    const d = directions[Math.floor(i/duration)] ?? '·'
    g.step({...idle(),left:'←↖↙'.includes(d),right:'→↗↘'.includes(d),thrust:'↑↗↖'.includes(d),down:'↓↘↙'.includes(d)})
    pickups += g.s.events.filter(e=>e.type==='pickup').length
    if (i+1 < timer) assert.equal(g.s.mode,'bonus')
  }
  assert.equal(pickups,10)
  assert.equal(g.s.mode,'flight')
  assert.equal(g.s.level.id,g.s.progress.planet)
  assert.equal(g.s.events.find(e=>e.type==='bonusComplete')?.value,2000)
}

test('Pilot sweeps in all 13 Cyberzones earn 2,000 without changing lives or the regular crystal counter', () => {
  for (let planet = 1; planet <= 13; planet++) {
    const g = new Game(), s = g.s
    const {score, lives, crystals} = s.progress
    s.progress.planet = planet
    g.travel(planet,'portal')
    s.player.pilot = true
    g.travel(planet+29,'cyberzone')
    assert.equal(s.bonus?.time,1408)
    replay(g,cyberzone,8)
    assert.equal(s.player.pilot,true)
    assert.equal(s.progress.lives,lives)
    assert.equal(s.progress.crystals,crystals)
    assert.equal(s.progress.score,score+2000)
  }
})

test('The timer runs through zero. Pod controls cannot fire or tether Cyberzone gems', () => {
  const g = new Game(), s = g.s
  const {score} = s.progress
  g.travel(30,'cyberzone')
  Object.assign(s.player,s.cargo[0].home)
  for (let f=0; f<CYBER_FRAMES-1; f++) g.step({...idle(),fire:true})
  assert.equal(s.bonus?.time,1)
  assert.equal(s.bonus?.collected,1)
  assert.equal(s.shots.length,0)
  assert.equal(s.player.tow,null)
  assert.equal(s.progress.score,score)
  g.step()
  assert.equal(s.mode,'flight')
  assert.equal(s.progress.score,score+100)
})

for (const planet of [1,5,9]) {
  test('Hidden gem run on planet '+planet+' permits an input-only sweep and restores the craft', () => {
    const g = new Game(), s = g.s
    s.progress.planet=planet
    g.travel(planet,'portal')
    const before = {...s.player}
    const {score} = s.progress
    g.travel(planet+29,'bonus')
    assert.equal(s.bonus?.time,BONUS_FRAMES)
    assert.equal(s.bonus?.total,10)
    replay(g,gemRuns[planet],6)
    assert.equal(s.progress.money,score+2000)
    assert.equal(s.player.x,before.x)
    assert.equal(s.player.y,before.y)
    assert.equal(s.player.pilot,before.pilot)
  })
}

test('A mine ends collection and preserves earned points and the original craft on return', () => {
  const g = new Game(), s = g.s
  s.progress.planet = 5
  g.travel(5,'portal')
  const before = {...s.player}
  const {score,lives} = s.progress
  g.travel(34,'bonus')
  let explosions = 0, wreckAt = 0
  for (let tick=1; tick<=BONUS_FRAMES; tick++) {
    g.step()
    if (s.events.some(e=>e.type==='explode')) {
      explosions++
      wreckAt = tick
      assert.equal(s.bonus?.wrecked,true)
      assert.equal(s.bonus?.collected,1)
    } else if (wreckAt) assert.ok(!s.events.some(e=>e.type==='pickup'))
  }
  assert.equal(explosions,1)
  assert.equal(s.mode,'flight')
  assert.equal(s.level.id,5)
  assert.equal(s.progress.score,score+100)
  assert.equal(s.progress.lives,lives)
  assert.deepEqual(s.player,{anti:false,...before})
})
