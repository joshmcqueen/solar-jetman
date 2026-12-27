import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {FixedClock} from '../app/src/clock'
import {Game} from '../app/src/game'
import {CABLE, SWING} from '../app/src/flight'
import {Motion} from '../app/src/render/motion'
import {idle, type Input} from '../app/src/types'

const near=(a:number,b:number,tolerance=1e-6)=>assert.ok(Math.abs(a-b)<tolerance,`${a} vs ${b}`)

function flight(){
  const g=new Game()
  g.fly()
  const s=g.s
  s.events=[]
  s.enemies=[]
  s.player.x=s.camera.x=201
  s.player.y=s.camera.y=90
  s.tick=1
  const motion=new Motion()
  motion.step(s)
  return {s,motion,p:s.player}
}

test('Steady flight advances evenly at 60, 75, 120 and 144 Hz with no camera judder',()=>{
  for(const rate of [60,75,120,144]){
    const {s,motion,p}=flight()
    const clock=new FixedClock()
    let previous=p.x
    for(let i=0;i<rate;i++){
      clock.advance(1/rate,()=>{
        if(++s.tick%2===0){p.x+=2;s.camera.x+=2}
        motion.step(s)
      })
      const view=motion.view(s,clock.alpha)
      near(view.player.x,view.camera.x)
      if(i>rate/10)near(view.player.x-previous,60/rate)
      previous=view.player.x
    }
    near(previous,260)
  }
})

test('Wrap, rotation, pause, travel and recovery never pan across a whole map',()=>{
  const {s,motion,p}=flight()
  s.level={...s.level,wrap:true,width:1024}
  p.x=s.camera.x=1023
  p.angle=31*Math.PI/16
  s.tick=3
  motion.step(s)
  s.tick++
  p.x=s.camera.x=1
  p.angle=0
  motion.step(s)
  const v=motion.view(s,.5)
  near(v.player.x,-.5)
  near(v.camera.x,-.5)
  near(v.player.angle,-3*Math.PI/64)
  s.mode='pause'
  motion.step(s)
  near(motion.view(s,.9).player.x,v.player.x)
  s.mode='map'
  near(motion.view(s,0).camera.x,v.camera.x)
  s.mode='flight'
  s.events=[{type:'warp'}]
  p.x=s.camera.x=580
  s.tick++
  motion.step(s)
  near(motion.view(s,0).camera.x,580)
  s.events=[]
  s.recovery=22
  p.x=586
  motion.step(s)
  assert.equal(motion.view(s,0),s)
})

test('A close hook takes up slack, follows fractional angles and settles on release',()=>{
  const {s,motion,p}=flight()
  const c=s.cargo[0]
  c.kind='part'
  c.x=p.x+8
  c.y=p.y
  p.tow=c.id
  p.tether={id:c.id,angle:32,speed:0}
  const sample=()=>{
    ++s.tick
    motion.step(s)
    return motion.view(s,0).cargo[0]
  }
  near(sample().x,p.x+8)
  c.x=p.x+CABLE
  let last=p.x+8
  for(let i=0;i<20;i++){
    const draw=sample()
    assert.ok(draw.x>=last && draw.x-last<2.3)
    last=draw.x
  }
  near(last,p.x+CABLE)
  p.tether.angle=32.4
  for(let i=0;i<6;i++)sample()
  const drawn=sample()
  near(drawn.y,p.y-CABLE*Math.cos(32.4*SWING))
  assert.ok(drawn.lean!>.15 && drawn.lean!<.4)
  near(c.y,p.y)
  assert.ok(!('lean' in c))
  p.tow=null
  p.tether=undefined
  c.x-=6
  near(sample().x,drawn.x)
  for(let i=0;i<90;i++)sample()
  const dropped=sample()
  near(dropped.x,c.x)
  near(dropped.y,c.y)
  near(dropped.lean??0,0,.001)
})

test('A taut cable takes the short arc through zero, including at half frames',()=>{
  const {s,motion,p}=flight()
  const c=s.cargo[0]
  p.tow=c.id
  p.tether={id:c.id,angle:127.5,speed:0}
  c.x=p.x
  c.y=p.y-CABLE
  for(let n=2;n<=19;n++){
    s.tick=n
    motion.step(s)
  }
  p.tether.angle=.5
  for(let n=20;n<=22;n++){
    s.tick=n
    motion.step(s)
    for(const alpha of [0,.25,.5,.75]){
      const draw=motion.view(s,alpha).cargo[0]
      near(draw.y,p.y-CABLE,.02)
      near(draw.x,p.x+(Math.min(1,n-21+alpha)*CABLE*Math.sin(.5*SWING)),.001)
    }
  }
})

test('The finale scrolls between consecutive 60 Hz camera objects',()=>{
  const {s,motion,p}=flight()
  s.mode='finale'
  s.tick++
  s.camera={x:202,y:91}
  p.x++;p.y++
  motion.step(s)
  const v=motion.view(s,.5)
  near(v.player.x,201.5)
  near(v.camera.x,201.5)
  near(v.camera.y,90.5)
})

test('Preludon part moves on every display frame and still reaches its receiver on time',()=>{
  const route:[number,string][]=JSON.parse(readFileSync(new URL('./replays/preludon.json',import.meta.url),'utf8'))
  const inputs:Input[]=[]
  for(const [n,chord] of route){
    const key=idle()
    if(chord)for(const k of chord.split('+'))key[k as keyof Input]=true
    for(let i=0;i<n;i++)inputs.push(key)
  }
  for(const rate of [30,60,120,144]){
    const g=new Game(),clock=new FixedClock(),motion=new Motion()
    let i=0,delivered=-1,frames=0,prevX=0,prevY=0
    while(i<4714){
      clock.advance(1/rate,()=>{
        g.step(inputs[i++])
        motion.step(g.s)
        if(g.s.events.some(e=>e.type==='deliver'&&e.kind==='part'))delivered=i
      })
      if(i<4516 || i>=4713)continue
      const v=motion.view(g.s,clock.alpha)
      const x=v.cargo[0].x-v.player.x,y=v.cargo[0].y-v.player.y
      near(Math.hypot(x,y),CABLE,.005)
      if(frames++){
        const delta=Math.hypot(x-prevX,y-prevY)
        assert.ok(delta>1e-6 && delta<.7*60/rate,`Swing moved ${delta} px at tick ${i}, ${rate} Hz`)
      }
      prevX=x;prevY=y
    }
    assert.ok(frames>rate*3)
    assert.equal(delivered,4713)
  }
})
