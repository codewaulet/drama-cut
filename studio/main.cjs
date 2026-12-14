const {app,BrowserWindow,dialog,ipcMain,shell,safeStorage,net}=require('electron')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {pathToFileURL}=require('node:url')
const tools=require('./tools.cjs')
const codex=require('./codex.cjs')
const {createLibrary}=require('./library.cjs')
const extensions=['mp4','mov','m4v','webm','mkv','wav','mp3','m4a','aac','flac','ogg']
const root=fs.mkdtempSync(path.join(os.tmpdir(),'drama-cut-'))
let win,job,output,saved,library,assistant,active=false,layout
app.setName('Drama Cut')
app.on('window-all-closed',()=>app.quit())
app.on('before-quit',()=>{library?.cancel();assistant?.cancel();tools.stop();if(output)output.close(true).catch(()=>{})})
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
 if([job.file,job.music,job.photo].filter(Boolean).some(f=>path.resolve(f).toLowerCase()===path.resolve(filePath).toLowerCase())||!filePath.toLowerCase().endsWith('.'+ext))throw Error('Укажите новое имя файла с расширением .'+ext)
 return filePath
}
const summary=()=>({...library.status(),gigaChat:assistant.connected(),codex:!!tools.cli(),platform:process.platform})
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
handle('manage',(action,id,name)=>{
 const doc=library.read(id)
 if(!doc)throw Error('Проект не найден')
 if(action==='forget')library.forget(id)
 if(action==='rename')library.save({...doc,name})
 if(action==='duplicate')library.save({...doc,id:undefined,name:doc.name+' · копия'})
 return library.list()
})
handle('load',(file,id)=>lock(async()=>{
 const doc=id?library.read(id):null
 if(id&&!doc)throw Error('Проект не найден')
 file=doc?.file||file
 if(!file||!fs.existsSync(file))file=await choose(doc?'Найдите исходник · '+path.basename(doc.file):'Видео или звук')
 if(!file)return
 if(!path.isAbsolute(file)||!extensions.includes(path.extname(file).toLowerCase().slice(1))||!fs.statSync(file).isFile())throw Error('Нужен файл с видео или звуком')
 const temp=fs.mkdtempSync(path.join(root,'media-'))
 const candidate=await tools.prepare(file,temp)
 if(doc&&doc.file!==file&&Math.abs(doc.duration-candidate.duration)>.18)throw Error('Длительность отличается от оригинала')
 const old=job
 job={...candidate,choices:{photo:new Set([doc?.photo]),music:new Set([doc?.music])},name:doc?.name||path.basename(file,path.extname(file)),id:doc?.id,music:doc?.music,photo:doc?.photo,cover:doc?.cover}
 if(old?.temp)fs.rm(old.temp,{recursive:true,force:true},()=>{})
 return {original:url(file),projectDuration:doc?.duration,relinked:!!doc&&doc.file!==file,src:url(job.audio?job.wav:file),name:job.name,id:job.id,file:path.basename(file),audio:job.audio,kind:job.kind,fps:job.fps,duration:job.duration,peaks:job.peaks,gaps:job.gaps,silent:job.silent,plan:doc?.plan,history:doc?.history||[],music:url(job.music),photo:url(job.photo),missing:!!((job.photo&&!url(job.photo))||(job.music&&!url(job.music)))}
}))
handle('rebind',(role,ref)=>{
 idle()
 if(!['music','photo'].includes(role))throw Error('Неверная дорожка')
 const file=ref?[...job.choices[role]].find(f=>url(f)===ref):undefined
 if(ref&&!file)throw Error('Материал перемещён')
 job[role]=file
})
handle('asset',async(role,drop)=>{
 idle()
 if(!['music','photo'].includes(role))throw Error('Неверная дорожка')
 const ext=role==='photo'?['png','jpg','jpeg','webp']:['wav','mp3','aac','flac','ogg','m4a']
 if(drop){job[role]=undefined;return null}
 const file=await choose(role==='photo'?'Фотография':'Звуковая дорожка',ext)
 if(!file)return
 job[role]=file;job.choices[role].add(file)
 return url(file)
})
handle('persist',data=>{
 const plan=layout.verify(data.plan,data.duration)
 if(!job||data.id&&job.id!==data.id)throw Error('Проект изменился')
 if(data.cover?.startsWith('data:image/jpeg;base64,')&&data.cover.length<180000)job.cover=data.cover
 const doc=library.save({id:job.id,file:job.file,photo:job.photo,music:job.music,cover:job.cover,name:data.name||job.name,duration:data.duration,audio:job.audio,plan,history:data.history.slice(-16)})
 job.id=doc.id;job.name=doc.name
 return {id:doc.id,name:doc.name}
})
handle('proxy',async()=>url(await tools.proxy(job)))
handle('speech',mode=>lock(()=>tools.transcribe(job,job.silent||job.kind&&mode==='auto'&&library.settings().model==='auto'?null:library.resolve(mode))))
handle('suggest',data=>assistant.suggest(data))
handle('cancelRequest',()=>assistant.cancel())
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
handle('begin',async opts=>{
 idle()
 const plan=layout.verify(opts.plan,opts.duration)
 if(Math.abs(job.duration-opts.duration)>.25&&!job.silent&&job.audio)throw Error('Проверьте длительность исходника')
 if(!layout.eligible(plan,opts.mode))throw Error('Внесите ручную правку перед экспортом')
 if(opts.mode!=='silent'&&job.music&&!url(job.music))throw Error('Выберите звуковую дорожку заново')
 const file=await location(opts.mode==='wav'?'wav':'mp4')
 if(!file)return false
 output=tools.exportMovie(job,opts,file,plan,library.settings(),job.music)
 return true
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
 layout=await import('./plan.js')
 const base=path.join(app.getPath('userData'),'studio-v2')
 const seed=fs.existsSync(path.join(tools.bin,'seed.bin'))?path.join(tools.bin,'seed.bin'):path.join(__dirname,'../work/v2/seed.bin')
 library=createLibrary(base,seed,p=>{if(win&&!win.isDestroyed())win.webContents.send('progress',p)},fetch,tools.bin)
 assistant=require('./assistant.cjs').setup(base,safeStorage,(url,opts)=>net.fetch(url,opts))
 const mac=process.platform==='darwin'
 win=new BrowserWindow({width:1440,height:940,minWidth:1000,minHeight:706,backgroundColor:'#101013',title:'Drama Cut',autoHideMenuBar:true,...(mac?{titleBarStyle:'hiddenInset',trafficLightPosition:{x:21,y:24}}:{}),webPreferences:{preload:path.join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}})
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
 win.webContents.on('will-navigate',e=>e.preventDefault())
 win.webContents.session.setPermissionRequestHandler((wc,p,cb)=>cb(false))
 win.loadFile(path.join(__dirname,'index.html'))
})
