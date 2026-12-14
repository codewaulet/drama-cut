import assert from 'node:assert/strict'

// Repeatedly seeking to a wall timer when audio starts late prevents normal decoding.
// Observe the actual media element (the editor keeps it off-DOM) and the displayed clock.
export async function assertPreview(page,until=1.25){
 const result=await page.evaluate(async until=>{
   const proto=HTMLMediaElement.prototype,native=proto.play
   const play=document.querySelector('#play'),pos=document.querySelector('#pos')
   let video,seeks=0,frames=0,cb
   const errors=[]
   const seek=()=>seeks++
   function count(){frames++;cb=video.requestVideoFrameCallback(count)}
   proto.play=function(...args){
     if(!video&&this instanceof HTMLVideoElement){
       video=this
       video.addEventListener('seeking',seek)
       cb=video.requestVideoFrameCallback(count)
     }
     return native.apply(this,args)
   }
   const observer=new MutationObserver(()=>{
     if(!video||video.seeking||video.paused)return
     const [min,sec]=pos.textContent.split(':').map(Number)
     errors.push(Math.abs(video.currentTime-min*60-sec))
   })
   observer.observe(pos,{childList:true})
   try{
     play.click()
     const start=performance.now()
     while(video&&!video.paused&&video.currentTime<until&&performance.now()-start<6000)
       await new Promise(resolve=>requestAnimationFrame(resolve))
     return {seeks,frames,elapsed:video?.currentTime,worstDrift:Math.max(...errors),samples:errors.length}
   }finally{
     if(video&&!video.paused)play.click()
     observer.disconnect()
     proto.play=native
     video?.removeEventListener('seeking',seek)
     if(cb!=null)video.cancelVideoFrameCallback(cb)
   }
 },until)
 console.log('Preview',result)
 assert.ok(result.elapsed>=until-.02&&result.samples>5&&result.frames>=3,'Preview must advance and present decoded frames')
 assert.equal(result.seeks,0,'Uninterrupted playback must not seek to catch up with the wall clock')
 assert.ok(result.worstDrift<.08,'Captions and playhead must follow the actual media clock')
}
