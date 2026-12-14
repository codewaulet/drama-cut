import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1230,height:840}})
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 await page.goto(pathToFileURL(resolve('out/index.html')).href)
 const v=page.locator('video')
 console.log(await page.title(),await page.locator('#choices button').count())
 await page.screenshot({path:'work/gallery.png'})
 await v.evaluate(async v=>{v.muted=true;await v.play();v.pause();v.currentTime=12.4})
 await page.locator('#choices button').nth(2).click()
 await page.waitForFunction(()=>Math.abs(document.querySelector('video').currentTime-12.4)<.02)
 await page.locator('#clips').click()
 await page.waitForFunction(()=>document.querySelector('video').duration<7)
 assert.equal(await page.locator('#choices button').count(),4)
 assert.equal(errors.length,0)
 console.log('Sync, time reset and clip tab OK')
}finally{await browser.close()}
