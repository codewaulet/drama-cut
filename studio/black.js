// DRAMA Black. Same coordinates, timing and assets in the gallery, preview and export.
const pictures=new Map()
const files={portrait:'portrait-640',session:'session-640',listen:'listening',invite:'invite',dj:'dj',standing:'standing'}
export async function loadBlack(){
 await Promise.all(Object.entries(files).map(async([key,file])=>{
   const im=new Image()
   im.src=new URL('../assets/black/'+file+'.webp',import.meta.url).href
   await im.decode()
   pictures.set(key,im)
 }))
}
const recipes=[
 ['Портрет','portrait','ТВОЙ ЗВУК.','ТВОИ ПРАВИЛА.'],
 ['В студии','session','СЛУШАЕМ','Новый трек'],
 ['Приглашение','invite','ЗАЛЕТАЙ','на прослушивание'],
 ['За пультом','dj','В ЭФИРЕ','DRAMA RECORD'],
 ['В наушниках','listen','НА ПОВТОРЕ','с первого такта'],
 ['В полный рост','standing','УВИДИМСЯ','на площадке'],
 ['Подчеркнуть','marker','Главное'],
 ['Обвести','orbit','В фокусе'],
 ['Сердце','heart',''],
 ['Указатель','arrow','Сюда'],
 ['Ушки','rabbit',''],
 ['Взгляд','eyes',''],
 ['Осциллограмма','wave',''],
 ['Эхо','echo','СЛЫШИШЬ?'],
 ['Навести фокус','focus','REC','Запись'],
 ['Две строки','lyrics','СВОЙ ЗВУК.','СВОИ ЛЮДИ.'],
 ['Счётчик','counter','100%','готово'],
 ['Серебро','sweep','НОВЫЙ РЕЛИЗ'],
 ['Проигрыватель','record','ТРЕК 01','DRAMA RECORD']
]
const moves=[['Наезд','push'],['Проезд','pan'],['Дыхание','breathe'],['Отъезд','pull']]
export const blackTemplates=[
 ...recipes.map(([name,motif,text,detail=''])=>[name,null,'print',{motif,text,detail,accent:'#f5f5f5',y:.2,scale:.82}]),
 ...moves.map(([name,motif])=>[name,null,'camera',{motif,text:name,strength:.12}])
]
const markers=['marker','orbit','heart','arrow','rabbit','eyes','wave']
export const collection=g=>g.type==='camera'?'camera':g.type!=='print'?'classic':markers.includes(g.motif)?'marker':Object.hasOwn(files,g.motif)?'black':'type'
export const recipeName=g=>g.paths?.length?'Рисунок':[...recipes,...moves].find(r=>r[1]===g.motif)?.[0]
const unit=t=>Math.max(0,Math.min(1,t))
const smooth=t=>unit(t)**2*(3-2*unit(t))
const out=k=>1-(1-unit(k))**3
const tau=Math.PI*2
export function cameraFrame(ctx,t,graphics){
 const g=graphics.findLast(g=>g.type==='camera'&&t>=g.start&&t<g.end)
 if(!g)return
 const k=(t-g.start)/(g.end-g.start),a=g.strength*g.opacity
 const phase=g.motif==='pull'?1-k:k
 const envelope=g.motif==='breathe'?Math.sin(Math.PI*k)**2:
   g.motif==='pan'?smooth(k/.26)*smooth((1-k)/.26):smooth(phase/.62)*smooth((1-phase)/.28)
 const z=1+a*envelope
 const {width:w,height:h}=ctx.canvas
 const shift=g.motif==='pan'?(smooth(k)-.5)*.88:0
 ctx.translate(w*(1-z)*(.5+shift),h*(1-z)*.42)
 ctx.scale(z,z)
}
export function cameraTile(ctx,g,k){
 const {width:w,height:h}=ctx.canvas
 const im=pictures.get('session')
 ctx.save()
 cameraFrame(ctx,k,[{...g,start:0,end:1,strength:.32}])
 if(im)ctx.drawImage(im,0,(h-w*im.height/im.width)*.5,w,w*im.height/im.width)
 ctx.restore()
 ctx.strokeStyle='#ffffffc9';ctx.lineWidth=w*.007
 corners(ctx,w/2,h/2,w*.775,h*.68,w*.054)
}
function corners(c,x,y,w,h,r){
 for(const i of [-1,1])for(const j of [-1,1]){
   const X=x+i*w/2,Y=y+j*h/2
   c.beginPath();c.moveTo(X-i*r,Y);c.lineTo(X,Y);c.lineTo(X,Y-j*r);c.stroke()
 }
}
function label(c,s,x,y,size,limit,color,align='center',family='unbounded',weight=890){
 if(!s)return
 c.font=weight+' '+size+'px '+family
 c.letterSpacing=-size*(family==='unbounded'?.065:.035)+'px'
 c.textAlign=align;c.fillStyle=color
 c.fillText(s,x,y,limit)
}
function box(c,x,y,w,h,r,fill){
 c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill()
}
function glint(c,x,y,r){
 c.save();c.translate(x,y)
 c.beginPath();c.moveTo(0,-r)
 for(let i=0;i<4;i++){c.quadraticCurveTo(0,0,r,0);c.rotate(Math.PI/2)}
 c.fillStyle='#fff';c.fill();c.restore()
}
const curve=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n))
const oval=(x,y,w,h,angle=0)=>curve(56,k=>{
 const a=k*tau-.47
 return [x+Math.cos(a)*w,y+Math.sin(a)*h+Math.cos(a)*angle]
})
const shapes={
 orbit:[curve(74,k=>{const a=k*6.86-1.08;return [385*Math.cos(a)-23*k,121*Math.sin(a)-27*Math.cos(a)+14*k]})],
 marker:[curve(44,k=>[-346+681*k,70-23*k+7*Math.sin(k*7)])],
 arrow:[curve(32,k=>[-275+k*554,70+65*Math.sin(k*3.1)-51*k]),[[170,18],[283,14],[267,107]]],
 heart:[curve(88,k=>{const a=k*tau;return [180*Math.sin(a)**3,-11*(13*Math.cos(a)-5*Math.cos(a*2)-2*Math.cos(a*3)-Math.cos(a*4))]})],
 eyes:[oval(-105,0,89,116),oval(105,0,89,116),oval(-72,12,16,37),oval(138,12,16,37)],
 wave:[curve(95,k=>[-380+k*760,(.14+.86*Math.sin(k*Math.PI))*Math.sin(k*52)*(92+45*Math.sin(k*10))])],
 rabbit:[[
  ...curve(16,k=>[-148+77*k,-36-152*Math.sin(k*Math.PI)-5*k-65*Math.sin(k*tau)*.44]),
  [-35,-52],[33,-52],[69,-40],
  ...curve(16,k=>[69+80*k,-40-150*Math.sin(k*Math.PI)+26*Math.sin(k*tau)]),
  ...curve(36,k=>[190*Math.cos(k*4.86-.86),54+129*Math.sin(k*4.86-.86)])
 ],[[-78,42],[-78,63]],[[78,42],[78,63]],[[-24,88],[0,105],[24,88]]]
}
function pen(c,x,y,k){
 c.save();c.translate(x,y);c.rotate(-.64+.07*Math.sin(k*12))
 const metal=c.createLinearGradient(0,-19,0,19)
 ;['#6c6d72','#ffffff','#e6e5e9','#acacb0','#58595f'].forEach((col,i)=>metal.addColorStop(i/4,col))
 c.shadowColor='#000b';c.shadowBlur=6;c.shadowOffsetY=3
 box(c,25,-20,173,40,9,metal)
 c.shadowBlur=0;c.shadowOffsetY=0
 box(c,14,-13,25,26,4,'#191a1d')
 c.beginPath();c.moveTo(-2,1);c.lineTo(15,-9);c.lineTo(16,8);c.fillStyle='#fff';c.fill()
 box(c,45,-20,9,40,1,'#111113')
 box(c,181,-20,23,40,7,'#191a1d')
 label(c,'DRAMA',112,0,16,88,'#101011')
 c.restore()
}
// Arc length keeps the tip on the ink, including between unevenly sampled points.
function trace(c,strokes,f,accent){
 const size=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])
 let remaining=0
 for(const line of strokes)for(let i=1;i<line.length;i++)remaining+=size(line[i-1],line[i])
 remaining*=unit(f)
 let tip=strokes[0][0]
 c.strokeStyle=accent;c.lineWidth=15
 for(const line of strokes){
   if(remaining<=0)break
   c.beginPath();c.moveTo(...line[0])
   for(let i=1;i<line.length;i++){
     const a=line[i-1],b=line[i],dist=size(a,b),u=dist?unit(remaining/dist):1
     tip=[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u]
     c.lineTo(...tip);remaining-=dist
     if(remaining<=0)break
   }
   c.stroke()
 }
 return tip
}
function handwriting(c,g,k){
 const paths=g.paths.length?g.paths.map(line=>line.map(([x,y])=>[1000*x-500,540*y-270])):shapes[g.motif]
 const withText=g.text&&!['marker','arrow','orbit'].includes(g.motif)
 const span=g.motif==='rabbit'?.65:g.motif==='marker'?.81:.76
 const f=k/span
 c.save()
 if(withText&&!g.paths.length){c.translate(-240,0);const z=g.motif==='wave'?.56:.79;c.scale(z,z)}
 const [x,y]=trace(c,paths,f,g.accent)
 c.save()
 c.globalAlpha*=1-smooth((k-span+.022)/.107)
 pen(c,x,y,k)
 c.restore();c.restore()
 if(g.text){
   c.save()
   const left=withText?0:-355
   c.beginPath();c.rect(left,-220,(withText?460:730)*out(k/.5),440);c.clip()
   label(c,g.text,withText?221:0,g.detail?-43:-18,withText?78:95,withText?420:655,'#ffffff')
   if(g.detail)label(c,g.detail,withText?221:0,withText?46:151,52,withText?430:640,'#ddd','center','onest',650)
   c.restore()
 }
}

