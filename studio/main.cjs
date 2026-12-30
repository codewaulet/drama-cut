const {app,BrowserWindow,dialog,ipcMain,shell,safeStorage,net}=require('electron')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {pathToFileURL}=require('node:url')
const tools=require('./tools.cjs')
const codex=require('./codex.cjs')
const {createLibrary}=require('./library.cjs')
const extensions=['mp4','mov','m4v','webm','mkv','wav','mp3','m4a','aac','flac','ogg','png','jpg','jpeg','webp']
const root=fs.mkdtempSync(path.join(os.tmpdir(),'drama-cut-'))
let seq,baseDir,bridge,updates,win,job,output,saved,library,assistant,active=false,layout
app.setName('Drama Cut')
app.on('window-all-closed',()=>app.quit())
app.on('before-quit',()=>{bridge?.close();library?.cancel();assistant?.cancel();tools.stop();if(output)output.close(true).catch(()=>{})})
app.on('quit',()=>{try{fs.rmSync(root,{recursive:true,force:true})}catch{}})
function handle(name,fn){
 ipcMain.handle(name,async(e,...args)=>{
   if(!win||e.sender!==win.webContents||e.senderFrame!==win.webContents.mainFrame)throw Error('Окно закрыто')
   return fn(...args)
 })
}
function idle(){if(active||output)throw Error('Идёт обработка')}
async function lock(fn){
 idle();active=true
 try{return await fn()}finally{active=false}
}
const url=file=>file&&fs.existsSync(file)?pathToFileURL(file).href:null
async function choose(title,ext=extensions){
 return (await dialog.showOpenDialog(win,{title,properties:['openFile'],filters:[{name:title,extensions:ext}]})).filePaths[0]
}
async function location(ext){
 const name=job.name.replace(/[\\/:*?"<>|]+/g,'-')
 const {filePath}=await dialog.showSaveDialog(win,{defaultPath:name+' — Drama.'+ext,filters:[{name:ext.toUpperCase(),extensions:[ext]}]})
 if(!filePath)return
 if(job.media.map(m=>m.file).filter(Boolean).some(f=>path.resolve(f).toLowerCase()===path.resolve(filePath).toLowerCase())||!filePath.toLowerCase().endsWith('.'+ext))throw Error('Укажите новое имя файла с расширением .'+ext)
 return filePath
}
const summary=()=>({version:app.getVersion(),...library.status(),gigaChat:assistant.connected(),codex:!!tools.cli(),platform:process.platform})
handle('info',summary)
handle('options',patch=>{library.settings(patch);return summary()})
handle('models',async(action,id)=>{
 if(action==='install')await library.install(id)
 else if(action==='cancel')library.cancel()
 else if(action==='remove'){idle();library.remove(id)}
 return summary()
})
handle('account',async(action,data)=>{
 if(action==='login')return codex.login()
 if(action==='giga')return assistant.connect(data)
 if(action==='forget'){assistant.forget();return}
 return codex.status()
})
handle('projects',()=>library.list())
handle('motionPacks',()=>require('./packs.cjs').motionPacks(baseDir))
handle('manage',(action,id,name)=>{
 const doc=library.read(id)
 if(!doc)throw Error('Проект не найден')
 if(action==='forget')library.forget(id)
 if(action==='rename')library.save({...doc,name})
 if(action==='duplicate')library.save({...doc,id:undefined,name:doc.name+' · копия'})
 return library.list()
})
const {randomUUID}=require('node:crypto')
async function pickFiles(){
 const res=await dialog.showOpenDialog(win,{title:'Материалы',properties:['openFile','multiSelections'],filters:[{name:'Медиа',extensions}]})
 return res.filePaths
}
async function ingest(file,id=randomUUID().slice(0,12)){
 if(!file||!path.isAbsolute(file)||!extensions.includes(path.extname(file).toLowerCase().slice(1))||!fs.statSync(file).isFile())throw Error('Не удалось открыть материал')
 const temp=fs.mkdtempSync(path.join(root,'item-'))
 const isImage=/\.(jpg|jpeg|png|webp)$/i.test(file)
 const m=isImage?{duration:86400,silent:true,peaks:[],gaps:[],fps:30,file,temp}:await tools.prepare(file,temp)
 if(!Number.isFinite(m.duration)||m.duration<.05)throw Error('Файл слишком короткий')
 return {...m,id,name:path.basename(file),known:m.kind,kind:isImage?'image':m.audio?'audio':'video',silent:!!m.silent,src:url(file)}
}
function client({file,wav,temp,...m}){return m}
function item(id){
 const m=job?.media.find(m=>m.id===id)
 if(!m)throw Error('Материал отсутствует')
 return m
}
handle('load',(files,id)=>lock(async()=>{
 const doc=id?library.read(id):null
 if(id&&!doc)throw Error('Проект не найден')
 let entries=doc?.media|| (doc?[doc.file,doc.music,doc.photo].filter(Boolean).map(file=>({file})):null)
 if(!entries)entries=(files||await pickFiles()).map(file=>({file}))
 if(!entries.length)return
 const media=[]
 for(const e of entries){
   let file=e.file
   if(!fs.existsSync(file))file=await choose('Найдите '+path.basename(file))
   if(!file)return
   media.push(await ingest(file,e.id))
 }
 const m=media[0],legacy=doc&&!doc.media
 let plan=doc?.plan
 if(legacy){
   plan=seq.fromLegacy(plan,m,doc.duration)
   if(doc.music){
     const track=media[1],offset=doc.plan.offset||0
     const bed=seq.clip(track,Math.max(offset,0),-2)
     bed.in=Math.max(0,-offset);bed.out=Math.min(track.duration,bed.in+seq.duration(plan)-bed.at)
     bed.volume=doc.plan.musicGain
     if(bed.out-bed.in>=.05)plan.clips.push({...bed,caption:false})
   }
   if(doc.photo)for(const g of plan.graphics)if(['photo','cover'].includes(g.type)){
     const photo=media.at(-1)
     plan.clips.push({...seq.clip(photo,g.start,4),out:g.end-g.start,scale:g.type==='cover'?1:.6,fit:g.type==='cover'?'cover':'contain'})
   }
   plan.graphics=plan.graphics.filter(g=>!['photo','cover'].includes(g.type))
 }
 if(plan)plan=seq.normalize(plan,media)
 const name=(doc?.name||path.parse(m.name).name)+(legacy?' · v3':'')
 const old=job
 job={name,id:legacy?undefined:doc?.id,media,cover:doc?.cover,temp:fs.mkdtempSync(path.join(root,'edit-'))}
 if(old)for(const x of [old,...old.media])fs.rm(x.temp,{recursive:true,force:true},()=>{})
 return {id:job.id,name,media:media.map(client),plan,legacy:!!legacy,history:doc?.history||[]}
}))
handle('importFiles',files=>lock(async()=>{
 const result=[]
 for(const file of files||await pickFiles()){
   const m=await ingest(file);job.media.push(m);result.push(client(m))
 }
 return result
}))
handle('persist',data=>{
 if(!job||data.id&&job.id!==data.id)throw Error('Проект изменился')
 const media=data.media.map(key=>{const {file,id}=item(key);return {file,id}})
 const plan=seq.normalize(data.plan,media.map(m=>item(m.id)))
 if(data.cover?.startsWith('data:image/jpeg;base64,')&&data.cover.length<180000)job.cover=data.cover
 const doc=library.save({id:job.id,file:media[0].file,media,cover:job.cover,name:data.name||job.name,duration:seq.duration(plan),audio:item(media[0].id).audio,plan,history:data.history.slice(-24)})
 job.id=doc.id;job.name=doc.name
 return {id:doc.id,name:doc.name}
})
handle('proxy',async id=>{const m=item(id);return m.audio?url(m.wav):url(await tools.proxy(m))})
handle('alignAudio',(id,other,start,end)=>lock(()=>{
 const guide=item(id),recording=item(other)
 if(guide.file===recording.file||!guide.wav||!recording.wav)throw Error('Выберите два разных материала со звуком')
 if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end>guide.duration||end<=start)throw Error('Проверьте границы клипа')
 return require('./align.cjs').alignFiles(guide.wav,recording.wav,start,end)
}))
handle('speech',(id,mode)=>lock(()=>{
 const m=item(id)
 return tools.transcribe({...m,kind:m.known},m.silent||m.known&&mode==='auto'&&library.settings().model==='auto'?null:library.resolve(mode))
}))
handle('suggest',data=>assistant.suggest(data))
handle('cancelRequest',()=>assistant.cancel())
handle('generate',async request=>{
 const current=job
 const file=await codex.picture(request,baseDir)
 if(current!==job)return
 const m=await ingest(file)
 current.media.push(m)
 return client(m)
})
handle('begin',async opts=>{
 idle()
 const plan=seq.normalize(opts.plan,job.media)
 if(!layout.eligible(plan,opts.mode))throw Error('Внесите ручную правку перед экспортом')
 const file=await location(opts.mode==='wav'?'wav':'mp4')
 if(!file)return false
 output=tools.exportMovie({...job,length:seq.duration(plan)},opts,file,plan,library.settings())
 return true
})
handle('bridge',async action=>bridge.manage(action))
handle('response',(id,result,error)=>bridge.reply(id,result,error))
handle('updates',(action,data)=>updates(action,data))

handle('save',async(ext,text)=>{
 if(!['srt','json'].includes(ext))throw Error('Формат')
 const dest=await location(ext)
 if(dest){fs.writeFileSync(dest,text);saved=dest;return true}
})
handle('restore',async()=>{
 const file=await choose('Монтаж или титры',['json','srt'])
 if(!file)return
 if(fs.statSync(file).size>5000000)throw Error('Слишком большой монтаж')
 const text=fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')
 return /\.srt$/i.test(file)?{srt:text}:JSON.parse(text)
})
handle('frame',b=>output.frame(b))
handle('end',async cancel=>{
 if(!output)return
 const movie=output;output=null
 const file=await movie.close(cancel)
 if(file)saved=file
})
handle('reveal',()=>{if(saved)shell.showItemInFolder(saved)})
app.whenReady().then(async()=>{
 layout=await import('./plan.js');seq=await import('./sequence.js')
 const base=path.join(app.getPath('userData'),'studio-v2')
 baseDir=base
 updates=require('./updates.cjs').create(base,app,shell,dialog,()=>win)
 const seed=fs.existsSync(path.join(tools.bin,'seed.bin'))?path.join(tools.bin,'seed.bin'):path.join(__dirname,'../work/v2/seed.bin')
 library=createLibrary(base,seed,p=>{if(win&&!win.isDestroyed())win.webContents.send('progress',p)},fetch,tools.bin)
 bridge=require('./bridge.cjs').create(base,app,()=>win,library,tools.cli)
 assistant=require('./assistant.cjs').setup(base,safeStorage,(url,opts)=>net.fetch(url,opts))
 const mac=process.platform==='darwin'
 win=new BrowserWindow({width:1440,height:940,minWidth:1000,minHeight:706,backgroundColor:'#101013',title:'Drama Cut',autoHideMenuBar:true,...(mac?{titleBarStyle:'hiddenInset',trafficLightPosition:{x:21,y:24}}:{}),webPreferences:{preload:path.join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}})
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
 win.webContents.on('will-navigate',e=>e.preventDefault())
 win.webContents.session.setPermissionRequestHandler((wc,p,cb)=>cb(false))
 win.loadFile(path.join(__dirname,'index.html'))
})
