import test from 'node:test'
import assert from 'node:assert/strict'
import {apply,clip,empty,graphic} from '../studio/sequence.js'
import {craft,templates} from '../studio/motion.js'
const m={id:'voice',duration:6,kind:'video'}
const plan=empty()
plan.clips=[clip(m)]
test('Режиссура сохраняет нарисованный путь и оптический акцент без изменения клипа',()=>{
 const paths=[[[.22,.71],[.75,.65],[.7,.7]]]
 const a=apply(plan,[m],[
  {op:'graphic',args:{type:'print',motif:'marker',start:0,end:2,paths,text:'Трек',detail:'новый'}},
  {op:'graphic',args:{type:'camera',motif:'pan',start:.4,end:2.4,strength:.09}}
 ])
 assert.deepEqual(a.graphics[0].paths,paths)
 assert.equal(a.graphics[1].strength,.09)
 assert.equal(a.graphics[0].detail,'новый')
 assert.deepEqual(a.clips,plan.clips)
})
test('Свободные линии и движения камеры ограничены',()=>{
 const p={type:'print',motif:'marker',id:'a',start:0,end:1}
 for(const paths of [[[[-1,0],[1,1]]],[[[1,2]]],['script'],[Array(140).fill([0,0])]])assert.throws(()=>graphic({...p,paths}))
 assert.throws(()=>graphic({...p,type:'camera',motif:'push',strength:2}))
 assert.throws(()=>graphic({...p,motif:'__proto__'}))
})
test('Коллекция для лейбла даёт разные редактируемые композиции',()=>{
 const items=templates.map((t,i)=>graphic({...craft(t),id:'fx'+i}))
 assert.ok(new Set(items.filter(g=>g.type==='print').map(g=>g.motif)).size>=14)
 assert.ok(items.filter(g=>g.type==='camera').length>=3)
})
