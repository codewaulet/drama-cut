import {makePlan,verify,effects,scenes,typefaces} from '../studio/plan.js'
import {styles} from '../assets/captions.js'
import assistant from '../studio/codex.cjs'
const plan=makePlan(6)
plan.cues=[{start:.2,end:1.9,text:'Сегодня премьера'},{start:3.3,end:5.7,text:'Наш новый альбом'}]
const res=await assistant.suggest({plan,styles,scenes,effects,typefaces,duration:6,request:'Убери длинную паузу в середине, добавь одну титульную вставку про премьеру.',gaps:[{start:2,end:3.2}]})
console.log(JSON.stringify(res))
verify({...plan,...res,cues:res.cues?.length?res.cues:plan.cues},6)
if(res.cuts.length!==2||!res.inserts.length)throw Error('Expected cuts and insert')
