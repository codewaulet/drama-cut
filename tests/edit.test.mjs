import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,rmSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {validate,rangeCues} from '../studio/plan.js'
import {locate,srt} from '../assets/captions.js'
import tools from '../studio/tools.cjs'
import codex from '../studio/codex.cjs'
const cues=JSON.parse(readFileSync('assets/film.json'))
const plan={style:0,scene:0,size:1,y:.81,force:false,start:0,end:38.317,cues}
test('Паузы и границы не дублируют слова',()=>{
 assert.equal(locate(cues,.68),-1)
 assert.equal(locate(cues,1.81),1)
 assert.equal(locate(cues,7.36),-1)
 assert.equal(locate(cues,38.3),-1)
 assert.equal(validate(plan,38.317).cues.length,56)
 for(const c of cues)assert.equal(c.starts.length,c.text.split(' ').length)
})
test('Обрезка сдвигает SRT, не меняет исходные времена',()=>{
 const rows=rangeCues({...plan,start:1,end:1.9})
 assert.equal(rows[0].start,0)
 assert.match(srt(rows),/00:00:00,810 --> 00:00:00,900/)
 assert.equal(cues[0].start,.69)
})
test('Отклоняет неверные правки',()=>{
 for(const bad of [{style:10},{scene:11},{end:50},{cues:cues.toReversed()},{size:NaN},{y:.99},{cues:[{text:'X',start:0,end:0}]}])assert.throws(()=>validate({...plan,...bad},38.317))
})
test('Не оставляет предлог в конце фразы',()=>{
 const rows=tools.groupWords('мы идём туда на новый релиз'.split(' ').map((text,i)=>({text,start:i*.3,end:i*.3+.28})),1.8)
 assert.equal(rows[1].text,'на новый релиз')
})
test('Адаптер Codex обменивается JSON через stdin и файл результата без сети',async t=>{
 if(process.platform==='win32'){t.skip();return}
 const dir=mkdtempSync(join(tmpdir(),'drama-cli-')),old=process.env.CODEX_BIN
 try{
   process.env.CODEX_BIN=join(dir,'codex')
   writeFileSync(process.env.CODEX_BIN,`#!/usr/bin/env node
const fs=require('node:fs')
const params=JSON.parse(fs.readFileSync(0,'utf-8').trim().split('\\n').at(-1))
if(!process.argv.includes('read-only')||!process.argv.includes('--ephemeral')||params.request!=='Крупнее')process.exit(1)
fs.writeFileSync(process.argv[process.argv.indexOf('-o')+1],JSON.stringify({...params.plan,size:1.2}))
`,{mode:0o755})
   const result=await codex.suggest({plan,request:'Крупнее',duration:38.317,styles:[],scenes:[]})
   assert.equal(validate({...plan,...result},38.317).size,1.2)
 }finally{
   rmSync(dir,{recursive:true,force:true})
   if(old)process.env.CODEX_BIN=old;else delete process.env.CODEX_BIN
 }
})
