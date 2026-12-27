import { webkit, firefox } from 'playwright'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'

await mkdir('private/check',{recursive:true})
for(const engine of [webkit,firefox]){
  const name=engine.name()
  if(process.argv[2]&&process.argv[2]!==name)continue
  let browser,home
  try {
    const options={headless:true}
    // macOS Firefox looks up Library in the current user's home even when
    // Playwright specifies a temporary profile. Give it an isolated home too.
    if(engine===firefox && process.platform==='darwin'){
      home=await mkdtemp(resolve(tmpdir(),'solar-jetman-firefox-'))
      const profile=resolve(home,'profile')
      for(const dir of [profile,'Library/Application Support/Firefox/Profiles','Library/Caches/Firefox/Profiles']){
        await mkdir(resolve(home,dir),{recursive:true})
      }
      options.env={HOME:home,CFFIXED_USER_HOME:home,TMPDIR:home+'/',PATH:process.env.PATH,LANG:'en_US.UTF-8',XRE_PROFILE_PATH:profile,XRE_PROFILE_LOCAL_PATH:profile}
    }
    browser=await engine.launch(options)
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    const errors=[]
    page.on('pageerror',e=>{errors.push(e.message);console.log(name,e.message.slice(0,300))})
    page.on('console',m=>{if(m.type()==='error'||/unavailable/i.test(m.text())){
      console.log(name,m.text().slice(0,300))
      errors.push(m.text().slice(0,300))
    }})
    page.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
    await page.context().setOffline(true)
    await page.addInitScript(()=>{
      window.voices=0
      const start=AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start=function(...args){
        if(this.buffer?.duration>0)window.voices++
        return start.apply(this,args)
      }
    })
    const screen=mode=>page.waitForFunction(mode=>document.getElementById('overlay')?.dataset.mode===mode,mode,{timeout:10000})
    const press=async(key,mode)=>{
      await page.keyboard.press(key,{delay:80})
      await screen(mode)
      await page.waitForTimeout(150)
    }
    await page.goto(pathToFileURL(resolve('dist/index.html')).href)
    await screen('title')
    await page.screenshot({path:'private/check/'+name+'-title.png'})
    for(const mode of ['intro','briefing','landing','flight'])await press('Enter',mode)
    await page.keyboard.down('z')
    await page.keyboard.down('x')
    await page.waitForFunction(()=>window.voices>=3,null,{timeout:7500})
    await page.waitForTimeout(400)
    await page.screenshot({path:'private/check/'+name+'-flight.png'})
    await page.keyboard.up('z')
    await page.keyboard.up('x')
    await press('Enter','pause')
    await press('Escape','flight')
    await press('Escape','pause')
    const result=await page.evaluate(()=>({
      webgl:document.querySelector('canvas').getContext('webgl2')?.getError(),
      voices:window.voices,paused:document.getElementById('overlay').dataset.mode
    }))
    console.log(name,browser.version(),result)
    assert.equal(result.webgl,0)
    assert.deepEqual(errors,[])
  }catch(e){console.error(name,e.message.slice(0,1500));process.exitCode=1}
  finally{
    await browser?.close()
    if(home){
      for(const dir of ['profile','Library'])await rm(resolve(home,dir),{recursive:true,force:true})
      // Finder can protect the empty Downloads directory it adds here.
      await rm(home,{recursive:true,force:true}).catch(e=>{if(e.code!=='EACCES')throw e})
    }
  }
}
