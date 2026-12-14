import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {verify,makePlan,eligible,length,autoCut,remap,frameAt,toSize,fromSrt} from '../studio/plan.js'
import {srt} from '../assets/captions.js'
import tools from '../studio/tools.cjs'
import {createLibrary} from '../studio/library.cjs'
import {setup} from '../studio/assistant.cjs'
function scratch(t){
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'drama-v2-'))
 t.after(()=>fs.rmSync(folder,{force:true,recursive:true}))
 return folder
}
test('Перестановка, повторы и время титров',()=>{
 const p=makePlan(8)
 p.cuts=[{start:5,end:8,volume:1},{start:1,end:3,volume:0},{start:5,end:7,volume:.5}]
 p.cues=[{start:0,end:2,text:'Один'},{start:6,end:7.5,text:'Два'}]
 assert.equal(length(p.cuts),7)
 assert.deepEqual(remap(p),[{start:1,end:2.5,text:'Два'},{start:3,end:4,text:'Один'},{start:6,end:7,text:'Два'}])
 assert.equal(frameAt(p.cuts,3).source,1)
 assert.equal(frameAt(p.cuts,6).source,6)
 assert.equal(frameAt(p.cuts,7).source,7)
 assert.deepEqual(fromSrt(srt(remap(p)),7).map(c=>c.text),['Два','Один','Два'])
 assert.throws(()=>fromSrt('плохой файл',7))
 const graph=tools.graphFor({file:'src.mp4'},verify(p,8),'mp4',1080,1920,24,'a.wav')
 assert.match(graph.filter,/concat=n=3/)
 assert.match(graph.filter,/volume=0.000000/)
 assert.match(graph.filter,/amix=inputs=2/)
 assert.deepEqual(toSize(1080,1920,'16:9'),[1920,1080])
 assert.deepEqual(toSize(720,1280,'1:1'),[1080,1080])
})
test('Паузы сокращаются с запасом, поля проверяются',()=>{
 const p=makePlan(10)
 p.cuts=autoCut(p.cuts,[{start:2,end:4},{start:6,end:6.16}])
 assert.equal(p.cuts.length,2)
 assert.equal(p.cuts[0].end,2.13)
 assert.equal(p.cuts[1].start,3.87)
 for(const bad of [{cuts:[]},{cuts:[{start:-1,end:1,volume:1}]},{inserts:[{type:'video',text:'',start:0,end:1}]},{font:'other'},{musicGain:8},{aspect:'__proto__'}])assert.throws(()=>verify({...p,...bad},10))
})
test('Только ручная правка нужной дорожки разрешает выпуск',()=>{
 const p=makePlan(3)
 p.assistant=3
 assert.throws(()=>tools.tags(p,{}))
 assert.equal(eligible(p,'mp4'),false)
 assert.equal(eligible(p,'srt'),true)
 p.manual=1;p.edits=['picture']
 assert.equal(eligible(p,'wav'),false)
 assert.equal(eligible(p,'silent'),true)
 p.edits=['sound']
 assert.equal(eligible(p,'silent'),false)
 assert.equal(eligible(p,'wav'),true)
 p.edits=['cut']
 assert.equal(eligible(p,'wav'),true)
 const tags=tools.tags(p,{studio:'DRAMA RECORD',artist:'Автор'})
 assert.ok(tags.includes('comment=Ручная правка выполнена в Drama Cut'))
 assert.ok(tags.includes('artist=Автор'))
 assert.doesNotMatch(tags.join(' '),/Giga|Whisper|Codex|нейро/i)
})
test('Проекты, настройки, фильтрация модели и оборванный файл',async t=>{
 const dir=scratch(t)
 const lib=createLibrary(dir,null,()=>{},async()=>new Response('bad download'))
 const p=lib.save({name:' Тест ',duration:2,file:path.join(dir,'absent'),plan:makePlan(2)})
 assert.equal(lib.list()[0].name,'Тест')
 assert.equal(lib.read(p.id).version,2)
 assert.throws(()=>lib.forget('../outside'))
 lib.settings({language:'es',studio:'TEST'})
 assert.equal(createLibrary(dir).settings().language,'es')
 assert.throws(()=>lib.resolve('gigaam-v4-rnnt'))
 await assert.rejects(lib.install('tiny'),/сумма/)
 assert.deepEqual(fs.readdirSync(path.join(dir,'models')),[])
 lib.forget(p.id);assert.equal(lib.list().length,0)
})
test('GigaChat с тестовым транспортом, выбор модели, удаление ключа',async t=>{
 const dir=scratch(t)
 let calls=0
 const secure={isEncryptionAvailable:()=>true,encryptString:s=>Buffer.from(s).reverse(),decryptString:b=>b.reverse().toString()}
 const assistant=setup(dir,secure,async(url,params)=>{
   calls++
   assert.equal(params.redirect,'error')
   if(url.endsWith('oauth')){
     assert.equal(params.headers.Authorization,'Basic TEST_KEY')
     return Response.json({access_token:'user_token'})
   }
   assert.equal(params.headers.Authorization,'Bearer user_token')
   if(url.endsWith('models'))return Response.json({data:[{id:'GigaChat'},{id:'GigaChat-Pro'},{id:'GigaChat-Embedding'}]})
   const body=JSON.parse(params.body)
   assert.equal(body.model,'GigaChat-Pro')
   assert.doesNotMatch(body.messages[0].content,/private\.mov|TEST_KEY/)
   return Response.json({choices:[{message:{content:'{"summary":"Тест","cuts":[{"start":0,"end":2,"volume":1}]}'}}]})
 })
 const models=await assistant.connect({key:'TEST_KEY',scope:'GIGACHAT_API_PERS',model:'GigaChat-Pro'})
 assert.deepEqual(models.models,['GigaChat','GigaChat-Pro'])
 assert.ok(assistant.connected())
 assert.ok(!fs.readFileSync(path.join(dir,'gigachat.dat')).includes('TEST_KEY'))
 const r=await assistant.suggest({provider:'giga',plan:{...makePlan(8),file:'private.mov'},duration:8,request:'Сократи'})
 assert.equal(r.cuts[0].end,2)
 assert.equal(calls,4)
 assistant.forget();assert.ok(!assistant.connected())
})
