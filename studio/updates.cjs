const fs=require('node:fs'),path=require('node:path')
const {pipeline}=require('node:stream/promises')
const {Readable,Transform}=require('node:stream')
const {createHash}=require('node:crypto')
const site='https://github.com/codewaulet/drama-cut/releases',api='https://api.github.com/repos/codewaulet/drama-cut/releases'
const newer=(a,b)=>{const x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]>y[i];return false}
function create(base,app,shell,secure,dialog,window,send=fetch){
 const auth=path.join(base,'release-token.dat'),pref=path.join(base,'check-releases')
 let last
 const status=()=>({connected:fs.existsSync(auth),auto:fs.existsSync(pref),latest:last?.version,available:!!last&&newer(last.version,app.getVersion())})
 async function get(suffix,binary=false,key){
   const value=key||secure.decryptString(fs.readFileSync(auth))
   const response=await send(api+suffix,{redirect:'follow',signal:AbortSignal.timeout(binary?900000:20000),headers:{Accept:binary?'application/octet-stream':'application/vnd.github+json',Authorization:'Bearer '+value,'User-Agent':'Drama-Cut-Updates'}})
   if(!response.ok)throw Error('GitHub · '+response.status+'. Убедитесь, что есть доступ к закрытым релизам и токену разрешено чтение Contents.')
   return response
 }
 async function check(key){
   const data=await (await get('/latest',false,key)).json(),version=data.tag_name.replace(/^v/,'')
   if(!/^\d+\.\d+\.\d+$/.test(version))throw Error('Некорректный релиз')
   const asset=data.assets.find(x=>x.name.endsWith(process.platform==='darwin'?'-Mac-arm64.zip':'-Win-x64.zip'))
   if(!asset||!Number.isSafeInteger(asset.id))throw Error('Нет сборки для этой платформы')
   last={version,asset,manifest:data.assets.find(x=>x.name==='SHA256SUMS')}
 }
 return async(action,arg)=>{
   if(action==='page')await shell.openExternal(site)
   if(action==='save'){
     if(!arg?.trim()||!secure.isEncryptionAvailable())throw Error('Проверьте токен и доступность системного хранилища')
     await check(arg.trim())
     fs.writeFileSync(auth,secure.encryptString(arg.trim()),{mode:0o600});fs.writeFileSync(pref,'1')
   }
   if(action==='auto'){if(arg)fs.writeFileSync(pref,'1');else fs.rmSync(pref,{force:true})}
   if(action==='forget'){fs.rmSync(auth,{force:true});fs.rmSync(pref,{force:true});last=null}
   if(action==='check'){
     if(!fs.existsSync(auth))throw Error('Откройте релизы в браузере или добавьте токен GitHub')
     await check()
   }
   if(action==='download'&&status().available){
     const {asset,manifest}=last
     const {filePath}=await dialog.showSaveDialog(window(),{defaultPath:path.basename(asset.name),filters:[{name:'Drama Cut',extensions:['zip']}]})
     if(!filePath)return status()
     let expected=asset.digest?.replace(/^sha256:/,'')
     if(!expected&&manifest&&Number.isSafeInteger(manifest.id)){
       const hashes=await (await get('/assets/'+manifest.id,true)).text()
       expected=hashes.split('\n').find(l=>l.trim().endsWith(asset.name))?.slice(0,64)
     }
     if(!/^[a-f0-9]{64}$/.test(expected||''))throw Error('Нет контрольной суммы сборки')
     const hash=createHash('sha256'),tmp=filePath+'.'+process.pid+'.partial'
     try{
       const res=await get('/assets/'+asset.id,true)
       await pipeline(Readable.fromWeb(res.body),new Transform({transform(chunk,_,cb){hash.update(chunk);cb(null,chunk)}}),fs.createWriteStream(tmp,{flags:'wx'}))
       if(hash.digest('hex')!==expected)throw Error('Контрольная сумма не совпала')
       fs.renameSync(tmp,filePath);shell.showItemInFolder(filePath)
     }finally{fs.rmSync(tmp,{force:true})}
   }
   return status()
 }
}
module.exports={create,newer}
