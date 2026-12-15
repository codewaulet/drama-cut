import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {createHash} from 'node:crypto'
import {empty,clip,cut,end,duration,trim,detach,lines,apply,normalize,context,removePauses} from '../studio/sequence.js'
import {craft,templates} from '../studio/motion.js'
import {eligible} from '../studio/plan.js'
import tools from '../studio/tools.cjs'
import updates from '../studio/updates.cjs'

function project(){
 const p=empty()
 const m={id:'a',kind:'video',name:'A.mp4',file:'/private/A.mp4',duration:10,gaps:[{start:2,end:4}]}
 const c=clip(m)
 p.clips=[c]
 p.scripts.a=[{start:1,end:3,text:'Начало'},{start:6,end:8,text:'Релиз'}]
 return {p,m,c}
}

test('Границы клипа можно возвращать в обе стороны, соседние слои независимы',()=>{
 const {p,m,c}=project()
 const right=cut(p,c.id,5)
 const r=p.clips.find(x=>x.id===right)
 r.lane=1
 trim(c,'right',-2,m)
 assert.deepEqual([end(c),r.at,duration(p)],[3,5,10])
 trim(c,'right',2,m)
 trim(r,'left',1,m)
 assert.deepEqual([r.at,r.in,end(r)],[6,6,10])
 trim(r,'left',-1,m)
 trim(r,'right',-3,m)
 assert.equal(duration(p),7)
 trim(r,'right',40,m)
 assert.deepEqual([end(c),r.in,duration(p)],[5,5,10])
 assert.throws(()=>cut(p,c.id,0))
 assert.throws(()=>normalize({...p,clips:[c,c]},[m]))
})

test('Титры совпадают с источником после разреза, повтора и перестановки',()=>{
 const {p,m,c}=project()
 cut(p,c.id,2)
 assert.equal(lines(p).length,2)
 const r=p.clips[1]
 r.at=4
 p.clips.push({...clip(m,12,1),out:3})
 assert.deepEqual(lines(p).map(x=>[x.start,x.end]),[[1,2],[4,5],[8,10],[13,15]])
 p.hidden=[1]
 assert.equal(lines(p).length,3)
})

test('При отделении нет двойного звука, выключенная дорожка исключается из микса',()=>{
 const {p,c,m}=project()
 const key=detach(p,c)
 assert.equal(c.volume,0)
 assert.equal(c.caption,false)
 assert.ok(lines(p).every(x=>x.clip===key))
 const job={media:[m],length:duration(p)}
 assert.match(tools.sequenceGraph(job,p,'mp4',24).filter,/amix=inputs=1:/)
 p.muted=[-1]
 assert.equal(tools.sequenceGraph(job,p,'mp4',24).audio,false)
 assert.throws(()=>tools.sequenceGraph(job,p,'wav',24),/Нет звука/)
})

test('Удаление пауз сдвигает только следующие фрагменты на той же дорожке',()=>{
 const {p,c,m}=project()
 const later=clip(m,11),below=clip(m,12,1)
 p.clips.push(later,below)
 removePauses(p,c.id,m)
 assert.ok(Math.abs(later.at-9.26)<.00001)
 assert.equal(below.at,12)
 assert.equal(p.clips.length,4)
})

test('В режиме Моушен ответ ограничен длительностью ролика и графикой',()=>{
 const {p,c,m}=project()
 const scene={type:'diagram',start:1,end:20,text:'График',nodes:[{type:'wave'},{type:'arrow',motion:'draw',delay:.4}]}
 const a=apply(p,[m],[{op:'graphic',args:JSON.stringify(scene)},{op:'change',args:{id:c.id,out:3}},{op:'remove',args:{id:c.id}}],true)
 assert.equal(a.clips[0].out,10)
 assert.equal(a.graphics[0].end,10)
 assert.equal(a.graphics[0].nodes[1].delay,.4)
 assert.equal(p.graphics.length,0)
 assert.throws(()=>apply(p,[m],[{op:'graphic',args:{...scene,start:11}}],true))
 assert.throws(()=>apply(p,[m],[{op:'graphic',args:{...scene,nodes:[{type:'html'}]}}]))
 for(const t of templates)assert.equal(apply(p,[m],[{op:'graphic',args:craft(t)}],true).graphics.length,1)
})

test('Нельзя подтвердить ручную правку командой. Контекст не включает путь к файлу',()=>{
 const {p,c,m}=project()
 const next=apply(p,[m],[{op:'set',args:{manual:1,edits:['cut'],grade:{exposure:34}}}])
 assert.equal(eligible(next,'mp4'),false)
 assert.equal(next.grade.exposure,34)
 assert.ok(!JSON.stringify(context(p,[m],c.id,0)).includes('/private/'))
 assert.throws(()=>apply(p,[m],[{op:'change',args:{id:c.id,lane:9}}]))
 assert.throws(()=>apply(p,[m],[{op:'set',args:{grade:{tint:101}}}]))
})

test('Версии сравниваются численно',()=>{
 assert.ok(updates.newer('3.10.0','3.9.4'))
 assert.ok(!updates.newer('3.10.0','3.10.0'))
 assert.ok(!updates.newer('3.1.9','4.0.0'))
})

test('Публичные обновления без авторизации проверяют SHA-256 и сохраняют файл при ошибке',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'drama-updates-'))
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
 const filePath=path.join(dir,'update.zip')
 const legacy=path.join(dir,'release-token.dat')
 const digest='sha256:'+createHash('sha256').update('verified').digest('hex')
 const assets=['Mac-arm64','Win-x64'].map((arch,i)=>({name:'Drama-Cut-3.1.0-'+arch+'.zip',id:i+1,digest}))
 let response='corrupt',shown
 const fetcher=async(url,params)=>{
   assert.equal(new Headers(params.headers).has('Authorization'),false)
   assert.ok(url.startsWith('https://api.github.com/repos/codewaulet/drama-cut/releases/'))
   if(url.endsWith('/latest'))return Response.json({tag_name:'v3.1.0',assets})
   assert.ok(url.endsWith(process.platform==='darwin'?'/assets/1':'/assets/2'))
   return new Response(response)
 }
 const dispatch=updates.create(dir,{getVersion:()=> '3.0.0'},{showItemInFolder:f=>{shown=f}},{showSaveDialog:async()=>({filePath})},()=>null,fetcher)
 assert.ok((await dispatch('check')).available)
 assert.equal((await dispatch('state')).auto,false)
 fs.writeFileSync(legacy,'old encrypted token')
 assert.ok((await dispatch('auto',true)).auto)
 assert.equal((await dispatch('check')).legacyToken,true)
 fs.writeFileSync(filePath,'old')
 await assert.rejects(dispatch('download'),/сумма/)
 assert.equal(fs.readFileSync(filePath,'utf8'),'old')
 assert.ok(!fs.readdirSync(dir).some(x=>x.endsWith('.partial')))
 assert.equal(shown,undefined)
 response='verified'
 await dispatch('download')
 assert.equal(fs.readFileSync(filePath,'utf8'),response)
 assert.equal(shown,filePath)
 assert.equal((await dispatch('forget')).legacyToken,false)
 assert.equal(fs.existsSync(legacy),false)
 assert.ok((await dispatch('check')).auto)
 assert.equal((await dispatch('auto',false)).auto,false)
})
