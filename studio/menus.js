// Keep the select as the form value and focus target. The floating list lives
// in the top layer so it also works inside dialogs and clipped sidebars.
const titles={
 engine:'Распознавание',minPause:'Паузы от',scene:'Сцена',font:'Шрифт',weight:'Начертание',
 gradeTarget:'Применить цвет',provider:'Помощник',task:'Задача',aspect:'Формат кадра',
 preferred:'Модель речи',lang:'Язык',scope:'Тип доступа',chatModel:'Модель чата',
 quality:'Качество',mode:'Экспорт',artGroup:'Коллекция'
}
const hints={
 edit:'Кадр, звук, склейки и подписи',motion:'Меняет только графику',image:'Новый файл в медиатеке',
 director:'Камера, акценты и графика',mp4:'H.264 / AAC',silent:'H.264',srt:'Реплики с таймингами',wav:'48 кГц · стерео'
}
const make=(tag,cls,text='')=>{
 const n=document.createElement(tag);n.className=cls;n.textContent=text;return n
}
const popup=make('div','listMenu')
popup.popover='manual';popup.id='optionPopup'
let owner,last,options,active,search,scroller,anchor
function dismiss(restore=true){
 if(!owner)return
 const prev=owner
 owner=null
 prev.setAttribute('aria-expanded','false')
 prev.removeAttribute('aria-controls')
 popup.hidePopover()
 popup.replaceChildren()
 popup.remove()
 if(restore&&prev.isConnected)prev.focus({preventScroll:true})
}
function move(i){
 if(!options.length)return
 active=(i+options.length)%options.length
 for(const [j,row] of options.entries())row.classList.toggle('hot',j===active)
 const row=options[active]
 ;(search||scroller).setAttribute('aria-activedescendant',row.id)
 row.scrollIntoView({block:'nearest'})
}
function set(value){
 const target=owner
 dismiss()
 if(target.value===value)return
 target.value=value
 target.dispatchEvent(new Event('input',{bubbles:true}))
 target.dispatchEvent(new Event('change',{bubbles:true}))
}
function menu(n){
 if(owner===n){dismiss();return}
 dismiss(false)
 owner=n
 n.focus({preventScroll:true})
 n.setAttribute('aria-expanded','true');n.setAttribute('aria-controls',popup.id)
 const rect=anchor=n.getBoundingClientRect()
 const top=rect.top>innerHeight-rect.bottom&&innerHeight-rect.bottom<310
 const width=Math.min(innerWidth-16,Math.max(rect.width,n.id==='font'?265:225))
 const available=Math.min(398,(top?rect.top:innerHeight-rect.bottom)-14)
 popup.style.cssText='width:'+width+'px;left:'+Math.min(innerWidth-width-8,Math.max(8,rect.left))+'px;max-height:'+available+'px;'+(top?'bottom:'+(innerHeight-rect.top+5):'top:'+(rect.bottom+5))+'px;transform-origin:center '+(top?'bottom':'top')
 ;(n.closest('dialog')||document.body).append(popup)
 const title=titles[n.id]||n.title||'Выбор'
 popup.append(make('b','listTitle',title))
 if(n.type==='color'){
   const palette=make('div','colorGrid')
   const field=make('input','hexCode')
   field.maxLength=7;field.value=n.value.toUpperCase()
   field.setAttribute('aria-label','Цвет HEX')
   for(const hex of ['#FFFFFF','#F5F5F5','#E4E4E7','#ACADB3','#39393D','#080809','#F8E8DE','#E7C5CE','#BBC6E6','#CEBFFF','#FFE4CB','#FF9979','#BEE7DE','#89AFFF','#AB8ADD','#FF8A96','#FFB143','#F9DE78']){
     const b=make('button','tone')
     b.style.background=hex;b.title=hex;b.setAttribute('aria-label',hex)
     b.onclick=()=>set(hex.toLowerCase())
     if(n.value.toUpperCase()===hex)b.classList.add('current')
     palette.append(b)
   }
   const apply=make('button','applyColor','Применить')
   const submit=()=>{
     const hex=field.value.replace(/^#/,'')
     if(/^[a-f\d]{6}$/i.test(hex))set('#'+hex.toLowerCase())
     else field.setAttribute('aria-invalid','true')
   }
   field.oninput=()=>field.removeAttribute('aria-invalid')
   field.onkeydown=e=>{if(e.key==='Enter')submit()}
   apply.onclick=submit
   const line=make('div','hexRow')
   line.append(field,apply);popup.append(palette,line);popup.showPopover()
   field.focus();field.select();return
 }
 const list=[...n.options]
 options=[];active=0;search=null
 if(list.length>7){
   search=make('input','listSearch')
   search.placeholder='Найти…';search.setAttribute('aria-label','Поиск')
   search.autocomplete='off'
   popup.append(search)
 }
 scroller=make('div','listItems')
 scroller.tabIndex=-1;scroller.setAttribute('role','listbox');scroller.setAttribute('aria-label',title)
 popup.append(scroller)
 const fill=()=>{
   scroller.replaceChildren();options=[]
   let ix=0
   const q=search?.value.trim().toLowerCase()||''
   for(const [i,opt] of list.entries()){
     if(!opt.text.toLowerCase().includes(q)||opt.hidden)continue
     const row=make('button','choice')
     row.type='button';row.tabIndex=-1;row.id='pick-'+i
     row.disabled=opt.disabled
     row.setAttribute('role','option');row.setAttribute('aria-selected',String(opt.selected))
     const t=make('span','itemText',opt.text)
     if(n.id==='font')t.style.fontFamily=opt.value||'onest'
     if(n.id==='aspect'){
       const [w,h]=opt.value.split(':').map(Number)
       const a=make('i','aspectGlyph')
       if(w&&h){a.style.width=17*w/Math.max(w,h)+'px';a.style.height=17*h/Math.max(w,h)+'px'}
       row.append(a)
     }
     if(['task','mode'].includes(n.id)&&hints[opt.value])t.append(make('small','',hints[opt.value]))
     row.append(t,make('span','tick',opt.selected?'✓':''))
     row.onclick=()=>set(opt.value)
     scroller.append(row)
     if(!opt.disabled){if(opt.selected)ix=options.length;options.push(row)}
   }
   if(!scroller.children.length)scroller.append(make('div','noItems','Нет совпадений'))
   move(ix)
 }
 if(search)search.oninput=fill
 popup.showPopover();fill();(search||scroller).focus({preventScroll:true})
}
for(const type of ['pointerdown','mousedown','click']){
 document.addEventListener(type,e=>{
   const n=e.target.closest('select,input[type=color]')
   if(n&&!n.disabled&&e.button===0){
     e.preventDefault()
     if(type==='pointerdown'){last=n;menu(n)}
     if(type==='click'&&(e.detail===0||last!==n))menu(n)
     return
   }
   if(type==='pointerdown'&&!popup.contains(e.target))dismiss(false)
 },true)
}
document.addEventListener('keydown',e=>{
 if(owner){
   e.stopPropagation()
   if(e.key==='Escape'){e.preventDefault();dismiss();return}
   if(e.key==='Tab'){dismiss();return}
   if(owner.type==='color'){if(e.key==='Enter'){e.preventDefault();popup.querySelector('.applyColor').click()}return}
   const direction={ArrowUp:-1,ArrowDown:1,PageUp:-6,PageDown:6}[e.key]
   if(direction){e.preventDefault();move(active+direction)}
   if(!search&&['Home','End'].includes(e.key)){e.preventDefault();move(e.key==='Home'?0:options.length-1)}
   if(e.key==='Enter'||!search&&e.key===' '){e.preventDefault();options[active]?.click()}
   return
 }
 const n=e.target.closest('select,input[type=color]')
 if(n&&!n.disabled&&['ArrowDown','ArrowUp','Enter',' ','F4'].includes(e.key)){
   e.stopPropagation();e.preventDefault();menu(n)
 }
},true)
window.addEventListener('resize',()=>dismiss(false))
window.addEventListener('blur',()=>dismiss(false))
// A click may arrive after the panel moved but before its pending scroll event.
document.addEventListener('scroll',e=>{
 if(!owner||popup.contains(e.target))return
 const r=owner.getBoundingClientRect()
 if(!owner.isConnected||Math.abs(r.top-anchor.top)>5||Math.abs(r.left-anchor.left)>5)dismiss(false)
},true)
document.addEventListener('close',()=>dismiss(false),true)
for(const n of document.querySelectorAll('select')){
 n.setAttribute('aria-expanded','false');n.setAttribute('aria-haspopup','listbox')
 if(!n.getAttribute('aria-label'))n.setAttribute('aria-label',titles[n.id]||n.title||'Выбор')
}
