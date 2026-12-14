import {$,all,btn,api,icon,el,action,choices,tab,notify,message,question,info,signedIn,preferences} from './ui.js'
import {paint,locate,readyType,styles,fonts,srt} from '../assets/captions.js'
import {scenes,typefaces,effects,aspects,length,segments,frameAt,remap,makePlan,verify,autoCut,toSize,eligible,fromSrt} from './plan.js'
import {inserts} from './insert.js'
const video=$('video'),canvas=btn('paint'),stage=canvas.getContext('2d'),bed=btn('bed'),timeline=btn('timeline')
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const timestamp=t=>Math.floor(t/60).toString().padStart(2,'0')+':'+(t%60).toFixed(2).padStart(5,'0')
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
let source,plan,world,image,index=-1,part=0,busy=false,cancel=false,prev=[],future=[],frame=-1,loaded=-1,zoom=1
let saveTimer,revision=0,dirty=false,saving=Promise.resolve(),group,projects=[]
const duration=()=>length(plan.cuts)
const current=()=>segments(plan.cuts)[part]
const playhead=()=>{const c=current();return c.at+clamp(video.currentTime-c.start,0,c.end-c.start)}
const fps=()=>source.audio?24:source.fps
function status(text='',canStop=false){
 busy=!!text;btn('busy').hidden=!busy;btn('operation').textContent=text;btn('cancel').hidden=!canStop
 btn('progress').removeAttribute('value')
 if(busy){video.pause();bed.pause();btn('notice').hidePopover()}
}
function thumbnail(){
 if(video.readyState<2||video.seeking)return
 const c=el('canvas'),ratio=canvas.width/canvas.height
 c.width=Math.round(Math.min(360,270*ratio));c.height=Math.round(c.width/ratio)
 const x=c.getContext('2d')
 if(!source.audio){
   const f=Math.max(c.width/video.videoWidth,c.height/video.videoHeight)
   const w=f*video.videoWidth,h=f*video.videoHeight
   x.drawImage(video,(c.width-w)/2,(c.height-h)/2,w,h)
 }
 x.drawImage(canvas,0,0,c.width,c.height)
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
 const data={name:btn('projectName').value.trim()||item.name,duration:item.duration,history:item.history,plan,cover:thumbnail()}
 saving=saving.catch(()=>{}).then(async()=>{
   const saved=await api.persist({...data,id:item.id})
   Object.assign(item,saved)
   if(rev===revision){
     dirty=false;btn('sync').classList.remove('pending');btn('sync').title='Сохранено'
   }
 })
 return saving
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
async function home(){
 video.pause();bed.pause();await persist()
 plan=source=image=null;video.removeAttribute('src');video.load();bed.removeAttribute('src');bed.load()
 document.body.classList.remove('loaded','wide');$('main').hidden=true;btn('start').hidden=false
 btn('filter').value='';projects=await api.projects();shelf()
}
btn('home').onclick=home
function controls(){
 btn('undo').disabled=!prev.length;btn('redo').disabled=!future.length
 btn('removePiece').disabled=plan.cuts.length===1
}
const snapshot=()=>({plan,music:source.music,photo:source.photo})
function edit(fn,scope='picture',key=null,quick=false,assetChange=false){
 try{
   const next=structuredClone(plan)
   fn(next)
   const value=verify(next,source.duration)
   if(!assetChange&&equal(plan,value))return false
   if(scope==='assistant')value.assistant++
   else if(scope){
     value.manual++
     if(!value.edits.includes(scope))value.edits.push(scope)
   }
   if(!key||group!==key){prev.push(snapshot());if(prev.length>65)prev.shift()}
   group=key;future=[];plan=value;schedule()
   if(quick){controls();inspector();wave();refresh()}else update()
   return true
 }catch(e){message(e);update();return false}
}
async function restore(from,to){
 if(!from.length||busy)return
 group=null;video.pause()
 const last=from.at(-1),state=snapshot()
 for(const k of ['music','photo'])if(source[k]!==last[k]){
   await api.rebind(k,last[k])
   if(k==='photo')await setPhoto(last[k])
   else setBed(last[k])
   source[k]=last[k]
 }
 to.push(state);plan=from.pop().plan;schedule();update()
}
btn('undo').onclick=()=>restore(prev,future)
btn('redo').onclick=()=>restore(future,prev)
function draw(t,ctx=stage){
 if(source.audio)world.frame(source.kind==='film'?Math.min(38.316,t):t%38.32,ctx)
 else ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height)
 inserts(ctx,t,plan,image)
 if(plan.captions&&!(source.kind==='film'&&plan.scene===1&&t>=37.13&&plan.cues[locate(plan.cues,t)]?.text==='DRAMA RECORD.'))paint(ctx,t,plan.cues,plan)
}
function changeWorld(w=canvas.width,h=canvas.height){
 if(!source.audio)return
 world.set(plan.scene,w,h,source.kind==='film');loaded=plan.scene
}
const dimensions=()=>source.audio?[1080,1920]:toSize(video.videoWidth,video.videoHeight,plan.aspect)
function sizeScreen(){
 const [w,h]=dimensions(),scale=Math.min(1,1080/Math.max(w,h))
 btn('screen').style.setProperty('--ratio',w/h)
 if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
   canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
   loaded=-1
 }
 if(loaded!==plan.scene)changeWorld()
}
function sound(){
 video.volume=plan.voice*plan.cuts[part].volume
 bed.volume=plan.musicGain;bed.muted=video.muted
 if(!source.music)return
 const t=playhead()-plan.offset
 if(t<0||t>=bed.duration||video.paused){bed.pause();return}
 if(bed.readyState&&Math.abs(bed.currentTime-t)>.12)bed.currentTime=t
 if(bed.paused)bed.play().catch(()=>{})
}
function refresh(){
 if(!source||!plan||busy)return
 const t=playhead(),c=current()
 draw(clamp(video.currentTime,c.start,c.end))
 if(video.readyState>=2)btn('aura').getContext('2d').drawImage(source.audio?canvas:video,0,0,60,48)
 btn('pos').textContent=timestamp(t);btn('pointer').style.left=100*t/duration()+'%'
 const view=btn('viewport'),x=timeline.clientWidth*t/duration()
 if(!video.paused&&(x>view.scrollLeft+view.clientWidth||x<view.scrollLeft))view.scrollLeft=x-15
 sound()
}
function focusPart(i){
 part=i
 all('.piece').forEach((row,k)=>row.classList.toggle('current',k===part))
 wave()
}
function seek(t){
 const c=frameAt(plan.cuts,clamp(t,0,duration()))
 if(part!==c.i)focusPart(c.i)
 video.currentTime=c.source
 const m=locate(plan.cues,c.source)
 if(m>=0&&m!==index)select(m,true)
 refresh()
}
function seekItem(item){
 video.pause()
 const span=segments(plan.cuts).find(c=>c.start<item.end&&c.end>item.start)
 if(!span)return notify('Этот момент вырезан. Вернуть его можно во «Фрагментах».')
 const a=Math.max(item.start,span.start),b=Math.min(item.end,span.end)
 seek(span.at+a-span.start+Math.min(.2,(b-a)*.52))
}
function advance(){
 if(part+1>=plan.cuts.length){video.pause();return}
 seek(current().until);if(video.paused)video.play().catch(message)
}
function loop(){
 if(!busy&&plan&&!video.paused&&!video.seeking){
   const t=video.currentTime
   if(t>=plan.cuts[part].end)advance()
   else if(frame!==Math.floor(t*60)){
     frame=Math.floor(t*60);refresh()
     const m=locate(plan.cues,t);if(m!==index&&m>=0)select(m,true)
   }
 }
 requestAnimationFrame(loop)
}
video.onended=()=>{if(plan&&!busy&&video.ended)advance()}
video.onplay=()=>btn('play').innerHTML=icon('pause')
video.onpause=()=>{bed.pause();btn('play').innerHTML=icon('play');refresh()}
video.onseeked=()=>{
 if(!plan||busy)return
 const i=locate(plan.cues,video.currentTime)
 if(i>=0&&i!==index)select(i,true)
 refresh()
}
function toggle(){
 if(!video.paused)return video.pause()
 if(playhead()>=duration()-.01)seek(0)
 video.play().catch(message)
}
btn('play').onclick=canvas.onclick=toggle
btn('mute').onclick=()=>{video.muted=!video.muted;sound();btn('mute').innerHTML=icon(video.muted?'volume-x':'volume-2')}
btn('big').onclick=()=>btn('big').innerHTML=icon(document.body.classList.toggle('wide')?'shrink':'expand')
btn('back').onclick=()=>seek((remap(plan).findLast(c=>c.start<playhead()-.14)?.start??0)+.02)
btn('next').onclick=()=>seek((remap(plan).find(c=>c.start>playhead()+.02)?.start??duration())+.02)
async function speech(mode,initial=false){
 status('Расставляю субтитры…')
 try{
   const {cues,engine}=await api.speech(mode)
   const next=cues.map(c=>({...c,end:Math.min(source.duration,c.end)})).filter(c=>c.end>c.start)
   if(!next.length)return notify('Речь не найдена. Добавьте реплику кнопкой +')
   if(initial)plan=verify({...plan,cues:next,engine},source.duration)
   else edit(p=>{p.cues=next;p.engine=engine},null)
 }catch(e){message(e)}
 finally{status()}
}
async function setPhoto(src){
 image=null
 if(!src)return
 const photo=new Image();photo.src=src
 await photo.decode();image=photo
}
function setBed(src){
 bed.pause();bed.removeAttribute('src')
 if(src)bed.src=src
 bed.load()
}
async function openMedia(file,id){
 if(busy)return
 status('Читаю файл…')
 let opened=false
 try{
   await persist()
   const next=await api.load(file,id)
   if(!next)return
   opened=true;source=next;plan=null;loaded=-1;setBed(source.music)
   const load=src=>new Promise((ok,no)=>{video.onloadeddata=ok;video.onerror=()=>no(Error('Не удалось открыть файл'));video.src=src;video.load()})
   try{await load(source.original)}catch{status('Готовлю превью…');await load(source.audio?source.src:await api.proxy())}
   if(!next.plan&&Number.isFinite(video.duration))source.duration=video.duration
   if(next.plan)source.duration=next.projectDuration
   if(source.audio&&!world){
     status('Загружаю 3D-кота…')
     world=await (await import('../film/world.js')).create()
   }
   await setPhoto(source.photo).catch(()=>notify('Выберите фото заново'))
   plan=verify(next.plan||makePlan(source.duration,source.audio),source.duration)
   prev=[];future=[];group=null;part=0;index=-1;frame=-1;zoom=1;timeline.style.width='100%'
   btn('start').hidden=true;$('main').hidden=false;document.body.classList.add('loaded')
   btn('sceneLine').hidden=!source.audio;btn('aspect').disabled=source.audio
   btn('projectName').value=source.name;btn('engine').value=info.settings.model
   if(btn('engine').selectedIndex<0)btn('engine').value='auto'
   tab('leftTabs','script');director(false);tab('rightTabs','style');conversation()
   btn('prompt').value='';btn('overlayText').value=''
   if(!next.plan&&info.settings.autoSpeech&&!source.silent)await speech('auto',true)
   status();update();seek(0)
   if(source.missing)notify('Часть материалов перемещена. Выберите аудио или фото заново.')
   if(!next.plan||next.relinked){schedule();await persist()}
 }catch(e){if(opened&&!plan)await home();message(e)}
 finally{status();refresh()}
}
btn('browse').onclick=btn('open').onclick=()=>openMedia()
btn('recognize').onclick=async()=>{await speech(btn('engine').value);update()}
window.ondragover=e=>{e.preventDefault();if(!busy&&!$('dialog[open]'))btn('drop').hidden=false}
window.ondragleave=e=>{if(!e.relatedTarget)btn('drop').hidden=true}
window.ondrop=e=>{e.preventDefault();btn('drop').hidden=true;if(e.dataTransfer.files.length&&!$('dialog[open]'))openMedia(api.path(e.dataTransfer.files[0]))}
function select(i,scroll=false){
 index=i
 const rows=$('#cues').children
 $('.cue.selected')?.classList.remove('selected')
 if(rows[i]){rows[i].classList.add('selected');if(scroll)rows[i].scrollIntoView({block:'nearest'})}
 const c=plan.cues[i]
 $('#times').hidden=!c
 if(c){$('#from').value=c.start.toFixed(3);$('#to').value=c.end.toFixed(3)}
}
function rows(){
 const parent=btn('cues');parent.replaceChildren()
 if(!plan.cues.length)parent.append(el('p','muted','Добавьте фразу кнопкой +, загрузите SRT или запустите распознавание.'))
 plan.cues.forEach((c,i)=>{
   const row=el('div','cue'),text=el('textarea')
   const jump=action('',timestamp(c.start).slice(0,7),()=>{seekItem(c);select(i)})
   jump.title=timestamp(c.start);text.value=c.text;text.rows=1;text.maxLength=500;text.setAttribute('aria-label','Реплика '+(i+1))
   text.onfocus=()=>{select(i);seekItem(c)}
   text.oninput=()=>edit(p=>{p.cues[i].text=text.value.replace(/\s*\n\s*/g,' ');delete p.cues[i].starts},'picture',text,true)
   text.onblur=()=>group=null
   text.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();text.blur();parent.children[i+1]?.querySelector('textarea').focus()}}
   row.append(jump,text);parent.append(row)
 })
 select(Math.max(0,locate(plan.cues,video.currentTime)))
}
btn('from').onchange=btn('to').onchange=()=>{
 const i=index,start=+btn('from').value,end=+btn('to').value
 if(edit(p=>Object.assign(p.cues[i],{start,end,starts:undefined})))seekItem(plan.cues[i])
}
btn('del').onclick=()=>edit(p=>p.cues.splice(index,1))
btn('add').onclick=()=>{
 video.pause()
 const start=video.currentTime,cues=plan.cues,cur=locate(cues,start)
 const i=cur>=0?cur+1:cues.filter(c=>c.start<start).length
 const end=cur>=0?cues[cur].end:Math.min(start+1,cues[i]?.start??source.duration)
 if(end-start<.08||cur>=0&&start-cues[cur].start<.08)return notify('Сдвиньте курсор немного дальше от границы реплики')
 const ok=edit(p=>{
   let text='Текст'
   if(cur>=0){
     const c=p.cues[cur],parts=c.text.split(' '),j=clamp(Math.round(parts.length*(start-c.start)/(c.end-c.start)),1,Math.max(1,parts.length-1))
     text=parts.splice(j).join(' ')||text;c.text=parts.join(' ');c.end=start;delete c.starts
   }
   p.cues.splice(i,0,{start,end,text})
 })
 if(ok){const input=btn('cues').children[i].querySelector('textarea');input.focus();input.select()}
}
function wave(){
 if(!source||!plan)return
 const node=btn('wave'),ctx=node.getContext('2d')
 const active=current()
 btn('edgeStart').style.left=active.at*100/duration()+'%'
 btn('edgeEnd').style.left=active.until*100/duration()+'%'
 const w=node.width=Math.min(16000,node.clientWidth*2),h=node.height=node.clientHeight*2
 const dx=w/duration(),peaks=source.peaks
 function bar(a,b,y,height,color){
   ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(dx*a,h*y,Math.max(1,dx*(b-a)-3),height*h,6);ctx.fill()
 }
 for(const s of segments(plan.cuts)){
   bar(s.at,s.until,.31,.67,s.i===part?'#fed2b920':'#ffffff0d')
   const x0=s.at*dx,x1=s.until*dx
   ctx.fillStyle=s.volume*plan.voice?'#e4dfeaab':'#ffffff24'
   for(let x=x0;x<x1-2;x+=5){
     const t=s.start+(x-x0)/dx,a=Math.max(1,(peaks[Math.floor(t/source.duration*peaks.length)]||0)*h*.28)
     ctx.fillRect(x,.65*h-a,3,2*a)
   }
   ctx.lineWidth=2;ctx.strokeStyle=s.i===part?'#ffc8b475':'#ffffff30'
   ctx.beginPath();ctx.roundRect(x0+1,h*.31,Math.max(1,x1-x0-4),h*.67,6);ctx.stroke()
   for(const l of plan.inserts){
     if(l.start<s.end&&l.end>s.start)bar(s.at+Math.max(0,l.start-s.start),s.at+Math.min(s.end,l.end)-s.start,.01,.075,'#ffb294')
   }
 }
 for(const c of remap(plan))bar(c.start,c.end,.106,.17,plan.captions?'#ffffff49':'#ffffff1a')
 if(source.music)bar(Math.max(0,plan.offset),duration(),.91,.056,'#a9d8e6')
}
timeline.onpointerdown=e=>{video.pause();timeline.setPointerCapture(e.pointerId);timeline.onpointermove(e)}
timeline.onpointermove=e=>{if(timeline.hasPointerCapture(e.pointerId))seek(duration()*(e.clientX-timeline.getBoundingClientRect().x)/timeline.clientWidth)}
for(const [id,f] of [['more',1.6],['minus',1/1.6]])btn(id).onclick=()=>{
 zoom=clamp(zoom*f,1,9);timeline.style.width=zoom*100+'%'
 btn('viewport').scrollLeft=timeline.clientWidth*playhead()/duration()-btn('viewport').clientWidth*.5
}
new ResizeObserver(wave).observe(timeline)
for(const field of ['start','end']){
 const edge=btn(field==='start'?'edgeStart':'edgeEnd')
 let origin
 edge.onpointerdown=e=>{
   e.stopPropagation();video.pause()
   edge.setPointerCapture(e.pointerId)
   origin={...current(),clientX:e.clientX,scale:duration()/timeline.clientWidth}
 }
 edge.onpointermove=e=>{
   if(!origin||!edge.hasPointerCapture(e.pointerId))return
   const x=origin[field]+(e.clientX-origin.clientX)*origin.scale
   const a=field==='start'?0:origin.start+.06,b=field==='start'?origin.end-.06:source.duration
   const time=clamp(Math.round(x*fps())/fps(),a,b)
   if(Math.abs(time-origin[field])<.00001&&group!==edge)return
   if(edit(p=>p.cuts[origin.i][field]=time,'cut',edge,true)){
     video.currentTime=field==='start'?time:Math.max(origin.start,time-1/fps())
     btn('dur').textContent=timestamp(duration())
   }
 }
 edge.onlostpointercapture=()=>{origin=null;group=null;update()}
}
function fields(c,update){
 const row=el('div','row')
 for(const field of ['start','end']){
   const input=el('input');input.type='number';input.min=0;input.step=.01;input.value=+c[field].toFixed(3)
   input.title=(field==='start'?'Начало':'Конец')+' в исходнике, с'
   input.onchange=()=>update(field,Number(input.value))
   row.append(input)
 }
 return row
}
function jumpPart(i){
 video.pause();seek(segments(plan.cuts)[clamp(i,0,plan.cuts.length-1)].at)
}
function removePart(i){
 if(plan.cuts.length<2)return
 if(edit(p=>p.cuts.splice(i,1),'cut'))jumpPart(i)
}
function pieces(){
 const list=btn('pieces');list.replaceChildren()
 for(const s of segments(plan.cuts)){
   const i=s.i,row=el('div','piece'+(part===i?' current':'')),bar=el('div','row')
   bar.append(action('',(i+1)+' · '+(s.end-s.start).toFixed(2)+' с',()=>jumpPart(i),'jump'))
   for(const step of [-1,1]){
     const j=i+step
     const move=action(step<0?'move-up':'move-down',step<0?'Раньше':'Позже',()=>{
       if(edit(p=>p.cuts.splice(j,0,...p.cuts.splice(i,1)),'cut'))jumpPart(j)
     })
     move.disabled=!plan.cuts[j];bar.append(move)
   }
   const del=action('trash','Удалить фрагмент',()=>removePart(i));del.disabled=plan.cuts.length===1
   bar.append(action(s.volume?'volume-2':'volume-x','Звук фрагмента',()=>edit(p=>p.cuts[i].volume=s.volume?0:1,'sound')),del)
   row.append(bar,fields(s,(key,v)=>{if(edit(p=>p.cuts[i][key]=v,'cut'))jumpPart(i)}))
   list.append(row)
 }
}
btn('removePiece').onclick=()=>removePart(part)
for(const name of ['in','out','reset','split'])btn(name).onclick=()=>{
 video.pause()
 const t=video.currentTime,i=part
 if(edit(p=>{
   const c=p.cuts[i]
   if(name==='reset')p.cuts=makePlan(source.duration).cuts
   else if(name==='split')p.cuts.splice(i,1,{...c,end:t},{...c,start:t})
   else c[name==='in'?'start':'end']=t
 },'cut')){
   tab('leftTabs','cut')
   jumpPart(name==='reset'?0:name==='split'?i+1:i)
   btn('pieces').children[part]?.scrollIntoView({block:'nearest'})
 }
}
btn('deSilence').onclick=()=>{
 const gaps=source.gaps.filter(g=>g.end-g.start>=+btn('minPause').value)
 const before=duration()
 if(!gaps.length)return notify('Пауз такой длины нет')
 if(edit(p=>p.cuts=autoCut(p.cuts,gaps),'cut')){jumpPart(0);notify('Убрано '+(before-duration()).toFixed(2)+' с')}
}
styles.forEach((name,i)=>{
 const b=action('',[1,2,4,6,8].includes(i)?name.toUpperCase():name,()=>edit(p=>p.style=i))
 b.style.fontFamily=fonts[i];btn('styles').append(b)
 btn('scene').add(new Option(scenes[i],i))
})
choices(btn('font'),typefaces.map(f=>[f,f?f.split('-').map(x=>x[0].toUpperCase()+x.slice(1)).join(' '):'Шрифт стиля']),'')
all('#font option').forEach(node=>node.style.fontFamily=node.value||'onest')
choices(btn('aspect'),Object.entries(aspects),'original')
choices(btn('effect'),Object.entries(effects),'title')
btn('caps').onclick=()=>edit(p=>p.force=!p.force)
btn('showText').onclick=()=>edit(p=>p.captions=!p.captions)
for(const k of ['scene','aspect','font','weight','color','offset','enhance']){
 const node=btn(k)
 node.onchange=()=>edit(p=>p[k]=k==='enhance'?node.checked:['scene','weight','offset'].includes(k)?+node.value:node.value,['offset','enhance'].includes(k)?'sound':'picture')
}
const sliders=['size','y','voice','musicGain']
for(const k of sliders){
 const node=btn(k)
 node.oninput=()=>edit(p=>p[k]=(k==='y'?100-node.value:+node.value)/100,['voice','musicGain'].includes(k)?'sound':'picture',node,true)
 node.onchange=()=>group=null
}
function inspector(){
 for(const k of ['scene','font','color','weight','aspect','offset'])btn(k).value=plan[k]
 btn('caps').classList.toggle('on',plan.force);btn('enhance').checked=plan.enhance
 btn('showText').innerHTML=icon(plan.captions?'eye':'eye-off')
 btn('font').style.fontFamily=plan.font||'onest'
 all('#styles button').forEach((b,i)=>b.classList.toggle('on',i===plan.style))
 for(const k of sliders){
   const node=btn(k);node.value=Math.round((k==='y'?1-plan.y:plan[k])*100);node.nextElementSibling.textContent=node.value+'%'
 }
 btn('engine').title=plan.engine||'Модель распознавания'
 btn('trackOpts').hidden=btn('removeTrack').hidden=!source.music
 btn('music').innerHTML=icon('music')
 btn('music').append(source.music?decodeURIComponent(source.music.split('/').at(-1)):'Добавить аудио')
 btn('photoPick').innerHTML=icon('image')+(image?'Заменить фото':'Выбрать фото')
 btn('recognize').disabled=btn('deSilence').disabled=!!source.silent
}
function update(){
 if(!plan)return
 part=clamp(part,0,plan.cuts.length-1)
 const c=current()
 if(video.currentTime<c.start||video.currentTime>c.end)video.currentTime=c.start
 btn('dur').textContent=timestamp(duration())
 controls();sizeScreen();inspector();rows();pieces();layers();wave();refresh()
}
const isPhoto=type=>['photo','cover'].includes(type)
const hasText=type=>['title','tag','poster'].includes(type)
btn('effect').onchange=()=>{
 const type=btn('effect').value
 btn('photoPick').hidden=!isPhoto(type);btn('overlayText').hidden=!hasText(type)
 btn('effectDuration').value=type==='flash'?.18:type==='pulse'?.55:1.25
}
btn('effect').onchange()
function layers(){
 const list=btn('layers');list.replaceChildren()
 plan.inserts.forEach((l,i)=>{
   const box=el('div','layer'),bar=el('div','row')
   bar.append(action('',effects[l.type]+' · '+timestamp(l.start),()=>seekItem(l),'jump'),action('trash','Удалить',()=>edit(p=>p.inserts.splice(i,1))))
   box.append(bar)
   if(hasText(l.type)){
     const text=el('input');text.maxLength=130;text.value=l.text;text.onchange=()=>edit(p=>p.inserts[i].text=text.value);box.append(text)
   }
   box.append(fields(l,(k,v)=>edit(p=>p.inserts[i][k]=v)));list.append(box)
 })
}
btn('put').onclick=()=>{
 const type=btn('effect').value,start=video.currentTime,end=Math.min(current().end,start+(+btn('effectDuration').value))
 const text=hasText(type)?btn('overlayText').value.trim():''
 if(hasText(type)&&!text)return btn('overlayText').focus()
 if(isPhoto(type)&&!image)return notify('Сначала выберите фото')
 const item={type,start,end,text}
 if(edit(p=>p.inserts.push(item))){seekItem(item);btn('overlayText').value=''}
}
async function asset(kind,remove=false){
 video.pause()
 const url=await api.asset(kind,remove)
 if(url===undefined||source[kind]===url)return
 const visible=kind==='music'||plan.inserts.some(x=>isPhoto(x.type))
 edit(()=>{},visible?(kind==='music'?'sound':'picture'):null,null,false,true)
 source[kind]=url
 if(kind==='photo')await setPhoto(url)
 else setBed(url)
 schedule();update()
}
btn('photoPick').onclick=()=>asset('photo')
btn('music').onclick=()=>asset('music')
btn('removeTrack').onclick=()=>asset('music',true)
btn('replaceTrack').onclick=()=>edit(p=>{p.voice=0;p.musicGain=1},'sound')
function director(open){
 if(open)tab('rightTabs','director')
 else tab('rightTabs',btn('rightTabs').querySelector('.active')?.dataset.page||'style')
 btn('rightTabs').hidden=open;btn('director').hidden=!open
 btn('toggleDirector').innerHTML=open?icon('arrow-left')+'К инструментам':icon('sparkles')+'Монтаж с '+(btn('provider').value==='giga'?'GigaChat':'Codex')
 if(open)btn('prompt').focus()
}
btn('toggleDirector').onclick=()=>director(btn('director').hidden)
function conversation(){
 const list=btn('conversation');list.replaceChildren()
 const entries=source.history.slice(-16)
 if(!entries.length)entries.push({text:'Опишите монтаж. Я могу нарезать речь, поменять титры и расставить вставки. Результат можно отменить.'})
 for(const {text,me} of entries)list.append(el('div','bubble '+(me?'me':'reply'),text))
 list.scrollTop=list.scrollHeight
}
for(const chip of all('#quick button'))chip.onclick=()=>{btn('prompt').value=chip.textContent;btn('prompt').focus()}
btn('prompt').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();btn('ask').click()}}
let requesting=false
btn('ask').onclick=async()=>{
 const provider=btn('provider').value,request=btn('prompt').value.trim()
 if(!request)return btn('prompt').focus()
 if(provider==='giga'?!info.gigaChat:!signedIn)return preferences('connectTab')
 if(info.settings.extraConsent&&!await question('Отправить запрос, текст, тайминги и параметры монтажа в '+(provider==='giga'?'GigaChat':'Codex')+'? Медиа останутся на компьютере.','Отправить'))return
 cancel=false;requesting=true;status('Собираю монтаж…',true)
 try{
   const res=await api.suggest({provider,request,plan,duration:source.duration,styles,scenes,typefaces,effects,gaps:source.gaps,photo:!!image})
   if(cancel)return
   const next=structuredClone(plan)
   for(const k of ['style','scene','size','y','force','font','cuts','inserts'])if(res[k]!==undefined)next[k]=res[k]
   if(res.cues?.length)next.cues=res.cues.map(c=>{
     const old=plan.cues.find(x=>x.text===c.text&&x.start===c.start&&x.end===c.end)
     return old||{text:c.text,start:c.start,end:c.end}
   })
   const safe=verify(next,source.duration)
   if(!image&&safe.inserts.some(x=>isPhoto(x.type)))throw Error('Для этого монтажа выберите фотографию во «Вставках»')
   const was=duration()
   status()
   const changed=edit(p=>Object.assign(p,safe),'assistant')
   const text=changed?String(res.summary||'Монтаж применён.').slice(0,350)+'\n'+was.toFixed(1)+' → '+duration().toFixed(1)+' с · фрагментов '+plan.cuts.length+' · вставок '+plan.inserts.length:'В этом варианте нет изменений.'
   source.history.push({me:true,text:request},{me:false,text});conversation();schedule()
   btn('prompt').value=''
   if(changed){seek(0);tab('leftTabs','cut');toggle()}
 }catch(e){if(!cancel)message(e)}
 finally{requesting=false;status();refresh()}
}
btn('cancel').onclick=()=>{cancel=true;btn('operation').textContent='Останавливаю…';if(requesting)api.cancelRequest()}
btn('save').onclick=async()=>{
 const {engine,assistant,manual,edits,...copy}=plan
 if(await api.save('json',JSON.stringify({version:2,duration:source.duration,plan:copy},null,2)))notify('Монтаж сохранён',true)
}
btn('restore').onclick=async()=>{
 const data=await api.restore()
 if(!data)return
 const d=source.duration
 if(typeof data.srt==='string'){
   const cues=fromSrt(data.srt,d)
   edit(p=>{p.cues=cues;p.engine='SRT';p.captions=true})
   return
 }
 if(![1,2].includes(data.version)||!(Math.abs(data.duration-d)<.1))throw Error('Выберите монтаж для этого исходника')
 const next={...makePlan(d,source.audio),...data.plan,manual:0,assistant:0,edits:[],engine:'',imported:true}
 if(data.version===1)next.cuts=[{start:next.start,end:next.end,volume:1}]
 if(edit(p=>Object.assign(p,verify(next,d)),null))seek(0)
}
const delivery=btn('delivery'),mode=()=>btn('mode').value
function review(){
 const m=mode(),wav=m==='wav',s=m==='srt',ok=eligible(plan,m)
 const music=!!source.music&&plan.musicGain>0
 const original=!source.silent&&plan.voice>0&&plan.cuts.some(c=>c.volume>0)
 const hasAudio=music||original
 const details=s?remap(plan).length+' реплик':wav?'WAV · 48 кГц · стерео':dimensions().join(' × ')+' · '+fps()+' кадр/с'+(m==='silent'||!hasAudio?' · без звука':'')
 const missing=!s&&!wav&&!image&&plan.inserts.some(x=>isPhoto(x.type))
 btn('review').textContent=timestamp(duration())+' · '+details+(s?'':'\n'+[info.settings.artist,info.settings.studio||'Drama Cut'].filter(Boolean).join(' · ')+(ok?'\nРучная правка выполнена в Drama Cut':''))+(wav&&!hasAudio?'\nВключите дорожку звука.':missing?'\nВыберите фото заново.':'')
 btn('hand').hidden=ok
 btn('manualVol').textContent='Уменьшить громкость до '+Math.max(0,Math.round(100*(original?plan.voice:plan.musicGain))-5)+'%'
 btn('manualSize').hidden=wav||!plan.captions||!remap(plan).length||plan.size>=1.5
 btn('manualVol').hidden=m==='silent'||!hasAudio
 btn('manualTrim').hidden=plan.cuts.at(-1).end-plan.cuts.at(-1).start<.05+1/fps()
 btn('manualTrim').textContent=wav?'Сократить конец на '+(1/fps()).toFixed(3)+' с':'Убрать последний кадр'
 btn('manualSize').textContent='Увеличить титры до '+Math.min(150,Math.round(plan.size*100)+5)+'%'
 btn('saveMovie').disabled=!ok||missing||(wav&&!hasAudio)||(s&&!remap(plan).length)
}
function exportDialog(m){
 video.pause();btn('mode').value=m;review();delivery.showModal()
}
btn('export').onclick=()=>exportDialog('mp4')
btn('extract').onclick=()=>exportDialog('wav')
btn('mode').onchange=review
btn('manualSize').onclick=()=>{
 if(edit(p=>p.size=Math.min(1.5,Math.round(p.size*100+5)/100))){
   seek(remap(plan)[0].start+.15);delivery.close();notify('Размер титров изменён. Проверьте кадр и откройте экспорт.')
 }
}
btn('manualTrim').onclick=()=>{
 if(edit(p=>p.cuts.at(-1).end-=1/fps(),'cut')){seek(Math.max(0,duration()-.4));review()}
}
btn('manualVol').onclick=()=>{
 const key=source.silent||!plan.voice||!plan.cuts.some(c=>c.volume)?'musicGain':'voice'
 if(edit(p=>p[key]=Math.max(0,p[key]-.05),'sound')){
   director(false);tab('rightTabs','sound');review()
 }
}
btn('saveMovie').onclick=async()=>{
 const m=mode(),[w,h]=dimensions(),rate=fps()
 let started=false
 delivery.close();video.pause()
 try{
   await persist()
   if(m==='srt'){
     if(await api.save('srt',srt(remap(plan))))notify('Субтитры сохранены',true)
     return
   }
   if(!await api.begin({w,h,fps:rate,mode:m,plan,duration:source.duration}))return
   started=true;cancel=false;status(m==='wav'?'Сохраняю звук…':'Экспорт MP4',m!=='wav')
   if(m!=='wav'){
     const output=el('canvas');output.width=w;output.height=h
     const ctx=output.getContext('2d',{alpha:!source.audio})
     if(source.audio)changeWorld(w,h)
     const total=Math.ceil(duration()*rate-1e-6)
     for(let f=0;f<total&&!cancel;f++){
       draw(frameAt(plan.cuts,f/rate).source,ctx)
       const blob=await new Promise(ok=>output.toBlob(ok,source.audio?'image/jpeg':'image/png',.965))
       await api.frame(await blob.arrayBuffer())
       btn('progress').value=(f+1)/total
       if(f%8===0)btn('operation').textContent='Экспорт MP4 · '+Math.floor(100*f/total)+'%'
     }
   }
   btn('cancel').hidden=true
   await api.end(cancel);started=false
   if(!cancel)notify(m==='wav'?'Звук сохранён':'Ролик сохранён',true)
 }catch(e){if(started)await api.end(true).catch(()=>{});message(e)}
 finally{if(source.audio)changeWorld();status();refresh()}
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
 if(e.code==='KeyE'&&cmd){e.preventDefault();btn('export').click()}
 if(e.code==='ArrowRight'||e.code==='ArrowLeft'){e.preventDefault();video.pause();seek(playhead()+(e.code==='ArrowRight'?1:-1)/fps())}
}
await readyType()
await Promise.allSettled(typefaces.filter(Boolean).map(f=>document.fonts.load('900 64px '+f,'Драма Drama')))
projects=await api.projects();shelf();loop()
