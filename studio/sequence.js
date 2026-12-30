import {makePlan,verify,segments,aspects,typefaces,autoCut} from './plan.js'
export const id=()=>crypto.randomUUID().slice(0,12)
export const clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
export const end=c=>c.at+c.out-c.in
export const duration=p=>Math.max(0,...p.clips.map(end),...p.graphics.map(c=>c.end))
export const minSpan=.05
export const tones={exposure:0,contrast:0,saturation:0,warmth:0,tint:0,fade:0}
export const artTypes=['diagram','title','tag','poster','pulse','flash','photo','cover','print','camera']
export const motifs=['portrait','session','invite','dj','listen','standing','marker','orbit','heart','arrow','rabbit','eyes','wave','echo','focus','lyrics','counter','sweep','record']
export const movements=['push','pan','breathe','pull']
const check=(condition,text)=>{if(!condition)throw Error(text)}
const num=(n,a,b)=>{check(Number.isFinite(n)&&n>=a-.00001&&n<=b+.00001,'Значение вне диапазона '+a+'…'+b);return clamp(n,a,b)}
const str=(s,max=150)=>{check(typeof s==='string'&&s.length<=max,'Проверьте текст или идентификатор');return s}
const pick=(v,allowed)=>{check(allowed.includes(v),'Неизвестный параметр '+String(v).slice(0,32));return v}
const hex=s=>{check(/^#[a-f0-9]{6}$/i.test(s),'Нужен цвет в формате #FFFFFF');return s}
const uid=x=>{check(/^[a-zA-Z0-9_-]{1,60}$/.test(str(x,60)),'Неверный ID');return x}
const transform=o=>({x:num(o.x??.5,-1,2),y:num(o.y??.5,-1,2),scale:num(o.scale??1,.04,5),opacity:num(o.opacity??1,0,1),rotation:num(o.rotation??0,-360,360)})
export function grade(obj={}){
 return Object.fromEntries(Object.keys(tones).map(k=>[k,num(obj[k]??0,k==='fade'?0:-100,100)]))
}
export function clip(m,at=0,lane=m.kind==='audio'?-1:2){
 return {id:id(),media:m.id,at,in:0,out:m.kind==='image'?3:m.duration,lane,volume:1,fit:m.kind==='image'?'contain':'cover',caption:m.kind!=='image',...transform({}),grade:grade(),fadeIn:0,fadeOut:0}
}
export function empty(){
 const {cuts,inserts,cues,...base}=makePlan(1)
 return {...base,version:3,clips:[],graphics:[],scripts:{},grade:grade(),muted:[],hidden:[],width:1080,height:1920,frameRate:0}
}
export function renderRate(p,media){
 if(p.frameRate)return p.frameRate
 const visible=new Set(p.clips.filter(c=>c.lane>0&&!p.hidden.includes(c.lane)).map(c=>c.media))
 const rates=media.filter(m=>visible.has(m.id)&&m.kind==='video').map(m=>m.fps||24)
 return rates.length?clamp(Math.max(...rates),1,60):24
}
// WebM timestamps round to milliseconds. Seeking exactly to n / 60
// can land just before the frame. Sample inside both frame intervals.
export function exportSample(c,t,sourceRate,outputRate){
 const dt=.5/Math.max(sourceRate||outputRate,outputRate)
 return clamp(c.in+t-c.at+dt,c.in,c.out-.00001)
}
export function overlayClip(p,m,cursor,y){
 const length=duration(p),at=clamp(cursor,0,Math.max(0,length-Math.min(.35,m.duration)))
 const out=Math.min(m.duration,m.actual||m.duration,length-at)
 check(out>=minSpan,'Выберите место внутри монтажа')
 const top=Math.max(0,...p.clips.filter(c=>c.lane>0&&!p.hidden.includes(c.lane)&&c.at<at+out&&end(c)>at).map(c=>c.lane))
 let lane=top+1
 while(p.hidden.includes(lane))lane++
 check(lane<=8,'Освободите верхнюю видеодорожку для анимации')
 return {...clip(m,at,lane),out,fit:'contain',y,volume:0,caption:false}
}
export function fromLegacy(old,media,d){
 const v=verify(old,d),p=empty()
 for(const k of Object.keys(p))if(k in v)p[k]=v[k]
 p.scripts[media.id]=v.cues
 for(const c of segments(v.cuts)){
   p.clips.push({...clip(media),at:c.at,in:c.start,out:c.end,volume:c.volume})
   for(const g of v.inserts){
     const start=Math.max(g.start,c.start)-c.start+c.at,end=Math.min(g.end,c.end)-c.start+c.at
     if(end-start>=minSpan)p.graphics.push({...g,id:id(),start,end})
   }
 }
 return p
}
export function node(o){
 return {type:pick(o.type,['text','box','line','arrow','circle','ring','bar','number','diamond','wave']),
   x:num(o.x??.5,-1,2),y:num(o.y??.5,-1,2),w:num(o.w??.22,-2,2),h:num(o.h??.15,-2,2),
   color:hex(o.color||'#ffffff'),fill:o.fill!==false,text:str(o.text||'',100),size:num(o.size??48,1,400),
   delay:num(o.delay??0,0,.98),motion:pick(o.motion??'rise',['rise','pop','draw','left','spin','still','drop','count']),alpha:num(o.alpha??1,0,1)}
}
function strokes(paths=[]){
 check(Array.isArray(paths)&&paths.length<=10,'До 10 линий в рисунке')
 return paths.map(line=>{
   check(Array.isArray(line)&&line.length>=2&&line.length<=96,'В линии от 2 до 96 точек')
   return line.map(p=>{
     check(Array.isArray(p)&&p.length===2,'В точке нужны x и y')
     return [num(p[0],0,1),num(p[1],0,1)]
   })
 })
}
export function graphic(g){
 const type=pick(g.type,artTypes),start=num(g.start,0,86400)
 const nodes=g.nodes||[]
 check(Array.isArray(nodes)&&nodes.length<=64&&(type!=='diagram'||nodes.length>0),'В графике нужны элементы, от 1 до 64')
 const extra=type==='print'?{motif:pick(g.motif,motifs),detail:str(g.detail||'',80),paths:strokes(g.paths)}:
   type==='camera'?{motif:pick(g.motif,movements),strength:num(g.strength??.1,.01,.35)}:{}
 return {id:uid(g.id),type,...extra,text:str(g.text||''),start,end:num(g.end,start+minSpan,86400),...transform(g),nodes:nodes.map(node),accent:hex(g.accent||(type==='print'?'#f5f5f5':'#ffab89')),row:num(g.row??0,0,5)|0}
}
export function normalize(raw,media){
 const p=empty()
 check(raw.version===3&&Array.isArray(raw.clips)&&raw.clips.length<=200&&Array.isArray(raw.graphics)&&raw.graphics.length<=250,'Проверьте версию проекта или число слоёв')
 const ids=new Set(),trackId=k=>{uid(k);check(!ids.has(k),'Повторяющийся ID');ids.add(k);return k}
 const base=verify({...makePlan(1),...raw,cues:[],cuts:makePlan(1).cuts,inserts:[]},1)
 for(const k of Object.keys(p))if(k in base)p[k]=base[k]
 p.width=num(raw.width,2,32768);p.height=num(raw.height,2,32768)
 p.frameRate=pick(raw.frameRate??0,[0,24,25,30,50,60])
 p.grade=grade(raw.grade)
 const lane=n=>{check(Number.isInteger(n)&&n!==0&&Math.abs(n)<=8,'Дорожки от V1 до V8 и от A1 до A8');return n}
 for(const k of ['muted','hidden'])p[k]=[...new Set((raw[k]||[]).map(lane))]
 for(const m of media){
   uid(m.id)
   const lines=raw.scripts?.[m.id]||[]
   if(lines.length)p.scripts[m.id]=verify({...makePlan(m.duration),cues:lines},m.duration).cues
 }
 p.clips=raw.clips.map(c=>{
   const m=media.find(m=>m.id===c.media)
   check(m,'Клип ссылается на отсутствующий материал')
   check(!(m.kind==='image'&&c.lane<0)&&!(m.kind==='audio'&&c.lane>0),'Перенесите клип на подходящую дорожку')
   const a=num(c.in,0,m.duration),b=num(c.out,a+minSpan,m.duration+.021)
   return {id:trackId(c.id),media:m.id,lane:lane(c.lane),at:num(c.at,0,86400),in:a,out:Math.min(b,m.duration),
     volume:num(c.volume??1,0,2),caption:c.caption!==false,fit:pick(c.fit||'cover',['cover','contain']),
     ...transform(c),grade:grade(c.grade),fadeIn:num(c.fadeIn??0,0,60),fadeOut:num(c.fadeOut??0,0,60)}
 })
 p.graphics=raw.graphics.map(g=>graphic({...g,id:trackId(g.id)}))
 return p
}
export function lines(p){
 const result=[]
 for(const c of p.clips){
   if(!c.caption||p.hidden.includes(c.lane))continue
   const dt=c.at-c.in
   for(const [i,row] of (p.scripts[c.media]||[]).entries()){
     if(row.end<=c.in||row.start>=c.out||!row.text.trim())continue
     result.push({...row,start:Math.max(c.in,row.start)+dt,end:Math.min(c.out,row.end)+dt,starts:row.starts?.map(x=>x+dt),media:c.media,index:i,clip:c.id,lane:c.lane})
   }
 }
 result.sort((a,b)=>a.start-b.start||b.lane-a.lane)
 const out=[]
 for(const r of result){
   const prev=out.at(-1)
   if(prev&&prev.end>r.start+.0001){
     if(prev.lane>=r.lane)continue
     prev.end=r.start
     if(prev.end<=prev.start+.001)out.pop()
   }
   if(prev&&prev.text===r.text&&prev.media===r.media&&prev.index===r.index&&Math.abs(prev.end-r.start)<.0001)prev.end=r.end
   else out.push(r)
 }
 return out
}
export function cut(p,key,t){
 const c=p.clips.find(x=>x.id===key)
 check(c&&t-c.at>=minSpan&&end(c)-t>=minSpan,'Поставьте курсор внутри выбранного клипа')
 const right={...c,id:id(),at:t,in:c.in+t-c.at,fadeIn:0}
 c.out=right.in;c.fadeOut=0;p.clips.splice(p.clips.indexOf(c)+1,0,right)
 return right.id
}
export function trim(c,side,delta,m){
 const max=m.duration
 if(side==='left'){
   const shift=clamp(delta,-Math.min(c.at,c.in),c.out-c.in-minSpan)
   c.at+=shift;c.in+=shift
 }else c.out=clamp(c.out+delta,c.in+minSpan,max)
}
export function removePauses(p,key,m,threshold=.5){
 const c=p.clips.find(x=>x.id===key)
 check(c&&m,'Выберите фрагмент')
 const cuts=autoCut([{start:c.in,end:c.out}],m.gaps.filter(g=>g.end-g.start>=threshold))
 const parts=segments(cuts).map(s=>({...c,id:id(),at:s.at+c.at,in:s.start,out:s.end}))
 const change=end(c)-end(parts.at(-1))
 check(change>.01,'Таких пауз нет')
 for(const v of p.clips)if(v.lane===c.lane&&v.at>=end(c)-.001)v.at-=change
 p.clips.splice(p.clips.indexOf(c),1,...parts)
 return parts[0].id
}
export function detach(p,c){
 check(c?.lane>0&&c.volume>0,'Выберите видео со звуком')
 const audio={...c,id:id(),lane:-1}
 while(audio.lane>-8&&p.clips.some(x=>x.lane===audio.lane&&x.at<end(c)&&end(x)>c.at))audio.lane--
 p.clips.push(audio);c.volume=0;c.caption=false
 return audio.id
}
export function placeRecording(p,key,m,parts){
 const c=p.clips.find(x=>x.id===key)
 check(c&&m&&m.id!==c.media&&!m.silent&&parts.length,'Выберите другую запись со звуком')
 check(p.clips.length+parts.length<=200,'Для всех совпадений не хватит места в проекте')
 const overlap=x=>x.at<end(c)&&end(x)>c.at
 check(!p.clips.some(x=>x.media===m.id&&x.volume>0&&!p.muted.includes(x.lane)&&overlap(x)),'Эта запись уже звучит под клипом')
 const lane=[-1,-2,-3,-4,-5,-6,-7,-8].find(l=>!p.muted.includes(l)&&!p.hidden.includes(l)&&!p.clips.some(x=>x.lane===l&&overlap(x)))
 check(lane,'Освободите или включите звуковую дорожку')
 const clips=parts.map(part=>{
   // The analysis clock is rounded to the closest 16 kHz sample.
   const at=c.at+part.at,out=Math.min(part.out,m.duration,part.in+end(c)-at)
   check(part.at>=0&&part.in>=0&&out-part.in>=minSpan,'Проверьте границы совпадений')
   return {...clip(m,at,lane),in:part.in,out,caption:false,fadeIn:.004,fadeOut:.004}
 })
 p.clips.push(...clips)
 c.volume=0
 return clips[0].id
}
export function context(p,media,selection,cursor,history=[]){
 const {manual,assistant,edits,engine,imported,...plan}=p
 return {plan,speech:lines(p).map(({start,end,text})=>({start,end,text})),media:media.map(({id,name,duration,kind,silent,gaps})=>({id,name,duration,kind,silent,gaps})),selection,cursor,duration:duration(p),history:history.slice(-6).map(x=>({me:x.me,text:x.text.slice(0,1600)}))}
}
// Resolve audio against the current cut in the proposed edit, including
// any trims that precede it. Commit the whole batch only after validation.
export async function applyWithAudio(raw,media,actions,analyze){
 check(Array.isArray(actions)&&actions.length<=250,'Проверьте действия')
 let p=structuredClone(raw),start=0
 for(const [i,a] of actions.entries()){
   if(a.op!=='syncAudio')continue
   if(i>start)p=apply(p,media,actions.slice(start,i))
   const {id,media:other}=typeof a.args==='string'?JSON.parse(a.args):a.args
   const c=p.clips.find(x=>x.id===id),m=media.find(x=>x.id===other)
   check(c&&m&&m.id!==c.media&&!m.silent,'Выберите клип и отдельную запись')
   const parts=await analyze(c.media,m.id,c.in,c.out)
   placeRecording(p,id,m,parts)
   start=i+1
 }
 return apply(p,media,actions.slice(start))
}
export function apply(raw,media,actions,onlyArt=false){
 const p=structuredClone(raw)
 check(Array.isArray(actions)&&actions.length<=250,'Проверьте действия')
 for(const a of actions){
   const x=typeof a.args==='string'?JSON.parse(a.args):a.args
   const c=p.clips.find(c=>c.id===x.id),g=p.graphics.find(g=>g.id===x.id)
   const m=media.find(m=>m.id===(x.media||c?.media))
   if(onlyArt&&!['graphic','removeGraphic','changeGraphic'].includes(a.op))continue
   switch(a.op){
     case 'set': for(const k of ['style','force','captions','font','weight','size','color','y','aspect','scene','voice','enhance','grade','muted','hidden'])if(k in x)p[k]=x[k];break
     case 'clip':check(m,'Материал не найден');p.clips.push({...clip(m),...x,id:x.id||id()});break
     case 'change':check(c,'Клип не найден');Object.assign(c,x);break
     case 'split':cut(p,x.id,x.time);break
     case 'detach':detach(p,c);break
     case 'remove':check(c,'Клип не найден');p.clips.splice(p.clips.indexOf(c),1);break
     case 'silence':removePauses(p,x.id,m,x.threshold);break
     case 'script':check(m,'Материал не найден');p.scripts[m.id]=x.cues;break
     case 'graphic':p.graphics.push({...x,id:x.id||id()});break
     case 'changeGraphic':check(g,'Вставка не найдена');Object.assign(g,x);break
     case 'removeGraphic':check(g,'Вставка не найдена');p.graphics.splice(p.graphics.indexOf(g),1);break
     default:throw Error('Неизвестное действие '+a.op)
   }
 }
 if(onlyArt)for(const g of p.graphics){
   if(g.end>duration(raw))g.end=duration(raw)
   if(g.start>g.end-.05)throw Error('Вставка за пределами монтажа')
 }
 return normalize(p,media)
}
