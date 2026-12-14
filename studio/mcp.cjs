// Run over stdio with Node, or Electron in Node mode. The local secret never enters the client configuration.
const net=require('node:net'),fs=require('node:fs'),readline=require('node:readline')
const str={type:'string'},num={type:'number'}
const defs=[
 ['instructions','Read the Drama Cut operation vocabulary and vector graphics format before editing.'],
 ['list_projects','List local projects without media paths.'],
 ['get_project','Read current revision, timeline, media, transcript, cursor and selection.'],
 ['open_project','Open a local project by id. Saves previous project.',{id:str}],
 ['seek','Move playhead to timeline seconds.',{seconds:num}],
 ['frame','Get an actual JPEG preview at the playhead.'],
 ['edit','Apply an atomic edit to this revision. Call instructions first.',{revision:num,actions:{type:'array',items:{type:'object',properties:{op:str,args:{type:'object'}},required:['op','args']}},onlyArt:{type:'boolean'}}],
 ['save_preset','Save an existing graphic as a reusable animation.',{id:str}],
 ['undo','Undo the last change.'],
 ['export_dialog','Open the local export panel for user review.']
]
const tools=defs.map(([name,description,props={}])=>({name,description,inputSchema:{type:'object',properties:props,required:Object.keys(props).filter(k=>k!=='onlyArt'),additionalProperties:false}}))
function request(name,args){
 return new Promise((ok,no)=>{
   const {port,key}=JSON.parse(fs.readFileSync(process.argv[2]))
   const socket=net.createConnection(port,'127.0.0.1',()=>socket.write(JSON.stringify({key,name,args})+'\n'))
   socket.setEncoding('utf8');let s=''
   socket.on('data',v=>s+=v);socket.on('error',no)
   socket.on('end',()=>{try{const r=JSON.parse(s);if(r.error)no(Error(r.error));else ok(r.value)}catch(e){no(e)}})
 })
}
function send(id,result,error){process.stdout.write(JSON.stringify({jsonrpc:'2.0',id,result,error})+'\n')}
readline.createInterface({input:process.stdin}).on('line',async line=>{
 let msg
 try{msg=JSON.parse(line)}catch{return send(null,null,{code:-32700,message:'Parse error'})}
 const {method,id,params}=msg
 if(id===undefined)return
 if(method==='initialize')return send(id,{protocolVersion:['2025-11-25','2025-06-18','2025-03-26','2024-11-05'].includes(params.protocolVersion)?params.protocolVersion:'2025-06-18',capabilities:{tools:{}},serverInfo:{name:'drama-cut',version:require('../package.json').version}})
 if(method==='ping')return send(id,{})
 if(method==='tools/list')return send(id,{tools})
 if(method!=='tools/call')return send(id,undefined,{code:-32601,message:'Method not found'})
 try{
   const result=await request(params.name,params.arguments)
   send(id,{content:[result?.image?{type:'image',mimeType:'image/jpeg',data:result.image}:{type:'text',text:JSON.stringify(result)}]})
 }catch(e){send(id,{isError:true,content:[{type:'text',text:e.code?'Откройте Drama Cut и включите MCP':e.message}]})}
})
