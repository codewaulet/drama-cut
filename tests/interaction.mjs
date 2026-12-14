import {_electron as electron} from 'playwright'
import {resolve,join} from 'node:path'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const dir=resolve('work/v2'), profile=fs.mkdtempSync(join(dir,'test-ui-'))
const cmd=join(profile,'codex.cjs')
fs.writeFileSync(cmd,`#!/usr/bin/env node
const fs=require('node:fs')
if(process.argv[2]==='login')process.exit(0)
const args=JSON.parse(fs.readFileSync(0,'utf-8').trim().split('\\n').at(-1))
const result={...args.plan,summary:'Оставил две реплики и добавил подпись.',cues:[],cuts:[{start:.2,end:1.95,volume:1},{start:3.1,end:5.7,volume:1}],inserts:[{start:.2,end:1.6,type:'tag',text:'DRAMA RECORD'}]}
fs.writeFileSync(process.argv[process.argv.indexOf('-o')+1],JSON.stringify(result))
`,{mode:0o755})
const prog=process.argv[2]
const app=await electron.launch({...(prog?{executablePath:resolve(prog)}:{}),args:[...prog?[]:['.'],'--user-data-dir='+profile],env:{...process.env,CODEX_BIN:cmd}})
const p=await app.firstWindow()
const errors=[]
p.setDefaultTimeout(9000)
p.on('pageerror',err=>{errors.push(err);console.error(err)})
const shot=async n=>{await p.waitForTimeout(330);await p.screenshot({path:join(dir,n+'.jpg'),quality:95})}
const click=id=>p.locator(id).first().click()
const ready=()=>p.waitForSelector('#busy[hidden]',{state:'attached',timeout:120000})
async function choose(src){
 await app.evaluate(({dialog},f)=>{dialog.showOpenDialog=async()=>({filePaths:[f]})},resolve(src))
}
try{
 await p.waitForSelector('#models .model',{state:'attached'})
 await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setSize(1060,730))
 await choose('work/clip.mp4');await click('#browse');await ready();await p.waitForSelector('.cue')
 await click('#toggleDirector');await p.fill('#prompt','Оставь две реплики и добавь подпись.')
 await p.waitForFunction(()=>document.querySelector('#connected').textContent==='Подключён')
 await click('#ask');await ready()
 await p.waitForSelector('#conversation .bubble.me')
 await p.waitForTimeout(540);await click('#play')
 await shot('tiny')
 assert.equal(await p.locator('.piece').count(),2)
 await click('#export')
 assert.ok(await p.isDisabled('#saveMovie'))
 await click('#delivery [data-close]');await click('#undo')
 assert.equal(await p.locator('.piece').count(),1)
 await click('#redo');await click('#toggleDirector')
 const edge=await p.locator('#edgeEnd').boundingBox()
 const before=await p.textContent('#dur')
 await p.mouse.move(edge.x+3,edge.y+5);await p.mouse.down();await p.mouse.move(edge.x-46,edge.y+5,{steps:5});await p.mouse.up()
 assert.notEqual(await p.textContent('#dur'),before)
 await click('#undo');assert.equal(await p.textContent('#dur'),before)
 await click('[data-page=sound]');await choose('work/voice.wav')
 await click('#music');await p.waitForSelector('#trackOpts')
 await click('#undo');await p.waitForSelector('#trackOpts',{state:'hidden'})
 await click('#redo');await p.waitForSelector('#trackOpts')
 await click('[data-page=graphics]');await p.selectOption('#effect','photo');await choose('assets/face.png');await click('#photoPick')
 await p.waitForFunction(()=>document.querySelector('#photoPick').textContent.includes('Заменить'))
 await click('#put');await p.waitForSelector('.layer:nth-child(2)');await shot('photo')
 await click('#export');await shot('export');await click('#delivery [data-close]')
 await click('#home');await p.waitForSelector('.thumbnail')
 await click('#openModels')
 await click('#models .model:nth-child(3) button[title="Удалить с устройства"]');await click('#accept')
 await p.waitForSelector('#models .model:nth-child(3) [title="Скачать Whisper Tiny"]')
 assert.ok(!fs.readdirSync(join(profile,'studio-v2','models')).length)
 await click('#models .model:nth-child(3) [title="Скачать Whisper Tiny"]')
 await p.waitForSelector('#models .model:nth-child(3) [title="Удалить с устройства"]',{timeout:60000})
 assert.equal(fs.readdirSync(join(profile,'studio-v2','models')).length,1)
 assert.deepEqual(errors,[])
 console.log('PASS',profile)
}catch(e){console.error(e);console.error(await p.locator('#notice span').textContent());await shot('ui-fail');throw e}
finally{await app.close()}
