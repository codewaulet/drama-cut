import icons from './icons.js'
export const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],btn=id=>document.getElementById(id)
export const api=window.cut
export const icon=name=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(icons[name]||'')+'</svg>'
export function el(tag,cls='',text=''){const node=document.createElement(tag);node.className=cls;node.textContent=text;return node}
export function action(i,label,fn,cls=''){
 const b=el('button',cls);b.title=label;b.innerHTML=i?icon(i):'';if(!i)b.textContent=label;else if(!icons[i]||cls.includes('withLabel')||cls==='chip')b.append(label);b.onclick=fn;return b
}
export function choices(node,items,value){
 node.replaceChildren(...items.map(([v,title])=>new Option(title,v)));node.value=value
}
export function tab(id,page){
 const list=all('#'+id+' button')
 for(const b of list){
   const active=b.dataset.page===page;b.classList.toggle('active',active)
   btn(b.dataset.page).hidden=!active
 }
}
for(const node of all('[data-i]'))node.insertAdjacentHTML('afterbegin',icon(node.dataset.i))
for(const node of all('[data-close]'))node.onclick=()=>node.closest('dialog').close()
let noticeTimer
export function notify(text,reveal=false){
 clearTimeout(noticeTimer)
 const n=btn('notice')
 n.querySelector('span').textContent=text;n.hidden=false;btn('reveal').hidden=!reveal
 if(!n.matches(':popover-open'))n.showPopover()
 noticeTimer=setTimeout(()=>n.hidePopover(),7800)
}
export const message=e=>notify(String(e.message||e).replace(/^Error invoking remote method '[^']+': (Error: )?/,'').slice(0,320))
btn('hide').onclick=()=>btn('notice').hidePopover()
btn('reveal').onclick=()=>api.reveal()
export async function question(text,yes='Продолжить'){
 const dialog=btn('ai');btn('details').textContent=text;btn('accept').textContent=yes
 dialog.returnValue='no';dialog.showModal()
 return new Promise(ok=>dialog.onclose=()=>ok(dialog.returnValue==='yes'))
}
window.addEventListener('unhandledrejection',e=>message(e.reason))
export let info=await api.info(),signedIn=false
if(info.platform==='darwin')document.body.classList.add('mac')
const syncConnected=()=>{
 const g=btn('provider').value==='giga'
 btn('connected').textContent=(g?info.gigaChat:signedIn)?'Подключён':'Нужен вход'
 btn('connected').title=btn('connected').textContent;btn('connected').classList.toggle('ready',!!(g?info.gigaChat:signedIn));btn('gigaConnect').textContent=info.gigaChat?'Обновить модели':'Подключить'
 btn('gigaState').textContent=info.gigaChat?'Ключ сохранён':'Нет ключа'
 btn('forgetKey').hidden=!info.gigaChat
 btn('cliState').textContent=signedIn?'Подключён':'Нужен вход'
 btn('login').textContent=signedIn?'Проверить подключение':'Войти через браузер'
 if(btn('director').hidden)btn('toggleDirector').innerHTML=icon('sparkles')+'Монтаж с '+(g?'GigaChat':'Codex')
}
export async function account(){
 signedIn=await api.account('status');syncConnected()
}
btn('provider').value=info.gigaChat||!info.codex?'giga':'codex'
btn('provider').onchange=syncConnected
btn('login').onclick=async()=>{
 const b=btn('login');b.disabled=true;b.textContent='Жду входа…'
 try{signedIn=await api.account('login')}finally{b.disabled=false;syncConnected()}
}
btn('gigaConnect').onclick=async()=>{
 const b=btn('gigaConnect');b.disabled=true
 try{
   if(!btn('key').value&&!info.gigaChat)return notify('Введите ключ авторизации')
   const response=await api.account('giga',{key:btn('key').value,model:btn('chatModel').value,scope:btn('scope').value})
   choices(btn('chatModel'),response.models.map(m=>[m,m]),response.model)
   btn('chatModel').hidden=false
   btn('provider').value='giga';info=await api.info();syncConnected()
   notify('GigaChat подключён')
 }finally{b.disabled=false;btn('key').value=''}
}
btn('chatModel').onchange=()=>btn('gigaConnect').click()
btn('forgetKey').onclick=async()=>{
 await api.account('forget');info=await api.info();btn('provider').value='codex'
 btn('chatModel').hidden=true;btn('chatModel').replaceChildren();syncConnected()
}
function renderModels(){
 const list=btn('models');list.replaceChildren()
 const rows=[['auto','Авто · GigaAM первым'],...info.models.filter(m=>m.ready).map(m=>[m.id,m.title])]
 const selected=rows.some(([v])=>v===info.settings.model)?info.settings.model:'auto'
 choices(btn('preferred'),rows,selected);choices(btn('engine'),rows,selected)
 for(const m of info.models){
   const row=el('div','row model')
   const logo=el('div','badge'+(m.giga?' giga':''));logo.innerHTML=icon(m.giga?'audio-waveform':'mic')
   const desc=el('div','description')
   desc.append(el('b','',m.title),el('small','',m.about+' · '+Math.ceil(m.bytes/1e6)+' МБ'+(m.linked?' · MeetAI':'')))
   row.append(logo,desc)
   const busy=info.progress
   if(m.id===busy?.id){
     const bar=el('progress');if(busy.received)bar.value=busy.received/busy.total
     desc.append(el('span','status',(busy.stage||'Загрузка')+' · '+Math.floor(busy.received/busy.total*100)+'%'),bar)
     row.append(action('x','Отменить загрузку',()=>api.models('cancel')))
   }else if(m.ready){
     const use=action(selected===m.id?'check':'',selected===m.id?'Выбрано':'Выбрать',()=>saveSettings({model:m.id}),'frost')
     row.append(use)
     if(!m.linked){
       const del=action('trash','Удалить с устройства',async()=>{
         if(await question('Удалить '+m.title+'? Проекты и их субтитры останутся.','Удалить')){
           info=await api.models('remove',m.id);renderModels()
         }
       })
       del.disabled=!!busy;row.append(del)
     }
   }else{
     const dl=action('download','Скачать '+m.title,async()=>{
       if(m.giga&&!await question('Скачать '+m.title+'? При первой установке также понадобятся Python и библиотеки. Оставьте около 4 ГБ свободного места. Всё установится в папку Drama Cut.','Скачать'))return
       dl.disabled=true
       try{await api.models('install',m.id)}
       finally{info=await api.info();renderModels()}
     },'frost')
     dl.disabled=!!busy;row.append(dl)
   }
   list.append(row)
 }
 list.append(el('p','muted','GigaAM использует общую среду Python. При удалении последней локальной модели она тоже удаляется. Модели MeetAI управляются отдельно.'))
}
api.progress(p=>{info.progress=p;renderModels()})
function settings(){
 renderModels()
 for(const key of ['motion','extraConsent','autoSpeech'])btn(key).checked=info.settings[key]
 for(const key of ['studio','artist','quality'])btn(key).value=info.settings[key]
 const names=new Intl.DisplayNames('ru',{type:'language'})
 const entries=info.languages.map(code=>{const title=code==='auto'?'Автоматически':names.of(code);return [code,title[0].toUpperCase()+title.slice(1)]})
 choices(btn('lang'),entries,info.settings.language)
 document.body.classList.toggle('reduced',!info.settings.motion)
 syncConnected()
}
async function saveSettings(patch){info=await api.options(patch);settings()}
for(const key of ['motion','extraConsent','autoSpeech','artist','studio','quality','lang','preferred']){
 const node=btn(key)
 node.onchange=()=>saveSettings({[({lang:'language',preferred:'model'})[key]||key]:node.type==='checkbox'?node.checked:node.value})
}
export function preferences(section){
 tab('prefTabs',section);btn('prefsWindow').showModal();$('.settingsBody').scrollTop=0
 if(section==='connectTab')account()
}
btn('prefs').onclick=()=>preferences('baseTab')
btn('openModels').onclick=()=>preferences('speechTab')
btn('connections').onclick=()=>preferences('connectTab')
btn('prefsWindow').onclose=()=>btn('key').value=''
for(const b of all('.seg [data-page]'))b.onclick=()=>{tab(b.parentElement.id,b.dataset.page);if(b.closest('#prefTabs'))$('.settingsBody').scrollTop=0}
settings()
account()
