import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {motionPacks} from '../studio/packs.cjs'
import {clip,empty,normalize,overlayClip,renderRate,exportSample,duration} from '../studio/sequence.js'

const film={kind:'video',id:'film',duration:12,fps:24.08}
const sticker={kind:'video',id:'sticker',duration:2,fps:60,silent:true}
const media=[film,sticker]
test('Rate follows visible clips and survives save and reopen with an override',()=>{
 const p=empty()
 p.clips=[clip(film)]
 assert.equal(renderRate(p,media),24.08)
 p.clips.push(overlayClip(p,sticker,3,.18))
 assert.equal(renderRate(p,media),60)
 p.hidden=[3]
 assert.equal(renderRate(p,media),24.08)
 p.frameRate=30
 assert.equal(renderRate(normalize(p,media),media),30)
 delete p.frameRate
 assert.equal(normalize(p,media).frameRate,0)
 assert.throws(()=>normalize({...p,frameRate:90},media))
})
test('Every 60 fps WebM timestamp lands in a unique frame even with millisecond rounding',()=>{
 const c={at:18.3,in:.5,out:2.5}
 for(let i=0;i<120;i++){
   const sample=exportSample(c,c.at+i/60,60,60)
   assert.ok(sample>=Math.round((i+30)*1000/60)/1000)
   assert.ok(sample<Math.round((i+31)*1000/60)/1000)
 }
 assert.ok(exportSample(c,c.at+1.9999,60,24)<c.out)
})
test('Place a silent overlay above visible layers without extending the edit',()=>{
 const p=empty()
 p.clips=[clip(film)]
 p.hidden=[3]
 const added=overlayClip(p,sticker,11.1,.19)
 assert.equal(added.lane,4)
 assert.equal(added.y,.19)
 assert.equal(added.fit,'contain')
 assert.equal(added.volume,0)
 assert.equal(added.caption,false)
 p.clips.push(added)
 assert.equal(duration(p),12)
 assert.equal(overlayClip(p,sticker,0,.5).lane,4)
 p.clips[0].lane=8
 assert.throws(()=>overlayClip(p,sticker,7,.2),/дорожку/)
})
test('List only local WebMs in the collection, skipping broken manifests and escaping paths',t=>{
 const base=fs.mkdtempSync(join(tmpdir(),'motion-test-'))
 t.after(()=>fs.rmSync(base,{recursive:true,force:true}))
 assert.deepEqual(motionPacks(base),[])
 const pack=join(base,'motion','Local')
 fs.mkdirSync(pack,{recursive:true})
 fs.mkdirSync(join(pack,'..','Other'))
 fs.writeFileSync(join(pack,'..','Other','pack.json'),'{')
 fs.writeFileSync(join(pack,'..','outside.webm'),'')
 fs.writeFileSync(join(pack,'video.webm'),'')
 fs.writeFileSync(join(pack,'pack.json'),JSON.stringify({items:[
   {file:'../outside.webm'},{file:'pack.json'},{file:'missing.webm'},null,
   {file:'video.webm',title:'Clip',y:.2}
 ]}))
 const data=motionPacks(base)
 assert.equal(data.length,1)
 assert.equal(data[0].name,'Local')
 assert.equal(data[0].clips.length,1)
 assert.equal(data[0].clips[0].title,'Clip')
 assert.equal(data[0].clips[0].y,.2)
})
