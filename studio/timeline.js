import {recipeName} from './black.js'
import {btn,el,action,api,icon,notify} from './ui.js'
import {end,clamp,trim,id} from './sequence.js'
const label=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')+(s%1>.09?'.'+Math.round(s%1*10):'')
export function timeline({state,select,seek,pause,edit,remove,place,importMedia,change}){
 const host=btn('timeline'),view=btn('viewport'),gutter=86
 let px=80,h=Number(localStorage.rowH)||51,top=3,bottom=2,drag=null,ghost,snap=true,head
 function panel(size){
   const H=clamp(size,145,Math.max(201,innerHeight-365));$('main').style.setProperty('--timeline',H+'px')
   localStorage.panel=H
 }
 function $(s){return document.querySelector(s)}
 panel(+localStorage.panel||Math.min(innerHeight*.32,305))
 const grip=btn('resize')
 grip.onpointerdown=e=>{grip.setPointerCapture(e.pointerId);grip.onpointermove=v=>{if(grip.hasPointerCapture(v.pointerId))panel(innerHeight-v.clientY-14)}}
 grip.ondblclick=()=>panel(285)
 window.addEventListener('resize',()=>panel(+localStorage.panel))
 const zoom=k=>5*Math.pow(100,k/100)
 const setPx=(n,anchor=state().cursor)=>{
   const left=anchor*px-view.scrollLeft
   px=clamp(n,5,500)
   btn('zoom').value=50*Math.log10(px/5)
   render()
   view.scrollLeft=anchor*px-left
 }
 const fit=()=>{setPx((view.clientWidth-gutter-30)/Math.max(1,state().total)*.93,0);view.scrollLeft=0}
 btn('fit').onclick=fit;btn('more').onclick=()=>setPx(px*1.3);btn('minus').onclick=()=>setPx(px/1.3)
 btn('zoom').oninput=e=>setPx(zoom(e.target.value))
 for(const [key,d] of [['shorter',-8],['taller',8]])btn(key).onclick=()=>{h=clamp(h+d,24,112);localStorage.rowH=h;render()}
 btn('snap').onclick=()=>{snap=!snap;btn('snap').classList.toggle('on',snap)}
 btn('addLane').onclick=()=>{if(top>=8&&bottom>=8)return notify('Доступно восемь дорожек каждого типа');top=Math.min(top+1,8);bottom=Math.min(bottom+1,8);render();view.scrollTop=0}
 view.addEventListener('wheel',e=>{
   if(e.metaKey||e.ctrlKey||e.altKey){e.preventDefault();setPx(px*Math.exp(-e.deltaY*.013),time(e))}
   else if(e.shiftKey&&e.deltaY){e.preventDefault();view.scrollLeft+=e.deltaY}
 },{passive:false})
 const time=e=>Math.max(0,(e.clientX-host.getBoundingClientRect().left-gutter)/px)
 const laneAt=e=>Number(document.elementFromPoint(e.clientX,e.clientY)?.closest('.lane')?.dataset.lane)
 function tag(n){
   const box=el('div','laneTag'),{p}=state()
   const key=n>0?'hidden':'muted'
   box.append(el('b','',n===0?'FX':(n>0?'V':'A')+Math.abs(n)))
   if(n!==0){
     const toggle=k=>edit(v=>v[k]=v[k].includes(n)?v[k].filter(x=>x!==n):[...v[k],n],k==='hidden'?'picture':'sound')
     if(n>0)box.append(action(p.hidden.includes(n)?'eye-off':'eye','Видимость слоя',()=>toggle('hidden')))
     box.append(action(p.muted.includes(n)?'volume-x':'volume-2','Звук дорожки',()=>toggle('muted')))
   }
   return box
 }
 function pointer(){
   if(!head)return
   const {cursor,playing}=state(),x=cursor*px+gutter
   head.style.left=x+'px'
   if(playing&&(x-view.scrollLeft>view.clientWidth-4||x-view.scrollLeft<gutter))view.scrollLeft=x-gutter-25
 }
 function clipBox(c,row,g){
   const s=state(),m=g?null:s.media(c.media),a=g?c.start:c.at,b=g?c.end:end(c)
   const node=el('div','block '+(g?'fx':c.lane<0?'audio':m.kind)+(s.selection===c.id?' selected':''))
   node.dataset.key=c.id;node.style.left=gutter+a*px+'px';node.style.width=Math.max(4,(b-a)*px)+'px'
   node.title=(g?c.text||recipeName(c)||'Графика':m.name)+' · '+a.toFixed(2)+' — '+b.toFixed(2)+' с'
   if(m?.poster&&c.lane>0){
     const strip=el('div','filmstrip');strip.style.backgroundImage='url("'+m.poster+'")';node.append(strip)
   }
   if(m?.peaks?.length){
     const wave=el('canvas'),x=wave.getContext('2d')
     const w=wave.width=Math.max(5,Math.min(4096,Math.round((b-a)*px))),H=wave.height=52
     x.fillStyle=c.volume?'#ffffffaf':'#ffffff41'
     for(let i=0;i<w;i+=3){
       const v=m.peaks[Math.floor((c.in+(b-a)*i/w)/m.duration*m.peaks.length)]||0
       const amp=Math.max(1,v*H*.46)
       x.fillRect(i,H/2-amp,2,amp*2)
     }
     node.append(wave)
   }
   node.append(el('b','',g?c.text||recipeName(c)||'Графика':m.name))
   for(const side of ['left','right']){
     const edge=el('span','handle '+side);edge.dataset.edge=side;node.append(edge)
   }
   node.onpointerdown=e=>{
     e.stopPropagation();if(e.button!==0)return
     pause();const side=e.target.dataset.edge
     const bounds=node.getBoundingClientRect()
     drag={key:c.id,g,side,c,origin:e.clientX,sy:e.clientY,a,b,left:view.scrollLeft,lane:c.lane,copy:e.altKey,target:row}
     ghost=node.cloneNode(true);ghost.classList.add('ghost');ghost.style.display='none'
     view.setPointerCapture(e.pointerId)
     if(!side)select(c.id,false)
   }
   row.append(node)
 }
 function render(){
   const {p,total,selection,rows}=state();if(!p)return
   const left=view.scrollLeft,scroll=view.scrollTop
   host.replaceChildren()
   host.style.setProperty('--row',h+'px');host.style.width=Math.max(view.clientWidth,gutter+total*px+Math.max(90,px*1.5))+'px'
   const ruler=el('div','ruler')
   ruler.append(el('div','laneTag','ВРЕМЯ'))
   const step=[.2,.5,1,2,5,10,20,30,60,120,300,600].find(n=>px*n>58)||600
   ruler.style.setProperty('--tick',step*px/5+'px')
   for(let i=0;i*step*px<parseFloat(host.style.width)&&i<7000;i++){
     const tick=el('span','',label(step*i));tick.style.left=(gutter+step*i*px)+'px';ruler.append(tick)
   }
   host.append(ruler)
   top=Math.max(top,...p.clips.map(c=>c.lane));bottom=Math.max(bottom,...p.clips.map(c=>-c.lane))
   function track(n,cls=''){
     const row=el('div','lane '+cls)
     row.dataset.lane=n;row.append(tag(n))
     if(p.hidden.includes(n))row.classList.add('off')
     host.append(row);return row
   }
   if(rows.length){
     const line=track(0,'textLane');line.firstChild.textContent='CC'
     for(const r of rows){
       const b=el('div','captionBar',r.text);b.style.left=gutter+px*r.start+'px';b.style.width=Math.max(1,(r.end-r.start)*px-1)+'px'
       b.onpointerdown=e=>{e.stopPropagation();pause();select(r.clip);seek(r.start+Math.min(.14,(r.end-r.start)/2),false,true);change('script')};line.append(b)
     }
   }
   const ends=[]
   for(const g of p.graphics.toSorted((a,b)=>a.start-b.start)){
     let i=ends.findIndex(x=>x.t<=g.start)
     if(i<0){i=ends.length;ends.push({row:track(0,'fxLane')})}
     ends[i].t=g.end;clipBox(g,ends[i].row,true)
   }
   for(let n=top;n>=-bottom;n--){
     if(!n)continue
     const row=track(n,n<0?'snd':'vid')
     for(const c of p.clips.filter(c=>c.lane===n).sort((a,b)=>Number(a.id===selection)-Number(b.id===selection)))clipBox(c,row,false)
   }
   head=el('div');head.id='pointer';host.append(head);pointer()
   view.scrollLeft=left;view.scrollTop=scroll
 }
 host.onpointerdown=e=>{
   if(e.button!==0||e.target.closest('button,.laneTag'))return
   pause();drag={scrub:true};view.setPointerCapture(e.pointerId);seek(time(e),true)
 }
 view.onpointermove=e=>{
   if(!drag||!view.hasPointerCapture(e.pointerId))return
   if(drag.scrub)return seek(time(e),true)
   const d=drag
   if(!d.moved&&Math.hypot(e.clientX-d.origin,e.clientY-d.sy)<3)return
   d.moved=true
   const s=state(),m=d.g?null:s.media(d.c.media),rect=view.getBoundingClientRect()
   if(e.clientX>rect.right-14)view.scrollLeft+=14
   if(e.clientX<rect.left+gutter)view.scrollLeft-=14
   if(!d.side&&!d.g){
     if(e.clientY>rect.bottom-12)view.scrollTop+=9
     if(e.clientY<rect.top+28)view.scrollTop-=9
     const n=laneAt(e)
     if(n&&(n>0)===(d.c.lane>0))d.lane=n
   }
   let delta=(e.clientX-d.origin+view.scrollLeft-d.left)/px
   if(snap&&!e.shiftKey){
     const anchors=[0,s.cursor,...s.p.clips.filter(c=>c.id!==d.key).flatMap(c=>[c.at,end(c)]),...s.p.graphics.filter(c=>c.id!==d.key).flatMap(g=>[g.start,g.end])]
     let closest=6/px,offset=0
     for(const v of d.side==='left'?[d.a]:d.side==='right'?[d.b]:[d.a,d.b])for(const x of anchors){
       const diff=x-(v+delta)
       if(Math.abs(diff)<closest){offset=diff;closest=Math.abs(diff)}
     }
     delta+=offset
   }
   const next={...d.c}
   if(d.g){
     if(d.side==='left')next.start=clamp(d.a+delta,0,d.b-.05)
     else if(d.side==='right')next.end=Math.max(d.a+.05,d.b+delta)
     else{next.start=Math.max(0,d.a+delta);next.end=next.start+d.b-d.a}
   }else if(d.side)trim(next,d.side,delta,m)
   else{next.at=Math.max(0,d.a+delta);next.lane=d.lane}
   const at=d.g?next.start:next.at,until=d.g?next.end:end(next)
   const target=d.g?d.target:host.querySelector('[data-lane="'+d.lane+'"]')
   target?.append(ghost);ghost.style.display='block';ghost.style.left=gutter+at*px+'px';ghost.style.width=(until-at)*px+'px'
   ghost.querySelector('b').textContent=at.toFixed(2)+' с · '+(until-at).toFixed(2)+' с'
   d.next=next
 }
 view.onpointerup=e=>{
   const d=drag;drag=null;ghost?.remove()
   if(!d)return
   if(d.scrub)return seek(time(e))
   if(d.next){
     const key=d.copy&&!d.side?id():d.key
     if(edit(p=>{
       const list=d.g?p.graphics:p.clips
       if(key!==d.key)list.push({...d.next,id:key})
       else Object.assign(list.find(c=>c.id===d.key),d.next)
     },d.g?'picture':d.c.lane<0?'sound':'cut')){
       select(key);seek(d.g?d.next.start+.15:d.side==='right'?end(d.next)-.04:d.next.at)
     }
   }else{select(d.key);seek(clamp(time(e),d.a,d.b-.001))}
 }
 view.onpointercancel=()=>{drag=null;ghost?.remove();render()}
 view.ondragover=e=>{e.preventDefault();e.stopPropagation();view.classList.add('over')}
 view.ondragleave=e=>{if(!view.contains(e.relatedTarget))view.classList.remove('over')}
 view.ondrop=async e=>{
   e.preventDefault();e.stopPropagation();view.classList.remove('over')
   const key=e.dataTransfer.getData('application/x-drama'),lane=laneAt(e)||2
   let at=time(e)
   const added=key?[state().media(key)]:await importMedia([...e.dataTransfer.files].map(f=>api.path(f)))
   for(const m of added.filter(Boolean)){
     const anchors=state().p.clips.filter(c=>c.lane===lane).flatMap(c=>[c.at,end(c)])
     if(snap)at=anchors.find(x=>Math.abs(at-x)*px<9)??at
     place(m,at,lane);at+=m.kind==='image'?3:m.duration
   }
 }
 function reveal(c){
   const x=(c.at??c.start)*px
   if(x<view.scrollLeft||x>view.scrollLeft+view.clientWidth-gutter-10)view.scrollLeft=x-50
   const node=[...host.querySelectorAll('.block')].find(x=>x.dataset.key===c.id)
   if(node){
     const a=node.getBoundingClientRect(),b=view.getBoundingClientRect()
     if(a.bottom>b.bottom)view.scrollTop+=a.bottom-b.bottom+7
     if(a.top<b.top+22)view.scrollTop-=b.top-a.top+22
   }
 }
 return {pointer,render,reveal,reset(){top=3;bottom=2;fit();view.scrollTop=0}}
}
