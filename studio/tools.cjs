const fs=require('node:fs'),path=require('node:path')
const {spawn}=require('node:child_process')
const {createHash}=require('node:crypto')
const {once}=require('node:events')
const os=require('node:os')
const root=path.resolve(__dirname,'..')
const windows=process.platform==='win32'
const home=os.homedir(),bin=path.join(root,fs.existsSync(path.join(root,'bin'))?'bin':windows?'work/win':'work/mac')
const exe=name=>path.join(bin,name+(windows?'.exe':''))
const ff=exe('ffmpeg')
function cli(){
 const opts=[process.env.CODEX_BIN,path.join(bin,'cli/bin',windows?'codex.exe':'codex'),...process.env.PATH.split(path.delimiter).filter(Boolean).map(d=>path.join(d,windows?'codex.exe':'codex'))]
 if(windows){
   const npm=path.join(process.env.APPDATA||home,'npm/node_modules/@openai/codex')
   const vendor='vendor/x86_64-pc-windows-msvc/codex/codex.exe'
   opts.push(path.join(npm,vendor),path.join(npm,'node_modules/@openai/codex-win32-x64',vendor),path.join(home,'.codex/bin/codex.exe'))
 }else opts.push('/opt/homebrew/bin/codex','/usr/local/bin/codex',path.join(home,'.codex/bin/codex'),'/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex','/Applications/Codex.app/Contents/Resources/codex')
 return opts.find(p=>p&&path.isAbsolute(p)&&fs.statSync(p,{throwIfNoEntry:false})?.isFile())
}
const children=new Set()
function launch(cmd,args,opt={}){
 const proc=spawn(cmd,args,{windowsHide:true,...opt});children.add(proc)
 proc.once('close',()=>children.delete(proc))
 proc.stdin.on('error',()=>{})
 return proc
}
function stop(){for(const p of children)p.kill()}
function run(cmd,args,input='',cwd=bin,timeout=0,readLog=false){
 return new Promise((ok,no)=>{
   const p=launch(cmd,args,{cwd,timeout,env:{...process.env,PATH:bin+path.delimiter+process.env.PATH}})
   let out='',err=''
   p.on('error',no)
   p.stdout.setEncoding('utf8');p.stderr.setEncoding('utf8')
   p.stdout.on('data',v=>out+=v);p.stderr.on('data',v=>err=(err+v).slice(-4096))
   p.on('close',code=>code===0?ok(readLog?err:out):no(Error(err.slice(-375)||'Процесс остановлен')))
   p.stdin.end(input)
 })
}
function known(file){
 const stat=fs.statSync(file)
 if(stat.size>15000000)return null
 const hash=createHash('sha256').update(fs.readFileSync(file)).digest('hex')
 return ({'7a66ee2c4d2d7dc16f1dd37b26702aef564b14fc42b60b7c074b5d602bccd5e3':'clip','dafd75a0a53d0ae720444bfca926c1465ac1f396f9419cf74c30f8440ba73945':'film'})[hash]||null
}
const base=['-hide_banner','-nostdin','-loglevel','error','-y']
const media=file=>['-protocol_whitelist','file,pipe','-i',file]
async function prepare(file,temp){
 const audio=/\.(wav|mp3|m4a|flac|aac|ogg)$/i.test(file)
 const wav=path.join(temp,'audio.wav')
 let report;try{report=await run(ff,[...base,'-loglevel','info','-nostats',...media(file),'-vn','-ar','16000','-ac','1','-c:a','pcm_s16le',wav],'',bin,0,true)}
 catch(e){
   if(audio)throw e
   const info=await run(ff,[...base,'-loglevel','info',...media(file),'-map','0:v:0','-c','copy','-t','0.01','-f','null','-'],'',bin,0,true)
   const m=info.match(/Duration: (\d+):(\d+):([\d.]+)/)
   if(!m||/Audio:/.test(info))throw e
   return {file,temp,audio:false,silent:true,duration:Number(m[1])*3600+Number(m[2])*60+Number(m[3]),fps:Math.min(60,Number(info.match(/([\d.]+) fps/)?.[1])||30),peaks:Array(750).fill(0),gaps:[]}
 }
 const fps=Math.min(60,Math.max(1,Number(report.match(/([\d.]+) fps/)?.[1])||30))
 const bytes=fs.readFileSync(wav)
 const start=bytes.indexOf('data')+8
 const duration=(bytes.length-start)/32000
 const peaks=Array.from({length:750},(_,i)=>{
   const a=start+2*Math.floor(i*duration*16000/750),b=start+2*Math.floor((i+1)*duration*16000/750)
   let p=0;for(let j=a;j<b;j+=2)p=Math.max(p,Math.abs(bytes.readInt16LE(j)))
   return Math.sqrt(p/32768)
 })
 const gaps=[]
 let quiet=-1
 for(let i=0;i<bytes.length-start;i+=640){
   let sum=0
   for(let j=start+i;j+1<bytes.length&&j<start+i+640;j+=2)sum+=bytes.readInt16LE(j)**2
   if(sum/320<360**2){if(quiet<0)quiet=i/32000}
   else if(quiet>=0){if(i/32000-quiet>.25)gaps.push({start:quiet,end:i/32000});quiet=-1}
 }
 if(quiet>=0&&duration-quiet>.25)gaps.push({start:quiet,end:duration})
 return {wav,duration,fps,peaks,gaps,audio,kind:known(file),file,temp}
}
async function transcribe(job,config){
 if(job.silent)return {cues:[],engine:''}
 if(!config&&job.kind)return {cues:require('../assets/'+job.kind+'.json'),engine:'GigaAM · правка'}
 const {mode,language,name}=config
 let words
 if(mode==='giga'){
   const out=await run(config.command,[...config.args,job.wav,language])
   words=JSON.parse(out).flatMap(s=>s.words).map(w=>({...w,start:Math.max(0,w.start-.1)}))
 }else{
   if(windows&&!fs.existsSync(path.join(process.env.SystemRoot||'C:\\Windows','System32','VCRUNTIME140_1.dll')))throw Error('Установите Microsoft Visual C++ x64 по ссылке из инструкции')
   const out=path.join(job.temp,'whisper')
   await run(exe('whisper-cli'),['-m',config.path,'-l',language,'-f',job.wav,'-ml','1','-sow','-oj','-of',out,'-np','-t','4'])
   const json=JSON.parse(fs.readFileSync(out+'.json','utf8'))
   words=json.transcription.map(w=>({text:w.text.trim(),start:w.offsets.from/1000,end:w.offsets.to/1000}))
 }
 return {cues:groupWords(words,job.duration),engine:name}
}
function groupWords(input,duration){
 const words=input.filter(w=>w.text?.trim()&&w.start<duration)
 const rows=[]
 for(let i=0;i<words.length;){
   const j=i
   do{
     i++
     if(i===words.length||/[.!?,…]$/.test(words[i-1].text)||words[i].start-words[i-1].end>.32)break
     if(i-j>=4||words.slice(j,i+1).map(w=>w.text).join(' ').length>21||words[i].end-words[j].start>1.47)break
   }while(true)
   while(i<words.length&&i>j+1&&/^(и|в|на|с|к|от|за|по|но|для|а|до|об|о|ну|из|у|не|под|что)$/iu.test(words[i-1].text))i--
   const part=words.slice(j,i)
   const start=Math.max(rows.at(-1)?.end||0,part[0].start,0)
   const end=Math.min(duration,words[i]?.start??duration,Math.max(start+.24,part.at(-1).end+.105))
   if(end-start<.075&&rows.length){rows.at(-1).text+=' '+part.map(w=>w.text).join(' ');continue}
   if(end>start)rows.push({start,end,text:part.map(w=>w.text).join(' '),starts:part.map(w=>w.start)})
 }
 return rows
}
const encoder=windows?['-c:v','libx264','-preset','fast','-crf','17']:['-c:v','h264_videotoolbox','-b:v','14M','-allow_sw','1']
async function proxy(job){
 const dest=path.join(job.temp,'proxy.mp4')
 await run(ff,[...base,...media(job.file),'-vf','scale=trunc(iw/2)*2:trunc(ih/2)*2',...encoder,'-pix_fmt','yuv420p','-c:a','aac',dest])
 return dest
}
const num=n=>(+n).toFixed(6)
function tags(plan,prefs){
 if(!plan.manual)throw Error('Для экспорта нужна ручная правка')
 const clean=str=>str.replace(/[\u0000-\u001f]/g,' ').slice(0,80)
 return ['-map_metadata','-1','-map_metadata:s','-1','-map_chapters','-1','-fflags','+bitexact',
  '-metadata','encoder=Drama Cut 2','-metadata','artist='+clean(prefs.artist||prefs.studio||'Drama Cut'),
  '-metadata','album='+clean(prefs.studio||'Drama Cut'),'-metadata','comment=Ручная правка выполнена в Drama Cut',
  '-metadata','title='+clean(prefs.studio||'Drama Cut')]
}
function graphFor(job,p,mode,w,h,fps,music){
 const video=mode!=='wav',sourceVideo=video&&!job.audio,mix=mode!=='silent'&&!!music
 const primary=mode!=='silent'&&!job.silent&&p.voice>0&&p.cuts.some(x=>x.volume)
 if(!primary&&!mix&&!video)throw Error('Нет активной звуковой дорожки')
 const cuts=p.cuts,count=cuts.length,duration=cuts.reduce((d,c)=>d+c.end-c.start,0)
 const graph=[]
 const args=[...base,...media(job.file)]
 if(mix)args.push(...media(music))
 if(video)args.push('-f','image2pipe','-framerate',String(fps),'-c:v',job.audio?'mjpeg':'png','-i','pipe:0')
 function edited(track){
   const a=track==='a',op=a?'a':'',inputs=cuts.map((_,i)=>'['+track+'src'+i+']')
   if(count>1)graph.push('[0:'+track+':0]'+op+'split='+count+inputs.join(''))
   cuts.forEach((c,i)=>{
     let src=count===1?'[0:'+track+':0]':inputs[i]
     const trim=op+'trim=start='+num(c.start)+':end='+num(c.end)+','+op+'setpts=PTS-STARTPTS'
     const process=a?',volume='+num(c.volume*p.voice)+',apad,atrim=duration='+num(c.end-c.start):''
     graph.push(src+trim+process+'['+track+i+']')
   })
   const join=cuts.map((_,i)=>'['+track+i+']').join('')
   graph.push(join+'concat=n='+count+(a?':v=0:a=1':':v=1:a=0')+'['+track+'cut]')
 }
 const output=[]
 if(video){
   const overlay='['+(mix?2:1)+':v]'
   if(sourceVideo){
     edited('v')
     graph.push('[vcut]fps='+fps+',scale='+w+':'+h+':force_original_aspect_ratio=increase,crop='+w+':'+h+',setsar=1,tpad=stop_mode=clone:stop_duration=1[base]')
     graph.push('[base]'+overlay+'overlay=shortest=1:format=auto,format=yuv420p[vout]')
   }else graph.push(overlay+'scale=in_range=full:out_range=tv,format=yuv420p[vout]')
   output.push('-map','[vout]')
 }
 if(primary){
   edited('a')
   graph.push('[acut]'+(p.enhance?'highpass=f=75,loudnorm=I=-16:LRA=9:TP=-1.5,':'')+'aresample=48000,aformat=channel_layouts=stereo[main]')
 }
 if(mix){
   const timing=p.offset<0?'atrim=start='+num(-p.offset)+',asetpts=PTS-STARTPTS':'adelay='+Math.round(p.offset*1000)+':all=1'
   graph.push('[1:a]'+timing+',volume='+num(p.musicGain)+',aresample=48000,aformat=channel_layouts=stereo,apad,atrim=duration='+num(duration)+'[bed]')
 }
 if(primary||mix){
   const label=primary&&mix?'[main][bed]amix=inputs=2:duration=longest:normalize=0,':primary?'[main]':'[bed]'
   graph.push(label+'alimiter=limit=0.97:level=false:latency=true,atrim=duration='+num(duration)+'[aout]')
   output.push('-map','[aout]')
 }
 return {args,filter:graph.join(';'),output,duration,video,audio:primary||mix}
}
function exportMovie(job,settings,dest,plan,prefs,music){
 const {fps,w,h,mode}=settings
 if(![fps,w,h].every(Number.isFinite)||fps<1||fps>60||w<2||h<2||w>4096||h>4096||!['mp4','wav','silent'].includes(mode))throw Error('Проверьте параметры экспорта')
 const {args,filter,output,duration,video,audio}=job.media?sequenceGraph(job,plan,mode,fps):graphFor(job,plan,mode,w,h,fps,music)
 const script=path.join(job.temp,'edit.filter')
 fs.writeFileSync(script,filter)
 args.push('-filter_complex_script',script,...output,'-t',num(duration))
 if(video){
   const small=prefs.quality==='small'
   args.push(...(small?(windows?['-c:v','libx264','-preset','veryfast','-crf','23']:['-c:v','h264_videotoolbox','-b:v','5M','-allow_sw','1']):encoder),'-pix_fmt','yuv420p','-movflags','+faststart','-metadata:s:v:0','handler_name=Drama Cut','-metadata:s:v:0','encoder=Drama Cut')
 }
 if(audio)args.push(...(video?['-c:a','aac','-b:a','224k','-metadata:s:a:0','handler_name=Drama Cut']:['-c:a','pcm_s16le']))
 const part=dest+'.'+process.pid+'.part.'+(video?'mp4':'wav')
 args.push(...tags(plan,prefs),part)
 const proc=launch(ff,args)
 let err='',failed=false
 proc.stderr.on('data',d=>err=(err+d).slice(-1800))
 proc.on('error',e=>{failed=true;err=e.message})
 const done=once(proc,'close').then(([code])=>{if(code!==0)failed=true},e=>{failed=true;err=e.message})
 return {
   async frame(bytes){
     if(failed||proc.stdin.destroyed)throw Error(err||'Запись прервана')
     await new Promise((ok,no)=>proc.stdin.write(Buffer.from(bytes),e=>e?no(e):ok()))
   },
   async close(cancel){
     proc.stdin.end();if(cancel)proc.kill()
     await done
     if(failed||cancel||!fs.statSync(part,{throwIfNoEntry:false})?.size){fs.rmSync(part,{force:true});if(!cancel)throw Error(err||'Ошибка FFmpeg');return}
     fs.renameSync(part,dest)
     return dest
   }
 }
}
module.exports={bin,prepare,transcribe,groupWords,proxy,exportMovie,stop,cli,run,launch,graphFor,tags}

