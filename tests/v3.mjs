import {assertScrub} from './scrub.mjs'
import {assertPreview} from './playback.mjs'
import {recording} from './recording.mjs'
import {_electron as electron} from 'playwright'
import {resolve,join} from 'node:path'
import fs from 'node:fs'
import {spawn,execFileSync} from 'node:child_process'
import {createInterface} from 'node:readline'
import assert from 'node:assert/strict'
import {craft,templates} from '../studio/motion.js'
// No team media or external services are needed. Use a short synthetic MP4, WAV and PNG.
const dir=resolve(process.env.DRAMA_FIXTURES||'work/qa')
fs.mkdirSync(dir,{recursive:true})
if(!process.env.DRAMA_FIXTURES){
 const render=(name,...args)=>execFileSync('ffmpeg',['-v','error','-y','-f','lavfi',...args,join(dir,name)])
 render('clip.mp4','-i','testsrc2=size=480x854:rate=24:duration=6.04166','-f','lavfi','-i','sine=frequency=331:sample_rate=48000:duration=6.04166','-c:v','libx264','-c:a','aac')
 render('voice.wav','-i','sine=frequency=550:duration=8')
 render('vinyl.png','-i','color=color=0xE5815B:size=1280x720','-frames:v','1')
}
const profile=fs.mkdtempSync(join(dir,'v3test-')),prog=process.argv[2]
const app=await electron.launch({...(prog?{executablePath:resolve(prog)}:{}),args:[...prog?[]:['.'],'--mute-audio','--user-data-dir='+profile]})
const p=await app.firstWindow()
const errors=[]
p.setDefaultTimeout(7500)
p.on('pageerror',err=>{errors.push(err);console.error(err)})
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))})
const shot=async n=>{await p.waitForTimeout(380);await p.screenshot({path:join(dir,n+'.jpg'),quality:92})}
const click=id=>p.locator(id).first().click()
const ready=()=>p.waitForSelector('#busy[hidden]',{state:'attached',timeout:150000})
async function choose(files,dest){
 await app.evaluate(({dialog},[src,out])=>{dialog.showOpenDialog=async()=>({filePaths:src});dialog.showSaveDialog=async()=>({filePath:out})},[files.map(f=>resolve(dir,f)),dest])
}
async function drag(key,dx,dy){
 const b=await p.locator(key).first().boundingBox();assert.ok(b,key)
 await p.mouse.move(b.x+b.width*.5,b.y+b.height*.5);await p.mouse.down();await p.mouse.move(b.x+b.width*.5+dx,b.y+b.height*.5+dy,{steps:10});await p.mouse.up()
}
let child
async function deliver(mode,name){
 const out=join(dir,name)
 fs.rmSync(out,{force:true});await choose([],out)
 await click('#export');await p.selectOption('#mode',mode);await click('#saveMovie')
 await p.waitForTimeout(400);await ready()
 console.log('export',name,await p.locator('#notice span').textContent(),fs.statSync(out,{throwIfNoEntry:false})?.size)
 assert.ok(fs.existsSync(out));await click('#hide')
}
let call
try{
 await p.waitForSelector('#models .model',{state:'attached'})
 await click('#openModels');await shot('models')
 await click('[data-page=baseTab]');await shot('settings')
 await click('[data-page=updateTab]')
 assert.match(await p.locator('#updateTab').innerText(),/WorkAI/)
 assert.equal(await p.locator('#updateTab input[type=password]').count(),0)
 await click('#autoUpdate')
 await p.waitForSelector('#autoUpdate:enabled:checked')
 await click('#autoUpdate')
 await p.waitForSelector('#autoUpdate:enabled:not(:checked)')
 await shot('public-updates')
 await click('[data-page=remoteTab]');await click('#bridgeEnabled');await shot('bridge')
 await click('#prefsWindow [data-close]')
 await choose(['clip.mp4','voice.wav','vinyl.png','clip.mp4'])
 await click('#browse');await ready();await p.waitForSelector('.block')
 console.log('assets',await p.locator('.asset').count())
 await p.fill('#projectName','DRAMA RECORD · Сессия');await p.locator('#projectName').blur()
 await shot('desk')
 await assertPreview(p)
 await assertScrub(p)
 await click('[data-page=style]')
 await click('#font');await p.fill('.listMenu .listSearch','manrope')
 await p.keyboard.press('Enter')
 assert.equal(await p.inputValue('#font'),'manrope')
 await click('#undo')
 await click('#color');await p.waitForSelector('.listMenu .hexCode')
 await p.keyboard.press('Escape')
 assert.equal(await p.locator('.listMenu:popover-open').count(),0)
 await click('[data-page=clipTab]')
 const bridgePath=join(profile,'studio-v2/integration/session.json')
 child=spawn(process.execPath,['studio/mcp.cjs',bridgePath])
 let seq=0
 const stream=createInterface({input:child.stdout})[Symbol.asyncIterator]()
 call=async(name,args={})=>{
   const query={jsonrpc:'2.0',id:++seq,method:'tools/call',params:{name,arguments:args}}
   child.stdin.write(JSON.stringify(query)+'\n')
   const res=JSON.parse((await stream.next()).value).result
   if(res.isError)throw Error(res.content[0].text)
   return name==='frame'?res.content[0].data:JSON.parse(res.content[0].text)
 }
 const state=()=>call('get_project')
 const init=await state()
 console.log('mcp', (await call('list_projects')).length,init.duration)
 if(!process.env.DRAMA_FIXTURES)await call('edit',{revision:init.revision,actions:[{op:'script',args:{media:init.media[0].id,cues:[{start:.2,end:2.2,text:'График релиза'}]}}]})
 // Small Windows desktops initially show only part of the track list.
 const viewportHeight=async()=>(await p.locator('#viewport').boundingBox()).height
 const h=await viewportHeight()
 await drag('#resize',0,-100)
 assert.ok(await viewportHeight()>h)
 const laneBox=n=>p.locator('.lane[data-lane="'+n+'"]').boundingBox()
 const rowHeight=(await laneBox(2)).height
 await click('#shorter')
 assert.ok((await laneBox(2)).height<rowHeight)
 await call('seek',{seconds:2.5});await click('#split')
 const before=await state()
 assert.equal(before.plan.clips.length,2)
 // A split with no intervening edits must not restart the decoder or sound.
 await call('seek',{seconds:1.75})
 await call('frame')
 await assertPreview(p,3)
 await call('seek',{seconds:2.5})
 await drag('.block.selected .handle.right',-100,0)
 const after=await state();console.log('trim',after.duration);assert.ok(after.duration<before.duration)
 await drag('.block.selected .handle.right',58,0);assert.ok((await state()).duration>after.duration)
 await click('#restorePiece');await click('#undo');await click('#undo');await click('#undo')
 console.log('restored',(await state()).duration)
 await drag('.block.selected',-70,(await laneBox(1)).y-(await laneBox(2)).y)
 const moved=await state()
 console.log('moved',moved.plan.clips.map(c=>[c.lane,c.at]))
 assert.equal(moved.plan.clips[1].lane,1)
 await click('#undo');await click('#undo')
 const first=await state()
 console.log('after undo',first.plan.clips.map(c=>c.lane))
 assert.equal(first.plan.clips.length,1)
 await click('#minus')
 await p.locator('.asset').nth(2).dragTo(p.locator('.lane[data-lane="3"]'),{targetPosition:{x:165,y:18}})
 await p.waitForTimeout(200)
 const withPhoto=await state()
 console.log('drag to lane',withPhoto.plan.clips.map(c=>[c.lane,c.at]))
 assert.equal(withPhoto.plan.clips.length,2)
 await call('seek',{seconds:1.55})
 await drag('#bounds',6,-51);await shot('layers')
 await click('[data-page=grade]');await click('#looks .tile:nth-child(2)');await shot('color')
 await click('[data-page=graphics]');await shot('effects')
 await click('#artGroup');await click('.listMenu .choice:has-text("Камера")')
 assert.equal(await p.locator('#effects .tile:visible').count(),4)
 await click('#artGroup');await click('.listMenu .choice:has-text("Все эффекты")')
 await click('#effects .tile:nth-child(1)')
 await drag('#bounds',5,27)
 console.log('graphics',(await state()).plan.graphics.map(g=>g.y))
 await shot('motion')
 await click('#toggleDirector');await shot('chat')
 await click('#closeChat');await click('[data-page=clipTab]')
 await p.locator('.lane[data-lane="2"] .block').click({position:{x:52,y:12}})
 await click('[title="Отделить звук"]')
 await shot('stack')
 await deliver('wav','Separate.wav')
 await deliver('mp4','Layered.mp4')
 await deliver('srt','Test.srt')
 await click('#home');await p.waitForSelector('.project')
 await click('.thumbnail');await ready()
 assert.equal((await state()).plan.clips.length,3)
 await shot('reopened')
 console.log('frame', (await call('frame')).length)
 await choose(['vinyl.png','voice.wav'])
 await click('#open');await ready();await p.waitForTimeout(540)
 await p.fill('#projectName','Винил · студия');await p.locator('#projectName').blur()
 await click('#aspect');await click('.listMenu .choice:has-text("16:9")')
 await p.waitForTimeout(550)
 const s=await state()
 const motionPath=join(dir,'test-motion.json')
 const motion=fs.existsSync(motionPath)?JSON.parse(fs.readFileSync(motionPath)):{actions:[0,2].map((k,i)=>({op:'graphic',args:JSON.stringify(craft(templates[k],i*3))}))}
 const actions=[{op:'change',args:{id:s.plan.clips[0].id,out:6,fit:'cover'}},...motion.actions.map(x=>({...x,args:{...JSON.parse(x.args),y:.3,x:.28,scale:.47}}))]
 await call('edit',{revision:s.revision,actions})
 await call('seek',{seconds:1.34});await shot('vinyl')
 await deliver('silent','Motion.mp4')
 await click('#home');await shot('projects')
 if(!process.env.DRAMA_FIXTURES){
   const mic=recording(9)
   const guide=new Int16Array([...mic.slice(16000,48000),...mic.slice(80000,112000)])
   for(const [name,pcm] of [['guide.wav',guide],['take.wav',mic]]){
     execFileSync('ffmpeg',['-v','error','-y','-f','s16le','-ar','16000','-ac','1','-i','pipe:0',join(dir,name)],{input:pcm})
   }
   await choose(['guide.wav','take.wav'])
   await click('#browse');await ready();await p.waitForSelector('#syncRecording')
   const checkSync=plan=>{
     assert.equal(plan.clips[0].volume,0)
     assert.equal(plan.clips.length,3)
     assert.ok(Math.abs(plan.clips[1].in-1)<.01)
     assert.ok(Math.abs(plan.clips[2].in-5)<.055)
   }
   await click('[title="Синхронизировать звук"]');await ready()
   checkSync((await state()).plan)
   await click('#undo')
   const guideState=await state()
   assert.equal(guideState.plan.clips[0].volume,1)
   const sync={op:'syncAudio',args:{id:guideState.plan.clips[0].id,media:guideState.media[1].id}}
   checkSync((await call('edit',{revision:guideState.revision,actions:[sync]})).plan)
   console.log('Audio sync, undo and MCP OK')
 }
 assert.deepEqual(errors,[]);console.log('PASS',profile)
}catch(e){console.error(e);console.log(await p.locator('#notice span').textContent());await shot('fail');process.exitCode=1}
finally{child?.stdin.end();const timer=setTimeout(()=>{if(app.process().exitCode===null)app.process().kill('SIGKILL')},12000);await app.close();clearTimeout(timer)}
