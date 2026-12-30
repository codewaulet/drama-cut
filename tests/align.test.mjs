import test from 'node:test'
import assert from 'node:assert/strict'
import {align} from '../studio/align.cjs'
import {recording} from './recording.mjs'
import {clip,empty,placeRecording,normalize,duration,lines,apply,applyWithAudio} from '../studio/sequence.js'

const rate=16000
const wav=recording(9)
test('Match a cut guide with a reordered take, short jump, inverted polarity, altered gain and noise',()=>{
 const starts=[7.325,1.173,3.203],seconds=2
 const guide=new Int16Array(seconds*starts.length*rate)
 starts.forEach((start,j)=>{
   const from=Math.round(start*rate)
   for(let i=0;i<seconds*rate;i++){
     guide[i+j*seconds*rate]=-2*wav[from+i]-.3*wav[from+i-1]+85*Math.sin(i)
   }
 })
 const parts=align(guide,wav)
 assert.equal(parts.length,starts.length)
 for(const [j,part] of parts.entries()){
   assert.ok(Math.abs(part.at-seconds*j)<.045)
   assert.ok(Math.abs(part.in-part.at-(starts[j]-seconds*j))<.002)
   const next=parts[j+1]?.at??guide.length/rate
   assert.ok(Math.abs(part.at+part.out-part.in-next)<1e-6)
 }
})
test('Keep the original timeline when the recorder started late',()=>{
 const guide=wav.subarray(0,rate*3),result=align(guide,wav.subarray(1241))
 assert.deepEqual(result,[{at:1241/rate,in:0,out:3-1241/rate}])
})
test('Reject unrelated, repeated, incomplete and silent material',()=>{
 const a=wav.slice(0,rate*3)
 for(const b of [recording(55),new Int16Array(rate*5),wav.slice(0,rate),new Int16Array([...a,...a])]){
   assert.throws(()=>align(a,b),/сопоставить/)
 }
 const partial=wav.slice()
 partial.fill(0,rate*3,rate*7)
 assert.throws(()=>align(partial,wav),/сопоставить/)
 assert.throws(()=>align(wav.slice(0,100),wav),/0,8/)
})
test('Place relative to trimmed guide, keep captions, skip muted and occupied lanes, prevent duplicate audio',()=>{
 const v={id:'v',kind:'video',duration:10},a={id:'a',kind:'audio',duration:12}
 const p=empty(),guide={...clip(v,1),in:4,out:8},bed=clip(v,0,-1)
 bed.caption=false
 p.clips=[guide,bed];p.muted=[-2];p.hidden=[-3]
 p.scripts.v=[{start:5,end:6,text:'Слово'}]
 const d=duration(p),rows=lines(p)
 const parts=[{at:0,in:3,out:5},{at:2,in:8,out:10}]
 const key=placeRecording(p,guide.id,a,parts)
 assert.equal(guide.volume,0)
 assert.equal(p.clips[2].id,key)
 assert.deepEqual(p.clips.slice(2).map(c=>[c.at,c.in,c.out,c.lane]),[[1,3,5,-4],[3,8,10,-4]])
 const saved=normalize(p,[v,a])
 assert.deepEqual(lines(saved),rows)
 assert.equal(duration(saved),d)
 assert.throws(()=>placeRecording(p,guide.id,a,parts),/уже звучит/)
 p.clips=[guide,bed];guide.volume=1;p.muted=[-2,-3,-4,-5,-6,-7,-8]
 assert.throws(()=>placeRecording(p,guide.id,a,parts),/дорожку/)
 assert.equal(guide.volume,1)
 assert.equal(p.clips.length,2)
})

test('Assistant resolves cuts before sync and applies all changes atomically',async()=>{
 const media=[{id:'v',kind:'video',duration:8},{id:'r',kind:'audio',duration:11}]
 const raw=empty(),c=clip(media[0]);raw.clips=[c]
 const sync={op:'syncAudio',args:JSON.stringify({id:c.id,media:'r'})}
 const actions=[{op:'change',args:{id:c.id,in:2,out:7}},sync,{op:'set',args:{y:.5}}]
 const read=async(...args)=>{
   assert.deepEqual(args,['v','r',2,7])
   return [{at:0,in:3,out:8}]
 }
 const p=await applyWithAudio(raw,media,actions,read)
 assert.equal(p.clips[0].volume,0)
 assert.equal(p.clips[1].in,3)
 assert.equal(p.y,.5)
 assert.equal(apply(raw,media,[sync],true).clips.length,1)
 await assert.rejects(applyWithAudio(raw,media,[...actions,{op:'unknown',args:{}}],read))
 assert.equal(c.volume,1)
 assert.equal(raw.clips.length,1)
})
