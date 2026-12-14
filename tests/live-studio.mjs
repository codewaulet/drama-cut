// Optional, uses the signed-in Codex account with a generated still and fictional copy only.
import {_electron as electron} from 'playwright'
import {resolve,join} from 'node:path'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const dir=resolve('work'),profile=fs.mkdtempSync(join(dir,'live-')),prog=process.argv[2]
const app=await electron.launch({...(prog?{executablePath:resolve(prog)}:{}),args:[...prog?[]:['.'],'--user-data-dir='+profile]})
const p=await app.firstWindow()
p.setDefaultTimeout(15000)
p.on('pageerror',console.error)
const shot=async n=>{await p.waitForTimeout(330);await p.screenshot({path:join(dir,n+'.jpg'),quality:94})}
const click=id=>p.locator(id).first().click()
try{
 await p.waitForSelector('#models .model',{state:'attached'})
 await app.evaluate(({dialog},f)=>dialog.showOpenDialog=async()=>({filePaths:[f]}),resolve('work/vinyl.png'))
 await click('#browse');await p.waitForSelector('.block')
 await p.locator('#inspected input[type=number]').nth(1).fill('6')
 await p.locator('#inspected input[type=number]').nth(1).blur()
 await p.waitForTimeout(500)
 await click('#fit');await click('#toggleDirector')
 await p.waitForSelector('#connected.ready')
 await p.selectOption('#task','motion')
 await p.fill('#prompt','Покажи путь трека из студии к слушателю через три точки. Нарисуй одну схему на 4 секунды, подпиши шаги коротко и сохрани как пресет.')
 await click('#ask')
 await p.waitForSelector('#working')
 assert.equal(await p.isHidden('#busy'),true)
 await click('#minus');await shot('waiting')
 await p.waitForSelector('#working',{state:'hidden',timeout:285000})
 console.log('motion',await p.locator('#notice span').textContent(),await p.locator('#conversation').innerText())
 await shot('answer')
 assert.ok((await p.locator('.block.fx').count())>0)
 await p.selectOption('#task','image')
 await p.fill('#prompt','Кинематографичная горизонтальная фотография, крупный план студийного микрофона в мягком янтарном свете, в глубине тёмный силуэт микшерного пульта. Без людей и без надписей.')
 await click('#ask');await p.waitForSelector('#working');await shot('generating')
 await p.waitForSelector('#working',{state:'hidden',timeout:400000})
 console.log('image',await p.locator('#notice span').textContent(),await p.locator('#conversation').innerText())
 await shot('generated')
 assert.equal(await p.locator('.asset').count(),2)
 console.log('PASS',profile)
}catch(e){console.error(e);await shot('live-fail');process.exitCode=1}
finally{const timer=setTimeout(()=>{if(app.process().exitCode===null)app.process().kill('SIGKILL')},12000);await app.close();clearTimeout(timer)}
