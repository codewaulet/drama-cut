import {$,all,btn,api,icon,el,action,choices,tab,notify,message,question,info,signedIn,preferences} from './ui.js'
import {paint,locate,readyType,styles,fonts,srt} from '../assets/captions.js'
import {makePlan as makeOld,scenes,typefaces,aspects,toSize,eligible,fromSrt} from './plan.js'
import {id,clamp,empty,clip,normalize,duration,end,lines,cut,trim,detach,placeRecording,removePauses,apply,applyWithAudio,context,grade,graphic,renderRate,exportSample,overlayClip} from './sequence.js'
import {craft,templates,artSize,renderGraphic,filter,wash,looks} from './motion.js'
import {loadBlack,cameraFrame,cameraTile,recipeName,collection} from './black.js'
import {timeline} from './timeline.js'
import './connections.js'
import './menus.js'
const canvas=btn('paint'),ctx=canvas.getContext('2d',{alpha:false})
const timestamp=t=>Math.floor(t/60).toString().padStart(2,'0')+':'+(t%60).toFixed(2).padStart(5,'0')
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
let source,plan,world,busy=false,cancel=false,prev=[],future=[],projects=[],selection,cursor=0,playing=false,muted=false,clock=0,group,revision=0
let saveTimer,dirty=false,saving=Promise.resolve(),rows=[],index=0,loadedWorld='',pending=null,stageDrag,modeTab='clipTab'
const shelfArt=JSON.parse(localStorage.art||'[]'),localLooks=JSON.parse(localStorage.looks||'[]')
const media=key=>source?.media.find(m=>m.id===key)
const selected=()=>plan?.clips.find(c=>c.id===selection)
const chosen=()=>plan?.graphics.find(g=>g.id===selection)
const total=()=>duration(plan)
const fps=()=>renderRate(plan,source.media)
const dimensions=()=>toSize(plan.width,plan.height,plan.aspect)
const active=(c,t)=>t>=c.at-.000001&&t<end(c)-.000001
const mediaClock=(c,t)=>clamp(c.in+t-c.at,c.in,Math.max(c.in,c.out-.00001))
const visible=t=>plan.clips.filter(c=>active(c,t)&&c.lane>0&&!plan.hidden.includes(c.lane)).sort((a,b)=>a.lane-b.lane)
function status(text='',cancelable=false){
 busy=!!text;btn('busy').hidden=!busy;btn('operation').textContent=text;btn('cancel').hidden=!cancelable
 btn('progress').removeAttribute('value')
 if(busy){pause();btn('notice').hidePopover()}
}
function thumbnail(max=340){
 const c=el('canvas'),s=Math.min(1,max/Math.max(canvas.width,canvas.height))
 c.width=canvas.width*s;c.height=canvas.height*s;c.getContext('2d').drawImage(canvas,0,0,c.width,c.height)
 return c.toDataURL('image/jpeg',.84)
}
function schedule(){
 dirty=true;revision++
 btn('sync').classList.add('pending');btn('sync').title='Сохраняю…'
 clearTimeout(saveTimer);saveTimer=setTimeout(()=>persist().catch(message),350)
}
function persist(){
 clearTimeout(saveTimer)
 if(!plan||!dirty)return saving
 const item=source,rev=revision
 const data={name:btn('projectName').value.trim()||item.name,history:item.history,plan,media:item.media.map(m=>m.id),cover:thumbnail()}
 saving=saving.catch(()=>{}).then(async()=>{
   const saved=await api.persist({...data,id:item.id})
   Object.assign(item,saved)
   if(rev===revision){
     dirty=false;btn('sync').classList.remove('pending');btn('sync').title='Сохранено'
   }
 })
 return saving
}
// Style and cue selection transitions are view state only. Movie frames
// always use the timeline timestamp, including the phrase-to-phrase fade.
let transition=null,transitionFrame=0
function transitionFrom(old,time,oldRows){
 if(!info.settings.motion||busy||!old||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 cancelAnimationFrame(transitionFrame)
 transition={old,time,rows:oldRows,start:null}
 function refresh(){
   if(!transition||!plan||busy){transition=null;return}
   if(playing)return
   draw(cursor)
   if(transition)transitionFrame=requestAnimationFrame(refresh)
 }
 transitionFrame=requestAnimationFrame(refresh)
}
function captions(t){
 const previous=transition
 if(previous&&!busy){
   previous.start??=performance.now()
   const f=clamp((performance.now()-previous.start)/175,0,1)
   const a=f*f*(3-2*f)
   if(f<1){
     ctx.save();ctx.globalAlpha=1-a
     if(previous.old.captions)paint(ctx,playing?t:previous.time,previous.rows,previous.old)
     ctx.restore()
     ctx.save();ctx.globalAlpha=a
     if(plan.captions)paint(ctx,t,rows,plan)
     ctx.restore()
     return
   }
   transition=null
 }
 if(plan.captions)paint(ctx,t,rows,plan)
}
let quitting=false
window.onbeforeunload=e=>{
 if(!dirty||quitting)return
 e.returnValue=false
 persist().then(()=>{quitting=true;window.close()}).catch(message)
}
btn('projectName').oninput=schedule
btn('projectName').onchange=()=>{if(!btn('projectName').value.trim())btn('projectName').value=source.name;schedule()}
function shelf(){
 const list=btn('projects'),q=btn('filter').value.toLocaleLowerCase().trim()
 list.replaceChildren();btn('numProjects').textContent=projects.length||''
 for(const p of projects.filter(p=>p.name.toLocaleLowerCase().includes(q))){
   const card=el('article','project'),open=()=>openMedia(null,p.id)
   const cover=action('',p.name,open,'thumbnail')
   if(p.cover){
     const pic=new Image();pic.src=p.cover;cover.replaceChildren(pic,pic.cloneNode())
   }
   cover.append(el('span','',timestamp(p.duration).slice(0,-3)))
   const bar=el('div','row')
   const manage=async cmd=>{
     if(cmd==='forget'&&!await question('Удалить проект «'+p.name+'»? Исходный файл останется на диске.','Удалить'))return
     projects=await api.manage(cmd,p.id);shelf()
   }
   bar.append(action('',p.name,open),action('copy','Создать копию',()=>manage('duplicate')),action('trash','Удалить проект',()=>manage('forget')))
   card.append(cover,bar,el('small','',p.missing?'Укажите исходник при открытии':(p.audio?'Аудио':'Видео')+' · '+new Date(p.updated).toLocaleString('ru-RU',{dateStyle:'medium',timeStyle:'short'})))
   list.append(card)
 }
 if(!list.children.length){
   const box=el('div','empty');box.innerHTML=icon('layers');box.append(q?'Нет совпадений':'Здесь появятся ваши монтажи');list.append(box)
 }
}
btn('filter').oninput=shelf

const players=new Map()
let dragTarget=null
function positionHUD(){
 btn('pos').textContent=timestamp(cursor);tl.pointer()
 if(!btn('director').hidden)scope()
 bounds()
}
function decoded(){
 if(busy||!plan||playing)return
 // A drag issues one seek at a time. Present each decoded frame before
 // submitting the most recent pointer position to all active decoders.
 if(dragTarget!==null){
   if(visible(cursor).some(c=>player(c).seeking))return
   const frame=dragTarget
   dragTarget=null
   draw(frame)
   if(Math.abs(cursor-frame)>.0001)seek(cursor,true)
 }else draw(cursor)
}
function closeMedia(){
 transition=null;dragTarget=null;pause()
 for(const v of players.values()){v.removeAttribute('src');v.load()}
 players.clear();source=plan=null;rows=[];cursor=0
}
async function home(){
 if(busy)return
 await persist();closeMedia()
 document.body.classList.remove('loaded','wide','chatwide');$('main').hidden=true;btn('start').hidden=false
 btn('filter').value='';projects=await api.projects();shelf()
}
btn('home').onclick=home
function edit(fn,scope='picture',key=null,quick=false,force=false){
 try{
   const next=structuredClone(plan);fn(next)
   const result=normalize(next,source.media)
   if(!force&&equal(result,plan))return false
   if(scope==='assistant')result.assistant++
   else if(scope){result.manual++;if(!result.edits.includes(scope))result.edits.push(scope)}
   if(!group||group!==key){prev.push({plan,selection});if(prev.length>75)prev.shift()}
   const restyle=!quick&&['style','font','weight','force','captions','color'].some(k=>result[k]!==plan[k])
   if(restyle)transitionFrom(plan,cursor,rows)
   group=key;future=[];plan=result;rows=lines(plan);cursor=Math.min(cursor,total());schedule()
   if(quick){controls();sync();tl.render()}
   else if(restyle&&scope==='picture'){controls();inspector();draw(cursor)}
   else update()
   return true
 }catch(e){message(e);return false}
}
function restore(from,to){
 if(!from.length||busy)return
 pause();group=null;to.push({plan,selection});({plan,selection}=from.pop());rows=lines(plan);schedule();update()
}
btn('undo').onclick=()=>restore(prev,future)
btn('redo').onclick=()=>restore(future,prev)
function controls(){
 btn('undo').disabled=!prev.length;btn('redo').disabled=!future.length
 btn('restorePiece').disabled=btn('split').disabled=!selected()
 btn('removePiece').disabled=btn('duplicate').disabled=!selected()&&!chosen()
 btn('export').disabled=!total()
 btn('dur').textContent=timestamp(total())
}
function waitFor(v,event,activate,ms=20000){
 return new Promise((ok,no)=>{
   const clear=()=>{clearTimeout(timer);v.removeEventListener('error',fail);v.removeEventListener(event,done)}
   const done=()=>{clear();ok()},fail=()=>{clear();no(Error('Не удалось декодировать медиа'))}
   const timer=setTimeout(fail,ms)
   v.addEventListener(event,done);v.addEventListener('error',fail)
   if(activate)activate()
 })
}
function player(c){
 const m=media(c.media)
 if(m.kind==='image')return m.element
 if(players.has(c.id)&&players.get(c.id).src!==m.src){players.get(c.id).pause();players.delete(c.id)}
 if(!players.has(c.id)){
   const v=[...players.values()].includes(m.element)?m.element.cloneNode(true):m.element
   v.preload='auto';v.playsInline=true
   v.onseeked=v.onloadeddata=decoded
   players.set(c.id,v)
 }
 return players.get(c.id)
}
async function prepare(m){
 if(m.kind==='image'){
   const v=m.element=new Image();v.src=m.src;await v.decode();m.w=v.naturalWidth;m.h=v.naturalHeight
 }else{
   const v=m.element=el(m.kind==='video'?'video':'audio')
   const load=src=>waitFor(v,'loadeddata',()=>{v.src=src;v.preload='auto';v.load()})
   try{await load(m.src)}catch{m.src=await api.proxy(m.id);await load(m.src)}
   if(isFinite(v.duration)&&v.duration>=.05&&m.kind==='video')m.actual=Math.min(v.duration,m.duration)
   m.w=v.videoWidth;m.h=v.videoHeight
 }
 if(m.w){
   const c=el('canvas'),s=Math.min(1,270/Math.max(m.w,m.h))
   c.width=m.w*s;c.height=m.h*s
   const x=c.getContext('2d')
   if(m.kind==='video'&&m.duration>.6)await waitFor(m.element,'seeked',()=>m.element.currentTime=Math.min(.8,m.duration*.24)).catch(()=>{})
   x.drawImage(m.element,0,0,c.width,c.height);m.poster=c.toDataURL('image/jpeg',.78)
 }else if(!world){world=await (await import('../film/world.js')).create()}
 return m
}
function stageSize(exporting=false){
 const [w,h]=dimensions(),s=exporting?1:Math.min(1,1010/Math.max(w,h))
 btn('screen').style.setProperty('--ratio',w/h)
 if(canvas.width!==Math.round(w*s)||canvas.height!==Math.round(h*s)){
   canvas.width=Math.round(w*s);canvas.height=Math.round(h*s);loadedWorld=''
 }
}
function geometry(c){
 const w=canvas.width,h=canvas.height,m=media(c.media)
 const ratio=(c.fit==='contain'?Math.min:Math.max)(w/m.w,h/m.h)*c.scale
 return [m.w*ratio,m.h*ratio]
}
function draw(time){
 if(!plan)return
 const w=canvas.width,h=canvas.height
 const t=Math.max(0,Math.min(time,total()-.0001))
 const visuals=visible(t),audio=plan.clips.find(c=>active(c,t)&&media(c.media).kind==='audio'&&!plan.hidden.includes(c.lane))
 // A seeking <video> temporarily exposes only its metadata. Keep the last
 // complete composition on screen instead of clearing it to the background.
 if(!busy&&visuals.some(c=>{const v=player(c);return v.seeking||v.readyState<2})){
   positionHUD();return
 }
 ctx.fillStyle='#101014';ctx.fillRect(0,0,w,h)
 ctx.save();cameraFrame(ctx,t,plan.graphics)
 const useWorld=audio&&world&&plan.world!==false&&source.media[0]?.kind==='audio'
 if(useWorld){
   const known=media(audio.media).known==='film',key=[plan.scene,w,h,known].join()
   if(loadedWorld!==key){world.set(plan.scene,w,h,known);loadedWorld=key}
   world.frame(mediaClock(audio,t)%38.32,ctx)
 }
 for(const c of visuals){
   const m=media(c.media),v=player(c)
   if(!m.w||v.readyState<2)continue
   const [W,H]=geometry(c),rect=[-W/2,-H/2,W,H]
   ctx.save();ctx.translate(w*c.x,h*c.y);ctx.rotate(c.rotation*Math.PI/180)
   ctx.globalAlpha=c.opacity*Math.min(1,c.fadeIn?(t-c.at)/c.fadeIn:1,c.fadeOut?(end(c)-t)/c.fadeOut:1)
   ctx.filter=filter(plan.grade,c.grade);ctx.drawImage(v,...rect);ctx.filter='none'
   wash(ctx,rect,plan.grade,c.grade);ctx.restore()
 }
 ctx.restore()
 for(const g of plan.graphics)renderGraphic(ctx,t,g,plan)
 if(!(useWorld&&plan.scene===1&&mediaClock(audio,t)>37.13&&rows[locate(rows,t)]?.text==='DRAMA RECORD.'))captions(t)
 if(!busy){
   btn('aura').getContext('2d').drawImage(canvas,0,0,60,48)
   positionHUD()
 }
}
// Audio output can take hundreds of milliseconds to start. Driving that player
// with performance.now() seeks it back into buffering before it gets going.
let master=null
const followers=new WeakMap()
function follow(v,drift,now){
 // Correct small differences between decoders gradually. Only a secondary
 // player with a persistent large offset may need a discontinuous correction.
 let state=followers.get(v)
 if(!state){state={since:now,rate:1};followers.set(v,state)}
 const error=Math.abs(drift)
 if(error<.4||v.seeking)state.since=now
 if(now-state.since>700){
   v.currentTime=Math.max(0,v.currentTime+drift)
   state.since=now
 }
 const rate=error<.035||v.seeking?1:drift>0?1.06:.94
 if(state.rate!==rate){v.playbackRate=rate;state.rate=rate}
}
function contiguous(a,b){
 return a.lane===b.lane&&a.media===b.media&&Math.abs(end(a)-b.at)<.000001&&Math.abs(a.out-b.in)<.000001
}
function handoff(from,to){
 // A plain split changes the clip id, not the underlying playback stream.
 for(const c of plan.clips){
   if(!active(c,from)||active(c,to))continue
   const v=players.get(c.id)
   if(!v||v.paused)continue
   const next=plan.clips.find(n=>active(n,to)&&contiguous(c,n))
   if(!next)continue
   const spare=players.get(next.id)
   if(spare)players.set(c.id,spare)
   else players.delete(c.id)
   players.set(next.id,v)
 }
}
function sync(force=false){
 if(!plan||busy)return
 const t=Math.min(cursor,Math.max(0,total()-.0001))
 const live=new Set(),tracks=[]
 let next=null
 for(const c of plan.clips){
   const m=media(c.media)
   if(m.kind==='image')continue
   if(!active(c,t)){
     if(c.at>t&&c.at-t<.6&&(!next||c.at<next.at))next=c
     continue
   }
   const v=player(c)
   live.add(v)
   const audible=!m.silent&&!plan.muted.includes(c.lane)&&c.volume*plan.voice>0
   tracks.push({c,v,priority:(audible?2:0)+(c.lane<0?1:0)})
   v.muted=muted||!audible
   v.volume=clamp(plan.voice*c.volume*Math.min(1,c.fadeIn?(t-c.at)/c.fadeIn:1,c.fadeOut?(end(c)-t)/c.fadeOut:1),0,1)
 }
 for(const v of players.values())if(!live.has(v)&&!v.paused)v.pause()
 if(next&&!tracks.some(({c})=>contiguous(c,next))){
   const v=player(next)
   if(!v.seeking&&Math.abs(v.currentTime-next.in)>.0001)v.currentTime=next.in
 }
 // Keep the same clock through overlapping clips. Hand off only at a cut.
 master=playing?(tracks.find(x=>x.v===master?.v)||tracks.reduce((best,x)=>!best||x.priority>best.priority?x:best,null)):null
 const now=performance.now()
 for(const {c,v} of tracks){
   const at=mediaClock(c,t),delta=at-v.currentTime
   if(force||v.paused||v===master?.v){
     followers.delete(v)
     if(v.playbackRate!==1)v.playbackRate=1
     if((force&&Math.abs(delta)>.0001)||(v.paused&&(v.ended||Math.abs(delta)>.035)))v.currentTime=at
   }else if(!v.seeking)follow(v,delta,now)
   if(playing&&v.paused&&!v.ended)v.play().catch(e=>{
     if(e.name!=='AbortError'&&playing&&master?.v===v){pause();message(e)}
   })
 }
 draw(t)
}
function seek(t,scrub=false,blend=false){
 if(scrub||!blend&&Math.abs(cursor-t)>.04)transition=null
 if(blend&&Math.abs(cursor-t)>.04)transitionFrom(plan,cursor,rows)
 cursor=clamp(t,0,total());clock=performance.now();master=null
 if(scrub&&dragTarget!==null&&visible(cursor).some(c=>player(c).seeking)){
   positionHUD();highlight();return
 }
 dragTarget=null
 sync(true)
 if(scrub&&visible(cursor).some(c=>player(c).seeking))dragTarget=cursor
 highlight()
}
function pause(){
 dragTarget=null;playing=false;master=null;btn('play').innerHTML=icon('play')
 for(const v of players.values())v.pause()
}
function toggle(){
 if(playing){pause();bounds();return}
 if(!total())return
 if(cursor>=total()-.02)seek(0)
 clock=performance.now();playing=true;btn('play').innerHTML=icon('pause');sync()
}
let lastFrame=0
function animate(now){
 if(playing&&plan&&!busy&&now-lastFrame>=1000/60-.75){
   lastFrame=now
   const stamp=performance.now(),delta=Math.max(0,stamp-clock)/1000
   clock=stamp
   const length=total(),from=cursor
   if(master){
     const {c,v}=master
     const at=v.ended?end(c):c.at+v.currentTime-c.in
     if(!v.seeking)cursor=clamp(at,cursor,end(c))
   }else cursor+=delta // timeline gaps, stills and graphics
   if(cursor>=length-.000001){cursor=length;pause();draw(cursor);bounds()}
   else{handoff(from,cursor);sync()}
   highlight()
 }
 requestAnimationFrame(animate)
}
btn('play').onclick=toggle
btn('mute').onclick=()=>{muted=!muted;btn('mute').innerHTML=icon(muted?'volume-x':'volume-2');sync()}
function jump(row,fallback){
 pause()
 seek(row?row.start+Math.min(.12,(row.end-row.start)*.45):fallback,false,true)
}
btn('back').onclick=()=>jump(rows.findLast(c=>c.start<cursor-.16),0)
btn('next').onclick=()=>jump(rows.find(c=>c.start>cursor+.02),total())
btn('big').onclick=()=>btn('big').innerHTML=icon(document.body.classList.toggle('wide')?'shrink':'expand')
async function transcribe(m,mode='auto',initial=false){
 if(!m||m.silent)return
 const {cues,engine}=await api.speech(m.id,mode)
 if(!cues.length)return notify('Речь не найдена')
 const set=p=>{p.scripts[m.id]=cues.map(c=>({...c,end:Math.min(c.end,m.duration)})).filter(c=>c.end>c.start);p.engine=engine}
 if(initial)set(plan);else edit(set,null)
}
async function openMedia(files,project){
 if(busy)return
 status('Читаю материалы…')
 let opened=false
 try{
   await persist()
   const next=await api.load(files,project)
   if(!next)return
   closeMedia();source=next;opened=true
   for(const m of source.media)await prepare(m)
   const first=source.media[0]
   plan=source.plan||empty()
   if(!source.plan||source.legacy){
     if(first.w){plan.width=first.w;plan.height=first.h}
     if(first.kind==='audio')plan.y=.816
   }
   if(!source.plan){
     plan.clips=[clip(first)];if(first.actual)plan.clips[0].out=first.actual
     if(info.settings.autoSpeech&&!first.silent){
       status('Расставляю субтитры…')
       await transcribe(first,'auto',true).catch(message)
     }
   }
   plan=normalize(plan,source.media);rows=lines(plan)
   cursor=0;prev=[];future=[];group=null;selection=plan.clips[0]?.id;index=0
   document.body.classList.add('loaded');btn('start').hidden=true;$('main').hidden=false
   btn('projectName').value=source.name;btn('prompt').value='';btn('engine').value=info.settings.model
   tab('leftTabs','mediaTab');director(false);right('clipTab');conversation();pool()
   status();tl.reset();update();seek(0)
   schedule()
   if(source.legacy)notify('Проект v2 открыт в копии. Оригинал сохранён.')
 }catch(e){status();if(opened){dirty=false;closeMedia();await home()}message(e)}
 finally{status()}
}
btn('browse').onclick=btn('open').onclick=()=>openMedia()
async function importMedia(files){
 if(busy)return []
 status('Импортирую материалы…')
 const added=[]
 try{
   for(const m of await api.importFiles(files)){
     await prepare(m);source.media.push(m);added.push(m)
   }
   pool();clipFields();schedule();tab('leftTabs','mediaTab');return added
 }finally{status()}
}
btn('addMedia').onclick=()=>importMedia()
function pool(){
 const list=btn('pool');list.replaceChildren()
 btn('totalFiles').textContent='Файлы · '+source.media.length
 for(const m of source.media){
   const box=el('article','asset');box.draggable=true;box.dataset.media=m.id;box.title=m.name+' · перетащите на шкалу'
   const cover=el('div','poster')
   if(m.poster){const img=new Image();img.src=m.poster;img.draggable=false;cover.append(img)}
   else{
     const bars=el('div','bars')
     m.peaks.filter((_,i)=>!(i%17)).forEach(a=>{const b=el('i');b.style.height=Math.max(3,86*a)+'%';bars.append(b)})
     cover.append(bars)
   }
   cover.append(el('span','',m.kind==='image'?'Фото':timestamp(m.duration).slice(0,-3)))
   const add=()=>place(m,total(),m.kind==='audio'?-1:2)
   cover.append(action('plus','Добавить в конец',add))
   box.append(cover,el('div','filename',m.name))
   box.ondblclick=add
   box.oncontextmenu=async e=>{
     e.preventDefault()
     if(source.media[0]===m)return notify('Первый файл задаёт формат проекта')
     if(plan.clips.some(c=>c.media===m.id))return notify('Сначала уберите фрагменты этого файла со шкалы')
     if(await question('Убрать «'+m.name+'» из проекта? Файл останется на диске.','Убрать')){
       source.media.splice(source.media.indexOf(m),1)
       prev=prev.filter(x=>!x.plan.clips.some(c=>c.media===m.id))
       future=[];pool();schedule();controls();clipFields()
     }
   }
   box.ondragstart=e=>{e.dataTransfer.effectAllowed='copy';e.dataTransfer.setData('application/x-drama',m.id)}
   list.append(box)
 }
}
function place(m,at,lane){
 if(m.kind==='audio'&&lane>0)lane=-1
 if(m.kind==='image'&&lane<0)lane=3
 const c=clip(m,Math.max(0,at),lane)
 if(m.kind==='image'&&plan.clips.length)c.scale=.68
 if(edit(p=>p.clips.push(c),lane<0?'sound':'picture')){select(c.id);seek(c.at);tl.reveal(c)}
}
window.ondragover=e=>{e.preventDefault();if(!busy&&!$('dialog[open]')&&e.dataTransfer.types.includes('Files')&&!plan)btn('drop').hidden=false}
window.ondragleave=e=>{if(!e.relatedTarget)btn('drop').hidden=true}
window.ondrop=e=>{
 e.preventDefault();btn('drop').hidden=true
 const files=[...e.dataTransfer.files].map(f=>api.path(f))
 if(files.length&&!$('dialog[open]'))plan?importMedia(files):openMedia(files)
}


function right(page){
 if(page==='script')return tab('leftTabs','script')
 if(page!=='director')modeTab=page
 tab('rightTabs',page);btn('director').hidden=page!=='director'
 btn('rightTabs').hidden=btn('toggleDirector').hidden=page==='director'
 document.body.classList.toggle('chatwide',page==='director'&&localStorage.wideChat==='1')
}
for(const b of all('#rightTabs button'))b.onclick=()=>right(b.dataset.page)
const tl=timeline({state:()=>({p:plan,total:plan?total():0,selection,cursor,media,rows,playing}),select,seek,pause,edit,remove,place,importMedia,change:right})
function select(key,refresh=true){
 selection=key
 if(!refresh)return
 if(btn('director').hidden)right(chosen()?'graphics':modeTab==='grade'?'grade':'clipTab')
 inspector();controls();tl.render();bounds()
}
function update(){
 if(!plan)return
 for(const [key,v] of players)if(!plan.clips.some(c=>c.id===key)){
   v.pause();v.onseeked=v.onloadeddata=null;players.delete(key)
 }
 if(!selected()&&!chosen())selection=plan.clips[0]?.id
 cursor=clamp(cursor,0,total());controls();stageSize();textRows();inspector();tl.render();seek(cursor)
}
function split(){
 pause()
 let c=selected()
 if(!c||!active(c,cursor))c=visible(cursor).at(-1)||plan.clips.find(c=>active(c,cursor))
 let key
 if(edit(p=>{key=cut(p,c?.id,cursor)},'cut'))select(key)
}
function remove(){
 const c=selected(),g=chosen()
 if(!c&&!g)return
 pause()
 edit(p=>{const list=g?p.graphics:p.clips;list.splice(list.findIndex(x=>x.id===selection),1)},g?'picture':c.lane<0?'sound':'cut')
}
btn('split').onclick=split;btn('removePiece').onclick=remove
btn('duplicate').onclick=()=>{
 const g=chosen(),c=selected(),key=id()
 if(edit(p=>{if(g)p.graphics.push({...g,id:key,start:g.end,end:g.end*2-g.start})
 else p.clips.push({...c,id:key,at:end(c)})},g?'picture':c.lane<0?'sound':'cut')){
   select(key);seek(g?g.end+.12:end(c));tl.reveal(chosen()||selected())
 }
}
btn('restorePiece').onclick=()=>withClip(c=>{c.in=0;c.out=media(c.media).kind==='image'?3:media(c.media).duration},'cut')
btn('deSilence').onclick=()=>{
 let key
 if(edit(p=>key=removePauses(p,selection,media(selected()?.media),+btn('minPause').value),'cut')){select(key);seek(selected().at)}
}
function bounds(){
 const c=selected(),g=chosen(),box=btn('bounds'),t=cursor
 const show=g&&g.type!=='camera'&&t>=g.start&&t<g.end||c?.lane>0&&active(c,t)&&!plan.hidden.includes(c.lane)&&(c.lane!==2||c.scale!==1||media(c.media).kind==='image')
 box.hidden=!show||playing||busy
 if(box.hidden)return
 const o=g||c,[W,H]=g?artSize(canvas.width,canvas.height,g):geometry(c)
 Object.assign(box.style,{left:o.x*100+'%',top:o.y*100+'%',width:W/canvas.width*100+'%',height:H/canvas.height*100+'%',transform:'translate(-50%,-50%) rotate('+o.rotation+'deg)'})
}
const screen=btn('screen')
const relative=e=>{const r=screen.getBoundingClientRect();return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]}
screen.onpointerdown=e=>{
 if(!plan||e.button!==0)return
 pause()
 const [x,y]=relative(e)
 const hit=o=>{
   const [w,h]=o.nodes?artSize(canvas.width,canvas.height,o):geometry(o)
   return Math.abs(x-o.x)<w/canvas.width*.51&&Math.abs(y-o.y)<h/canvas.height*.55
 }
 const g=plan.graphics.findLast(g=>g.type!=='camera'&&cursor>=g.start&&cursor<g.end&&hit(g))
 const o=e.target.matches('#bounds i')?chosen()||selected():g||visible(cursor).findLast(hit)
 if(!o)return
 select(o.id);stageDrag={x,y,o,art:!!o.nodes,scale:e.target.matches('#bounds i')};screen.setPointerCapture(e.pointerId)
}
screen.onpointermove=e=>{
 const d=stageDrag;if(!d||!screen.hasPointerCapture(e.pointerId))return
 const [x,y]=relative(e)
 if(!d.moved&&Math.hypot(x-d.x,y-d.y)<.005)return
 d.moved=true
 const snap=q=>Math.abs(q-.5)<.013&&!e.altKey?.5:clamp(q,-.5,1.5)
 edit(p=>{
   const o=(d.art?p.graphics:p.clips).find(c=>c.id===d.o.id)
   if(d.scale)o.scale=clamp(d.o.scale*Math.hypot(x-o.x,y-o.y)/Math.max(.001,Math.hypot(d.x-o.x,d.y-o.y)),.04,5)
   else{o.x=snap(d.o.x+x-d.x);o.y=snap(d.o.y+y-d.y)}
 },'picture',d,true)
}
screen.onlostpointercapture=()=>{stageDrag=null;group=null;inspector()}
function highlight(){
 const i=locate(rows,cursor)
 if(i>=0&&i!==index)focusRow(i,true)
}
function focusRow(i,scroll=false){
 index=i;const r=rows[i]
 $('.cue.selected')?.classList.remove('selected')
 const row=btn('cues').children[i];row?.classList.add('selected')
 if(scroll&&!btn('script').hidden)row?.scrollIntoView({block:'nearest',behavior:info.settings.motion?'smooth':'instant'})
 btn('times').hidden=!r
 if(r){
   btn('from').value=r.start.toFixed(3);btn('to').value=r.end.toFixed(3)
 }
}
function textRows(){
 const list=btn('cues');list.replaceChildren()
 for(const [i,r] of rows.entries()){
   const box=el('div','cue'),input=el('textarea')
   const go=()=>{
     pause()
     if(selection!==r.clip){selection=r.clip;tl.render();inspector()}
     seek(r.start+Math.min(.15,(r.end-r.start)/2),false,true);focusRow(i)
   }
   input.value=r.text;input.rows=1;input.maxLength=500;input.onfocus=go
   input.oninput=()=>edit(p=>{const v=p.scripts[r.media][r.index];v.text=input.value.replace(/\n/g,' ');delete v.starts},'picture',input,true)
   input.onblur=()=>{group=null;if(!input.value.trim())textRows()}
   box.append(action('',timestamp(r.start).slice(0,7),go),input);list.append(box)
 }
 if(!rows.length)list.append(el('p','muted','Выберите клип на шкале и нажмите ↻ для распознавания или + для новой фразы.'))
 focusRow(Math.max(0,locate(rows,cursor)))
}
btn('del').onclick=()=>{const r=rows[index];if(r)edit(p=>p.scripts[r.media].splice(r.index,1))}
btn('from').onchange=btn('to').onchange=()=>{
 const r=rows[index],c=plan.clips.find(c=>c.id===r.clip)
 const a=+btn('from').value,b=+btn('to').value
 if(a<c.at-.001||b>end(c)+.001||!edit(p=>Object.assign(p.scripts[r.media][r.index],{start:mediaClock(c,a),end:Math.min(c.out,c.in+b-c.at),starts:undefined})))focusRow(index)
}
btn('add').onclick=()=>{
 const c=selected()
 if(!c||!active(c,cursor))return notify('Выберите клип под курсором')
 const start=mediaClock(c,cursor)
 if(edit(p=>{
   const cues=p.scripts[c.media]??=[],i=cues.findIndex(x=>x.end>start),r=cues[i]
   const split=r&&r.start<=start,b=split?r.end:Math.min(c.out,r?.start??c.out,start+1.5)
   if(b-start<.05||split&&start-r.start<.05)throw Error('Сдвиньте курсор внутри фразы')
   let text='Текст'
   if(split){const words=r.text.split(' ');text=words.splice(Math.ceil(words.length/2)).join(' ')||text;r.text=words.join(' ');r.end=start;delete r.starts}
   cues.splice(i===-1?cues.length:split?i+1:i,0,{start,end:b,text})
 })){seek(cursor+.012);const t=btn('cues').children[index]?.querySelector('textarea');t?.focus();t?.select()}
}
btn('recognize').onclick=async()=>{
 const m=media(selected()?.media)
 if(!m||m.silent)return notify('Выберите клип со звуком')
 status('Распознаю '+m.name)
 try{await transcribe(m,btn('engine').value)}finally{status();update()}
}
function slider(title,min,max,step,value,fn,units=''){
 const label=el('label','slider'),r=el('input'),out=el('output')
 Object.assign(r,{type:'range',min,max,step,value});out.textContent=(+r.value)+units
 r.oninput=()=>{out.textContent=r.value+units;fn(+r.value,r)}
 r.onchange=()=>{group=null;inspector()};label.append(title,r,out);return label
}
function withClip(fn,scope='picture',k=null){
 if(!selected())return
 return edit(p=>fn(p.clips.find(c=>c.id===selection)),scope,k,!!k)
}
function withArt(fn,k=null){return edit(p=>fn(p.graphics.find(c=>c.id===selection)),'picture',k,!!k)}
function transformFields(o,change){
 const box=el('div','formCard')
 const row=el('div','row heading')
 row.append(el('b','','Положение'),action('rotate-ccw','Сбросить',()=>change(x=>Object.assign(x,{x:.5,y:.5,scale:1,rotation:0,opacity:1}))))
 box.append(row)
 for(const [k,name,min,max,f] of [['scale','Масштаб',4,300,100],['x','X',-50,150,100],['y','Y',-50,150,100],['rotation','Угол',-180,180,1],['opacity','Видимость',0,100,100]]){
   box.append(slider(name,min,max,1,Math.round(o[k]*f),(v,r)=>change(x=>x[k]=v/f,r),f===1?'°':'%'))
 }
 return box
}
async function analyzeAudio(fn){
 const before=plan
 status('Сопоставляю запись со звуком клипа…')
 let result
 try{result=await fn()}
 finally{status()}
 if(plan!==before)throw Error('Монтаж изменился. Повторите синхронизацию.')
 return result
}
async function alignAudio(c,m){
 if(busy||!m)return
 const parts=await analyzeAudio(()=>api.alignAudio(c.media,m.id,c.in,c.out))
 let key
 if(edit(p=>key=placeRecording(p,c.id,m,parts),'sound')){
   select(key);seek(selected().at);tl.reveal(selected())
   notify('Звук синхронизирован · Фрагментов на A'+Math.abs(selected().lane)+' — '+parts.length+'. Исходный звук выключен.')
 }
}
function clipFields(){
 const box=btn('inspected'),c=selected();box.replaceChildren()
 btn('deSilence').disabled=!c||media(c.media).silent
 if(!c)return box.append(el('p','muted','Выберите фрагмент на таймлайне'))
 const m=media(c.media)
 const title=el('div','cliptitle')
 title.append(el('b','',m.name),el('small','',timestamp(c.out-c.in)+' · '+(c.lane>0?'V':'A')+Math.abs(c.lane)))
 box.append(title)
 const row=el('div','row rangeFields')
 for(const field of ['in','out']){
   const label=el('div'),input=el('input')
   Object.assign(input,{type:'number',step:.01,min:0,value:+c[field].toFixed(3)})
   input.onchange=()=>{if(!withClip(v=>v[field]=+input.value,'cut'))clipFields()}
   label.append(el('small','',field==='in'?'Вход, с':'Выход, с'),input);row.append(label)
 }
 box.append(row)
 if(!m.silent){
   const audio=el('div','formCard')
   audio.append(slider('Громкость',0,100,1,Math.round(c.volume*100),(v,k)=>withClip(o=>o.volume=v/100,'sound',k),'%'))
   if(c.lane>0)audio.append(action('link-2-off','Отделить звук',()=>{
     let key
     if(edit(p=>key=detach(p,p.clips.find(x=>x.id===selection)),'sound')){select(key);tl.reveal(selected())}
   },'frost withLabel'))
   audio.append(action(c.caption?'captions':'captions-off',c.caption?'Скрыть реплики':'Включить реплики',()=>withClip(v=>v.caption=!v.caption),'withLabel'))
   box.append(audio)
   const recordings=source.media.filter(x=>x.id!==m.id&&!x.silent)
   if(recordings.length){
     const group=el('div','formCard'),input=el('select')
     input.id='syncRecording';input.title='Внешняя запись'
     input.setAttribute('aria-label',input.title)
     choices(input,recordings.map(x=>[x.id,x.name]),(recordings.find(x=>x.audio)||recordings[0]).id)
     const syncButton=action('audio-waveform','Синхронизировать звук',()=>alignAudio(c,media(input.value)).catch(message),'frost withLabel')
     group.append(el('b','','Внешняя запись'),input,syncButton)
     box.append(group)
   }
 }
 if(c.lane>0){
   const fit=el('div','seg row')
   for(const [k,label] of [['contain','Вписать'],['cover','Заполнить']])fit.append(action('',label,()=>withClip(v=>{v.fit=k;v.scale=1;v.x=v.y=.5} ),k===c.fit?'active':''))
   box.append(fit,transformFields(c,(fn,key)=>withClip(fn,'picture',key)))
 }
 for(const [k,title] of [['fadeIn','Появление'],['fadeOut','Затухание']])box.append(slider(title,0,Math.min(5,c.out-c.in),.05,c[k],(v,r)=>withClip(o=>o[k]=v,c.lane<0?'sound':'cut',r),'с'))
}
function inspector(){
 if(!plan)return
 btn('aspect').value=plan.aspect;btn('sceneLine').hidden=source.media[0]?.kind!=='audio'
 btn('caps').classList.toggle('on',plan.force);btn('enhance').checked=plan.enhance
 btn('showText').innerHTML=icon(plan.captions?'eye':'eye-off')
 for(const k of ['font','weight','color','scene'])btn(k).value=plan[k]
 btn('font').style.fontFamily=plan.font||'onest'
 for(const k of ['size','y','voice']){
   const r=btn(k);r.value=Math.round(100*(k==='y'?1-plan.y:plan[k]));r.nextElementSibling.textContent=r.value+'%'
 }
 all('#styles button').forEach((b,i)=>b.classList.toggle('on',i===plan.style))
 clipFields();gradeFields();artFields();scope()
}
choices(btn('aspect'),Object.entries(aspects),'original')
choices(btn('font'),typefaces.map(f=>[f,f?f.split('-').map(x=>x[0].toUpperCase()+x.slice(1)).join(' '):'Шрифт стиля']),'')
all('#font option').forEach(b=>b.style.fontFamily=b.value||'onest')
for(const [i,name] of styles.entries()){
 const b=action('',[1,2,4,6,8].includes(i)?name.toUpperCase():name,()=>edit(p=>{p.style=i;p.captions=true}))
 b.style.fontFamily=fonts[i];btn('styles').append(b);btn('scene').add(new Option(scenes[i],i))
}
for(const k of ['font','weight','scene','color','aspect','enhance']){
 const r=btn(k)
 r.onchange=()=>edit(p=>p[k]=k==='enhance'?r.checked:['weight','scene'].includes(k)?+r.value:r.value,k==='enhance'?'sound':'picture')
}
btn('showText').onclick=()=>edit(p=>p.captions=!p.captions)
btn('caps').onclick=()=>edit(p=>p.force=!p.force)
for(const k of ['voice','size','y']){
 const r=btn(k)
 r.oninput=()=>{r.nextElementSibling.textContent=r.value+'%';edit(p=>p[k]=(k==='y'?100-r.value:+r.value)/100,k==='voice'?'sound':'picture',r,true)}
 r.onchange=()=>group=null
}

