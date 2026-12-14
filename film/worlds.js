import * as T from 'three'
const {sin,cos,PI}=Math,tau=2*PI
export function decorate(k){
 const {id,scene,group,add,box,cyl,mesh,material,sphere,ring,record,wire,glow,label,on,km,rnd,wrap,top,bottom,floor,accent,lamp,texture,road,strip}=k
 function scroll(n,pitch,z,speed,fn,root=scene){
   for(let i=0;i<n;i++){
     const g=group(root,0,0,z)
     fn(g,i)
     on((t,d)=>g.position.x=wrap(i*pitch-speed*d,n*pitch))
   }
 }
 const sun=group(scene,.82,2.64,-5.7)
 if(id!==6&&id!==9){
   sphere(sun,'!'+lamp,0,0,0,id===8?1.27:.66)
   glow(sun,lamp,0,0,.65,4.9,4.9,.85)
   on(t=>sun.position.y=2.53+.25*sin(t*.4))
 }
 if(id===0||id===5){
   const park=group(scene),mill=group(scene)
   if(!id)on((t,d,storm)=>{park.position.y=-4.5*storm;mill.position.y=-4.5*(1-storm)})
   scroll(11,1.17,-4,.64,(g,i)=>{
     const p=group(g,0,1.43+rnd()*2,0)
     for(let j=-2;j<3;j++)sphere(p,'#ffecdf',j*.208,.07*sin(2*j),0,.41,.145+rnd()*.24,.34)
     on(t=>p.position.x=.47*sin(.34*t+i))
   },park)
   scroll(9,1.18,-2.85,.89,(g,i)=>{
     const h=.71+rnd()*1.08
     sphere(g,id===5?['#fb7969','#ffc2a3'][i%2]:['#107f78','#58bc92'][i%2],0,.01,0,1.34,h,.88)
     for(let j=0;j<4;j++)sphere(g,'#ffe9dc',rnd()-.5,h*(.58+rnd()*.18),.64,.053)
   },park)
   if(!id){
     scroll(9,1.12,-1.47,1,(g,i)=>{
       const h=.4+rnd()*1.18
       cyl(g,'#663128',0,h*.5,0,.061,h)
       for(let j=0;j<3;j++)sphere(g,['#dd5535','#ffbf3e','#59ba6e'][i%3],(j-1)*.18,h+.2*(j%2),0,.281,.38,.29)
       for(let j=0;j<5;j++)sphere(g,'#fff37c',rnd()*.5-.25,h+rnd()*.27,.25,.042)
     },park)
     scroll(9,1.78,-3.15,.84,(g,i)=>{
       const h=1.48+rnd()
       box(g,'#27212e',0,.45,0,1.74,1.43,1,.06)
       for(let j=-2;j<3;j++){
         box(g,'!#fc632d',j*.32,.96,.52,.201,.17,.028)
         box(g,'#271d2d',j*.32,.96,.55,.013,.18,.04)
       }
       cyl(g,'#522b33',0,h*.5,0,.254,h,.183)
       for(let j=0;j<3;j++)cyl(g,j===2?'!#ff5c32':'#e87943',0,h-.6+.3*j,0,.231,.128)
       glow(g,'#ff520e',0,h,.18,1.32,1.32)
       for(let j=0;j<6;j++){
         const puff=sphere(g,'#46303c',0,0,0,.25)
         on(t=>{const f=(t*.57+j/6)%1;puff.position.set(-f*.86,h+f*1.93,0);puff.scale.setScalar(.125+.5*f)})
       }
     },mill)
     scroll(7,1.45,-1.68,1,(g,i)=>{
       const gear=group(g,0,.81,.04)
       ring(gear,'#48404b',0,0,0,.548,.105);ring(gear,'!#ff8348',0,0,.083,.52,.019)
       cyl(gear,'#3a3545',0,0,0,.172,.177).rotation.x=PI/2
       for(let j=0;j<12;j++){
         const a=j*PI/6
         box(gear,'#64535c',.644*sin(a),.644*cos(a),0,.161,.17,.195,.025).rotation.z=-a
         if(j<3)box(gear,'#534757',0,0,0,.081,1.03,.071).rotation.z=a*2
       }
       on(t=>gear.rotation.z=t*(i%2?1:-1)*.8)
     },mill)
   }
 }
 if(id===1||id===4){
   const city=id===1
   const color=city?'#ff8147':'#ff3488',aqua=city?'#ffcf68':'#68eeff'
   const panes=Array.from({length:5},(_,i)=>new T.MeshBasicMaterial({color:aqua,toneMapped:false}))
   panes.forEach((m,j)=>on((t,d,storm)=>{
     const light=(.5+.5*sin(t*3+j*5.31))*.25+.75
     m.color.set(j===2?color:aqua).multiplyScalar((1-.96*storm)*light*(t<9?.36:(1-Math.min(1,Math.max(0,9+j*1.83-t)))*.89+.11))
   }))
   scroll(16,.73,-4.23,.66,(g,i)=>{
     const h=1.5+rnd()*2.5
     box(g,i%2?'#241f37':'#1c1c35',0,h*.5,0,.68,h,.72,.035)
     box(g,'#372e45',0,h,0,.47,.23,.47)
     cyl(g,'#201631',0,h+.23,0,.019,.51)
     sphere(g,'!'+color,0,h+.48,0,.038);glow(g,color,0,h+.48,.05,.35)
     for(let j=0;j<12;j++){
       if(.198*j+.2>h)break
       for(let c=-1;c<=1;c++)if(rnd()>.31)box(g,panes[Math.floor(rnd()*5)],c*.164,j*.198+.1,.361,.102,.072,.013)
     }
   })
   scroll(8,1.58,-2.14,.91,(g,i)=>{
     const height=.98+rnd()*.65
     box(g,'#262038',0,height*.44,0,1.51,height,.89,.052)
     box(g,'#493042',0,height,0,1.54,.18,.98,.038)
     box(g,'!'+(i%2?aqua:color),0,height-.051,.5,1.54,.019,.016)
     for(let j=-2;j<3;j++){
       box(g,panes[(i+j+5)%5],j*.28,height*.51,.46,.213,.551,.015)
       box(g,'#271a29',j*.28,height*.52,.476,.017,.552,.018)
     }
     glow(g,color,0,.61,.55,2,.81,.41)
     if(!city){
       for(let j=-2;j<3;j++){
         const x=j*.289
         box(g,'#25131c',x,height-.235,.66,.125,.318,.106)
         sphere(g,'!'+(j%2?color:'#ffac79'),x,height-.245,.66,.111,.145,.116)
         glow(g,color,x,height-.252,.78,.62,.65,.78)
       }
     }
     if(i%2===0&&city){
       const sign=group(g,0,height+.244,0)
       on(t=>{sign.scale.setScalar(Math.min(1,Math.max(.0001,(36.8-t)*3)))})
       box(sign,'#100d21',0,0,0,1.46,.508,.095,.043)
       for(let s of [-1,1])box(sign,'!'+color,0,s*.223,.051,1.375,.018,.02)
       label(sign,city?'DRAMA':'SIDE',0,.085,.064,1.02,'#fff6dc')
       label(sign,city?'RECORD':'B',0,-.089,.066,1.02,city?'#ff9157':'#ff74c5')
       glow(sign,color,0,0,.08,1.7,.76,.35)
     }else if(city){
       const disc=record(g,0,height+.36,0,.97,color)
       on(t=>disc.rotation.z=t*1.63)
     }
   })
   scroll(6,2.52,-.96,1,(g,i)=>{
     cyl(g,'#171422',0,.87,0,.028,1.83)
     wire(g,'#252137',[[0,1.62,0],[0,1.89,0],[.12,2,0],[.41,2,0]],.03)
     box(g,'!'+aqua,.37,1.98,0,.32,.067,.12,.021)
     glow(g,aqua,.37,1.92,.1,1.1,1.36,.71)
     if(city){
       box(g,'#ff553b',0,1.52,0,.34,.34,.08,.048)
       label(g,'DR',0,1.52,.05,.88)
     }else{
       const strip=group(g,.11,1.07,0)
       box(strip,'#240f2d',0,0,0,.28,.84,.098,.053)
       for(let j=0;j<3;j++)label(strip,'REC'[j],0,.224-.224*j,.051,.98,aqua)
       glow(strip,aqua,0,0,.08,.44,1.06,.53)
     }
   })
   const train=group(scene,0,.214,-1.05);train.visible=city
   for(let j=-2;j<3;j++){
     const g=group(train,j*1.18,0,0)
     box(g,'#b4b1b8',0,0,0,1.16,.41,.42,.074)
     box(g,'#211d37',0,.04,.203,1.09,.196,.035,.01)
     box(g,'!'+color,0,-.105,.223,1.111,.036,.034)
     for(let k=-2;k<3;k++)box(g,'!'+lamp,k*.194,.04,.225,.134,.119,.024)
   }
   on(t=>train.position.x=wrap(5.2-t*(city?1.64:2.52),16))
   for(let j of [-1,1])for(let i=0;i<5;i++){
     const a=box(scene,'!'+(i%2?color:aqua),0,-.009,.75*j+j*.05*i,13,.008,.017)
     a.material=a.material.clone();a.material.transparent=true;a.material.opacity=.86-i*.148
   }
 }
 if(id===2){
   strip.visible=false
   const stars=[]
   for(let i=0;i<1800;i++)stars.push(17*rnd()-8.5,9*rnd()-2,-4-6*rnd())
   const field=new T.BufferGeometry();field.setAttribute('position',new T.Float32BufferAttribute(stars,3))
   const sky=add(scene,new T.Points(field,new T.PointsMaterial({color:0xffffff,size:.024,fog:false})))
   on((t,d)=>sky.position.x=-d*.143)
   scroll(6,3.04,-3.82,.64,(g,i)=>{
     const z=group(g,0,1.64+rnd()*1.09,0);z.rotation.z=i%2?.42:-.25
     const c=[accent,'#9b69eb','#6bd3ed'][i%3]
     sphere(z,c,0,0,0,.756)
     for(let j=0;j<6;j++)ring(z,j%2?'!'+lamp:c,0,0,0,.86+.083*j,j===1?.051:.018).rotation.x=1.30
     glow(z,c,0,0,-.32,3.7,3.7,.75)
     const moon=sphere(z,'#ffe7ce',0,0,0,.157)
     on(t=>{moon.position.set(1.34*cos(t),.4*sin(t),1.43*sin(t));z.rotation.y=t*.27})
   })
   scroll(18,.82,-1.86,.94,(g,i)=>{
     const m=mesh(g,new T.DodecahedronGeometry(.2+rnd()*.21,0),i%2?'#716085':'#a795ba',0,rnd()*1.53,0)
     on(t=>{m.rotation.x=.45*t;m.rotation.y=.27*t;g.position.y=.12*sin(t+i)})
   })
   for(const z of [-1.23,-.88,.88,1.2])box(scene,'!'+lamp,0,0,z,12,.006,.014)
   scroll(16,.7,-.1,1,g=>{box(g,'#58456d',0,0,0,.663,.004,1.49);box(g,'!'+accent,0,0,.76,.41,.008,.016)})
 }
 if(id===3){
   sun.visible=false
   scroll(10,1.14,-3.5,.7,(g,i)=>{
     const jelly=group(g,0,1+rnd()*2,0),c=i%2?'#fd84ae':'#89ffe4'
     sphere(jelly,c,0,0,0,.389,.286,.389)
     glow(jelly,c,0,0,.37,1.56,1.52,.89)
     ring(jelly,'!'+c,0,-.08,0,.38,.033).rotation.x=PI/2
     for(let j=-2;j<=2;j++){
       const a=wire(jelly,c,[[j*.121,0,0],[j*.135,-.3,0],[j*.121+.12,-.56,0],[j*.134,-.82-rnd()*.2,0]],.018)
       on(t=>a.rotation.z=.14*sin(t*2+j))
     }
     on(t=>{jelly.position.y=1.76+sin(t*1.4+i*23)*.71;jelly.scale.y=1+.13*sin(t*3+i)})
   })
   scroll(14,1.03,-1.65,1,(g,i)=>{
     for(let j=0;j<5;j++){
       const stem=group(g,j*.12-.3,0,0)
       sphere(stem,['#157669','#16c4a0','#1b94af'][j%3],0,.17,0,.069,.28+rnd()*.5,.1)
       on(t=>stem.rotation.z=.18*cos(t*2+i)+j*.17-.34)
     }
     for(let q=0;q<3;q++){
       const bubble=sphere(g,'#caffea',rnd(),0,0,.021+rnd()*.042)
       bubble.material=material('!#98ffff')
       on(t=>bubble.position.y=(t*.46+q+i*.74)%3.2)
     }
   })
   for(let j=0;j<14;j++){
     const fish=group(scene,0,1+rnd()*2,-1-rnd()*1.5)
     sphere(fish,accent,0,0,0,.157,.075,.062)
     sphere(fish,'#160923',.081,.015,.057,.015)
     cyl(fish,'#ffa33d',-.155,0,0,.094,.132,.004,3).rotation.z=-PI/2
     on((t,d)=>{fish.position.x=wrap(t*.82+j*.42-d*.57,6.42);fish.rotation.y=.36*sin(t*9+j)})
   }
 }
 if(id===1){
   const wheel=group(scene,0,1.58,-2.97)
   const vinyl=record(wheel,0,0,0,1.92,'#ff553b')
   ring(vinyl,'!'+lamp,0,0,.1,.97,.019)
   for(let j=0;j<20;j++){
     const a=tau*j/20,x=.96*sin(a),y=.96*cos(a)
     sphere(vinyl,'!'+accent,x,y,.139,.058)
     glow(vinyl,lamp,x,y,.18,.26)
   }
   on((t,d)=>{wheel.position.x=wrap(1.43-d*.88,6.5);vinyl.rotation.z=.25*t})
   const banner=group(scene,0,2.01,-.65)
   box(banner,'#21152e',0,0,0,1.56,.57,.064,.06)
   for(const s of [-1,1])box(banner,'!#ff9748',0,s*.259,.05,1.41,.016,.018)
   label(banner,'DRAMA',0,.112,.059,1.28)
   label(banner,'RECORD',0,-.116,.059,1.28,'#ffffff')
   glow(banner,'#ff4c34',0,0,.107,1.9,.76,.44)
   on(t=>{banner.position.y=1.951+Math.max(0,37.31-t)**2*9;banner.rotation.z=.04*sin(t*4)})
 }
 if(id===4){
   scroll(5,3.54,-1.35,.996,(g,i)=>{
     for(const s of [-1,1]){
       cyl(g,'#ae2536',.72*s,1.05,0,.067,2.15)
       cyl(g,'#190e25',.72*s,.18,0,.081,.49)
     }
     box(g,'#ea3b49',0,1.78,0,1.91,.068,.106)
     box(g,'#cc1e34',0,2.063,0,2.054,.155,.132)
     wire(g,'#160d21',[[-1.137,2.24,0],[-.8,2.177,0],[0,2.139,0],[.8,2.177,0],[1.137,2.24,0]],.081)
     box(g,'#f5ba66',0,1.904,0,.092,.271,.092)
   })
 }
 if(id===5){
   scroll(9,1.22,-1.45,1,(g,i)=>{
     const h=1.11+rnd()*1.14,c=[accent,'#ff4968','#e0acfa'][i%3]
     cyl(g,'#fdf6cf',0,h*.5,0,.053,h)
     const sweet=group(g,0,h,0)
     if(i%2){
       ring(sweet,'#c57339',0,0,0,.351,.174)
       ring(sweet,c,0,0,.064,.35,.155)
       for(let j=0;j<20;j++){
         const a=j*tau/20,r=.28+.144*rnd()
         box(sweet,j%2?'#fff5b4':'#e05a59',r*sin(a),r*cos(a),.215,.024,.077,.022,.01).rotation.z=rnd()*tau
       }
     }else{
       cyl(sweet,c,0,0,0,.448,.158).rotation.x=PI/2
       ring(sweet,'#fff7dd',0,0,0,.44,.063)
       const curve=[]
       for(let j=0;j<80;j++){const a=j*.242;curve.push([cos(a)*j*.005,sin(a)*j*.005,.089])}
       wire(sweet,'#fff6dc',curve,.035)
     }
     on(t=>sweet.rotation.z=t*(i%2?.54:-.75))
   })
   scroll(19,.48,-.815,1,(g,i)=>{
     sphere(g,['#ff8b82','#ffedb9','#91ccda'][i%3],0,.055,0,.178,.146,.148)
     sphere(g,'#fff4c4',.029,.146,.087,.033)
   })
 }
 if(id===6){
   strip.visible=false
   scroll(25,.309,-2.62,.65,(g,i)=>{
     const eq=box(g,'!'+[accent,lamp,'#d03629','#ec6c31'][i%4],0,1.3,0,.242,1,.42,.043)
     on(t=>{
       const h=1.12+Math.sin(i*.48+t*3.18)*.49+Math.abs(sin(i*4.8+t*4))*1.65
       eq.scale.y=h;eq.position.y=h*.5
     })
   })
   scroll(6,1.65,-1.46,1,(g,i)=>{
     box(g,'#15141c',0,.86,0,1.56,1.834,.792,.094)
     for(const j of [0,1]){
       const z=group(g,0,j?.518:1.324,.415)
       const r=j?.48:.236
       cyl(z,'#272831',0,0,0,r,.182).rotation.x=PI/2
       ring(z,'#171520',0,0,.127,r,.044)
       ring(z,'!'+(j?accent:lamp),0,0,.113,r+.052,.015)
       const cone=sphere(z,'#353342',0,0,.082,r*.66,r*.66,.14)
       glow(z,accent,0,0,.202,1.6,.67,.24)
       on(t=>cone.scale.z=.118+.083*Math.abs(sin(6*t)))
     }
     for(const s of [-1,1])box(g,'!'+accent,s*.715,.849,.418,.016,1.601,.032)
   })
   scroll(24,.216,0,1,(g,i)=>{
     const pad=box(g,'#252531',0,-.004,0,.202,.012,3.54)
     pad.material=pad.material.clone()
     on((t,d)=>pad.material.emissive.set(accent).multiplyScalar(Math.exp(-((wrap(i*.216-d,5.184))**2)*13)*.75))
   })
 }
 if(id===7||id===8){
   const cold=id===7
   if(cold){
     const glowMap=texture(1024,512,(c,w,h)=>{
       for(let j=0;j<w;j++){
         let y=200+52*sin(j/60)+44*sin(j/34)
         const g=c.createLinearGradient(0,0,0,y+100)
         g.addColorStop(0,'#6168ed00');g.addColorStop(.83,'#35ffc185');g.addColorStop(1,'#b1ffed00')
         c.globalAlpha=.64+rnd()*.36;c.fillStyle=g;c.fillRect(j,0,1,512)
       }
     })
     const sky=mesh(scene,new T.PlaneGeometry(13,6),new T.MeshBasicMaterial({map:glowMap,blending:T.AdditiveBlending,depthWrite:false,transparent:true,toneMapped:false,fog:false}),0,1.9,-4.32)
     on(t=>{sky.position.x=sin(t*.6)*1.24;sky.rotation.z=.137*sin(t*.4)})
   }
   scroll(10,1.27,-3.09,.73,(g,i)=>{
     const h=1.36+rnd()*1.53
     cyl(g,cold?'#334675':'#b84921',0,h*.38,0,1.17,h,cold?.005:.41,cold?7:9)
     if(cold)cyl(g,'#dffcff',0,h*.747,0,.319,h*.271,.001,7)
     else for(let j=0;j<3;j++)cyl(g,j===1?'#de6a29':'#8c341f',0,h*(.78+j*.039),0,.511-j*.023,.081,.496-j*.023,9)
   })
   scroll(11,1.088,-1.55,1,(g,i)=>{
     const h=.68+rnd()*1.12
     if(cold){
       for(let j=0;j<4;j++){
         const r=.508-j*.081,yp=(.28+j*.21)*h
         cyl(g,'#123b4e',0,yp,0,r,h*.49,.01,9)
         cyl(g,'#c6f2fd',0,yp+.08,0,r*.82,h*.44,.01,9)
       }
       if(i%2===1)for(let j=0;j<10;j++){
         const a=j*.92
         sphere(g,'!'+lamp,.35*cos(a),.44+.07*j,.34*sin(a),.035)
         glow(g,lamp,.35*cos(a),.44+.07*j,.35*sin(a),.28)
       }
     }else{
       const c='#215651'
       cyl(g,c,0,h/2,0,.112,h);sphere(g,c,0,h,0,.112)
       for(const s of [-1,1]){
         let y=h*(.33+.14*s)
         wire(g,c,[[0,y,0],[.204*s,y,0],[.29*s,y+.112,0],[.29*s,y+.39,0]],.085)
         sphere(g,c,.29*s,y+.39,0,.085)
         sphere(g,'#f44248',.29*s,y+.485,0,.08,.063,.071)
       }
       sphere(g,'#d27438',.21,.05,.22,.262,.235,.213)
     }
   })
   if(!cold)scroll(14,.46,0,1,(g,i)=>{
     box(g,'#673c29',0,-.007,0,.208,.006,2.4)
     for(let s of [-1,1])cyl(g,'#959493',0,.002,s*.726,.037,.46).rotation.z=PI/2
   })
 }
 if(id===9||id===6){
   for(let j=-3;j<=3;j++){
     const cone=cyl(scene,'#ffe7ae',j*.83,1.53,-1.03,.633,4.14,.026)
     cone.material=new T.MeshBasicMaterial({color:j%2?lamp:accent,blending:T.AdditiveBlending,transparent:true,opacity:.069,depthWrite:false})
     on(t=>cone.rotation.z=.38*sin(2*t+j))
   }
 }
 if(id===9){
   strip.visible=false
   scroll(21,.43,-2.18,.87,(g,i)=>{
     cyl(g,i%2?'#571123':'#881628',0,1.46,0,.329,4.8,.324,24)
     cyl(g,'#951d24',0,1.46,.21,.128,4.8,.128,22)
   })
   scroll(6,1.61,-1.45,1,(g,i)=>{
     for(let j of [-1,1]){
       cyl(g,'#99532b',j*.594,.72,.01,.054,1.66)
       cyl(g,'#e69036',j*.594,.63,.01,.081,.148)
       sphere(g,'!'+lamp,j*.594,1.56,0,.131)
       glow(g,lamp,j*.594,1.56,.12,.934,.935,.96)
     }
     for(let j=0;j<3;j++)ring(g,j%2?'!'+lamp:'#e3a23b',0,1.55,0,.63+j*.061,.031)
     const r=record(g,0,1.55,.068,1.05,accent)
     on(t=>r.rotation.z=-t)
   })
   scroll(28,.217,0,1,(g,i)=>{
     const key=box(g,'#ffe6c1',0,-.016,0,.207,.04,2.14,.008);key.receiveShadow=true
     if(![2,6].includes(i%7))box(g,'#130d1c',.107,.018,-.671,.106,.11,.765,.015)
   })
 }
}
