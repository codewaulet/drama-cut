import {empty,clip,normalize,context,apply} from '../studio/sequence.js'
import {typefaces} from '../studio/plan.js'
import {styles} from '../assets/captions.js'
import codex from '../studio/codex.cjs'
import fs from 'node:fs'
const p=empty(),m={id:'vid',name:'test.mp4',duration:6,kind:'video',gaps:[]}
p.clips=[clip(m)]
p.scripts.vid=[{start:0,end:2.4,text:'Делаем музыку в студии'},{start:2.5,end:5.7,text:'И отправляем трек на площадки'}]
const res=await codex.suggest({context:context(normalize(p,[m]),[m],null,0,[]),styles,fonts:typefaces,onlyArt:true,request:'Нарисуй две разные лаконичные моушен-вставки, объясни историю через векторную графику.'})
fs.writeFileSync('work/test-motion.json',JSON.stringify(res))
const output=apply(p,[m],res.actions,true)
console.log(res.summary,output.graphics.map(g=>[g.type,g.nodes.length,g.start,g.end]))
if(!output.graphics.some(g=>g.nodes.length>=4))throw Error('Графика отсутствует')