function artFields(){
 const box=btn('selectedArt'),g=chosen();box.replaceChildren()
 if(!g)return
 const row=el('div','row heading')
 row.append(el('b','',g.type==='diagram'?'Схема · '+g.nodes.length:recipeName(g)||'Вставка'),action('save','В мои пресеты',()=>saveArt(g)),action('trash','Удалить',remove))
 box.append(row)
 const inputs=el('div','stack')
 const name=el('input');name.value=g.text;name.maxLength=140;name.placeholder='Текст'
 name.oninput=()=>withArt(v=>v.text=name.value,name);name.onblur=()=>group=null
 inputs.append(name)
 if(g.type==='print'){
   const detail=el('input');detail.value=g.detail;detail.placeholder='Вторая строка';detail.maxLength=80
   detail.oninput=()=>withArt(v=>v.detail=detail.value,detail);detail.onblur=()=>group=null
   const color=el('input');color.type='color';color.value=g.accent
   color.onchange=()=>withArt(v=>v.accent=color.value)
   const row=el('div','row artDetail');row.append(detail,color);inputs.append(row)
 }
 for(const [i,n] of g.nodes.entries()){
   if(n.type!=='text'&&n.type!=='number')continue
   const field=el('input');field.value=n.text;field.maxLength=100
   field.oninput=()=>withArt(v=>v.nodes[i].text=field.value,field);field.onblur=()=>group=null;inputs.append(field)
 }
 box.append(inputs,slider('Длина',.1,Math.max(8,g.end-g.start),.05,g.end-g.start,(x,k)=>withArt(v=>v.end=v.start+x,k),'с'))
 if(g.nodes.length){
   const palette=el('div','row swatches')
   for(const color of [...new Set(g.nodes.map(n=>n.color))].slice(0,7)){
     const pick=el('input');pick.type='color';pick.value=color
     pick.onchange=()=>withArt(v=>v.nodes.forEach(n=>{if(n.color===color)n.color=pick.value}))
     palette.append(pick)
   }
   box.append(palette)
 }
 if(g.type==='camera')box.append(slider('Сила движения',1,35,1,Math.round(g.strength*100),(x,k)=>withArt(v=>v.strength=x/100,k),'%'))
 else box.append(transformFields(g,withArt))
}
function saveArt(g){
 shelfArt.unshift(structuredClone(g));shelfArt.length=Math.min(36,shelfArt.length)
 localStorage.art=JSON.stringify(shelfArt);effects();notify('Сохранено в «Мои вставки»')
}
function addArt(g){
 pause()
 const key=id(),a=Math.min(cursor,Math.max(0,total()-.35))
 if(g.type==='print'&&!shelfArt.includes(g)){
   const [w,h]=dimensions()
   if(w>h)g={...g,scale:Math.min(g.scale,.43),y:.22}
   else if(w===h)g={...g,scale:Math.min(g.scale,.62)}
 }
 if(edit(p=>p.graphics.push({...g,id:key,start:a,end:Math.min(Math.max(a+.1,total()),a+g.end-g.start)}))){
   select(key);seek(a+.25);tl.reveal(chosen());btn('graphics').scrollTop=0
 }
}
const motionPacks=await api.motionPacks()
for(const [i,pack] of motionPacks.entries()){
 btn('artGroup').add(new Option(pack.name,'pack-'+i),1+i)
}
async function addAnimation(item){
 if(!plan||busy)return
 pause()
 const at=cursor
 let m=source.media.find(x=>x.src===item.src)
 if(!m){
   status('Открываю анимацию…')
   try{
     const [added]=await api.importFiles([item.file])
     m=await prepare(added)
     source.media.push(m);pool();schedule()
   }finally{status()}
 }
 const [w,h]=dimensions()
 const c=overlayClip(plan,m,at,item.y)
 // Retain top placement on square and landscape canvases without cropping.
 const fraction=Math.min(1,w*m.h/(h*m.w))
 c.scale=Math.min(1,2*Math.min(c.y,1-c.y)/fraction)
 if(c.scale<.04){c.y=.5;c.scale=1}
 if(edit(p=>p.clips.push(c),'picture')){
   select(c.id);seek(at+Math.min(.85,c.out/2));tl.reveal(c)
 }
}
function motionTile(item,group){
 const b=action('',item.title,()=>addAnimation(item).catch(message),'tile')
 b.dataset.group=group
 const v=el('video')
 v.muted=true;v.loop=true;v.playsInline=true
 if(item.poster)v.poster=item.poster
 else{
   v.preload='metadata';v.src=item.src
   v.onloadedmetadata=()=>{if(v.paused)v.currentTime=Math.min(.85,v.duration/2)}
 }
 b.prepend(v)
 b.onmouseenter=()=>{
   if(!info.settings.motion)return
   if(!v.src)v.src=item.src
   v.play().catch(()=>{})
 }
 b.onmouseleave=()=>{
   v.pause()
   if(item.poster){v.removeAttribute('src');v.load()}
   else if(v.readyState>=1)v.currentTime=Math.min(.85,v.duration/2)
 }
 return b
}
function filterEffects(){
 const key=btn('artGroup').value
 for(const tile of all('#effects .tile'))tile.hidden=!!key&&tile.dataset.group!==key
}
btn('artGroup').onchange=filterEffects
function thumbnailArt(c,g,k){
 const x=c.getContext('2d')
 x.clearRect(0,0,c.width,c.height)
 if(g.type==='camera')cameraTile(x,g,k)
 else renderGraphic(x,g.start+k*(g.end-g.start),{...g,x:.5,y:.5,scale:.9},plan||empty())
}
function effects(){
 for(const [node,items,saved] of [[btn('effects'),templates.map(t=>graphic({...craft(t),id:id()})),false],[btn('libraryArt'),shelfArt,true]]){
   node.replaceChildren()
   if(saved&&items.length)node.append(el('h2','','Мои вставки'))
   items.forEach((g,i)=>{
     const b=action('',saved?g.text||recipeName(g):templates[i][0],()=>addArt(g),'tile')
     const c=el('canvas');c.width=320;c.height=178
     b.prepend(c)
     b.dataset.group=collection(g)
     const paintTile=k=>thumbnailArt(c,g,k)
     const still=b.dataset.group==='marker'?.82:.56
     paintTile(still)
     let raf
     b.onmouseenter=()=>{
       if(!info.settings.motion)return
       const start=performance.now()
       const draw=t=>{paintTile(((t-start)%1850)/1850);raf=requestAnimationFrame(draw)}
       raf=requestAnimationFrame(draw)
     }
     b.onmouseleave=()=>{cancelAnimationFrame(raf);paintTile(still)}
     if(saved){
       const del=el('i');del.innerHTML=icon('x');del.title='Убрать из моих вставок'
       del.onclick=e=>{e.stopPropagation();shelfArt.splice(i,1);localStorage.art=JSON.stringify(shelfArt);effects()}
       b.append(del)
     }
     node.append(b)
   })
 }
 for(const [i,pack] of motionPacks.entries()){
   for(const item of pack.clips)btn('effects').append(motionTile(item,'pack-'+i))
 }
 filterEffects()
}
function gradeFields(){
 const c=selected(),choice=btn('gradeTarget')
 choice.options[1].disabled=!c||c.lane<0
 if(choice.options[1].disabled)choice.value='all'
 const target=p=>choice.value==='all'?p:p.clips.find(o=>o.id===selection)
 const values=target(plan).grade
 const box=btn('tune');box.replaceChildren()
 for(const [k,name] of Object.entries({exposure:'Экспозиция',contrast:'Контраст',saturation:'Насыщенность',warmth:'Тепло',tint:'Оттенок',fade:'Дымка'})){
   box.append(slider(name,k==='fade'?0:-100,100,1,values[k],(v,r)=>edit(p=>target(p).grade[k]=v,'picture',r,true)))
 }
 const grid=btn('looks');grid.replaceChildren()
 const poster=media(c?.media)?.poster||source.media.find(m=>m.poster)?.poster||'../assets/hero.webp'
 const set=v=>edit(p=>target(p).grade=grade(v))
 btn('resetColor').onclick=()=>set({})
 for(const [name,v] of [...looks,...localLooks]){
   const b=action('',name,()=>set(v),'tile'+(equal(grade(v),values)?' on':''))
   const img=new Image();img.src=poster;img.style.filter=filter(v);b.prepend(img)
   if(v.warmth||v.tint){const glass=el('i','tint');glass.style.background=v.tint?'#ff3dcc55':v.warmth>0?'#ff8e3488':'#347aff66';b.append(glass)}
   grid.append(b)
 }
 btn('saveLook').onclick=()=>{
   localLooks.unshift(['Мой цвет '+(localLooks.length+1),values]);localStorage.looks=JSON.stringify(localLooks.slice(0,30));gradeFields()
 }
}
btn('gradeTarget').onchange=gradeFields
function director(open){
 right(open?'director':modeTab)
 if(open){btn('prompt').focus();conversation()}
}
btn('toggleDirector').onclick=()=>director(true);btn('closeChat').onclick=()=>director(false)
btn('expandChat').onclick=()=>localStorage.wideChat=document.body.classList.toggle('chatwide')?'1':'0'
btn('makeArt').onclick=()=>{director(true);btn('task').value='motion';scope()}
let vision=false
btn('vision').onclick=()=>{vision=!vision;scope()}
function scope(){
 const m=media(selected()?.media),name=chosen()?.text||m?.name
 btn('scope').textContent=timestamp(cursor)+'  ·  '+(name||'Весь монтаж')
 const can=btn('task').value!=='image'&&btn('provider').value==='codex'
 btn('vision').hidden=!can;btn('vision').classList.toggle('on',vision)
 btn('prompt').placeholder=({director:'Как раскрыть смысл ролика?',motion:'Что объяснить в кадре?',image:'Опишите изображение…',edit:'Что изменить в монтаже?'})[btn('task').value]
}
btn('provider').addEventListener('change',scope)
btn('task').onchange=()=>{if(btn('task').value==='image'){btn('provider').value='codex';btn('provider').dispatchEvent(new Event('change'))}scope()}
function conversation(){
 if(!source)return
 const list=btn('conversation');list.replaceChildren()
 if(!source.history.length&&!pending){
   const intro=el('article','intro')
   const glyph=el('span');glyph.innerHTML=icon('sparkles')
   intro.append(glyph,el('h2','','Что смонтируем?'),el('p','','Можно нарезать речь, нарисовать схему или создать кадр.'))
   list.append(intro)
 }
 for(const v of source.history.slice(-18)){
   const box=el('div','bubble '+(v.me?'me':'reply'))
   if(!v.me)box.append(el('b','by',v.provider||'Монтаж'))
   box.append(el('div','',v.text))
   if(v.media&&media(v.media)?.poster){const im=new Image();im.src=media(v.media).poster;box.append(im)}
   for(const key of v.graphics||[]){
     const g=plan.graphics.find(g=>g.id===key)
     if(g){
       const name=g.text||recipeName(g)||'Вставка'
       const card=action('',name,()=>{select(key);pause();seek(g.start+(g.end-g.start)*.78,false,true);tl.reveal(g);director(false);right('graphics')},'cueCard')
       const c=el('canvas');c.width=184;c.height=104;thumbnailArt(c,g,.83)
       const item=el('span');item.append(el('strong','',name),el('small','',timestamp(g.start)+' — '+timestamp(g.end)))
       card.replaceChildren(c,item);box.append(card)
     }
   }
   list.append(box)
 }
 if(pending?.source===source)list.append(el('div','bubble me',pending.request))
 btn('working').hidden=!pending
 btn('ask').disabled=!!pending
 btn('quick').hidden=!!source.history.length||!!pending
 const last=list.lastElementChild
 if(!pending&&last?.classList.contains('reply'))last.scrollIntoView({block:'start',behavior:'instant'})
 else list.scrollTop=list.scrollHeight
}
for(const [i,b] of all('#quick button').entries())b.onclick=()=>{
 btn('prompt').value=i===1?'Раскрой смысл речи на всей длине ролика. Подбери движения камеры и разные короткие визуальные пояснения.':i===2?'Всю длину ролика сверху маркер рисует разные линии и символы в такт речи, с короткими подписями.':b.textContent
 btn('task').value=i===1?'director':i===2?'motion':'edit';scope();btn('prompt').focus()
}
btn('prompt').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();btn('ask').click()}}
btn('stopChat').onclick=()=>{if(pending){pending.cancel=true;api.cancelRequest();btn('workText').textContent='Останавливаю…'}}
function contextNow(){
 return context(plan,source.media,selection,cursor,source.history)
}
async function applyActions(actions,art=false){
 let result
 if(!art&&Array.isArray(actions)&&actions.some(a=>a.op==='syncAudio')){
   result=await analyzeAudio(()=>applyWithAudio(plan,source.media,actions,api.alignAudio))
 }else result=apply(plan,source.media,actions,art)
 return edit(p=>Object.assign(p,result),'assistant')
}
btn('ask').onclick=async()=>{
 if(pending||busy)return
 const request=btn('prompt').value.trim()
 const autoImage=btn('task').value==='edit'&&/(сгенерир|создай|нарисуй).{0,27}(картинк|фото|изображени|иллюстрац)/iu.test(request)
 const task=autoImage?'image':btn('task').value,provider=task==='image'?'codex':btn('provider').value
 if(!request)return btn('prompt').focus()
 if(provider==='giga'?!info.gigaChat:!signedIn)return preferences('connectTab')
 const attach=vision&&provider==='codex'&&task!=='image'
 if((info.settings.extraConsent||attach)&&!await question((attach?'Вместе с текстом будет отправлен текущий кадр. ':'')+'Передать запрос в '+(provider==='giga'?'GigaChat':'Codex')+'?','Отправить'))return
 const onlyArt=task==='motion'
 const job=pending={request,source,rev:revision,at:cursor}
 btn('workText').textContent=task==='image'?'Создаю изображение…':onlyArt?'Рисую графику…':'Собираю монтаж…'
 btn('prompt').value='';conversation();const before=total()
 try{
   const result=task==='image'?await api.generate(request):await api.suggest({request,provider,task,onlyArt,context:contextNow(),fonts:typefaces,styles,frame:attach?thumbnail(880):null})
   if(job.cancel||source!==job.source||!result)return
   while(busy&&source===job.source&&!job.cancel)await new Promise(r=>setTimeout(r,180))
   if(job.cancel||source!==job.source)return
   if(revision!==job.rev&&!await question('Вы изменили монтаж во время запроса. Применить ответ к текущей версии?','Применить'))return
   let text='',art=[],file
   if(task==='image'){
     const m=await prepare(result);source.media.push(m);pool();tab('leftTabs','mediaTab')
     const at=Math.min(job.at,Math.max(0,total()-.5)),c=clip(m,at,Math.min(8,Math.max(3,...plan.clips.map(c=>c.lane+1))))
     c.out=Math.max(.5,Math.min(2.6,total()-at));c.fadeIn=.16;c.fadeOut=.14;c.scale=.84
     edit(p=>p.clips.push(c),'assistant');select(c.id);seek(c.at+.28);tl.reveal(c)
     text='Добавлено в медиа и на V'+c.lane+' · '+timestamp(at);file=m.id
   }else{
     const prior=plan
     const changed=await applyActions(result.actions,onlyArt)
     art=plan.graphics.filter(g=>!prior.graphics.some(x=>equal(x,g))).map(g=>g.id)
     text=changed?String(result.summary||'Готово').slice(0,440):(!result.actions.length&&result.summary?String(result.summary).slice(0,440):'Подходящих изменений нет.')
     if(changed){
       if(Math.abs(before-total())>.01)text+='\n'+before.toFixed(1)+' → '+total().toFixed(1)+' с'
       pause()
       if(art.length){
         const saved=/сохран[иь].{0,34}(пресет|шаблон)|добавь.{0,25}в (пресеты|мои вставки)/iu.test(request)
         if(saved)for(const key of art)saveArt(plan.graphics.find(g=>g.id===key))
         if(saved)text+='\nСохранено в «Мои вставки».'
       }
       if(art.length){select(art[0]);const a=chosen();seek(a.start+(a.end-a.start)*.72);tl.reveal(a)}
       else seek(Math.min(cursor,total()))
     }
   }
   source.history.push({me:true,text:request},{text,graphics:art,media:file,provider:provider==='giga'?'GigaChat':'Codex'});schedule()
 }catch(e){if(!job.cancel&&source===job.source){message(e);btn('prompt').value=request}}
 finally{pending=null;conversation()}
}