function mascot(c,g,k,f){
 const im=pictures.get(g.motif)
 if(!im)return
 const full=!g.text&&!g.detail,studio=g.motif==='session',portrait=g.motif==='portrait'
 const w=studio?986:968,h=studio?455:404
 c.save()
 if(!full||studio){
   c.shadowColor='#000a';c.shadowBlur=14
   box(c,-w/2,-h/2,w,h,55,'#09090bfd');c.clip();c.shadowBlur=0
   c.strokeStyle='#ffffff38';c.lineWidth=5;c.stroke()
 }
 const height=(studio?645:portrait?455:full?494:380)*(1+.045*k)
 const width=height*im.width/im.height
 const x=full?0:studio?80:portrait?274:260
 const y=(studio?64:portrait?26:0)+38*(1-f)+(full?Math.sin(k*6)*8:0)
 c.drawImage(im,x-width/2,y-height/2,width,height)
 if(!full){
   const veil=c.createLinearGradient(-480,0,240,0)
   veil.addColorStop(0,'#09090b');veil.addColorStop(.57,'#09090bf5');veil.addColorStop(1,'#09090b00')
   c.fillStyle=veil;c.fillRect(-500,-248,1000,496)
   c.translate(-414,0)
   label(c,g.text.toUpperCase(),0,g.detail?-28:0,80,480,g.accent,'left')
   c.globalAlpha*=out((k-.048)/.23)
   label(c,g.detail,1,55+24*(1-out(k/.26)),47,475,'#bdbdc4','left',portrait?'unbounded':'onest',portrait?850:610)
   glint(c,413,-130,14+9*Math.sin(k*6))
 }
 c.restore()
}
function typography(c,g,k,f){
 const a=g.accent,t=g.text.toUpperCase()
 switch(g.motif){
 case 'record': {
   box(c,-473,-162,946,324,164,'#0c0c10f0')
   c.save();c.translate(-300,0);c.rotate(k*tau)
   const steel=c.createConicGradient(0,0,0)
   ;['#161619','#46464a','#19191b','#101011','#55555a','#121214','#161619'].forEach((col,i)=>steel.addColorStop(i/6,col))
   c.fillStyle=steel;c.beginPath();c.arc(0,0,136,0,tau);c.fill()
   c.strokeStyle='#b8b8bf44';c.lineWidth=2
   for(let j=63;j<137;j+=7){c.beginPath();c.arc(0,0,j,0,tau);c.stroke()}
   c.fillStyle=a;c.beginPath();c.arc(0,0,53,0,tau);c.fill()
   c.fillStyle='#111';c.beginPath();c.arc(0,0,9,0,tau);c.fill()
   label(c,'DR',0,-27,20,60,'#111');c.restore()
   label(c,g.text,-101,g.detail?-32:0,75,480,a,'left')
   label(c,g.detail,-98,48,44,455,'#c8c8cf','left','onest',600)
   break
 }
 case 'counter':
   c.strokeStyle='#ffffff40';c.lineWidth=15
   c.beginPath();c.arc(-276,0,140,0,tau);c.stroke()
   c.strokeStyle=a;c.beginPath();c.arc(-276,0,140,-tau/4,-tau/4+tau*out(k/.8));c.stroke()
   glint(c,-276,0,71*f)
   label(c,t.replace(/\d+/,n=>Math.round(Number(n)*out(k/.76))),150,g.detail?-30:0,134,520,a)
   label(c,g.detail,150,82,57,540,'#e2e2e8','center','onest',680)
   break
 case 'focus':
   c.strokeStyle=a;c.lineWidth=10;corners(c,0,0,800-100*f,315-38*f,60)
   label(c,t,0,g.detail?-25:0,114,590,a)
   label(c,g.detail,0,66,50,555,'#ddd','center','onest',630)
   break
 case 'echo':
   for(let i=3;i>=0;i--){
     c.save();c.globalAlpha*=(1-i*.25)**2
     label(c,t,0,-34+i*36*(1+Math.sin(k*6)*.6),103,907,a)
     c.restore()
   }
   label(c,g.detail,0,158,53,805,a,'center','onest',660)
   break
 case 'lyrics':
   for(let i=0;i<2;i++){
     c.save();c.beginPath();c.rect(-500,(i-1)*150,1000,150);c.clip()
     label(c,i?g.detail.toUpperCase():t,-445,(i-.5)*122+(1-out((k-i*.1)/.32))*140,123,895,i?'#afafb5':a,'left')
     c.restore()
   }
   break
 case 'sweep':{
   const edge=k*2000-1000,chrome=c.createLinearGradient(edge-550,0,edge+550,160)
   ;['#c5c6cb','#f9f9ff','#a1a1ab','#ffffff','#babbbe',a].forEach((color,i)=>chrome.addColorStop(i/5,color))
   label(c,t,0,g.detail?-34:0,111,897,chrome)
   label(c,g.detail,0,69,55,825,a,'center','onest',650)
   glint(c,edge,-47,34*Math.sin(k*Math.PI)*unit((475-Math.abs(edge))/65))
   break
 }
 }
}
export function paintBlack(c,g,k,enter){
 const f=Math.max(enter,out(k/.24))
 c.globalAlpha*=f
 if(markers.includes(g.motif)){
   c.shadowColor='#050507bc';c.shadowBlur=4;c.shadowOffsetY=1
   handwriting(c,g,k)
 }else{
   const scale=.94+f*.06
   c.translate(0,32*(1-f));c.scale(scale,scale)
   if(Object.hasOwn(files,g.motif))mascot(c,g,k,f)
   else{
     c.shadowColor='#0009';c.shadowBlur=6
     typography(c,g,k,f)
   }
 }
}
