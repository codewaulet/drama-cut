export const styles=['Пульс','Импульс','Орбита','Волна','Курсив','Пружина','Блок','Фокус','Полоса','Титр']
export const fonts=['onest','oswald','unbounded','onest','onest','onest','oswald','onest','unbounded','onest']
export async function readyType(){
 await Promise.all([...new Set(fonts)].map(f=>document.fonts.load('900 80px '+f,'Драма DRAMA')))
 await document.fonts.ready
}
export const clamp=x=>Math.max(0,Math.min(1,x))
const out=x=>1-(1-clamp(x))**3
const back=x=>1+2.6*(clamp(x)-1)**3+1.6*(clamp(x)-1)**2
export function locate(cues,t){
 let lo=0,hi=cues.length
 while(lo<hi){const m=(lo+hi)>>1;if(cues[m].start<=t)lo=m+1;else hi=m}
 return lo&&t<cues[lo-1].end?lo-1:-1
}
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
export function paint(ctx,t,cues,options={}){
 const i=locate(cues,t),row=cues[i]
 if(!row)return
 if(options.version!==3)return phrase(ctx,t,row,options,1,0,false)
 const prev=cues[i-1],next=cues[i+1],span=row.end-row.start
 const change=prev&&Math.abs(prev.end-row.start)<.015
 const amount=smooth((t-row.start)/Math.min(.105,span*.28))
 const fade=next&&Math.abs(next.start-row.end)<.015?1:smooth((row.end-t)/Math.min(.095,span*.26))
 if(change&&amount<1)phrase(ctx,prev.end-.001,prev,options,1-amount,-amount*28,true)
 phrase(ctx,t,row,options,(change?amount:.36+.64*amount)*fade,(1-amount)*18,true)
}
function phrase(ctx,t,row,{style:s=0,y=.765,size=1,force=false,font:family,color,weight},opacity,shift,soft){
 const alpha=ctx.globalAlpha*opacity
 const w=ctx.canvas.width,h=ctx.canvas.height,unit=Math.min(w,h*.85)/1080
 ctx.save();ctx.translate(w*.49,h*y);ctx.scale(unit,unit);ctx.translate(0,shift)
 const txt=force||[1,2,4,6,8].includes(s)?row.text.toUpperCase():row.text
 const words=txt.trim().split(/\s+/),n=words.length
 const dt=t-row.start, left=row.end-t
 const a=out(dt/.14),hit=back(dt/.19)
 const strong=/^(нет!|безумно рад|каждого|нихуя\?|DRAMA RECORD\.|продвижение\.|только вперёд,|вышвырнут\.)$/iu.test(txt)
 const fs=([94,112,74,95,88,103,116,94,75,93][s]+(strong?17:0))*size
 const widest=Math.min(915,w*.84/unit)
 const font=(z,wt=900)=>{ctx.font=(weight|| (s===1||s===6?700:wt))+' '+z+'px '+(family||fonts[s]);ctx.letterSpacing=(-z*(s===1||s===6?.026:.048))+'px'}
 font(fs)
 const gap=fs*.22, widths=words.map(x=>ctx.measureText(x).width)
 function length(i,j){return widths.slice(i,j).reduce((a,b)=>a+b,0)+gap*(j-i-1)}
 let split=n
 if(n>1&&(length(0,n)>widest*1.07||[6,9].includes(s)&&n>1||strong&&n>1&&s!==2)){
   let best=Infinity
   for(let j=1;j<n;j++){
     let err=Math.abs(length(0,j)-length(j,n))+(/^(на|в|с|и|до|за|а|к|ну|—)$/i.test(words[j-1])?fs*5:0)+(words[j]==='—'?fs*5:0)
     if(err<best){best=err;split=j}
   }
 }
 const lines=split===n?[[0,n]]:[[0,split],[split,n]]
 const scale=Math.min(1,widest/Math.max(...lines.map(([i,j])=>length(i,j))))
 ctx.scale(scale,scale)
 ctx.textBaseline='middle';ctx.textAlign='center'
 if(s===4)ctx.transform(1,-.046,-.2,1,0,0)
 let zoom=({0:.91+.09*hit,1:1.13-.13*a,2:.93+.07*a,5:.75+.25*hit,6:1.17-.17*a,8:.96+.04*a})[s]||1
 if(soft)zoom=1+(zoom-1)*.52
 ctx.scale(zoom,zoom)
 ctx.translate(([1,4,8].includes(s)?1-a:0)*(s===4?-95:38),([0,3,7,9].includes(s)?1-a:0)*28)
 ctx.fillStyle=color||'#fff'
 const baseAlpha=soft?alpha:alpha*(.56+.44*out(dt/.07))*(.56+.44*clamp(left/.055))
 const starts=row.starts?.length===n?row.starts:words.map((_,i)=>row.start+i*(row.end-row.start)/n)
 for(const [k,[i,j]] of lines.entries()){
   let x=-length(i,j)/2
   const y=(k-(lines.length-1)/2)*fs*([1,6].includes(s)?1.12:.967)
   if(s===9&&lines.length>1&&k===0)font(fs*.86,580);else font(fs)
   for(let m=i;m<j;m++){
     const delta=t-starts[m],pulse=Math.max(0,1-Math.abs(delta-.055)/.115)
     const dy=s===3?Math.sin(dt*7-m*.86)*6-12*pulse:s===5?-14*pulse:s===7?12*(1-out((dt-m*.018)/.12)):s===6?(k?-1:1)*27*(1-a):0
     ctx.save();ctx.translate(x+widths[m]*.5,y+dy)
     if(s===5)ctx.rotate((m%2?1:-1)*pulse*.065)
     if(s===9&&k===0&&lines.length===2)ctx.translate(-.14*(x+widths[m]*.5),4)
     const q=1+pulse*([0,3,5,7].includes(s)?.055:.018)
     ctx.scale(q,q)
     ctx.globalAlpha=baseAlpha*([0,3,5,7].includes(s)?.72+.28*smooth((delta+.08)/.14):1)
     ctx.shadowColor='rgba(0,0,0,.8)';ctx.shadowBlur=15*unit;ctx.shadowOffsetY=4*unit
     ctx.lineWidth=fs*.062;ctx.lineJoin='round';ctx.strokeStyle='rgba(8,7,13,.44)';ctx.strokeText(words[m],0,0)
     ctx.shadowBlur=3*unit;ctx.shadowOffsetY=2*unit;ctx.fillText(words[m],0,0)
     ctx.restore()
     x+=widths[m]+gap
   }
   if((s===8||s===0&&strong)&&k===lines.length-1){
     let l=Math.min(length(i,j)*.62,340)*out(dt/.23)
     ctx.fillRect(-l/2,y+fs*.56,l,fs*.057)
   }
 }
 ctx.restore()
}
export function srt(cues){
 const stamp=t=>new Date(Math.round(t*1000)).toISOString().slice(11,23).replace('.',',')
 return cues.map(({start,end,text},i)=>[i+1,stamp(start)+' --> '+stamp(end),text,''].join('\n')).join('\n')
}