btn('save').onclick=async()=>{
 const {engine,assistant,manual,edits,...copy}=plan
 if(await api.save('json',JSON.stringify({version:3,media:source.media.map(({id,name,duration})=>({id,name,duration})),plan:copy},null,2)))notify('План сохранён',true)
}
btn('restore').onclick=async()=>{
 const data=await api.restore();if(!data)return
 const m=media(selected()?.media)||source.media[0]
 if(typeof data.srt==='string'){edit(p=>{p.scripts[m.id]=fromSrt(data.srt,m.duration);p.captions=true});return}
 if(data.version!==3){
   if(![1,2].includes(data.version))throw Error('Неизвестный формат')
   const {fromLegacy}=await import('./sequence.js')
   const old={...makeOld(m.duration),...data.plan}
   if(data.version===1)old.cuts=[{start:old.start,end:old.end,volume:1}]
   const legacy=fromLegacy(old,m,m.duration)
   edit(p=>Object.assign(p,legacy,{width:plan.width,height:plan.height,manual:0,edits:[]}),null);return
 }
 const next=data.plan,links={},scripts={}
 for(const input of data.media){
   const ref=source.media.find(x=>x.name===input.name&&Math.abs(x.duration-input.duration)<.12)
   if(!ref)throw Error('Добавьте в медиатеку '+input.name)
   links[input.id]=ref.id;if(next.scripts[input.id])scripts[ref.id]=next.scripts[input.id]
 }
 next.clips.forEach(c=>c.media=links[c.media])
 edit(p=>Object.assign(p,next,{scripts,manual:0,assistant:0,edits:[]}),null)
}
const delivery=btn('delivery'),mode=()=>btn('mode').value
function review(){
 const m=mode(),wav=m==='wav',s=m==='srt',ok=eligible(plan,m)
 btn('frameRate').hidden=wav||s
 btn('frameRate').value=String(plan.frameRate)
 const hasAudio=plan.voice&&plan.clips.some(c=>!media(c.media).silent&&!plan.muted.includes(c.lane)&&c.volume)
 const details=s?rows.length+' реплик':wav?'WAV · 48 кГц · стерео':dimensions().join(' × ')+' · '+fps()+' кадр/с'+(m==='silent'||!hasAudio?' · без звука':'')
 btn('review').textContent=timestamp(total())+' · '+details+(s?'':'\n'+[info.settings.artist,info.settings.studio||'Drama Cut'].filter(Boolean).join(' · ')+(ok?'\nРучная правка выполнена в Drama Cut':''))+(wav&&!hasAudio?'\nВключите дорожку звука.':'')
 btn('hand').hidden=ok
 btn('manualSize').hidden=wav||!plan.captions||!rows.length||plan.size>=1.5
 btn('manualVol').hidden=m==='silent'||!hasAudio
 btn('manualTrim').hidden=!plan.clips.some(c=>c.out-c.in>.05+1/fps()&&Math.abs(end(c)-total())<.001)
 btn('saveMovie').disabled=!ok||!total()||(wav&&!hasAudio)||(s&&!rows.length)
}
function exportDialog(m='mp4'){pause();btn('mode').value=m;review();delivery.showModal()}
btn('export').onclick=()=>exportDialog()
btn('extract').onclick=()=>exportDialog('wav')
btn('mode').onchange=review
btn('frameRate').onchange=()=>{edit(p=>p.frameRate=Number(btn('frameRate').value),'picture');review()}
btn('manualSize').onclick=()=>{edit(p=>p.size=Math.min(1.5,p.size+.05));review()}
btn('manualVol').onclick=()=>{edit(p=>p.voice=Math.max(.001,p.voice*.95),'sound');review()}
btn('manualTrim').onclick=()=>{edit(p=>{for(const c of p.clips)if(c.out-c.in>.05+1/fps()&&Math.abs(end(c)-total())<.001)c.out-=1/fps()},'cut');review()}
btn('cancel').onclick=()=>{cancel=true;btn('operation').textContent='Останавливаю…'}
async function renderFrame(t,rate){
 await Promise.all(visible(t).map(async c=>{
   const m=media(c.media)
   if(m.kind==='image')return
   const v=player(c)
   if(v.readyState<2)await waitFor(v,'loadeddata')
   const target=Math.min(v.duration-.00001,exportSample(c,t,m.fps,rate))
   if(Math.abs(v.currentTime-target)>.0001||v.seeking)await waitFor(v,'seeked',()=>v.currentTime=Math.max(0,target))
 }))
 draw(t)
 const blob=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',.98))
 await api.frame(await blob.arrayBuffer())
}
btn('saveMovie').onclick=async()=>{
 const m=mode(),[w,h]=dimensions(),rate=fps()
 let started=false
 delivery.close();pause()
 try{
   await persist()
   if(m==='srt'){
     if(await api.save('srt',srt(rows)))notify('Субтитры сохранены',true)
     return
   }
   if(!await api.begin({w,h,fps:rate,mode:m,plan}))return
   started=true;cancel=false;status(m==='wav'?'Сохраняю звук…':'Экспорт MP4',m!=='wav')
   if(m!=='wav'){
     stageSize(true)
     const count=Math.ceil(total()*rate-.00001)
     for(let f=0;f<count&&!cancel;f++){
       await renderFrame(f/rate,rate)
       btn('progress').value=(f+1)/count
       if(f%8===0)btn('operation').textContent='Экспорт MP4 · '+Math.floor(100*f/count)+'%'
     }
   }
   btn('cancel').hidden=true
   await api.end(cancel);started=false
   if(!cancel)notify(m==='wav'?'Звук сохранён':'Ролик сохранён',true)
 }catch(e){if(started)await api.end(true).catch(()=>{});message(e)}
 finally{stageSize();status();seek(cursor)}
}
window.onkeydown=e=>{
 if(busy||$('dialog[open]')||e.target.matches('input,textarea,select'))return
 const cmd=e.ctrlKey||e.metaKey
 if(cmd&&e.code==='KeyO'){e.preventDefault();return openMedia()}
 if(!plan)return
 if(e.code==='Space'){e.preventDefault();toggle()}
 if(e.code==='Escape'&&document.body.classList.contains('wide'))btn('big').click()
 if(e.code==='KeyZ'&&cmd){e.preventDefault();btn(e.shiftKey?'redo':'undo').click()}
 if(e.code==='KeyS'){e.preventDefault();btn(cmd?'save':'split').click()}
 if(e.code==='KeyD'&&cmd){e.preventDefault();btn('duplicate').click()}
 if(e.code==='KeyE'&&cmd){e.preventDefault();btn('export').click()}
 if(e.code==='Delete'||e.code==='Backspace'){e.preventDefault();remove()}
 if(e.code==='ArrowRight'||e.code==='ArrowLeft'){e.preventDefault();pause();seek(cursor+(e.code==='ArrowRight'?1:-1)/fps())}
}
api.request(async({id,name,args})=>{
 try{
   if(busy||$('dialog[open]'))throw Error('Закончите текущую операцию')
   if(name==='open_project'){
     const list=await api.projects()
     if(!list.some(p=>p.id===args.id))throw Error('Проект не найден')
     await openMedia(null,args.id)
   }
   if(!source)throw Error('Откройте проект')
   if(name==='edit'){
     if(args.revision!==revision)throw Error('Монтаж изменён. Запросите актуальную версию.')
     await applyActions(args.actions,!!args.onlyArt);await persist()
   }
   if(name==='seek'){pause();seek(Number(args.seconds)||0)}
   if(name==='export_dialog')exportDialog()
   if(name==='undo')restore(prev,future)
   if(name==='save_preset'){
     const g=plan.graphics.find(g=>g.id===args.id);if(!g)throw Error('Схема не найдена');saveArt(g)
   }
   if(name==='frame'){
     pause();await Promise.all(visible(cursor).map(c=>{const v=player(c);return v.seeking?waitFor(v,'seeked'):null}))
     draw(cursor)
   }
   await api.response(id,name==='frame'?{image:thumbnail(950).split(',')[1]}:{...contextNow(),revision,projectId:source.id})
 }catch(e){await api.response(id,null,e.message)}
})
await Promise.all([readyType(),loadBlack()])
await Promise.allSettled(typefaces.filter(Boolean).map(f=>document.fonts.load('900 64px '+f,'Драма Drama')))
projects=await api.projects();shelf();effects();requestAnimationFrame(animate)

