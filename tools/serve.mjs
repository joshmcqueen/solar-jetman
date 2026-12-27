import {createServer} from 'node:http'
import {watch} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {bundle} from './build.mjs'

export async function serve({port=4173,live=false,test=false}={}){
  let assets=await bundle({test})
  // Requests are exact lookups in the build's asset table. No filesystem paths are resolved.
  const server=createServer((req,res)=>{
    const path=req.url.split('?')[0]
    const data=assets.get(path==='/'?'/index.html':path)
    if(!data || !['GET','HEAD'].includes(req.method)){
      res.writeHead(404);res.end();return
    }
    const type=path.endsWith('mp3')?'audio/mpeg':path.endsWith('wav')?'audio/wav':path.endsWith('ogg')?'audio/ogg':path.endsWith('m4a')?'audio/mp4':'text/html; charset=utf-8'
    res.writeHead(200,{'Content-Type':type,'Content-Length':data.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
    res.end(req.method==='HEAD'?undefined:data)
  })
  await new Promise((ok,fail)=>server.once('error',fail).listen(port,'127.0.0.1',ok))
  if(live){
    let timeout
    const watcher=watch('app',{recursive:true},()=>{
      clearTimeout(timeout)
      timeout=setTimeout(async()=>{try{assets=await bundle({test});console.log('Rebuilt. Refresh to play.')}catch(e){console.error(e.message)}},175)
    })
    server.on('close',()=>watcher.close())
  }
  return server
}
if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const server=await serve({port:Number(process.env.PORT??4173),live:process.argv.includes('--watch')})
  console.log('Running on http://127.0.0.1:'+server.address().port)
}
