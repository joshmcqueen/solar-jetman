// Render the share artwork directly from the title scene and vector lettering.
// Keep the wordmark and ship clear of the edges for wide link-preview crops.
import { chromium } from 'playwright'
import { bundle } from './build.mjs'
import { writeFile } from 'node:fs/promises'

const pageHTML=(await bundle({test:true,offline:true})).get('/index.html').toString()
const browser=await chromium.launch({channel:'chromium',args:process.platform==='darwin'?['--enable-gpu','--use-angle=metal']:['--enable-unsafe-swiftshader']})
try {
  const page=await browser.newPage({viewport:{width:1920,height:1080}})
  await page.context().setOffline(true)
  await page.evaluate(()=>{
    window.requestAnimationFrame=fn=>{window.drawFrame=fn}
  })
  await page.setContent(pageHTML)
  await page.waitForFunction(()=>typeof window.drawFrame==='function' && !!window.testDisplay,null,{polling:25})
  await page.evaluate(()=>{
    drawFrame(performance.now())
    const d=testDisplay
    d.draw(testGame.s,[],3.6,0)
    d.art.position.set(testGame.s.camera.x+83,-testGame.s.camera.y+2,15)
    d.hero.rotation.set(.19,.24,1.035,'ZYX')
    d.hero.scale.setScalar(8.15)
    d.flame.material.uniforms.time.value=1.28
    d.renderer.render(d.scene,d.camera)
    const overlay=document.querySelector('#overlay')
    const logo=document.querySelector('.sj-logo')
    overlay.replaceChildren(logo)
    overlay.removeAttribute('data-mode')
    overlay.style.background='radial-gradient(ellipse at 5% 68%,#01071784,transparent 61%),linear-gradient(135deg,#15213a26,transparent 50%)'
    Object.assign(logo.style,{left:'4.8%',top:'49%',width:'48%',transform:'translateY(-50%)',zIndex:2})
    Object.assign(logo.querySelector('span').style,{fontSize:'1.45cqw',letterSpacing:'.2em',textShadow:'0 4px 12px #000'})
    logo.querySelector('.sj-glint').style.animation='none'

    // Draw a fan of small sparks behind the engine and longer streaks of starlight.
    const sky=document.createElementNS('http://www.w3.org/2000/svg','svg')
    sky.setAttribute('viewBox','0 0 1920 1080')
    let seed=138
    const random=()=>((seed=seed*16807%2147483647)/2147483647)
    function streak(x,y,length,angle,w,color,opacity){
      const tail=document.createElementNS(sky.namespaceURI,'path')
      tail.setAttribute('d','M0 0 Q1 '+(-w)+' 6 '+(-w*.6)+'L'+length+' 0L6 '+(.6*w)+' Q1 '+w+' 0 0')
      tail.setAttribute('transform','translate('+x+' '+y+') rotate('+angle+')')
      tail.setAttribute('fill',color)
      tail.setAttribute('opacity',opacity)
      sky.append(tail)
    }
    for(let i=0;i<195;i++){
      const x=random()*1920,y=random()*1080
      if(x>1080 && y>218 && y<783 || x<1040 && y>256 && y<814)continue
      const f=random()**3
      streak(x,y,18+f*157,26,1.2+1.6*f,i%5?'#60ceff':'#fff5bd',.08+.34*random())
    }
    for(let i=0;i<84;i++){
      const off=random()*2-1,x=1670+random()*255
      const y=671+(x-1670)*.59+off*(48+(x-1670)*.63)
      streak(x,y,8+random()**2*91,30+off*22,1+random()*2,i%3?'#ff7828':'#fff3b6',.3+.7*random())
    }
    overlay.append(sky)
  })
  const artwork=await page.screenshot({type:'jpeg',quality:96,clip:{x:0,y:36,width:1920,height:1008}})
  await writeFile('app/public/solar-jetman.jpg',artwork)
} finally {await browser.close()}
