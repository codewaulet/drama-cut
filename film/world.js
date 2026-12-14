import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {CatPlayer} from '../assets/player.js'
import {decorate} from './worlds.js'
const {sin,cos,PI}=Math,tau=2*PI
const clip=x=>Math.min(1,Math.max(0,x)),ease=(x,a,b)=>T.MathUtils.smoothstep(x,a,b)
const wrap=(x,w)=>(x+w*20+w/2)%w-w/2
const burst=(t,a,width=.5)=>Math.exp(-(((t-a)/width)**2))
const palette=[
 ['#258bc6','#ffe3aa','#126a76','#ff8645','#fff5a8'],
 ['#181333','#eb7b83','#25233d','#ff4c34','#ffd085'],
 ['#150d3b','#8051d0','#292442','#ff8259','#92eaff'],
 ['#096891','#36e4d7','#155074','#fa667d','#bcffdb'],
 ['#18132d','#a05aab','#2e2342','#ff3659','#ffb9cf'],
 ['#ee88b1','#fff3ad','#b25464','#9fdfef','#fff0e4'],
 ['#101019','#de402a','#212127','#fc482a','#f7eeaa'],
 ['#101c48','#79ead9','#4779a1','#bffaff','#ffdea0'],
 ['#be4d40','#ffce71','#994427','#e66a2d','#ffe494'],
 ['#251018','#a76c47','#301927','#e99a36','#ffe4a0']
]
export async function create(){
 const [model,catalog]=await Promise.all([new GLTFLoader().loadAsync('../assets/Motion.glb'),fetch('../assets/catalog.json').then(r=>r.json())])
 const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',alpha:true})
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 renderer.toneMapping=T.AgXToneMapping;renderer.toneMappingExposure=1.36
 const cat=new CatPlayer(model,catalog)
 cat.model.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true}})
 let cur
 return {set(id,w,h,narrative=true){
   if(cur){cur.scene.remove(cat.model);cur.dispose()}
   renderer.setSize(w,h)
   cur=build(id,w,h,renderer,cat,catalog,narrative)
 },frame(t,ctx){cur.frame(t,ctx)}}
}
function build(id,w,h,renderer,cat,catalog,narrative){
 let seed=97*id+221
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,w/h,.03,32)
 const [top,bottom,floor,accent,lamp]=palette[id]
 const fog=new T.Fog(bottom,6,12);scene.fog=fog
 const ticks=[],on=f=>ticks.push(f)
 const assets=new Map()
 const cache=(key,f)=>{if(!assets.has(key))assets.set(key,f());return assets.get(key)}
 const add=(p,o,x=0,y=0,z=0)=>{p.add(o);o.position.set(x,y,z);return o}
 const group=(p,x,y,z)=>add(p,new T.Group(),x,y,z)
 const material=c=>c.isMaterial?c:cache('m'+c,()=>c.startsWith('!')?new T.MeshBasicMaterial({color:c.slice(1),toneMapped:false}):new T.MeshStandardMaterial({color:c,roughness:.48,metalness:.1}))
 const mesh=(p,g,c,x,y,z)=>add(p,new T.Mesh(g,material(c)),x,y,z)
 const box=(p,c,x,y,z,a,b,d,r=0)=>{
   const m=mesh(p,cache(['b',a,b,d,r].join(),()=>r?new RoundedBoxGeometry(a,b,d,2,r):new T.BoxGeometry(a,b,d)),c,x,y,z);return m
 }
 const sphere=(p,c,x,y,z,a,b=a,d=a)=>{
   const m=mesh(p,cache('ball',()=>new T.SphereGeometry(1,32,20)),c,x,y,z);m.scale.set(a,b,d);return m
 }
 const cyl=(p,c,x,y,z,r,h,rt=r,n=40)=>mesh(p,cache(['c',rt,r,h,n].join(),()=>new T.CylinderGeometry(rt,r,h,n)),c,x,y,z)
 const ring=(p,c,x,y,z,r,b=.02)=>mesh(p,cache(['t',r,b].join(),()=>new T.TorusGeometry(r,b,12,72)),c,x,y,z)
 const wire=(p,c,arr,r=.012)=>{
   const curve=new T.CatmullRomCurve3(arr.map(a=>new T.Vector3(...a)))
   return mesh(p,new T.TubeGeometry(curve,36,r,8),c,0,0,0)
 }
 function texture(w,h,draw){
   const el=document.createElement('canvas');el.width=w;el.height=h;draw(el.getContext('2d'),w,h)
   const tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;return tex
 }
 const halo=texture(128,128,c=>{
   const g=c.createRadialGradient(64,64,0,64,64,64)
   for(const [a,b] of [[0,1],[.12,.65],[.38,.22],[.79,.035],[1,0]])g.addColorStop(a,'rgba(255,255,255,'+b+')')
   c.fillStyle=g;c.fillRect(0,0,128,128)
 })
 function glow(p,c,x,y,z,a,b=a,k=.6){
   const m=cache('l'+c+k,()=>new T.SpriteMaterial({map:halo,color:c,depthWrite:false,opacity:k,blending:T.AdditiveBlending,transparent:true,toneMapped:false,fog:false}))
   const o=add(p,new T.Sprite(m),x,y,z);o.scale.set(a,b,1);return o
 }
 function label(p,text,x,y,z,a,c='#fff',font='unbounded'){
   const map=cache('sign'+text+c+font,()=>texture(1024,256,(g,w,h)=>{
     g.font='900 200px '+font;g.letterSpacing='-7px';g.textAlign='center';g.textBaseline='middle'
     g.fillStyle=c;g.translate(512,135)
     const s=Math.min(1,985/g.measureText(text).width);g.scale(s,s);g.fillText(text,0,0)
   }))
   return mesh(p,cache('plate'+a,()=>new T.PlaneGeometry(a,a/4)),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}),x,y,z)
 }
 function record(p,x,y,z,s=1,c=accent){
   const g=group(p,x,y,z);g.scale.setScalar(s)
   cyl(g,'#181725',0,0,0,.49,.075,.49,72).rotation.x=PI/2
   for(let j=0;j<7;j++)ring(g,j%3?'#3e3a52':'#71667a',0,0,.037,.24+j*.038,.006)
   cyl(g,c,0,0,.044,.208,.02).rotation.x=PI/2
   cyl(g,'#221b2c',0,0,.062,.032,.02).rotation.x=PI/2
   box(g,'!#fff9e6',0,.103,.057,.18,.028,.01)
   return g
 }
 const ambient=add(scene,new T.HemisphereLight('#fff8f9','#abaed0',1.64))
 const light=(c,i,x,y,z)=>add(scene,new T.DirectionalLight(c,i),x,y,z)
 const key=light('#fff1df',2.45,-1.7,3.8,2.4)
 key.castShadow=true;Object.assign(key.shadow.camera,{top:1.75,bottom:-1.55,left:-1.7,right:1.7,near:.1,far:9})
 key.shadow.mapSize.set(1024,1024);key.shadow.bias=-.0002;key.shadow.normalBias=.003;key.shadow.radius=3;key.shadow.camera.updateProjectionMatrix()
 const rim=light(lamp,4.2,1.3,2,-1.9)
 light('#cedcff',.97,1.9,1,2.1);light(accent,2.7,-1,1,-1.9)
 const road=box(scene,floor,0,-.112,0,14,.2,3.25,.04)
 road.material=road.material.clone();road.receiveShadow=true
 const strip=group(scene)
 for(let i=0;i<18;i++){
   const line=box(strip,'#181622',0,-.01,0,.013,.004,3.2)
   on((t,d)=>line.position.x=wrap(i*.55-d,9.9))
 }
 for(let s of [-1,1]){
   const edge=box(strip,'!'+lamp,0,-.008,s*.7,15,.006,.02)
   glow(strip,lamp,0,.02,s*.7,4,.065,.28)
 }
 const shade=mesh(scene,new T.PlaneGeometry(1.63,1.05),new T.MeshBasicMaterial({map:halo,color:0x100b1f,transparent:true,depthWrite:false,opacity:.87,toneMapped:false}),0,-.004,0)
 shade.rotation.x=-PI/2
 scene.add(cat.model)
 // Place feet in world space by integrating the authored gait, independently of camera motion.
 const choices=[
   ['Walk','Strut','Run','Walk','Jump','Hug','Run','Win'],
   ['Strut','Walk','Skate','Run','Spin','Hello','Sprint','Groove'],
   ['Walk','Float','Run','Strut','Tuck','Wink','Sprint','Star'],
   ['Walk','Skate','Float','Walk','Spin','Hug','Run','Joy'],
   ['Strut','Walk','Sprint','Sneak','Jump','Nod','Run','HighFive'],
   ['Walk','Strut','Run','Walk','Star','Hug','Sprint','DoubleHop'],
   ['Strut','Groove','Skate','Walk','Spin','Disco','Run','Bounce'],
   ['Walk','Skate','Run','Skate','Jump','Hello','Skate','Bow'],
   ['Walk','Strut','Sprint','Sneak','Tuck','Shrug','Run','Wink'],
   ['Strut','Walk','Run','Strut','Spin','Clap','Sprint','Bow']
 ][id]
 const [walk,cruise,launch,worry,leap,love,race,win]=choices
 const plan=[[0,'Look',1,0],[.73,walk,walk==='Walk'?6:5,1.14],[7.24,'Shake',1,0],[9.2,cruise,cruise==='Walk'?5:cruise==='Float'?2:cruise==='Strut'?4:3,1.02],[14.58,launch,launch==='Run'?9:launch==='Sprint'?10:launch==='Float'?2:3,1.22],[20.54,worry,worry==='Walk'?4:worry==='Strut'?3:worry==='Sneak'?3:2,1.06],[25.13,leap,1,.4],[27.23,love,1,-.09],[29.21,'Listen',1,.15],[31.86,race,race==='Skate'?2:race==='Sprint'?8:7,1.1],[36.33,win,1,0]]
 let travel=0
 const segments=plan.map(([start,name,cycles,yaw],i)=>{
   const end=plan[i+1]?.[0]??38.34,clip=catalog.clips.find(c=>c.id===name)
   const distance=travel
   const span=(clip.speed||({Skate:.92,Float:.5}[name]||0))*clip.frames/24*cycles
   travel+=span
   return {name,start,end,cycles,yaw,distance,span,frames:clip.frames}
 })
 cat.load({version:1,items:plan.map(([name0,id,repeat])=>({id,repeat})),blend:5})
 const at=t=>segments.findLast(s=>s.start<=t)
 const km=t=>{const s=at(t);return s.distance+s.span*clip((t-s.start)/(s.end-s.start-.2))}
 function pose(t){
   const s=at(t),i=segments.indexOf(s),row=cat.track.rows[i],prev=segments[i-1]
   const u=clip((t-s.start)/(s.end-s.start-.2))
   const facing=T.MathUtils.lerp(prev?.yaw||0,s.yaw,ease(t,s.start-.02,s.start+.49))
   const f=row.start+(row.end-row.start)*u+row.gap*clip((t-s.end+.2)/.2)
   cat.manual={yaw:-facing*12+sin(2.45*t)*5,pitch:sin(t*3)*2-6*burst(t,30.4),blink:burst(t%3.55,2.17,.071),ears:sin(t*4)*3,tail:sin(t*4)*.68}
   cat.seek(f);cat.model.rotation.y=facing
   const jump=burst(t,26.24,.44)+burst(t,37.34,.4)*Number(win==='Star')
   shade.material.opacity=.95-.71*jump
   const close=(1-ease(t,.25,1.36))*.54+burst(t,8.83,.56)*.555+burst(t,19.99,.53)*.21+burst(t,24.34,1)*.12+burst(t,28.28,.72)*.17+burst(t,30.45,.78)*.19
   const dist=6.33*(1-close)+.18*sin(t*1.04+id)+.62*jump
   const height=.817+close*.64+.18*jump+.025*sin(2*t)
   const ang=.11*sin(.74*t+id)+.15*burst(t,12.6,1.4)-.21*burst(t,17.1,1.6)+.14*burst(t,26,1)
   const tilt=.066+.035*cos(t*.77+id)+.08*burst(t,16.3,1.7)
   const lead=.115*facing
   camera.position.set(lead+dist*sin(ang),height+dist*tilt,dist*cos(ang))
   camera.lookAt(lead,height,0)
   camera.rotateZ(.008*sin(t*2)+.052*burst(t,26.27,.45)-.035*burst(t,8.8,.22))
 }
 const kit={id,scene,group,add,box,cyl,mesh,material,sphere,ring,record,wire,glow,label,on,km,rnd,wrap,top,bottom,floor,accent,lamp,texture,road,strip}
 decorate(kit)
 if(narrative)story(kit)
 // Deterministic dust, bokeh and confetti. Projected separately from the captions.
 const sparks=Array.from({length:104},()=>[rnd(),rnd(),rnd(),rnd()])
 const ink=document.createElement('canvas');ink.width=ink.height=192
 const ic=ink.getContext('2d')
 for(let i=0;i<18500;i++){ic.fillStyle=rnd()>.5?'#000':'#fff';ic.fillRect(rnd()*192,rnd()*192,1,1)}
 let pattern
 const mix=(a,b,u)=>new T.Color(a).lerp(new T.Color(b),u)
 function frame(t,ctx){
   pose(t)
   const distance=km(t)
   const storm=Math.max(1-ease(t,8.64,9.2),ease(t,20.72,21.8)*(1-ease(t,26.48,27.34)))
   fog.color.copy(mix(bottom,'#682936',storm));fog.near=camera.position.length()-.08;fog.far=fog.near+7.5-2*storm
   rim.color.copy(mix(lamp,'#ff4321',storm))
   key.intensity=2.48-.48*storm
   road.material.color.copy(mix(floor,'#27232d',storm))
   for(const fn of ticks)fn(t,distance,storm)
   renderer.render(scene,camera)
   const gradient=ctx.createLinearGradient(0,0,0,h*.72)
   gradient.addColorStop(0,'#'+mix(top,'#23182d',storm).getHexString())
   gradient.addColorStop(.85,'#'+fog.color.getHexString())
   ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h)
   ctx.drawImage(renderer.domElement,0,0)
   ctx.save();ctx.scale(w/1080,h/1920)
   const vignette=ctx.createRadialGradient(540,715,348,540,805,1215)
   vignette.addColorStop(0,'rgba(6,5,16,0)');vignette.addColorStop(1,'rgba(6,4,13,.64)')
   ctx.fillStyle=vignette;ctx.fillRect(0,0,1080,1920)
   for(const [x,y,z,v] of sparks){
     const u=(x*1080+1080*100-distance*137*(.3+z)+40*sin(t+v*60))%1080
     const cy=(y*1920+1920*100+(id===4?2100:id===7?178:-119)*t*(z+.3))%1920
     if(cy>1550||Math.abs(u-540)<310&&cy>480&&cy<1300)continue
     ctx.fillStyle=storm>.5?(id===7?'#ffe9c9':'#ffb274'):(id===4?'#ffc6d8':lamp)
     ctx.globalAlpha=(.4+.3*sin(t*3+x*400))*(.48+v*.45)
     ctx.beginPath();ctx.ellipse(u,cy,1+z*z*5,id===4?22:1+5*z*z,.24,0,tau);ctx.fill()
   }
   for(const start of [8.78,18.75,26.58,36.64]){
     const f=(t-start)/1.9
     if(f<0||f>1)continue
     for(const [x,y,z,v] of sparks){
       const xx=540+Math.cos(tau*x)*1160*f*(.45+y),yy=870+Math.sin(tau*x)*1260*f-1030*f+1700*f*f
       if(Math.abs(xx-540)<220&&yy>430&&yy<1080)continue
       ctx.save();ctx.translate(xx,yy);ctx.rotate(v*30*f);ctx.globalAlpha=(1-f)*.94;ctx.fillStyle=[lamp,accent,'#fff','#ffcf59'][Math.floor(v*4)]
       ctx.fillRect(0,0,9*sin(f*15+v*60),10+12*z);ctx.restore()
     }
   }
   ctx.restore()
   const flash=.55*burst(t,8.84,.086)+.22*burst(t,26.83,.14)+.24*burst(t,36.54,.12)
   ctx.save();ctx.fillStyle='#ffedde';ctx.globalAlpha=flash;ctx.fillRect(0,0,w,h)
   pattern||=ctx.createPattern(ink,'repeat');ctx.fillStyle=pattern;ctx.globalAlpha=.026;ctx.fillRect(0,0,w,h);ctx.restore()
 }
 return {frame,scene,dispose(){
   const trash=new Set([...assets.values(),halo])
   scene.traverse(o=>{if(o.geometry)trash.add(o.geometry);if(o.material){trash.add(o.material);if(o.material.map)trash.add(o.material.map)}})
   trash.forEach(x=>x.dispose());key.shadow.dispose()
 }}
}
function story({id,scene,group,box,cyl,sphere,ring,record,wire,glow,label,on,km,rnd,accent,lamp}){
 const ink='#211c33',cream='#fff0ce',red='#f44336',gold='#ffae27'
 // The props follow the voice track. They enter along the direction of travel.
 function cue(a,b,height=1.94,size=1){
   const g=group(scene,0,height,-.64)
   const featured={
     1:[2.48,6.34,14.78,16.85,21.28,27.43,29.33],
     3:[1.05,2.48,10.3,14.78,21.28,24.77,27.43,29.33,36.53],
     4:[2.48,4.49,14.78,16.85,24.77,27.43,29.33,34.56],
     6:[1.05,2.48,6.34,14.78,21.28,27.43,29.33,36.53],
     9:[2.48,4.49,10.3,14.78,21.28,27.43,29.33,36.53]
   }
   if(featured[id]&&!featured[id].includes(a)){g.visible=false;return g}
   on((t,d)=>{
     g.visible=t>a-.29&&t<b+.28
     if(!g.visible)return
     const intro=1-ease(t,a-.29,a+.2),exit=ease(t,b-.22,b+.28)
     g.position.x=(intro-exit)*1.78+.12*sin(2*t+id)-.08*(d-km((a+b)*.5))
     g.position.y=height+.044*sin(t*4)+.09*(intro+exit)
     g.rotation.y=sin(t*3+id)*.23;g.rotation.z=cos(t*3)*.07-.38*intro+.46*exit
     g.scale.setScalar(.91*size*(1-.46*(intro+exit)))
   })
   glow(g,lamp,0,0,-.31,1.56,1.05,.42)
   return g
 }
 function paper(g,stamp=false){
   box(g,cream,0,0,0,.49,.61,.048,.03)
   for(let j=0;j<5;j++)box(g,ink,-.02,.105-j*.058,.028,j===4?.23:.33,.014,.006)
   box(g,ink,-.07,.202,.028,.23,.033,.006)
   const stampGroup=group(g,.116,-.143,.045)
   ring(stampGroup,red,0,0,.002,.094,.012)
   for(const a of [-1,1])box(stampGroup,red,0,0,.005,.12,.02,.008).rotation.z=a*.79
   if(stamp)on(t=>stampGroup.scale.setScalar(ease(t,3.01,3.19)*(1+.47*burst(t,3.17,.071))))
 }
 const captive=cue(1.05,2.38,1.94,.83)
 record(captive,0,0,0,.82,red)
 for(let i=-6;i<=6;i++){
   let chain=ring(captive,i%2?'#96979e':'#c6af8a',i*.123,-.01+i*i*.005,.11,.08,.019)
   chain.scale.y=i%2?.28:.78
 }
 box(captive,red,0,-.105,.18,.26,.23,.073,.047)
 ring(captive,gold,0,.012,.16,.085,.025)
 sphere(captive,ink,0,-.082,.222,.036)
 box(captive,ink,0,-.13,.221,.032,.065,.01)
 paper(cue(2.48,4.2,1.92,1.12),true)
 const conveyor=cue(4.49,6.31,1.95)
 for(let i=0;i<3;i++){
   const r=record(conveyor,(i-1)*.39,0,-Math.abs(i-1)*.08,i===1?.71:.51,[gold,red,'#92dced'][i])
   on(t=>{r.rotation.z=-t*3;r.position.y=.068*sin(t*5+i*1.6)})
 }
 const zero=cue(6.34,7.53,1.92)
 cyl(zero,gold,0,0,0,.332,.094).rotation.x=PI/2
 ring(zero,'#ffec93',0,0,.05,.29,.021);label(zero,'0 ₽',0,0,.071,1.06,ink)
 const partners=cue(10.3,14.18,1.92)
 for(const i of [-1,1]){
   const r=record(partners,i*.287,0,0,.56,i===1?accent:lamp)
   on(t=>{r.rotation.z=t*i*2;r.position.x=i*(.305+.085*sin(t*5));r.position.y=.045*cos(t*4)*i})
 }
 wire(partners,'!'+lamp,[[-.48,-.02,-.04],[-.3,-.338,-.09],[0,-.045,.04],[.3,.337,.09],[.48,0,.12]],.024)
 const cal=cue(14.78,16.59,1.93,1.06)
 box(cal,cream,0,0,0,.76,.535,.081,.055)
 box(cal,red,0,.191,.04,.765,.178,.08,.041)
 for(let i=-2;i<3;i++){
   cyl(cal,ink,i*.137,.255,.077,.022,.15)
   for(let j=0;j<2;j++)box(cal,i===1&&!j?red:'#746986',i*.132,-j*.12-.018,.046,.078,.073,.022,.008)
 }
 ring(cal,red,.132,-.018,.068,.075,.014)
 const rocket=cue(16.85,19.86,1.92,.84)
 const body=group(rocket)
 sphere(body,cream,0,.02,0,.2,.409,.2)
 sphere(body,red,0,.29,0,.161,.191,.161)
 for(const i of [-1,1])sphere(body,red,i*.18,-.21,0,.082,.214,.12).rotation.z=i*.45
 sphere(body,'#274462',0,.055,.18,.13,.13,.07)
 ring(body,accent,0,.055,.218,.12,.023)
 const fire=sphere(body,'!#fff596',0,-.413,0,.099,.18,.08)
 glow(body,'#ff631d',0,-.4,0,.7,.74,.98)
 on(t=>{body.rotation.z=-.66+.22*sin(t*3);body.position.y=2*ease(t,18.75,19.54);fire.scale.y=.21+.066*sin(t*38)})
 const money=cue(21.28,24.69,1.97)
 for(let i=-1;i<=1;i++){
   const coin=group(money,i*.41,0,0)
   cyl(coin,gold,0,0,0,.224,.069).rotation.x=PI/2
   ring(coin,'#ffec93',0,0,.035,.188,.014);label(coin,'₽',0,0,.04,1.22,ink)
   on(t=>{coin.rotation.y=1.36*sin(t*4+i);coin.position.y=.103*cos(t*5+i)+.8*ease(t,24.17+i*.12,24.76+i*.12)})
 }
 const yarn=cue(24.77,26.24,2.03)
 sphere(yarn,red,0,0,0,.245)
 for(let i=0;i<10;i++)ring(yarn,i%2?'#fe7260':'#ee5147',0,0,0,.246,.012).rotation.set(i*.3,.4*i,i*.2)
 wire(yarn,red,[[.13,-.17,0],[.32,-.27,0],[.48,-.2,0],[.9,-.35,0]],.018)
 const friends=cue(27.43,29.24,1.84,.85)
 for(let s of [-1,1]){
   const pet=group(friends,.31*s,0,0)
   const c=s===1?cream:'#ffad58'
   sphere(pet,c,0,0,0,.263,.21,.205)
   for(let u of [-1,1]){
     if(s>0){
       sphere(pet,c,u*.114,.224,-.048,.081,.209,.081).rotation.z=-u*.18
       sphere(pet,'#ff8596',u*.12,.25,.006,.04,.135,.041).rotation.z=-u*.18
     }else cyl(pet,c,u*.17,.176,0,.111,.215,0,4).rotation.z=-u*.32
     sphere(pet,ink,u*.093,0,.201,.026,.037,.021)
     sphere(pet,'#fa7f73',u*.132,-.051,.174,.039,.018,.013)
   }
   sphere(pet,ink,0,-.03,.206,.025,.02,.018)
   on(t=>pet.position.y=.08*sin(t*6+s))
 }
 const inspect=cue(29.33,31.89,1.91)
 paper(inspect)
 const glass=group(inspect,0,0,.17)
 ring(glass,ink,0,0,.025,.178,.035)
 ring(glass,'!#9feaff',0,0,.044,.155,.01)
 box(glass,ink,.192,-.192,.02,.062,.243,.051,.02).rotation.z=.785
 on(t=>{glass.position.x=sin(t*4)*.164;glass.position.y=cos(4*t)*.111})
 const up=cue(32.65,34.49,1.92)
 for(let j=-1;j<2;j++){
   const mark=group(up,j*.28,0,0)
   for(let s of [-1,1])box(mark,'!'+lamp,0,s*.091,0,.091,.295,.073,.029).rotation.z=s*.78
   on(t=>mark.position.x=j*.28+.058*sin(t*8-j))
 }
 const album=cue(34.56,36.31,1.93)
 const vinyl=record(album,.179,0,-.084,.68,lamp)
 on(t=>{vinyl.rotation.z=t*4;vinyl.position.x=.178+.093*sin(t*4)})
 box(album,accent,-.175,0,0,.693,.693,.044,.012)
 label(album,'DR',-.175,0,.031,1.47)
 const end=cue(36.53,39.4,1.97,1)
 for(const i of [-1,1])cyl(end,ink,.25*i,.244,0,.146,.267,0,4).rotation.z=-i*.4
 const logo=record(end,0,0,0,.83,accent)
 label(end,'DR',0,0,.085,1.11)
 on(t=>logo.rotation.z=(t-37.6)*1.6)
}
