// Source-relative, deterministic overlays shared by the monitor and the frame encoder.
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>1-(1-clamp(x))**3
export function inserts(ctx,t,plan,image){
 const {width:w,height:h}=ctx.canvas
 for(const c of plan.inserts){
   if(t<c.start||t>=c.end)continue
   const dt=t-c.start,left=c.end-t,phase=dt/(c.end-c.start)
   const a=ease(dt/.23),exit=ease(left/.16)
   ctx.save();ctx.globalAlpha=(.16+.84*a)*exit
   ctx.translate(w*.5,h*.5)
   const z=Math.min(w/1080,h/870)
   ctx.scale(z,z)
   const width=w/z,height=h/z
   ctx.fillStyle=plan.color
   if(c.type==='photo'||c.type==='cover'){
     if(image?.naturalWidth){
       const cover=c.type==='cover',ratio=image.naturalWidth/image.naturalHeight
       const iw=cover?Math.max(width,height*ratio):Math.min(715,height*.5*ratio),ih=iw/ratio
       if(!cover){ctx.translate(0,-height*.174+(1-a)*84);ctx.rotate(-.08+.05*phase);ctx.shadowBlur=52*z;ctx.shadowColor='#080613aa';ctx.fillStyle='#fffcf3';ctx.fillRect(-iw/2-16,-ih/2-16,iw+32,ih+32);ctx.shadowBlur=0}
       const zoom=cover?1+phase*.062:1
       ctx.scale(zoom,zoom);ctx.drawImage(image,-iw/2,-ih/2,iw,ih)
     }
   }else if(c.type==='flash'){
     ctx.globalAlpha=.54*(1-clamp(phase))**3;ctx.fillStyle='#fff4e8';ctx.fillRect(-width,-height,width*2,height*2)
   }else if(c.type==='pulse'){
     ctx.globalAlpha=exit*(1-phase)
     for(let i=0;i<3;i++){
       ctx.strokeStyle=plan.color;ctx.lineWidth=7*(1-phase)+1;ctx.beginPath()
       ctx.arc(0,0,(.07+.7*ease(phase))*width+i*24,0,Math.PI*2);ctx.stroke()
     }
   }else{
     const poster=c.type==='poster',tag=c.type==='tag'
     if(poster){ctx.fillStyle='#101014';ctx.fillRect(-width/2,-height/2,width,height)}
     ctx.translate(0,(tag?-.305:poster?0:-.29)*height+50*(1-a))
     ctx.textBaseline='middle';ctx.textAlign='center'
     const family=plan.font|| (tag?'onest':'unbounded'),size=tag?54:poster?122:102
     ctx.font='900 '+size+'px '+family;ctx.letterSpacing=-.043*size+'px'
     const words=c.text.trim().split(/\s+/)
     const lines=['']
     for(const word of words){
       const last=lines.at(-1),line=(last+' '+word).trim()
       if(!tag&&last&&ctx.measureText(line).width>width*.8&&lines.length<3)lines.push(word)
       else lines[lines.length-1]=line
     }
     const tw=Math.max(1,...lines.map(x=>ctx.measureText(x).width))
     const scale=Math.min(1,width*.82/tw)*(.92+.08*a)
     ctx.scale(scale,scale)
     if(tag){
       ctx.fillStyle='#15141bea';ctx.beginPath();ctx.roundRect(-tw/2-49,-58,tw+98,112,56);ctx.fill()
       ctx.fillStyle='#ff9473';ctx.fillRect(-tw/2-25,-18,6,36)
     }else{
       ctx.shadowColor='#09080caa';ctx.shadowBlur=z*22;ctx.shadowOffsetY=z*7
       ctx.fillStyle='#ff9979';ctx.fillRect(-100,(lines.length*.5+.15)*size,200*ease(dt/.36),8)
     }
     ctx.fillStyle=plan.color
     lines.forEach((line,i)=>ctx.fillText(line,0,(i-(lines.length-1)*.5)*size*1.04))
   }
   ctx.restore()
 }
}
