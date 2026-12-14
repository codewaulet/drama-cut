import {paint,readyType} from '../assets/captions.js'
const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d',{alpha:false})
const isFilm=location.search!=='?clip'
const rows=await fetch('../assets/'+(isFilm?'film':'clip')+'.json').then(r=>r.json())
await readyType()
let source,render
if(isFilm){
 const {create}=await import('./world.js')
 render=await create()
}else{
 source=document.createElement('video');source.preload='auto';source.muted=true;source.src='../work/clip.mp4'
 await new Promise((ok,no)=>{source.onloadeddata=ok;source.onerror=no})
}
window.start=async (id,w)=>{
 canvas.width=w;canvas.height=w*16/9
 const cuts=[[0,0],[8.84,2],[11.74,3],[14.78,4],[18.13,6],[20.86,9],[24.42,8],[27.41,5],[29.53,7],[32.01,1]]
 let current=-1
 window.draw=async t=>{
   if(isFilm){
     const [a,k]=id===10?cuts.findLast(([s])=>s<=t):[0,id]
     if(k!==current){await render.set(k,w,canvas.height);current=k}
     render.frame(t,ctx)
     if(id===10&&a>9&&t-a<.16){
       ctx.fillStyle='rgba(255,235,216,'+(.34*(1-(t-a)/.16)**3)+')';ctx.fillRect(0,0,w,canvas.height)
     }
   }
   else{
     if(source.currentTime!==t)await new Promise(ok=>{source.onseeked=ok;source.currentTime=t})
     ctx.drawImage(source,0,0,w,canvas.height)
   }
   if(!(isFilm&&(id===1||id===10)&&t>=37.13))paint(ctx,t,rows,{style:id===10?0:id,y:isFilm?.816:.774})
 }
}
window.encode=async (frames,fps)=>{
 let err,queue=[],size=0
 const config={codec:'avc1.640028',width:canvas.width,height:canvas.height,bitrate:canvas.width>=1080?14000000:7500000,framerate:fps,latencyMode:'realtime',avc:{format:'annexb'}}
 const encoder=new VideoEncoder({output:c=>{const b=new Uint8Array(c.byteLength);c.copyTo(b);queue.push(b);size+=b.length},error:e=>err=e})
 encoder.configure(config)
 async function drain(){
   if(err)throw err
   if(size){
     const chunk=new Blob(queue)
     queue=[];size=0
     const r=await fetch('/pipe',{method:'POST',body:chunk})
     if(!r.ok)throw Error('pipe')
   }
 }
 for(let i=0;i<frames;i++){
   await window.draw(i/fps)
   const f=new VideoFrame(canvas,{timestamp:Math.round(1e6*i/fps)})
   encoder.encode(f,{keyFrame:i%(fps*2)===0});f.close()
   while(encoder.encodeQueueSize>6&&!err)await new Promise(ok=>setTimeout(ok,1))
   if(i%48===0||size>1e6)await drain()
   if(i%120===0)console.log(i+' frames',Math.round(performance.now()/100)/10)
 }
 await encoder.flush();await drain();encoder.close()
}
window.ready=true
