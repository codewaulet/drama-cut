export const scenes=['Облака','DRAMA CITY','Орбита','Глубина','Токио','Карамель','Бас','Сияние','Вестерн','Сцена']
export function validate(data,duration){
 const {start,end,style,scene,size,y,force,cues}=data
 if(![start,end,style,scene,size,y].every(Number.isFinite)||start<0||end>duration+.02||end-start<.05||![style,scene].every(x=>Number.isInteger(x)&&x>=0&&x<10)||size<.6||size>1.5||y<.13||y>.88||typeof force!=='boolean'||!Array.isArray(cues))throw Error('Проверьте параметры монтажа')
 let t=0
 const rows=cues.map(c=>{
   if(!Number.isFinite(c.start)||!Number.isFinite(c.end)||c.start<t-.0001||c.end>duration+.02||c.end<=c.start||typeof c.text!=='string'||c.text.length>500)throw Error('Проверьте тайминг реплик. Пересечения недопустимы.')
   t=c.end
   const words=Array.isArray(c.starts)&&c.starts.every(x=>Number.isFinite(x)&&x>=c.start&&x<=c.end)?c.starts:undefined
   return {start:c.start,end:Math.min(duration,c.end),text:c.text,starts:words}
 })
 return {start,end:Math.min(duration,end),style,scene,size,y,force,cues:rows}
}
export function rangeCues({cues,start,end}){
 return cues.filter(c=>c.text.trim()&&c.end>start&&c.start<end).map(c=>({...c,start:Math.max(c.start-start,0),end:Math.min(end,c.end)-start}))
}

