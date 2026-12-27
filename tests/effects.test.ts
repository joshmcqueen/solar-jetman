import { strict as assert } from 'node:assert'
import test from 'node:test'
import { Mesh, Scene, Vector3, type BufferGeometry, type Material } from 'three'
import { createEnemy } from '../app/src/combat'
import { Game } from '../app/src/game'
import { levels } from '../app/src/levels'
import { Effects } from '../app/src/render/effects'
import type { Shot } from '../app/src/types'

function display() {
  const scene=new Scene()
  const fx=new Effects(scene)
  const s=new Game().s
  s.mode='flight'
  s.level={...s.level,wrap:true,width:1024}
  s.enemies=[]
  s.camera={x:2,y:100}
  Object.assign(s.player,s.camera)
  return {scene,fx,s}
}

test('Tow cable takes the short route across the seam, and lets go when released',()=>{
  const {scene,fx,s}=display()
  s.player.tow=0
  Object.assign(s.cargo[0],{kind:'shield',x:1002,y:121})
  fx.update(s,[],0)
  const cable=scene.getObjectByName('Tow cable')!
  assert.equal(cable.visible,true)
  assert.equal(cable.position.x,-10)
  assert.equal(cable.position.y,-106.5)
  assert.equal(cable.scale.y,Math.hypot(24,13))
  assert.equal(cable.getWorldPosition(new Vector3()).z,27)
  assert.equal(scene.getObjectByName('Tow coupling')!.getWorldPosition(new Vector3()).z,30.65)
  s.player.tow=null
  fx.update(s,[{type:'release',x:1002,y:121}],1/60)
  assert.equal(cable.visible,false)
  assert.equal(scene.getObjectByName('Tow coupling')!.visible,false)
  fx.dispose()
})

test('Pilot jet follows the local gravity change and follows the side of the backpack',()=>{
  const {scene,fx,s}=display()
  s.level=levels[11]
  Object.assign(s.player,{pilot:true,angle:Math.PI/2,thrusting:true,x:340,y:2200})
  s.camera={x:340,y:2200}
  fx.update(s,[],1)
  const flame=scene.getObjectByName('Thruster plasma')!
  assert.equal(flame.visible,true)
  assert.equal(flame.position.x,336)
  assert.equal(flame.position.y,-2199)
  assert.equal(flame.rotation.z,-Math.PI)
  s.player.y=3640
  s.player.angle=-Math.PI/2
  fx.update(s,[],2)
  assert.equal(flame.position.x,344)
  assert.equal(flame.position.y,-3641)
  assert.ok(flame.rotation.z===0)
  fx.dispose()
})

test('Both sides of the extended viewport draw live threats without changing simulation state',()=>{
  const {scene,fx,s}=display()
  s.enemies=[createEnemy({kind:'turret',variant:12,x:1024-157,y:100},0)]
  s.shots=[{kind:'enemy',owner:'enemy',radius:2,x:165,y:100,vx:-1,vy:0,ttl:100,damage:1}]
  const snapshot=structuredClone(s)
  fx.update(s,[],1)
  assert.equal(scene.getObjectByName('turret')!.position.x,-157)
  assert.equal(scene.getObjectByName('shot-enemy')!.position.x,165)
  assert.deepEqual(s,snapshot)
  s.camera.x=500
  fx.update(s,[],2)
  assert.equal(scene.getObjectByName('turret')!.visible,false)
  assert.equal(scene.getObjectByName('shot-enemy')!.visible,false)
  assert.equal(s.shots[0].ttl,100)
  fx.dispose()
})

test('Ejection particles decay during recovery even while simulation ticks are held',()=>{
  const {scene,fx,s}=display()
  s.recovery=344
  fx.update(s,[{type:'death'}],0)
  const sprites=scene.getObjectByName('Embers and lens flares')!
  assert.equal(sprites.visible,true)
  s.recovery-=60
  fx.update(s,[],1)
  assert.equal(sprites.visible,false)
  fx.dispose()
})

test('Level variants, spawned enemies, weapon and bonus models build finite, disposable geometry',()=>{
  const {scene,fx,s}=display()
  const variants=new Map(levels.flatMap(l=>l.enemies.map(e=>[e.variant,e] as const)))
  s.enemies=[...variants.values()].map((e,id)=>createEnemy({...e,...s.camera},id))
  for(const variant of [101,102,103,104]) {
    const kind=variant===102?'saucer':variant===103?'mine':'drone'
    s.enemies.push(createEnemy({...s.camera,variant,kind},s.enemies.length))
  }
  const shots:Shot['kind'][]=['enemy','bullet','shard','laser','homing','timed','multi','anti','star','smart','prize','reload']
  s.shots=shots.map(kind=>({...s.camera,kind,owner:'player',vx:0,vy:-1,ttl:12,damage:1,radius:4}))
  fx.update(s,[],1)
  const live=new Set<BufferGeometry|Material>()
  scene.traverse(o=>{
    if(!(o instanceof Mesh)) return
    const g:BufferGeometry=o.geometry
    const mat:Material=o.material
    for(const attr of Object.values(g.attributes)) assert.ok(attr.array.every(Number.isFinite),o.name)
    live.add(g)
    live.add(mat)
    g.addEventListener('dispose',()=>live.delete(g))
    mat.addEventListener('dispose',()=>live.delete(mat))
  })
  for(const kind of shots) assert.ok(scene.getObjectByName('shot-'+kind)?.visible,kind)
  for(const name of ['boss','asteroid','warpOrb','spinner','gunwheel','turret','pump','repeller']) {
    assert.ok(scene.getObjectByName(name)?.visible,name)
  }
  fx.dispose()
  assert.equal(scene.children.length,0)
  assert.equal(live.size,0)
})
