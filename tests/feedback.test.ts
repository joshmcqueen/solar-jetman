import { strict as assert } from 'node:assert'
import test from 'node:test'
import { Mesh, Scene } from 'three'
import { createEnemy } from '../app/src/combat'
import { Game } from '../app/src/game'
import { idle } from '../app/src/types'
import { podImpact } from '../app/src/render/craftPod'
import { shield } from '../app/src/render/craftFields'
import { Effects } from '../app/src/render/effects'

function flight(raised=false){
  const game=new Game()
  game.fly()
  const s=game.s
  s.level={...s.level,solids:[],gravity:0}
  s.enemies=[]
  s.progress.equipped=['shield']
  Object.assign(s.player,{x:8,y:140,vx:-.75,vy:0,angle:0,launch:0,shield:raised})
  return game
}

test('A damaging wall impact bursts, blinks red, then blinks in normal paint',()=>{
  const g=flight(), s=g.s, p=s.player
  const phases:string[]=[]
  g.step()
  g.step()
  assert.equal(p.impact?.tick,s.tick)
  assert.equal(p.invulnerable,96)
  for(let age=0;age<96;age++){
    phases.push(podImpact(s.tick,p.impact))
    if(age===10){
      g.pause()
      for(let i=0;i<12;i++)g.step()
      assert.equal(podImpact(s.tick,p.impact),'red')
      g.choose(0)
      // Bumping the wall while immune doesn't restart the effect.
      p.x=8
      p.vx=-.75
    }
    g.step()
  }
  const pattern=phases.map(x=>x==='red'?'R':x==='hidden'?'-':'B').join('')
  assert.equal(pattern,'--------'+'RRRRRR--'.repeat(3)+'RRBBBB--'+'BBBBBB--'.repeat(6)+'BBBBBBBB')
  assert.equal(p.invulnerable,0)
})

test('Immunity, travel, fatal impacts and pilot recovery do not inherit a red flash',()=>{
  const g=flight(),s=g.s,p=s.player
  p.invulnerable=90
  g.step();g.step()
  assert.equal(p.impact,undefined)
  p.invulnerable=0
  p.x=8;p.vx=-.75
  g.step();g.step()
  assert.ok(p.impact)
  g.travel(14,'portal')
  assert.equal(p.impact,undefined)
  const fatal=flight()
  fatal.s.player.fuel=.01
  fatal.step();fatal.step()
  assert.ok(fatal.s.recovery)
  for(let i=0;i<22;i++)fatal.step()
  assert.equal(fatal.s.player.pilot,true)
  assert.equal(fatal.s.player.impact,undefined)
})

test('The shield rotates continuously and lights its field only on contact',()=>{
  const model=shield(),arcs=model.getObjectByName('Shield arcs')!,field=model.getObjectByName('Shield impact')!
  const g=flight(true),s=g.s,p=s.player
  model.update(0)
  assert.equal(field.visible,false)
  model.update(4)
  assert.equal(arcs.rotation.z,-Math.PI/4)
  model.update(8)
  assert.equal(arcs.rotation.z,-Math.PI/2)
  g.step();g.step()
  assert.ok(p.impact?.shield)
  assert.equal(p.impact.angle,-Math.PI/2)
  for(let age=0;age<30;age++){
    model.update(s.tick,p.impact)
    assert.equal(field.visible,age<22)
    assert.equal(podImpact(s.tick,p.impact),'normal')
    g.step()
  }
  p.x=8;p.vx=-.75
  g.step();g.step()
  assert.equal(p.impact.tick,s.tick)
  g.step({...idle(),up:true})
  assert.equal(p.impact,undefined)
})

test('Both shielded projectile strikes and fuel-free enemy contact pulse the field',()=>{
  for(const source of ['enemy','laser','contact'] as const){
    const g=flight(true),s=g.s,p=s.player
    p.x=400;p.vx=0
    if(source==='contact')s.enemies=[createEnemy({x:p.x+4,y:p.y,kind:'turret',variant:16},0)]
    else s.shots=[{x:p.x+5,y:p.y,vx:-1,vy:0,kind:source,ttl:180,damage:8,radius:2,owner:'enemy'}]
    g.step()
    assert.equal(p.impact?.tick,s.tick)
    assert.ok(p.impact?.shield)
    assert.ok(Math.sin(p.impact.angle)>.99)
    assert.equal(p.fuel===p.maxFuel,source==='contact')
  }
})

test('Adjacent Limpets roll back independently and reset the shell when a model is reused',()=>{
  const s=flight().s,scene=new Scene(),fx=new Effects(scene)
  s.camera={x:300,y:200}
  const a=createEnemy({kind:'turret',variant:15,x:250,y:200},0)
  const b=createEnemy({kind:'turret',variant:12,x:350,y:200},1)
  b.cooldown=15
  s.enemies=[a,b]
  fx.update(s,[],0)
  const [first,second]=scene.getObjectsByProperty('name','turret')
  const strips=(m:Mesh)=>m.geometry.drawRange.count
  const casing=first.children[0] as Mesh,barrel=first.children[1]
  const full=strips(casing),open=strips(second.children[0] as Mesh)
  assert.ok(open>0 && full>open)
  assert.equal(barrel.visible,false)
  assert.equal(second.children[1].visible,true)
  a.cooldown=42
  fx.update(s,[],1)
  assert.ok(strips(casing)<full && strips(casing)>open)
  assert.ok(barrel.scale.y<second.children[1].scale.y)
  assert.equal(barrel.position.y,0,'The barrel stays anchored to the front of the socket')
  a.dead=true
  fx.update(s,[],2)
  assert.equal(strips(casing),open)
  assert.equal(barrel.visible,true)
  b.cooldown=80
  fx.update(s,[],3)
  assert.equal(strips(casing),full)
  assert.equal(barrel.visible,false)
  fx.dispose()
})

test('About works from the title menu, restores selection and leaves audio and progress intact',()=>{
  const game=new Game(),before=structuredClone(game.s.progress)
  const press=(key:'down'|'start'|'back'|'thrust')=>{
    game.step({...idle(),[key]:true})
    game.step()
  }
  for(let n=0;n<4;n++)press('down')
  assert.equal(game.view().items[game.index].label,'About')
  press('start')
  assert.equal(game.s.mode,'about')
  assert.equal(game.view().heading,'About Solar Jetman')
  press('back')
  assert.equal(game.s.mode,'title')
  assert.equal(game.view().items[game.index].label,'About')
  press('thrust')
  press('start')
  assert.equal(game.s.mode,'title')
  assert.equal(game.muted,false)
  press('down')
  press('start')
  assert.equal(game.muted,true)
  assert.deepEqual(game.s.progress,before)
})
