// Stage only the production web assets in a fresh directory. Large audio files
// remain separate so visitors can start playing before the whole game loads.
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { bundle } from './build.mjs'

const url=new URL(process.argv[2])
if(url.protocol!=='https:' || url.href!==url.origin+'/')throw Error('Expected an HTTPS origin')
const title='Solar Jetman · Hunt for the Golden Warpship'
const description='Rediscover an underrated NES adventure. Fly a jetpod, tow cargo through caves and recover the Golden Warpship in your browser.'
const alt='The blue Solar Jetman pod rockets over a sunlit planet beside the gold and silver game title.'
const image=url.href+'solar-jetman.jpg'
const sharing=`<link rel="canonical" href="${url.href}">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${url.href}">
<meta property="og:image" content="${image}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1920">
<meta property="og:image:height" content="1008">
<meta property="og:image:alt" content="${alt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${image}">
<meta name="twitter:image:alt" content="${alt}">`

const assets=await bundle()
const html=assets.get('/index.html').toString()
if(!html.includes('<!-- sharing -->') || /sourceMappingURL|testGame|testDisplay|reference\/|private\//.test(html))throw Error('Unexpected web build')
assets.set('/index.html',html.replace('<!-- sharing -->',sharing))
assets.set('/solar-jetman.jpg',await readFile('app/public/solar-jetman.jpg'))
await mkdir('dist',{recursive:true})
const directory=await mkdtemp('dist/site-')
await mkdir(join(directory,'audio'))
for(const [path,data] of assets){
  if(!/^\/(index\.html|solar-jetman\.jpg|audio\/[\w-]+\.(mp3|wav|ogg))$/.test(path))throw Error('Unexpected web path '+path)
  await writeFile(join(directory,path),data)
}
console.log(directory)
