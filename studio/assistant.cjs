const fs=require('node:fs'),path=require('node:path')
const {randomUUID}=require('node:crypto')
const codex=require('./codex.cjs')
const host='https://api.giga.chat/v1'
const auth='https://ngw.devices.sberbank.ru:9443/api/v2/oauth'
function setup(directory,secure,send){
 const file=path.join(directory,'gigachat.dat')
 let controller
 const connected=()=>fs.existsSync(file)
 const forget=()=>fs.rmSync(file,{force:true})
 async function api(url,opts){
   const res=await send(url,{...opts,redirect:'error',signal:AbortSignal.any([AbortSignal.timeout(150000),...(controller?[controller.signal]:[])])})
   if(!res.ok)throw Error('GigaChat · HTTP '+res.status+'. Проверьте доступ и выбранную модель.')
   return res.json()
 }
 async function token(data){
   const reply=await api(auth,{method:'POST',headers:{Authorization:'Basic '+data.key,RqUID:randomUUID(),'Content-Type':'application/x-www-form-urlencoded',Accept:'application/json'},body:new URLSearchParams({scope:data.scope}).toString()})
   const access=reply.access_token||reply.tok
   if(!access)throw Error('Не получен токен GigaChat')
   return 'Bearer '+access
 }
 function read(){return JSON.parse(secure.decryptString(fs.readFileSync(file)))}
 async function connect(data){
   if(!secure.isEncryptionAvailable())throw Error('Системное хранилище ключей недоступно')
   const key=String(data.key||'').trim().replace(/^Basic\s+/i,'')
   const creds=key?{key,scope:data.scope}:read()
   if(!['GIGACHAT_API_PERS','GIGACHAT_API_CORP','GIGACHAT_API_B2B'].includes(creds.scope))throw Error('Проверьте тип доступа')
   const res=await api(host+'/models',{headers:{Authorization:await token(creds)}})
   const models=res.data.map(m=>m.id).filter(m=>/giga/i.test(m)&&!/embed/i.test(m))
   if(!models.length)throw Error('Нет доступных моделей чата')
   creds.model=models.includes(data.model)?data.model:models.includes(creds.model)?creds.model:models[0]
   fs.writeFileSync(file,secure.encryptString(JSON.stringify(creds)),{mode:0o600})
   return {models,model:creds.model}
 }
 async function suggest(input){
   if(input.provider!=='giga')return codex.suggest(input)
   if(!connected())throw Error('Подключите GigaChat в настройках')
   controller=new AbortController()
   try{
     const credentials=read()
     const result=await api(host+'/chat/completions',{method:'POST',headers:{Authorization:await token(credentials),'Content-Type':'application/json'},
       body:JSON.stringify({model:credentials.model,messages:[{role:'user',content:codex.prompt(input)}],stream:false,temperature:.1})})
     const reply=result.choices?.[0]?.message?.content||''
     return JSON.parse(reply.slice(reply.indexOf('{'),reply.lastIndexOf('}')+1))
   }finally{controller=null}
 }
 return {suggest,connect,connected,forget,cancel:()=>{controller?.abort();codex.cancel()}}
}
module.exports={setup}
