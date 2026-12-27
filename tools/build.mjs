import {build} from 'esbuild'
import {readFile, readdir, lstat, mkdir, writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

export async function bundle({offline=false, test=false}={}) {
  const {version}=JSON.parse(await readFile('package.json','utf8'))
  const assets = new Map()
  const encoded = {}
  const sizes = {}
  const folder = './app/public/audio'
  for(const file of (await readdir(folder)).sort()){
    if(!/^[\w.-]+\.(wav|mp3|ogg|m4a)$/.test(file)) continue
    const path=folder+'/'+file
    if(!(await lstat(path)).isFile()) throw Error('Expected regular file: '+file)
    const data=await readFile(path)
    sizes[file]=data.length
    if(offline) encoded['audio/'+file]=data.toString('base64')
    else assets.set('/audio/'+file,data)
  }
  if(Object.keys(sizes).length!==53)throw Error('Expected 53 game audio files')
  const out = await build({
    entryPoints:['app/src/main.ts'],bundle:true,format:'iife',write:false,
    target:'es2022',minify:true,legalComments:'inline',outdir:'dist',metafile:true,
    define:{__TEST__:JSON.stringify(test),__VERSION__:JSON.stringify(version.replace(/\.0$/,'')),__AUDIO_SIZES__:JSON.stringify(sizes)}
  })
  for(const file of Object.keys(out.metafile.inputs)){
    if(file==='<define:__AUDIO_SIZES__>') continue
    if(!/^(app\/src\/|node_modules\/three\/)/.test(file)) throw Error('Unexpected input: '+file)
  }
  const source = out.outputFiles.find(f=>f.path.endsWith('.js')).text
  const css = out.outputFiles.find(f=>f.path.endsWith('.css'))?.text ?? ''
  const license=await readFile('THREE-LICENSE.txt','utf8')
  const html = (await readFile('app/index.html','utf8'))
    .replace('<!-- styles -->',()=>'<!-- Three.js\n'+license+'--><style>'+css+'</style>')
    .replace('<!-- audio -->',()=>offline ? '<script>globalThis.__audio='+JSON.stringify(encoded)+'</script>':'')
    .replace('<!-- script -->',()=>'<script>'+source.replace(/<\/script/gi,'<\\/script')+'</script>')
  assets.set('/index.html',Buffer.from(html))
  return assets
}
export async function standalone() {
  const content=(await bundle({offline:true})).get('/index.html')
  await mkdir('dist',{recursive:true})
  await writeFile('dist/index.html',content)
  console.log('Built standalone dist/index.html • '+(content.length/1e6).toFixed(2)+' MB')
}
if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) await standalone()
