import { copyFile, mkdir, mkdtemp, readdir, readFile, writeFile, rename, rm, lstat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve, relative } from 'node:path'
import { execFileSync } from 'node:child_process'
import { standalone } from './build.mjs'

const root=process.cwd()
const out=resolve('release')
await mkdir(out,{recursive:true})
const temp=await mkdtemp(join(tmpdir(),'solar-jetman-clean-'))
const project=join(temp,'Solar-Jetman-source')
const game=join(temp,'Solar-Jetman')
const run=(command,args,cwd)=>execFileSync(command,args,{cwd,stdio:'inherit'})
async function collect(dir,pattern){
  const files=[]
  for(const item of await readdir(dir,{withFileTypes:true})){
    const p=join(dir,item.name)
    if(item.name.startsWith('.'))continue
    if(item.isSymbolicLink())throw Error('Unexpected symlink '+p)
    if(item.isDirectory())files.push(...await collect(p,pattern))
    else if(pattern.test(item.name))files.push(p)
    else throw Error('Unexpected asset '+p)
  }
  return files.sort()
}
async function copy(file,folder){
  if(!(await lstat(file)).isFile())throw Error('Expected regular file '+file)
  const dest=join(folder,file)
  await mkdir(dirname(dest),{recursive:true})
  await copyFile(file,dest)
}
async function compress(name,files){
  const archive=join(temp,name+'.zip')
  run('zip',['-qX',archive,...files],temp)
  run('unzip',['-tq',archive],temp)
  await copyFile(archive,join(out,name+'.zip.tmp'))
  await rename(join(out,name+'.zip.tmp'),join(out,name+'.zip'))
}
try {
  const audio=await collect('app/public/audio',/^[\w-]+\.(mp3|wav)$/)
  if(audio.length!==53)throw Error('Expected 53 game audio files')
  const docs=(await readdir('docs')).filter(f=>/^[a-z-]+\.md$/.test(f)).map(f=>'docs/'+f)
  const source=['README.md','THREE-LICENSE.txt','package.json','package-lock.json','tsconfig.json','.gitignore',
    'app/index.html','app/public/solar-jetman.jpg',...docs,...await collect('app/src',/\.(ts|css)$/),...audio,
    ...await collect('tests',/\.(ts|json)$/),...await collect('tools',/\.mjs$/)]
  await Promise.all(source.map(file=>copy(file,project)))
  await standalone()
  const html=await readFile('dist/index.html')
  const text=html.toString()
  const marker='globalThis.__audio='
  const start=text.indexOf(marker)
  const end=text.indexOf('</script>',start)
  if(start<0||end<start)throw Error('Missing audio payload')
  const clips=JSON.parse(text.slice(start+marker.length,end))
  if(Object.keys(clips).length!==audio.length)throw Error('Unexpected embedded audio')
  for(const file of audio){
    const bytes=Buffer.from(clips[relative('app/public',file)],'base64')
    const signature=bytes.toString('ascii',0,4)
    if(!(file.endsWith('.wav')?signature==='RIFF':signature.startsWith('ID3')||bytes[0]===255))throw Error('Bad audio signature '+file)
    if(!bytes.equals(await readFile(file)))throw Error('Audio mismatch '+file)
  }
  // Inspect executable content separately from the verified base64 payload.
  const code=text.slice(0,start)+text.slice(end)
  if(/\.nes\b|\.mov\b|sourceMappingURL|jsnes|testGame|testDisplay|\/Users\/|@fs\/|reference\/|private\//i.test(code))throw Error('Unexpected content in standalone HTML')
  // Rebuild without any original inputs, using only the prepared source list.
  console.log('Checking clean build in '+project)
  run('npm',['ci','--no-audit','--no-fund','--ignore-scripts',process.env.OFFLINE?'--offline':'--prefer-offline'],project)
  for(const task of ['check','test','build'])run('npm',['run',task],project)
  if(!html.equals(await readFile(join(project,'dist/index.html'))))throw Error('Clean build differed')
  await mkdir(game)
  await copyFile(join(project,'dist/index.html'),join(game,'index.html'))
  await copy('THREE-LICENSE.txt',game)
  await writeFile(join(game,'PLAY.txt'),(await readFile('README.md','utf8')).split('## Development')[0])
  await compress('Solar-Jetman',['Solar-Jetman/index.html','Solar-Jetman/PLAY.txt','Solar-Jetman/THREE-LICENSE.txt'])
  await compress('Solar-Jetman-source',source.map(f=>relative(temp,join(project,f))))
  console.log('Clean build identical. Wrote playable and source ZIPs to '+relative(root,out))
} finally {
  // This directory was created by mkdtemp above and contains only staging copies.
  await rm(temp,{recursive:true,force:true})
}
