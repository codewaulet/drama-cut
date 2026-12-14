const fs=require('node:fs'),path=require('node:path'),net=require('node:net')
const {randomUUID,randomBytes}=require('node:crypto')
const {spawn}=require('node:child_process')
function create(base,app,window,library,cli){
 const directory=path.join(base,'integration'),enabledFile=path.join(directory,'enabled'),address=path.join(directory,'session.json')
 fs.mkdirSync(directory,{recursive:true,mode:0o700})
 const cmd={command:process.execPath,args:[path.join(__dirname,'mcp.cjs'),address],env:{ELECTRON_RUN_AS_NODE:'1'}}
 let server,key
 const awaiting=new Map()
 function reply(id,value,error){
   const f=awaiting.get(id);if(!f)return
   clearTimeout(f.timer);awaiting.delete(id)
   if(error)f.reject(Error(error));else f.resolve(value)
 }
 function request(name,args){
   if(name==='list_projects')return library.list().map(({id,name,updated,duration,count})=>({id,name,updated,duration,count}))
   if(name==='instructions')return require('./codex.cjs').guide
   if(!['frame','get_project','open_project','seek','edit','undo','save_preset','export_dialog'].includes(name))throw Error('Неизвестный метод')
   const id=randomUUID()
   return new Promise((resolve,reject)=>{
     awaiting.set(id,{resolve,reject,timer:setTimeout(()=>reply(id,null,'Редактор не ответил'),90000)})
     window().webContents.send('request',{name,id,args})
   })
 }
 function start(){
   if(server)return
   const secret=key=randomBytes(32).toString('hex')
   server=net.createServer(socket=>{
     socket.setTimeout(10000,()=>socket.destroy());socket.on('error',()=>{})
     socket.setEncoding('utf8');let content='',received=false
     socket.on('data',async data=>{
       if(received)return
       content+=data
       if(content.length>3000000)return socket.destroy()
       if(!content.includes('\n'))return
       received=true;socket.setTimeout(0)
       try{
         const msg=JSON.parse(content)
         if(!key||msg.key!==key||secret!==key)throw Error('Доступ отключён')
         const value=await request(msg.name,msg.args||{})
         socket.end(JSON.stringify({value}))
       }catch(e){socket.end(JSON.stringify({error:e.message}))}
     })
   })
   server.on('error',()=>{server=null})
   server.listen(0,'127.0.0.1',()=>{if(server&&key===secret)fs.writeFileSync(address,JSON.stringify({port:server.address().port,key}),{mode:0o600})})
 }
 function close(){
   if(server){server.close();server=null
     try{if(JSON.parse(fs.readFileSync(address)).key===key)fs.rmSync(address)}catch{}
   }
   key=null
   for(const id of awaiting.keys())reply(id,null,'MCP отключён')
 }
 if(fs.existsSync(enabledFile))start()
 async function manage(action){
   if(action==='enable'){fs.writeFileSync(enabledFile,'1');start()}
   if(action==='disable'){fs.rmSync(enabledFile,{force:true});close()}
   if(action==='register'){
     if(!server||!cli())throw Error('Сначала включите MCP')
     await new Promise((ok,no)=>{
       const child=spawn(cli(),['mcp','add','drama-cut','--env','ELECTRON_RUN_AS_NODE=1','--',cmd.command,...cmd.args],{windowsHide:true,stdio:'ignore',timeout:12000})
       child.once('error',no);child.once('close',code=>code===0?ok():no(Error('Не удалось добавить MCP. Скопируйте конфигурацию.')))
     })
   }
   if(action==='copy')require('electron').clipboard.writeText('[mcp_servers.drama-cut]\ncommand = '+JSON.stringify(cmd.command)+'\nargs = '+JSON.stringify(cmd.args)+'\nenv = { ELECTRON_RUN_AS_NODE = "1" }\n')
   return {enabled:!!server}
 }
 return {manage,reply,close}
}
module.exports={create}
