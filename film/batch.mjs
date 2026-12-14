import {execFileSync} from 'node:child_process'
import {mkdirSync,copyFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
const [voice,clip]=process.argv.slice(2)
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
mkdirSync('work',{recursive:true})
for(const [file,target] of [[voice,'work/voice.wav'],[clip,'work/clip.mp4']])
 if(file&&resolve(file)!==resolve(target))copyFileSync(file,target)
function node(...args){execFileSync(process.execPath,args,{stdio:'inherit'})}
node('film/render.mjs','clip','1,2,5,10','1080')
node('film/render.mjs','film','1,2,3,4,5,6,7,8,9,10,11','1080')
node('film/gallery.mjs')
node('film/check.mjs')
