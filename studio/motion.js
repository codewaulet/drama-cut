import {blackTemplates,paintBlack} from './black.js'
import {clamp,tones} from './sequence.js'
const ease=x=>1-Math.pow(1-clamp(x,0,1),3)
const palette=['#15161b','#ffad8b','#faf6ee','#ace0d7']
const [ink,salmon,milk,mint]=palette
const n=(type,x,y,w,h,color,more={})=>({type,x,y,w,h,color,...more})
const label=(s,y=.5,size=70)=>n('text',.5,y,.82,.16,milk,{text:s,size,delay:.1})
const panel=n('box',.5,.5,.985,.94,ink,{alpha:.91})
const disc=(x,y,w,color,delay=0)=>n('circle',x,y,w,0,color,{delay,motion:'pop'})
export const templates=[
 ...blackTemplates,
 ['Винил',[panel,disc(.27,.5,.38,'#08090c'),...Array.from({length:6},(_,i)=>n('ring',.27,.5,.36-i*.036,0,'#44444b',{delay:i*.04,motion:'draw',size:3})),disc(.27,.5,.133,salmon,.16),disc(.27,.5,.023,ink,.25),n('wave',.704,.42,.37,.31,milk,{delay:.1}),{...label('РЕЛИЗ',.73,52),x:.7,w:.36}]],
 ['Сигнал',[panel,n('wave',.5,.4,.79,.43,mint,{motion:'left'}),label('НОВЫЙ ЗВУК',.77,55)]],
 ['Маршрут',[panel,...[.16,.5,.84].flatMap((x,i)=>[disc(x,.4,.13,[milk,salmon,mint][i],.11*i),{...label(['ЗАПИСЬ','МИКС','РЕЛИЗ'][i],.69,43),x,w:.245,delay:i*.12}]),... [.235,.575].map((x,i)=>n('arrow',x,.4,.18,0,milk,{delay:.14*i+.1,motion:'draw'}))]],
 ['Динамика',[panel,...[.15,.28,.21,.37,.45,.52,.79].map((h,i)=>n('bar',.15+i*.06,.89-h*.5,.04,h,i===6?salmon:milk,{motion:'draw',delay:i*.045})),n('number',.74,.44,.38,.2,salmon,{size:112,text:'100%',motion:'count'}),{...label('ЗАГРУЖЕНО',.65,38),x:.74,w:.4}]],
 ['Лейбл',[panel,n('ring',.5,.43,.33,.2,salmon,{size:11,motion:'draw'}),n('diamond',.5,.43,.16,.28,milk,{motion:'spin'}),label('DRAMA RECORD',.84,42)]],
 ['Стрелка',[n('arrow',.1,.78,.64,-.52,salmon,{motion:'draw',size:19}),n('ring',.82,.21,.13,0,milk,{motion:'pop',delay:.26,size:9})]],
 ['Титр',null,'title'],['Подпись',null,'tag'],['Заставка',null,'poster'],['Импульс',null,'pulse'],['Блик',null,'flash']
]
export function craft([name,nodes,type='diagram',props={}],start=0){
 return {type,text:type==='diagram'?name:'DRAMA RECORD',x:.5,y:type==='poster'||type==='pulse'?.5:.24,scale:type==='diagram'?.77:.92,start,end:start+(type==='flash'?.3:type==='pulse'?.65:2.1),nodes:structuredClone(nodes||[]),...props}
}
export function artSize(w,h,g){
 const u=Math.min(w/1000,h/640)*g.scale
 return [1000*u,(g.type==='tag'?148:g.type==='title'?230:540)*u]
}
export function renderGraphic(ctx,t,g,p){
 if(g.type==='camera'||t<g.start||t>=g.end)return
 const {width:w,height:h}=ctx.canvas
 const dt=t-g.start,len=g.end-g.start,k=dt/len,enter=ease(dt/.24),exit=ease((len-dt)/.2)
 const [width]=artSize(w,h,g)
 ctx.save()
 ctx.globalAlpha=g.opacity*exit
 ctx.translate(g.x*w,g.y*h);ctx.rotate(g.rotation*Math.PI/180);ctx.scale(width/1000,width/1000)
 ctx.textBaseline='middle';ctx.textAlign='center';ctx.lineCap='round';ctx.lineJoin='round'
 if(g.type==='print')paintBlack(ctx,g,k,enter)
 else if(g.type==='diagram'){
   for(const v of g.nodes){
     const phase=(k-v.delay)/Math.min(.3,.48/len,1-v.delay)
     if(phase<=0)continue
     const f=ease(phase),grow=v.motion==='draw'?f:1
     ctx.save();ctx.globalAlpha*=v.alpha*f
     const x=(v.x-.5)*1000,y=(v.y-.5)*540,W=v.w*1000,H=v.h*540
     ctx.translate(x-(v.motion==='left'?90*(1-f):0),y+(v.motion==='rise'?58:v.motion==='drop'?-55:0)*(1-f))
     if(v.motion==='spin')ctx.rotate(k*2.7+.9*(1-f))
     if(v.motion==='pop'){const z=.49+.51*f+Math.sin(clamp(phase,0,1)*Math.PI)*.14;ctx.scale(z,z)}
     ctx.strokeStyle=ctx.fillStyle=v.color;ctx.lineWidth=clamp(v.size===48?7:v.size,1,32)
     ctx.beginPath()
     if(v.type==='text'||v.type==='number'){
       ctx.font='850 '+v.size+'px '+(p.font||'onest');ctx.letterSpacing=-.038*v.size+'px'
       const value=v.type==='number'||v.motion==='count'?v.text.replace(/\d+/,s=>Math.round(Number(s)*ease(phase*.55))):v.text
       ctx.fillText(value,0,0,Math.abs(W)||800)
     }else if(v.type==='wave'){
       for(let i=0;i<32*grow;i++){
         const a=(.13+.84*Math.abs(Math.sin(i*3.93+dt*5))*Math.sin(i/32*Math.PI))*Math.abs(H)
         ctx.beginPath();ctx.roundRect(-W*.5+i*W/32,-a/2,Math.max(1,W/50),a,8);ctx.fill()
       }
     }else{
       const line=['arrow','line'].includes(v.type)
       if(line){
         ctx.moveTo(0,0);ctx.lineTo(W*grow,H*grow)
         if(v.type==='arrow'){ctx.translate(W*grow,H*grow);ctx.rotate(Math.atan2(H,W));ctx.moveTo(-26,-20);ctx.lineTo(0,0);ctx.lineTo(-26,20)}
       }else if(['ring','circle'].includes(v.type))ctx.arc(0,0,Math.abs(W)/2,-Math.PI/2,Math.PI*(2*grow-.5))
       else if(v.type==='diamond'){ctx.moveTo(0,-H/2);ctx.lineTo(W/2,0);ctx.lineTo(0,H/2);ctx.lineTo(-W/2,0);ctx.closePath()}
       else ctx.roundRect(-W/2,H/2,W,-H*grow,v.type==='bar'?13:44)
       if(line||v.type==='ring'||!v.fill)ctx.stroke();else ctx.fill()
     }
     ctx.restore()
   }
 }else if(g.type==='flash'||g.type==='pulse'){
   ctx.globalAlpha*=1-k;ctx.strokeStyle=milk;ctx.lineWidth=9
   if(g.type==='flash'){ctx.fillStyle='#ffead8';ctx.globalAlpha*=.55;ctx.fillRect(-5000,-5000,10000,10000)}
   else for(let j=0;j<3;j++){ctx.beginPath();ctx.arc(0,0,40+ease(k)*700+j*34,0,2*Math.PI);ctx.stroke()}
 }else{
   const tag=g.type==='tag',poster=g.type==='poster'
   ctx.globalAlpha*=enter
   if(poster){ctx.fillStyle=ink;ctx.fillRect(-5000,-5000,10000,10000)}
   ctx.translate(0,48*(1-enter))
   ctx.font='900 '+(tag?60:108)+'px '+(p.font||'unbounded')
   ctx.letterSpacing=tag?'-2px':'-5px'
   const tw=Math.min(860,ctx.measureText(g.text).width)
   if(tag){ctx.fillStyle='#111216e8';ctx.beginPath();ctx.roundRect(-tw/2-62,-58,tw+124,116,60);ctx.fill();ctx.fillStyle=g.accent;ctx.fillRect(-tw/2-30,-17,7,34)}
   else{ctx.fillStyle=g.accent;ctx.fillRect(-97,74,194*ease(dt/.36),7)}
   ctx.fillStyle=p.color||milk;ctx.fillText(g.text,0,0,860)
 }
 ctx.restore()
}
export const looks=[['Оригинал',{}],['Мёд',{warmth:33,contrast:10,fade:4}],['Север',{warmth:-29,contrast:12,saturation:-18}],['Плёнка',{contrast:18,warmth:17,fade:20,saturation:-24}],['Моно',{saturation:-100,contrast:19}],['Сцена',{tint:28,saturation:22,contrast:18}]]
export function filter(a={},b={}){
 const sum=k=>(a[k]||0)+(b[k]||0)
 if(!Object.keys(tones).some(sum))return 'none'
 return 'brightness('+Math.max(.05,1+sum('exposure')/100)+') contrast('+Math.max(0,1+sum('contrast')/100)+') saturate('+Math.max(0,1+sum('saturation')/100)+')'
}
export function wash(ctx,rect,a={},b={}){
 const sum=k=>(a[k]||0)+(b[k]||0)
 ctx.save()
 for(const [k,pos,neg] of [['warmth','#ff932f','#397aff'],['tint','#f547ac','#48df9f'],['fade','#a2a3ae','#a2a3ae']]){
   const v=sum(k)
   if(!v)continue
   ctx.globalCompositeOperation=k==='fade'?'source-over':'soft-light';ctx.globalAlpha*=Math.min(.88,Math.abs(v)/140)
   ctx.fillStyle=v>0?pos:neg;ctx.fillRect(...rect)
 }
 ctx.restore()
}
