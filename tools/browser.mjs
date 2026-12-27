import { chromium } from 'playwright'
import { mkdir,writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { serve } from './serve.mjs'
const out='private/check'
await mkdir(out,{recursive:true})
const issues=[],requests=new Set()
const server=await serve({port:0,test:true})
const origin='http://127.0.0.1:'+server.address().port
let browser
try {
  browser=await chromium.launch({channel:'chromium',args:process.platform==='darwin'?['--enable-gpu','--use-angle=metal']:['--enable-unsafe-swiftshader']})
  const log=msg=>{console.log(msg)}
  function monitor(page,offline){
    page.on('console',m=>{if(m.type()==='error'||/unavailable/.test(m.text()))issues.push(m.text().slice(0,600))})
    page.on('pageerror',e=>{issues.push(e.message);console.error(e)})
    page.on('request',req=>{
      const url=new URL(req.url())
      requests.add(url.pathname)
      if(offline?url.protocol!=='file:':url.origin!==origin||!/^\/(?:audio\/[\w-]+\.(mp3|wav))?$/.test(url.pathname))issues.push(req.url())
    })
    page.on('response',res=>{if(res.status()>=400)issues.push(res.url())})
  }
  const screenshot=async(page,name)=>{
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
    await page.screenshot({path:out+'/'+name+'.png'})
  }
  const mode=async(page,name)=>page.locator('#overlay[data-mode="'+name+'"]').waitFor({timeout:15000})
  const press=async(page,k='Enter')=>{
    await page.keyboard.press(k)
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
  }
  for(const path of ['/reference/a.nes','/HANDOFF.md','/docs/planning/preludon-16x9.png','/app/src/main.ts','/private/','/node_modules/','/@fs/','/audio/%2e%2e%2freference%2fa.nes','/index.html.map']){
    assert.equal((await fetch(origin+path)).status,404,path)
  }
  const p=await browser.newPage({viewport:{width:1920,height:1080}})
  monitor(p,false)
  await p.addInitScript(()=>{
    window.pad=null
    Object.defineProperty(navigator,'getGamepads',{value:()=>window.pad?.index===1?[null,window.pad]:[window.pad]})
  })
  await p.goto(origin)
  await mode(p,'title')
  await screenshot(p,'title')
  await p.getByRole('button',{name:'Controls'}).click()
  await mode(p,'controls');await screenshot(p,'controls')
  await press(p,'Escape')
  await mode(p,'title')
  await p.getByRole('button',{name:'Play',exact:true}).click()
  await mode(p,'intro');await screenshot(p,'intro');await press(p);await mode(p,'briefing')
  await screenshot(p,'brief')
  await press(p);await mode(p,'landing');await press(p);await mode(p,'flight')
  await screenshot(p,'launch')
  await p.keyboard.down('ArrowLeft');await p.keyboard.down('z');await p.keyboard.down('x')
  await p.waitForFunction(()=>testGame.s.player.thrusting&&testGame.s.shots.some(x=>x.owner==='player'))
  for(const key of ['ArrowLeft','z','x'])await p.keyboard.up(key)
  await p.evaluate(()=>window.dispatchEvent(new Event('blur')))
  await mode(p,'pause');await p.evaluate(()=>window.dispatchEvent(new Event('focus')))
  await screenshot(p,'pause')
  await press(p);await mode(p,'flight')
  await p.evaluate(()=>{window.pad={connected:true,index:0,axes:[1,0],buttons:[{pressed:true}]}})
  await p.waitForFunction(()=>testGame.gamepad&&testGame.s.player.thrusting)
  await p.evaluate(()=>{window.pad=null});await mode(p,'pause')
  await p.evaluate(()=>{window.pad={connected:true,index:1,axes:[0,0],buttons:[]}})
  await press(p)
  await mode(p,'flight')
  await p.evaluate(()=>{window.pad.buttons[1]={pressed:true}})
  await p.waitForFunction(()=>testGame.gamepad&&testGame.s.mode==='flight'&&testGame.s.shots.some(x=>x.owner==='player'))
  await p.waitForTimeout(120)
  assert.ok(await p.evaluate(()=>testGame.gamepad&&testGame.s.mode==='flight'))
  await p.evaluate(()=>{window.pad.buttons=[]})
  await p.waitForFunction(()=>testAudio.playlist.length>0&&testAudio.effects.size===18)
  log(await p.evaluate(()=>({audioState:testAudio.context.state,track:testAudio.track,effects:testAudio.effects.size})))
  await p.setViewportSize({width:1120,height:840})
  const rect=await p.locator('#game').boundingBox()
  assert.ok(Math.abs(rect.width/rect.height-16/9)<.001)
  await p.setViewportSize({width:1920,height:1080})
  await p.evaluate(()=>{
    testGame.fly()
    const s=testGame.s
    Object.assign(s.player,{x:246,y:818,vx:0,vy:0,tow:0,angle:-1.15,launch:0})
    s.camera={x:246,y:832}
  })
  await p.keyboard.down('z')
  await screenshot(p,'tow')
  await p.keyboard.up('z')
  await p.evaluate(()=>{
    const s=testGame.s
    s.player.invulnerable=0;s.player.fuel=0
  })
  await p.waitForFunction(()=>testGame.s.player.pilot)
  await screenshot(p,'pilot')
  const perf=await p.evaluate(async()=>{
    const r=testDisplay.renderer, gl=r.getContext(), times=[]
    const ext=gl.getExtension('WEBGL_debug_renderer_info')
    const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
    let t=performance.now()
    for(let j=0;j<140;j++){
      const v=await new Promise(requestAnimationFrame)
      if(j>19)times.push(v-t)
      t=v
    }
    const total=times.reduce((a,b)=>a+b,0)
    times.sort((a,b)=>a-b)
    return {gpu,viewport:[r.domElement.width,r.domElement.height],fps:Math.round(times.length*10000/total)/10,medianMs:times[60],p95Ms:times[114],calls:r.info.render.calls,triangles:r.info.render.triangles}
  })
  log(perf)
  await p.evaluate(()=>{testGame.begin({...testGame.s.progress,planet:2,owned:{navigator:1},equipped:['navigator']},true)})
  await screenshot(p,'shop')
  await p.evaluate(()=>{testGame.fly();testGame.pause();testGame.choose(1)})
  await mode(p,'map');await screenshot(p,'map')
  await p.evaluate(()=>{testGame.choose(0);testGame.choose(0)})
  for(let id=1;id<=13;id++){
    await p.evaluate(id=>{
      const g=testGame
      g.begin({...g.s.progress,planet:id})
      g.fly()
      const s=g.s,c=s.cargo.find(c=>c.kind==='cell')
      Object.assign(s.player,{x:c.x,y:c.y-22,launch:0,vx:0,vy:0,invulnerable:120})
      s.camera={x:c.x,y:c.y-6}
    },id)
    await screenshot(p,'world'+id)
  }
  for(const [id,kind,name] of [[14,'portal','vault'],[30,'cyberzone','cyberzone'],[30,'bonus','gem-run'],[28,'portal','junction']]){
    await p.evaluate(([id,kind])=>{testGame.begin({...testGame.s.progress,planet:1});testGame.fly();testGame.travel(id,kind);if(kind==='bonus')for(let j=0;j<900;j++)testGame.step()},[id,kind])
    await screenshot(p,name)
  }
  await p.evaluate(()=>{testGame.s.mode='assembly';testGame.frame=155})
  await screenshot(p,'assembly')
  await press(p);await mode(p,'finale')
  await screenshot(p,'finale')
  await p.evaluate(()=>{testGame.s.finale.scroll=8063;testGame.s.player.x=6710;testGame.s.player.y=670})
  await screenshot(p,'boss')
  await p.evaluate(()=>{testGame.s.mode='ending';testGame.frame=200})
  await screenshot(p,'ending')
  await p.close()
  const file=await browser.newPage({viewport:{width:1280,height:720}})
  monitor(file,true)
  await file.context().setOffline(true)
  await file.goto(pathToFileURL(resolve('dist/index.html')).href)
  await mode(file,'title')
  assert.equal(await file.evaluate(()=>typeof window.testGame),'undefined')
  for(const scene of ['intro','briefing','landing','flight']){
    await press(file);await mode(file,scene)
  }
  await screenshot(file,'offline')
  await press(file)
  await mode(file,'pause')
  await file.getByRole('button',{name:'Title screen'}).click()
  await mode(file,'title')
  await file.getByRole('button',{name:'Password',exact:true}).click()
  await mode(file,'password')
  await file.keyboard.type('KBDLBBBBTVNB')
  await press(file);await mode(file,'briefing')
  assert.match(await file.locator('#overlay').innerText(),/Chorlton/i)
  await file.reload()
  await mode(file,'title')
  await file.getByRole('button',{name:/Continue/}).click()
  await mode(file,'briefing')
  assert.match(await file.locator('#overlay').innerText(),/Chorlton/i)
  await file.close()
  const summary={performance:perf,requests:[...requests].filter(x=>!x.endsWith('html')).sort(),issues}
  await writeFile(out+'/browser.json',JSON.stringify(summary,null,2))
  assert.deepEqual(issues,[])
  log('Passed offline entry, password, live input, simulated controllers, focus, resize, audio, 13 worlds, stage render checks and request isolation.')
}finally{await browser?.close();server.close()}