export const typefaces=['','onest','oswald','unbounded','manrope','montserrat','rubik','comfortaa','playfair-display','raleway','commissioner','jetbrains-mono','mulish','source-serif-4','russo-one','stalinist-one','alumni-sans','neucha']
export const effects={title:'Крупный титр',tag:'Подпись',poster:'Заставка',pulse:'Импульс',flash:'Засветка',photo:'Фото',cover:'Фото на весь кадр'}
export const aspects={'original':'Исходный','9:16':'9:16','1:1':'1:1','16:9':'16:9','4:5':'4:5'}
export const length=cuts=>cuts.reduce((d,c)=>d+c.end-c.start,0)
export function segments(cuts){
 let cursor=0
 return cuts.map((c,i)=>{
   const at=cursor;cursor+=c.end-c.start
   return {...c,i,at,until:cursor}
 })
}
export function frameAt(cuts,t){
 const spans=segments(cuts)
 const row=spans.find(c=>t<c.until-.000001)||spans.at(-1)
 return {...row,source:Math.min(row.end,row.start+Math.max(0,t-row.at))}
}
export function remap(plan){
 const rows=[]
 for(const c of segments(plan.cuts)){
   for(const cue of plan.cues){
     if(!cue.text.trim()||cue.end<=c.start||cue.start>=c.end)continue
     const start=Math.max(cue.start,c.start)+c.at-c.start,end=Math.min(cue.end,c.end)+c.at-c.start
     const last=rows.at(-1)
     if(last&&Math.abs(start-last.end)<.00001&&last.text===cue.text)last.end=end
     else if(end-start>.001)rows.push({text:cue.text,start:Math.max(0,start),end})
   }
 }
 return rows
}
export function makePlan(d,audio=false){
 return {style:0,scene:0,force:false,y:audio?.816:.774,size:1,cues:[],cuts:[{start:0,end:d,volume:1}],inserts:[],font:'',color:'#ffffff',weight:0,captions:true,aspect:'original',musicGain:.22,offset:0,voice:1,enhance:false,edits:[],manual:0,assistant:0,engine:'',imported:false}
}
function number(v,lo,hi){
 if(!Number.isFinite(v)||v<lo||v>hi)throw Error('Проверьте границы и числовые параметры монтажа')
 return v
}
export function verify(p,d){
 const checked=validate({...p,start:0,end:d},d)
 if(!Array.isArray(p.cuts)||p.cuts.length===0||p.cuts.length>160)throw Error('В монтаже должно быть от 1 до 160 фрагментов')
 if(!Array.isArray(p.inserts)||p.inserts.length>250)throw Error('В монтаже слишком много вставок')
 if(!typefaces.includes(p.font)||!Object.hasOwn(aspects,p.aspect)||!/^#[0-9a-f]{6}$/i.test(p.color))throw Error('Проверьте шрифт, цвет и формат кадра')
 const interval=x=>{
   const start=number(x.start,0,d),end=Math.min(d,number(x.end,start,d+.02))
   if(end-start<.0499)throw Error('Минимальная длина фрагмента 0,05 с')
   return {start,end}
 }
 const cuts=p.cuts.map(c=>({...interval(c),volume:number(c.volume,0,1)}))
 if(length(cuts)>Math.max(d*4,d+180))throw Error('Слишком много повторов')
 const inserts=p.inserts.map(c=>{
   if(!Object.hasOwn(effects,c.type)||typeof c.text!=='string'||c.text.length>130)throw Error('Проверьте вид вставки и длину текста')
   return {...interval(c),type:c.type,text:c.text}
 })
 return {...makePlan(d),style:checked.style,scene:checked.scene,force:checked.force,y:checked.y,size:checked.size,cues:checked.cues,cuts,inserts,
   aspect:p.aspect,font:p.font,color:p.color,weight:number(p.weight,0,900),captions:p.captions!==false,
   musicGain:number(p.musicGain,0,1),offset:number(p.offset,-86400,86400),voice:number(p.voice,0,1),enhance:!!p.enhance,
   edits:['cut','sound','picture'].filter(x=>Array.isArray(p.edits)&&p.edits.includes(x)),manual:number(p.manual,0,1e8),assistant:number(p.assistant,0,1e8),engine:String(p.engine||'').slice(0,40),imported:!!p.imported}
}
export function autoCut(cuts,gaps,margin=.13){
 const result=[]
 for(const c of cuts){
   let start=c.start
   for(const gap of gaps){
     if(gap.end<=start||gap.start>=c.end)continue
     const left=Math.max(start,gap.start+margin),right=Math.min(c.end,gap.end-margin)
     if(right-left<.14)continue
     if(left-start>=.08)result.push({...c,start,end:left})
     start=right
   }
   if(c.end-start>=.08)result.push({...c,start})
 }
 if(!result.length||result.length>160)throw Error('Измените порог паузы')
 return result
}
export function toSize(w,h,aspect){
 const ratio=aspect==='original'?w/h:Number(aspect.split(':')[0])/Number(aspect.split(':')[1])
 const factor=aspect==='original'?Math.min(1,1920/Math.max(w,h))*h:ratio>1?1080:Math.min(1920,1080/ratio)
 return [ratio*factor,factor].map(x=>2*Math.max(1,Math.round(x/2)))
}
export function eligible(p,mode){
 if(mode==='srt')return true
 if(!p.manual)return false
 return p.edits.some(x=>x==='cut'||(x==='sound'?mode!=='silent':mode!=='wav'))
}
export function fromSrt(text,d){
 const parse=s=>s.split(':').reduce((n,v)=>n*60+Number(v.replace(',','.')),0)
 const rows=String(text).trim().replace(/\r/g,'').split(/\n\s*\n/).map(block=>{
   const lines=block.split('\n'),i=lines.findIndex(x=>x.includes('-->'))
   if(i<0)throw Error('Проверьте формат SRT')
   const [start,end]=lines[i].split('-->').map(s=>parse(s.trim().split(/\s/)[0]))
   return {start,end,text:lines.slice(i+1).join(' ').replace(/<\/?[ibu]>/gi,'')}
 })
 return verify({...makePlan(d),cues:rows},d).cues
}
