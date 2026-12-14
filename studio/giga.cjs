const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {spawn}=require('node:child_process')
const {createHash}=require('node:crypto')
const {pipeline}=require('node:stream/promises')
const {Readable,Transform}=require('node:stream')
const data=require('./giga/catalog.json')
const win=process.platform==='win32'
const external=path.join(os.homedir(),'Library/Application Support/meeting-ai-assistant/runtimes/gigaam')
const py=folder=>path.join(folder,'venv-v1',win?'Scripts/python.exe':'bin/python')
const worker=path.join(__dirname,'giga/run.py')
function store(root,bin,report,fetcher){
 const folder=path.join(root,'gigaam')
 const ids=Object.keys(data)
 const env={...process.env,PATH:bin+path.delimiter+process.env.PATH,UV_PYTHON_INSTALL_DIR:path.join(folder,'python'),UV_NO_CONFIG:'1',UV_NO_CACHE:'1',UV_LINK_MODE:'copy'}
 const uv=fs.existsSync(path.join(bin,'uv'))||win?path.join(bin,win?'uv.exe':'uv'):'uv'
 const directory=(id,base=folder)=>path.join(base,data[id].revision)
 const installed=(id,base=folder)=>fs.existsSync(py(base))&&fs.existsSync(path.join(directory(id,base),'.ready'))
 const find=id=>installed(id)?folder:!win&&installed(id,external)?external:null
 const items=()=>ids.map(id=>({id,title:data[id].name,about:id===ids[0]?'Русский и английский · приоритет':'21 язык',bytes:Object.values(data[id].files).reduce((s,x)=>s+x.bytes,0),ready:!!find(id),linked:find(id)===external,giga:true}))
 function resolve(id){
   const base=find(id)
   if(!base)throw Error('Сначала скачайте GigaAM в настройках')
   return {mode:'giga',name:data[id].name,command:py(base),args:['-I','-B',worker,directory(id,base),id]}
 }
 async function install(id,transfer){
   if(!ids.includes(id)||find(id))return
   const meta=data[id],{controller,progress}=transfer,{signal}=controller
   const notify=stage=>{progress.stage=stage;report({...progress})}
   const run=(cmd,args)=>new Promise((resolve,reject)=>{
     const p=spawn(cmd,args,{windowsHide:true,env,signal,stdio:['ignore','ignore','pipe']})
     let log=''
     p.stderr.on('data',v=>log=(log+v).slice(-600))
     p.once('error',reject);p.once('close',code=>code===0?resolve():reject(Error(log||'Установка GigaAM остановлена')))
   })
   const dest=directory(id)
   fs.mkdirSync(dest,{recursive:true})
   if(!fs.existsSync(path.join(folder,'.packages'))||!fs.existsSync(py(folder))){
     notify('Подготовка Python')
     if(!fs.existsSync(py(folder)))await run(uv,['venv','--python','3.13','--managed-python',path.join(folder,'venv-v1')])
     notify('Библиотеки GigaAM')
     await run(uv,['pip','install','--python',py(folder),'-r',path.join(__dirname,'giga/requirements.txt')])
     fs.writeFileSync(path.join(folder,'.packages'),'ok')
   }
   notify('Загрузка весов')
   for(const [name,info] of Object.entries(meta.files)){
     const target=path.join(dest,name)
     const res=await fetcher('https://huggingface.co/'+meta.repo+'/resolve/'+meta.revision+'/'+name,{signal})
     if(!res.ok)throw Error('GigaAM · HTTP '+res.status)
     const hash=createHash('sha256');let n=0,last=0
     await pipeline(Readable.fromWeb(res.body),new Transform({transform(chunk,_,cb){
       n+=chunk.length
       if(n>info.bytes)return cb(Error('Размер файла GigaAM не совпал'))
       hash.update(chunk);progress.received+=chunk.length
       if(Date.now()-last>150){last=Date.now();notify('Загрузка весов')}
       cb(null,chunk)
     }}),fs.createWriteStream(target+'.partial'),{signal})
     if(n!==info.bytes||hash.digest('hex')!==info.sha256)throw Error('Не прошла проверка '+name)
     fs.renameSync(target+'.partial',target)
   }
   notify('Проверка модели')
   await run(py(folder),['-I','-B',worker,dest,id])
   fs.writeFileSync(path.join(dest,'.ready'),'ok')
 }
 function remove(id){
   if(!ids.includes(id))throw Error('Неизвестная модель')
   fs.rmSync(directory(id),{force:true,recursive:true})
   if(!ids.some(key=>installed(key)))fs.rmSync(folder,{force:true,recursive:true})
 }
 return {items,resolve,install,remove,ids}
}
module.exports={store}
