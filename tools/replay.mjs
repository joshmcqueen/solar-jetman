// Exercise the production HTML through DOM controller events. Only the browser
// clock is driven here, so a single render can cover several fixed ticks.
import { chromium } from 'playwright'
import { readFile, mkdir } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:'chromium',args:process.platform==='darwin'?['--enable-gpu','--use-angle=metal']:['--enable-unsafe-swiftshader']})
try {
  const long=process.argv.includes('--campaign')||process.argv.includes('--shortcut')
  const page=await browser.newPage({viewport:long?{width:800,height:450}:{width:1280,height:720}})
  const failures=[]
  page.on('pageerror',e=>failures.push(String(e)))
  page.on('request',req=>{if(!req.url().startsWith('file:'))failures.push(req.url())})
  await page.context().setOffline(true)
  await page.addInitScript(()=>{
    const callbacks=[]
    Object.defineProperty(performance,'now',{value:()=>0})
    window.requestAnimationFrame=callback=>callbacks.push(callback)
    let tick=0
    const held=new Set()
    const keys={up:'ArrowUp',down:'ArrowDown',left:'ArrowLeft',right:'ArrowRight',thrust:'KeyZ',fire:'KeyX',start:'Enter',back:'Escape',select:'ShiftLeft'}
    const key=(action,down)=>{
      const code=keys[action]
      window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,key:code.startsWith('Key')?code[3].toLowerCase():code}))
    }
    window.simulate=([duration,chord])=>{
      const input=chord?chord.split('+'):[]
      for(const k of held)if(!input.includes(k)){key(k,false);held.delete(k)}
      for(const k of input)if(!held.has(k)){key(k,true);held.add(k)}
      do{
        const count=Math.min(12,duration)
        tick+=count;duration-=count
        for(const f of callbacks.splice(0))f(tick*1000/60)
      }while(duration>0)
      return document.querySelector('#overlay').dataset.mode
    }
  })
  await page.goto(pathToFileURL(resolve('dist/index.html')).href)
  await page.waitForFunction(()=>document.querySelector('#overlay')?.dataset.mode==='title',null,{polling:25})
  const route=process.argv.includes('--campaign')?['preludon','mexomorf','03','04','05','06','07','08','09','10','11','12','victory']:
    process.argv.includes('--shortcut')?['shortcut','victory']:['preludon']
  const commands=async name=>JSON.parse(await readFile('tests/replays/'+name+'.json','utf8'))
  const folder='private/check'
  await mkdir(folder,{recursive:true})
  const images=new Set([681,800,920,2400,4576,5260,6190,6628,6633])
  const stops=[...images]
  const modes=new Set()
  let tick=0
  await page.evaluate(()=>simulate([0,'']))
  await page.mouse.click(3,3)
  if(long){
    for(const name of route){
      const inputs=await commands(name)
      for(let i=0;i<inputs.length;i+=32){
        const result=await page.evaluate(chunk=>chunk.map(item=>simulate(item)),inputs.slice(i,i+32))
        for(const m of result)modes.add(m)
      }
      tick+=inputs.reduce((v,[n])=>v+n,0)
      const mode=await page.locator('#overlay').getAttribute('data-mode')
      console.log(name,tick,mode)
      await page.screenshot({path:folder+'/campaign-'+name+'.png'})
      assert.ok(['briefing','shop','assembly','ending'].includes(mode),'Unexpected '+mode+' in '+name)
    }
    await page.evaluate(()=>simulate([240,'']))
    await page.screenshot({path:folder+'/victory.png'})
    await page.evaluate(()=>simulate([1540,'']))
    await page.screenshot({path:folder+'/credits.png'})
  }else for(const [duration,chord] of await commands('preludon')){
    let remaining=duration
    while(remaining>0){
      const n=Math.min(remaining,(stops.find(s=>s>tick)??Infinity)-tick)
      const m=await page.evaluate(data=>simulate(data),[n,chord])
      modes.add(m)
      tick+=n;remaining-=n
      if(images.has(tick)){
        console.log(tick,m)
        await page.screenshot({path:folder+'/replay-'+tick+'.png',timeout:10000})
      }
    }
  }
  const output=await page.locator('#overlay').innerText()
  assert.equal(await page.locator('#overlay').getAttribute('data-mode'),long?'ending':'shop',output)
  if(!long)assert.match(output,/3,?000/)
  assert.ok(modes.has('bonus'))
  assert.ok(modes.has('dock'))
  assert.deepEqual(failures,[])
  console.log('Verified offline keyboard replay in '+tick+' ticks.',[...modes])
} finally {await browser.close()}
