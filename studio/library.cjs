const fs=require('node:fs'),path=require('node:path')
const {createHash,randomUUID}=require('node:crypto')
const {Readable,Transform}=require('node:stream')
const {pipeline}=require('node:stream/promises')
const catalog=require('./catalog.cjs')
const gigaIds=Object.keys(require('./giga/catalog.json'))
const safeName=s=>String(s||'Новый монтаж').trim().slice(0,100)||'Новый монтаж'
function write(p,data){
 const tmp=p+'.'+randomUUID()+'.tmp'
 fs.writeFileSync(tmp,JSON.stringify(data),{mode:0o600})
 try{fs.renameSync(tmp,p)}finally{fs.rmSync(tmp,{force:true})}
}
function json(file,otherwise){
 try{return JSON.parse(fs.readFileSync(file,'utf8'))}catch(e){if(e.code==='ENOENT')return otherwise;throw e}
}
const languages='ru en auto kk ky uz be fr es ba ka hy ro tk az tg de it nl pl pt tt'.split(' ')
const defaults={model:'auto',language:'ru',autoSpeech:true,quality:'high',studio:'DRAMA RECORD',artist:'',motion:true,extraConsent:false}
function preferences(opts){
 return {...defaults,model:['auto',...gigaIds,...catalog.map(x=>x.id)].includes(opts.model)?opts.model:'auto',
   language:languages.includes(opts.language)?opts.language:'ru',autoSpeech:opts.autoSpeech!==false,
   quality:opts.quality==='small'?'small':'high',artist:String(opts.artist||'').trim().slice(0,80),
   studio:String(opts.studio||'').trim().slice(0,80),motion:opts.motion!==false,extraConsent:opts.extraConsent===true}
}
function createLibrary(base,seed,report=()=>{},fetcher=global.fetch,bin=__dirname){
 const speech=require('./giga.cjs').store(path.resolve(base),bin,report,fetcher)
 base=path.resolve(base)
 const folder=path.join(base,'models'),projects=path.join(base,'projects'),prefs=path.join(base,'preferences.json')
 for(const dir of [folder,projects])fs.mkdirSync(dir,{recursive:true})
 const entry=id=>{const x=catalog.find(m=>m.id===id);if(!x)throw Error('Неизвестная модель');return x}
 const file=id=>path.join(folder,entry(id).file)
 const ready=id=>fs.statSync(file(id),{throwIfNoEntry:false})?.size===entry(id).bytes
 const project=id=>{
   if(!/^[a-f0-9-]{36}$/.test(id))throw Error('Неверный проект')
   return path.join(projects,id+'.json')
 }
 if(!fs.existsSync(prefs)){
   if(seed&&fs.existsSync(seed)&&!ready('tiny')){
     const bytes=fs.readFileSync(seed)
     if(createHash('sha256').update(bytes).digest('hex')===entry('tiny').hash)fs.writeFileSync(file('tiny'),bytes)
   }
   write(prefs,defaults)
 }
 let opts=preferences(json(prefs,defaults)),transfer
 function settings(patch){if(patch){opts=preferences({...opts,...patch});write(prefs,opts)}return {...opts}}
 async function install(id){
   if(speech.ids.includes(id)){
     if(transfer)throw Error('Уже идёт загрузка')
     const controller=new AbortController()
     transfer={controller,progress:{id,received:0,total:speech.items().find(x=>x.id===id).bytes}}
     try{await speech.install(id,transfer)}
     catch(e){speech.remove(id);if(!controller.signal.aborted)throw e}
     finally{transfer=null;report(null)}
     return
   }
   const item=entry(id)
   if(ready(id))return
   if(transfer)throw Error('Уже идёт загрузка')
   const controller=new AbortController(),tmp=file(id)+'.partial'
   const progress={id,received:0,total:item.bytes}
   transfer={controller,progress}
   let last=0
   try{
     report({...progress})
     const res=await fetcher(item.url,{signal:controller.signal,redirect:'follow'})
     if(!res.ok||!res.body)throw Error('Не удалось скачать модель · HTTP '+res.status)
     const hash=createHash('sha256')
     await pipeline(Readable.fromWeb(res.body),new Transform({transform(chunk,_,cb){
       progress.received+=chunk.length
       if(progress.received>item.bytes)return cb(Error('Размер модели не совпадает'))
       hash.update(chunk)
       if(Date.now()-last>120){last=Date.now();report({...progress})}
       cb(null,chunk)
     }}),fs.createWriteStream(tmp),{signal:controller.signal})
     if(progress.received!==item.bytes||hash.digest('hex')!==item.hash)throw Error('Контрольная сумма модели не совпала. Повторите загрузку.')
     fs.renameSync(tmp,file(id))
   }catch(e){if(!controller.signal.aborted)throw e}
   finally{fs.rmSync(tmp,{force:true});transfer=null;report(null)}
 }
 function remove(id){
   if(transfer)throw Error('Сначала отмените загрузку')
   if(speech.ids.includes(id))speech.remove(id)
   else fs.rmSync(file(id),{force:true})
   if(opts.model===id)settings({model:'auto'})
 }
 function resolve(mode){
   if(!mode||mode==='auto')mode=opts.model
   const multi=!['ru','en','auto'].includes(opts.language)
   const preferred=mode==='auto'?speech.items().find(m=>m.ready&&(!multi||m.id===gigaIds[1]))?.id:mode
   if(multi&&preferred===gigaIds[0])throw Error('Для этого языка выберите GigaAM Multilingual или Whisper')
   if(['ba','ky','tk','tg','tt'].includes(opts.language)&&preferred!==gigaIds[1])throw Error('Для этого языка скачайте GigaAM Multilingual')
   if(speech.ids.includes(preferred))return {...speech.resolve(preferred),language:opts.language}
   const id=mode==='auto'?['large-v3-turbo','large-v3','medium','small','base','tiny'].find(ready):mode
   if(!id||!ready(id))throw Error('Выберите и скачайте модель в настройках')
   return {mode:'whisper',path:file(id),name:entry(id).title,language:opts.language}
 }
 function save(data){
   const id=data.id||randomUUID()
   const doc={...data,id,name:safeName(data.name),updated:Date.now(),version:2}
   write(project(id),doc)
   return doc
 }
 function list(){
   return fs.readdirSync(projects).filter(s=>s.endsWith('.json')).flatMap(s=>{
     try{
       const p=json(path.join(projects,s))
       return [{id:p.id,name:p.name,updated:p.updated,duration:p.plan?.cuts?.reduce((d,c)=>d+c.end-c.start,0)??p.duration,cover:p.cover,missing:p.media?p.media.some(m=>!fs.existsSync(m.file)):!fs.existsSync(p.file),audio:p.audio,count:p.media?.length||1}]
     }catch{return []}
   }).sort((a,b)=>b.updated-a.updated)
 }
 return {settings,install,remove,resolve,list,save,read:id=>json(project(id),null),
   forget:id=>fs.rmSync(project(id),{force:true}),cancel:()=>transfer?.controller.abort(),
   status:()=>({languages,models:[...speech.items(),...catalog.map(({id,title,about,bytes})=>({id,title,about,bytes,ready:ready(id)}))],progress:transfer?.progress,settings:settings()})}
}
module.exports={createLibrary}
