import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createServer} from 'node:http'
import {resolve,extname,join} from 'node:path'
import fs from 'node:fs'
import {srt} from '../assets/captions.js'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const [type='film',ids='1',width='1080',stills]=process.argv.slice(2)
const film=type==='film',w=Number(width),fps=24
const names=['Sky','DramaCity','Orbit','Deep','Tokyo','Candy','Bass','Aurora','West','Gold','Director']
const input=film?'work/voice.wav':'work/clip.mp4'
if(!fs.existsSync(input))throw Error('Missing '+input)
let pipe
const server=createServer(async (req,res)=>{
 if(req.method==='POST'&&req.url==='/pipe'&&pipe){
   for await (const chunk of req)if(!pipe.write(chunk))await once(pipe,'drain')
   res.end('ok');return
 }
 const path=resolve('.'+req.url.split('?')[0])
 if(!['film','assets','node_modules/three','work/clip.mp4'].some(dir=>path===resolve(dir)||path.startsWith(resolve(dir)+'/'))||!fs.statSync(path,{throwIfNoEntry:false})?.isFile()){res.writeHead(404);res.end();return}
 res.setHeader('content-type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.mp4':'video/mp4','.woff2':'font/woff2'})[extname(path)]||'application/octet-stream')
 const size=fs.statSync(path).size
 if(req.headers.range){
   const start=Number(req.headers.range.split('=')[1].split('-')[0]);res.writeHead(206,{'Content-Range':'bytes '+start+'-'+(size-1)+'/'+size,'Content-Length':size-start,'Accept-Ranges':'bytes'})
   fs.createReadStream(path,{start}).pipe(res)
 }else{res.setHeader('Content-Length',size);fs.createReadStream(path).pipe(res)}
})
server.listen(0,'127.0.0.1');await once(server,'listening')
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling']})
try{
 fs.mkdirSync('out',{recursive:true})
 fs.writeFileSync('out/'+type+'.srt',srt(JSON.parse(fs.readFileSync('assets/'+type+'.json'))))
 const p=await b.newPage()
 p.on('console',m=>{if(!m.text().includes('ReadPixels'))console.log(m.text().slice(0,200))});p.on('pageerror',console.error)
 await p.goto('http://127.0.0.1:'+server.address().port+'/film/index.html?'+type)
 await p.waitForFunction(()=>window.ready)
 for(const i of ids.split(',').map(Number)){
   const id=i-1,base=film?(String(i).padStart(2,'0')+'-'+names[id]):'Clip-'+i
   console.log(base,new Date())
   await p.evaluate(([id,w])=>window.start(id,w),[id,w])
   if(stills){
     for(const t of stills.split(',').map(Number)){
       const data=await p.evaluate(async t=>{await window.draw(t);return document.querySelector('canvas').toDataURL('image/jpeg',.95)},t)
       fs.writeFileSync('work/'+base+'-'+t+'.jpg',Buffer.from(data.split(',')[1],'base64'))
     }
   }else{
     const child=spawn('ffmpeg',['-v','error','-y','-r','24','-f','h264','-i','pipe:0','-i',input,'-map','0:v','-map','1:a','-c:v','copy','-c:a',film?'aac':'copy',...(film?['-b:a','256k']:[]),'-movflags','+faststart',join('out',base+'.mp4')],{stdio:['pipe','ignore','inherit']})
     pipe=child.stdin
     const done=once(child,'exit')
     await p.evaluate(([n,fps])=>window.encode(n,fps),[film?920:145,fps])
     pipe.end();if((await done)[0])throw Error('FFmpeg')
   }
 }
}finally{await b.close();server.close()}
