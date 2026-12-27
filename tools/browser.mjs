import { chromium } from 'playwright'
import { mkdir,readdir,readFile,writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { serve } from './serve.mjs'
const out='private/check'
const version=JSON.parse(await readFile('package.json','utf8')).version.replace(/\.0$/,'')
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
  async function checkHUD(page,...extras){
    const {game,items}=await page.evaluate(()=>({
      game:document.querySelector('#game').getBoundingClientRect().toJSON(),
      items:Array.from(document.querySelectorAll('.sj-rack > :not([hidden])'),el=>({
        name:el.className,...el.getBoundingClientRect().toJSON()
      }))
    }))
    const [gauges,score]=['sj-readings','sj-right',...extras].map(name=>{
      const item=items.find(r=>r.name===name)
      assert.ok(item?.width>0 && item.height>0,name+' missing')
      return item
    })
    assert.ok(gauges.right<game.left+.4*game.width && score.left>game.left+.6*game.width,'Keep the center clear')
    assert.ok(Math.max(gauges.bottom,score.bottom)<game.top+.15*game.height,'Instruments belong at the top')
    for(const [i,a] of items.entries()){
      assert.ok(a.left>=game.left && a.right<=game.right && a.top>=game.top && a.bottom<game.top+.23*game.height,a.name)
      for(const b of items.slice(i+1)){
        assert.ok(a.right<=b.left || b.right<=a.left || a.bottom<=b.top || b.bottom<=a.top,a.name+' overlaps '+b.name)
      }
    }
  }
  const mode=async(page,name)=>page.locator('#overlay[data-mode="'+name+'"]').waitFor({timeout:15000})
  const press=async(page,k='Enter')=>{
    await page.keyboard.press(k)
    // Leave a released input tick between taps even if two browser frames
    // cover less than two game ticks.
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(start=>{
      function released(now){if(now-start>=35)done();else requestAnimationFrame(released)}
      requestAnimationFrame(released)
    })))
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
  // Hold a late-game track to make sure the title waits for the full soundtrack.
  const audioFiles=(await readdir('app/public/audio')).filter(f=>/\.(mp3|wav)$/.test(f)).map(f=>'/audio/'+f).sort()
  const audioRequests=[]
  p.on('request',req=>{
    const path=new URL(req.url()).pathname
    if(path.startsWith('/audio/'))audioRequests.push(path)
  })
  const track='**/audio/shishkebab.mp3'
  const release=Promise.withResolvers()
  await p.route(track,async route=>{await release.promise;await route.continue()},{times:1})
  await Promise.all([p.waitForRequest(track),p.goto(origin)])
  await p.waitForFunction(()=>{
    const value=Number(document.querySelector('#loading [role="progressbar"]')?.getAttribute('aria-valuenow'))
    return value>0&&value<100
  })
  await screenshot(p,'loading')
  assert.equal(await p.locator('#overlay[data-mode="title"]').count(),0)
  assert.equal(await p.evaluate(()=>typeof window.testGame),'undefined')
  await p.keyboard.press('Enter')
  release.resolve()
  await mode(p,'title')
  assert.equal(await p.locator('#loading').count(),0)
  assert.deepEqual(audioRequests.sort(),audioFiles)
  assert.equal(await p.evaluate(()=>testAudio.bank.size),audioFiles.length)
  assert.ok(await p.evaluate(()=>!testAudio.context && testAudio.bank.get('beep.wav') instanceof AudioBuffer))
  await screenshot(p,'title')
  assert.equal(await p.locator('.sj-version').innerText(),'v'+version)
  const about=p.getByRole('button',{name:'About',exact:true})
  await about.click()
  await mode(p,'about')
  const note=await p.locator('.sj-about').textContent()
  for(const text of ['Version '+version,'underrated','NES','OpenAI Astra 6.3','Enjoy rediscovering it!','Josh McQueen'])assert.ok(note.includes(text))
  await p.locator('.sj-about').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)))
  await screenshot(p,'about')
  await press(p,'Escape')
  await mode(p,'title')
  assert.equal(await about.getAttribute('aria-current'),'true')
  await press(p)
  await mode(p,'about')
  await p.locator('.sj-about button').click()
  await mode(p,'title')
  await p.getByRole('button',{name:'Controls'}).click()
  await mode(p,'controls');await screenshot(p,'controls')
  await press(p,'Escape')
  await mode(p,'title')
  await p.getByRole('button',{name:'Play',exact:true}).click()
  await mode(p,'intro');await screenshot(p,'intro');await press(p);await mode(p,'briefing')
  await screenshot(p,'brief')
  await press(p);await mode(p,'landing');await press(p);await mode(p,'flight')
  await screenshot(p,'launch')
  await checkHUD(p)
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
  await checkHUD(p)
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
  await checkHUD(p,'sj-notice')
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
    if(kind==='bonus'){
      await p.evaluate(()=>{testGame.s.message='Pod lost  ·  10 gems secured';testGame.s.messageTicks=120})
      await p.locator('.sj-notice').waitFor()
      await checkHUD(p,'sj-bonus','sj-steer','sj-notice')
    }else await checkHUD(p,kind==='cyberzone'?'sj-bonus':'sj-notice')
  }
  await p.evaluate(()=>{testGame.s.mode='assembly';testGame.frame=155})
  await screenshot(p,'assembly')
  await press(p);await mode(p,'finale')
  await screenshot(p,'finale')
  await checkHUD(p,'sj-steer')
  await p.evaluate(()=>{testGame.s.finale.scroll=8063;testGame.s.player.x=6710;testGame.s.player.y=670})
  await screenshot(p,'boss')
  await p.evaluate(()=>{testGame.s.mode='ending';testGame.frame=200})
  await screenshot(p,'ending')
  assert.equal(audioRequests.length,audioFiles.length,'Gameplay must reuse preloaded audio')
  await p.close()

  // A truncated response should leave the other clips cached and offer a way forward.
  const retry=await browser.newPage({viewport:{width:960,height:540}})
  monitor(retry,false)
  const downloads=[]
  retry.on('request',req=>{if(req.url().includes('/audio/'))downloads.push(new URL(req.url()).pathname)})
  const truncate=route=>route.fulfill({body:'partial'})
  await retry.route('**/audio/shot.wav',truncate,{times:1})
  await retry.goto(origin)
  await retry.getByRole('button',{name:'Retry'}).waitFor()
  await screenshot(retry,'loading-retry')
  assert.deepEqual(downloads.sort(),audioFiles)
  await retry.getByRole('button',{name:'Retry'}).click()
  await mode(retry,'title')
  assert.deepEqual(downloads,[...audioFiles,'/audio/shot.wav'])
  await retry.route('**/audio/shot.wav',truncate,{times:1})
  await retry.reload()
  await retry.getByRole('button',{name:'Play anyway'}).click()
  await mode(retry,'title')
  assert.equal(await retry.evaluate(()=>testAudio.bank.size),audioFiles.length-1)
  await retry.close()

  // Exercise the actual render loop, including draws between physics ticks.
  // Use a synthetic 120 Hz clock so this works even on a 60 Hz display.
  const tow=await browser.newPage({viewport:{width:800,height:450}})
  monitor(tow,false)
  await tow.addInitScript(()=>{
    Object.defineProperty(performance,'now',{value:()=>0})
    const callbacks=[]
    window.requestAnimationFrame=fn=>callbacks.push(fn)
    let frame=0
    window.nextFrame=()=>{
      const now=++frame*1000/120
      for(const fn of callbacks.splice(0))fn(now)
    }
  })
  await tow.goto(origin)
  await tow.waitForFunction(()=>window.testGame && window.testDisplay,null,{polling:25})
  const route=JSON.parse(await readFile('tests/replays/preludon.json','utf8'))
  const result=await tow.evaluate(route=>{
    const g=testGame,d=testDisplay,inputs=[]
    for(const [n,chord] of route){
      const buttons={...g.previous}
      if(chord)for(const key of chord.split('+'))buttons[key]=true
      for(let j=0;j<n;j++)inputs.push(buttons)
    }
    const step=g.step.bind(g)
    let i=0
    g.step=()=>step(inputs[i++])
    while(i<4495)g.step()
    let previous,frames=0,repeated=0,maxGap=0
    for(let frame=0;frame<170;frame++){
      nextFrame()
      if(i<4516)continue
      const pod=d.vehicles.standard.position,load=d.scenery.objects.get('c0part')
      const tip=d.effects.terminal,a=load.rotation.z,c=load.position
      if(!tip.visible)throw Error('Missing tow terminal')
      maxGap=Math.max(maxGap,Math.hypot(tip.position.x-c.x+11.85*Math.sin(a),tip.position.y-c.y-11.85*Math.cos(a)))
      const x=c.x-pod.x,y=c.y-pod.y
      if(previous && (pod.x===previous.px && pod.y===previous.py ||
        Math.hypot(x-previous.x,y-previous.y)<1e-6))repeated++
      previous={px:pod.x,py:pod.y,x,y}
      frames++
    }
    return {frames,repeated,maxGap}
  },route)
  assert.equal(result.frames,129)
  assert.equal(result.repeated,0)
  assert.ok(result.maxGap<1e-5)
  log({simulated120Hz:result})
  await tow.close()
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
  await checkHUD(file)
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