function sequenceGraph(job,p,mode,fps){
 const video=mode!=='wav',tracks=mode==='silent'?[]:p.clips.filter(c=>{
   const m=job.media.find(m=>m.id===c.media)
   return m&&!m.silent&&m.kind!=='image'&&c.volume*p.voice>0&&!p.muted.includes(c.lane)
 })
 const duration=job.length
 if(!tracks.length&&!video)throw Error('Нет звука в монтаже')
 const args=[...base],filter=[],output=[]
 // One demuxer per unique audio source. Split before trimming, then position on the mix bus.
 const groups=[...new Set(tracks.map(c=>c.media))]
 for(const [i,id] of groups.entries()){
   const m=job.media.find(m=>m.id===id)
   args.push(...media(m.file))
   const group=tracks.filter(c=>c.media===id)
   const pins=group.map(c=>'[pin'+tracks.indexOf(c)+']')
   filter.push('['+i+':a:0]aresample=48000,aformat=channel_layouts=stereo,asetpts=PTS-STARTPTS,asplit='+group.length+pins.join(''))
 }
 for(const [i,c] of tracks.entries()){
   const d=c.out-c.in
   let f='[pin'+i+']atrim=start='+num(c.in)+':end='+num(c.out)+',asetpts=PTS-STARTPTS'
   if(c.fadeIn)f+=',afade=t=in:st=0:d='+num(c.fadeIn)
   if(c.fadeOut)f+=',afade=t=out:st='+num(Math.max(0,d-c.fadeOut))+':d='+num(c.fadeOut)
   filter.push(f+',volume='+num(c.volume*p.voice)+',adelay='+Math.round(c.at*48000)+'S:all=1[a'+i+']')
 }
 if(tracks.length){
   const norm=p.enhance?'highpass=f=75,loudnorm=I=-16:LRA=9:TP=-1.5,aresample=48000,':''
   filter.push(tracks.map((_,i)=>'[a'+i+']').join('')+'amix=inputs='+tracks.length+':normalize=0:duration=longest,'+norm+'alimiter=limit=0.97:level=false:latency=true,apad,atrim=duration='+num(duration)+'[aout]')
 }
 if(video){
   args.push('-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','pipe:0')
   filter.push('['+groups.length+':v]scale=in_range=full:out_range=tv,format=yuv420p[vout]')
   output.push('-map','[vout]')
 }
 if(tracks.length)output.push('-map','[aout]')
 return {args,filter:filter.join(';'),output,duration,video,audio:!!tracks.length}
}
module.exports.sequenceGraph=sequenceGraph
