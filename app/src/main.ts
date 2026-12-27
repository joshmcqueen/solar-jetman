import {Game} from './game'
import {FixedClock} from './clock'
import {Controls} from './input'
import {AudioEngine} from './audio'
import {loadGame, UI} from './ui'
import {Display} from './render/scene'
import {Motion} from './render/motion'
import type {GameEvent} from './types'

declare const __TEST__:boolean
const slot='solar-jetman.us.v1'
const host=document.getElementById('overlay')!

async function boot(){
  const game=new Game({read:()=>localStorage.getItem(slot),write:data=>localStorage.setItem(slot,data)})
  const clock=new FixedClock()
  const motion=new Motion()
  const sound=new AudioEngine()
  const screen=new Display(document.getElementById('space') as HTMLCanvasElement)
  const observer=new ResizeObserver(()=>screen.resize())
  observer.observe(document.getElementById('game')!)
  // Warm up the title scene and keep the pod moving without advancing the
  // simulation or accepting menu input while the audio is still arriving.
  const start=performance.now()
  let t=0
  function preview(now:number){
    if(host.dataset.mode!=='loading')return
    t=(now-start)/1000
    screen.draw(game.s,[],t,game.frame)
    requestAnimationFrame(preview)
  }
  preview(start)
  await loadGame(sound)
  const controls=new Controls(()=>sound.unlock(),()=>{game.pause();clock.reset()},key=>game.type(key))
  const ui=new UI(host,index=>game.choose(index),index=>game.hover(index),()=>game.back())
  ui.update(game.s,game.view())
  let last=performance.now(),muted=false
  const events:GameEvent[]=[]
  function render(now:number){
    const delta=(now-last)/1000
    last=now
    if(!document.hidden){
      if(game.s.mode!=='pause'&&game.s.mode!=='map')t+=Math.min(.1,delta)
      clock.advance(delta,()=>{
        game.step(controls.sample())
        motion.step(game.s)
        game.gamepad=controls.gamepad
        events.push(...game.s.events)
      })
      if(game.muted!==muted){muted=game.muted;sound.mute(muted)}
      sound.update(game.s,events)
      screen.draw(motion.view(game.s,clock.alpha),events,t,game.frame)
      ui.update(game.s,game.view())
      events.length=0
    }
    requestAnimationFrame(render)
  }
  document.addEventListener('visibilitychange',()=>{
    last=performance.now()
    sound.mute(document.hidden||game.muted)
  })
  if(__TEST__)Object.assign(window,{testGame:game,testDisplay:screen,testAudio:sound})
  requestAnimationFrame(render)
}
boot().catch(error=>{
  host.removeAttribute('data-mode')
  host.textContent='Solar Jetman requires a desktop browser with WebGL 2 enabled.'
  console.error(error)
})
