import assert from 'node:assert/strict'

// Sample the actual composited canvas on each animation frame during a rapid drag.
export async function assertScrub(p){
 await p.evaluate(()=>{
   const paint=document.querySelector('#paint')
   const small=document.createElement('canvas')
   small.width=small.height=20
   const x=small.getContext('2d',{willReadFrequently:true})
   window.scrubTest={blank:0,frames:0,values:new Set()}
   function sample(){
     if(!window.scrubTest)return
     x.drawImage(paint,0,0,20,20)
     const pixels=x.getImageData(0,0,20,20).data
     let changed=0,hash=0
     for(let i=0;i<pixels.length;i+=4){
       if(pixels[i]!==16||pixels[i+1]!==16||pixels[i+2]!==20)changed++
       if(i<720&&i>220)hash=(Math.imul(hash,31)+pixels[i])|0
     }
     if(changed<80)scrubTest.blank++
     scrubTest.values.add(hash)
     scrubTest.frames++
     requestAnimationFrame(sample)
   }
   requestAnimationFrame(sample)
 })
 const box=await p.locator('.block.selected').first().boundingBox()
 const ruler=await p.locator('.ruler').boundingBox(),y=ruler.y+ruler.height/2
 await p.mouse.move(box.x+box.width*.08,y)
 await p.mouse.down()
 for(const f of [.9,.21,.76,.43])await p.mouse.move(box.x+box.width*f,y,{steps:22})
 await p.mouse.up()
 await p.waitForTimeout(300)
 const stats=await p.evaluate(()=>{
   const {blank,frames,values}=scrubTest
   window.scrubTest=null
   return {blank,frames,distinct:values.size,final:document.querySelector('#pos').textContent}
 })
 console.log('Scrub',stats)
 assert.equal(stats.blank,0,'The video must stay visible while the next frame is decoded')
 assert.ok(stats.distinct>5,'Scrubbing must show new frames during the gesture')
 assert.match(stats.final,/00:02\.(5[5-9]|6[0-5])/,'Playhead follows the final pointer position')
}
