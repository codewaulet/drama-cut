// The importer already decodes both recordings to 16 kHz mono PCM.
// Search each window independently so an edit can skip or reorder takes.
const rate=16000,hop=320,windowFrames=24
const failure='Не удалось уверенно сопоставить звук. Выберите запись того же дубля.'

function analyze(samples){
 const count=Math.floor(samples.length/hop),energy=new Float32Array(count*4)
 const white=new Float32Array(samples.length)
 for(let i=0;i<samples.length;i++)white[i]=samples[i]-.97*(samples[i-1]||0)
 // Haar detail energy at four scales. Temporal differences of log energy
 // tolerate a fixed EQ or gain difference between the two microphones.
 for(let i=0;i<count;i++){
   for(let band=0;band<4;band++){
     const step=1<<band
     let sum=0
     for(let j=i*hop;j<(i+1)*hop;j+=2*step){
       let diff=0
       for(let k=j;k<j+step;k++)diff+=samples[k]-samples[k+step]
       sum+=diff*diff
     }
     energy[i*4+band]=Math.log(1+sum/hop)
   }
 }
 const frames=count-windowFrames+1
 const signatures=new Uint32Array(frames),patterns=new Float32Array(frames*40)
 for(let i=0;i<frames;i++){
   let signature=0,norm=0
   for(let j=0;j<40;j++){
     const k=4*(i+2*(j>>2))+(j%4)
     const delta=energy[k+16]+energy[k+20]-energy[k]-energy[k+4]
     patterns[i*40+j]=delta;norm+=delta*delta
     if(j%4!==1)signature=(signature<<1)|(delta>0)
   }
   if(norm<10)continue
   signatures[i]=signature
   for(let j=0;j<40;j++)patterns[i*40+j]/=Math.sqrt(norm)
 }
 return {white,patterns,signatures}
}

function findMatches(x,y){
 const hits=[]
 // Three ten-bit projections of the 30-bit pattern. Common keys (such
 // as steady tones) carry little information about the correct position.
 const index=Array.from({length:3072},()=>[])
 const key=(sig,j)=>j*1024+((sig>>>(10*j))&1023)
 for(let i=0;i<y.signatures.length;i++){
   const sig=y.signatures[i]
   if(sig)for(let j=0;j<3;j++)index[key(sig,j)].push(i)
 }
 const seen=new Int32Array(y.signatures.length).fill(-1)
 for(let i=0;i<x.signatures.length;i+=8){
   if(!x.signatures[i])continue
   let best=.64,at=-1,second=0
   for(let j=0;j<3;j++){
     const hash=key(x.signatures[i],j)
     for(let bit=-1;bit<10;bit++){
       const list=index[bit<0?hash:hash^(1<<bit)]
       if(list.length>Math.max(500,y.signatures.length/32))continue
       for(const pos of list){
         if(seen[pos]===i)continue
         seen[pos]=i
         let score=0
         for(let k=0;k<40;k++)score+=x.patterns[i*40+k]*y.patterns[pos*40+k]
         if(score>best){
           if(at!==-1&&Math.abs(pos-at)>2)second=best
           at=pos;best=score
         }else if(Math.abs(pos-at)>2)second=Math.max(second,score)
       }
     }
   }
   if(at<0||best-second<.012)continue
   const start=i*hop
   const {score,lag}=correlate(x.white,y.white,start,windowFrames*hop,(at-i)*hop,hop,5)
   if(score>.29)hits.push({center:start+windowFrames*hop/2,lag})
 }
 return hits
}

// Signed polarity can be reversed by a microphone or recording interface.
function correlate(x,y,start,length,guess,radius,stride){
 let score=0,lag=guess,xx=0
 for(let k=start;k<start+length;k+=stride)xx+=x[k]*x[k]
 if(!xx)return {score,lag}
 const end=Math.min(guess+radius,y.length-start-length)
 for(let d=Math.max(guess-radius,-start);d<=end;d++){
   let xy=0,yy=0
   for(let k=start;k<start+length;k+=stride){
     xy+=x[k]*y[k+d];yy+=y[k+d]**2
   }
   const q=Math.abs(xy)/Math.sqrt(xx*yy)
   if(q>score){score=q;lag=d}
 }
 return {score,lag}
}

function runs(hits){
 const groups=[]
 for(const hit of hits){
   let last=groups.at(-1)
   if(!last||Math.abs(last.lag-hit.lag)>rate*.014){
     last={first:hit.center,lag:hit.lag,offsets:[]}
     groups.push(last)
   }
   if(last.offsets.length&&hit.center-last.last>rate*1.6)throw Error(failure)
   last.last=hit.center;last.offsets.push(hit.lag)
 }
 return groups.filter(g=>g.offsets.length>=2).map(g=>{
   g.offsets.sort((a,b)=>a-b)
   g.lag=g.offsets[Math.floor(g.offsets.length/2)]
   return g
 })
}

// Find the switch that maximizes the total local correlation to the
// left and right takes. Prefer a low-energy splice in a silent gap.
function splice(x,y,left,right){
 if(right.first-left.last>rate*1.9)throw Error(failure)
 let best=-Infinity,position=left.last,total=0
 const midpoint=(left.last+right.first)/2
 for(let i=left.last;i<right.first;i+=hop){
   const quality=lag=>Math.max(0,correlate(x,y,i,hop,lag,64,1).score-.24)
   total+=quality(left.lag)-quality(right.lag)
   let energy=0
   for(let k=i;k<i+hop;k++)energy+=x[k]**2+(y[k+left.lag]??0)**2+(y[k+right.lag+hop]??0)**2
   const value=total-.075*Math.log(1+energy/hop)-.2*Math.abs(i+hop-midpoint)/rate
   if(value>best){best=value;position=i+hop}
 }
 // Fine tune within one frame to avoid cutting a consonant or breath.
 best=Infinity
 let cut=position
 for(let i=position-hop;i<=position+hop;i+=16){
   let power=0
   for(let j=0;j<64;j++){
     power+=x[i+j-32]**2+(y[i+left.lag-j-1]??0)**2+(y[i+right.lag+j]??0)**2
   }
   const cost=Math.log1p(power)+Math.abs(i-position)/hop
   if(cost<best){best=cost;cut=i}
 }
 return cut
}

function align(reference,recording){
 if(Math.min(reference.length,recording.length)<rate*.8)throw Error('Для сравнения нужно хотя бы 0,8 с звука')
 const x=analyze(reference),y=analyze(recording)
 const groups=runs(findMatches(x,y))
 if(!groups.length)throw Error(failure)
 const bounds=[0]
 for(let i=1;i<groups.length;i++){
   bounds.push(splice(x.white,y.white,groups[i-1],groups[i]))
 }
 bounds.push(reference.length)
 return groups.map(({first,last,lag},i)=>{
   if(first-bounds[i]>rate*.95||bounds[i+1]-last>rate*.95)throw Error(failure)
   const start=Math.max(bounds[i],-lag),end=Math.min(bounds[i+1],recording.length-lag)
   if(start-bounds[i]>rate*.12||bounds[i+1]-end>rate*.12||end-start<rate*.05)throw Error(failure)
   return {at:start/rate,in:(start+lag)/rate,out:(end+lag)/rate}
 })
}

// Keep CPU work and decoded audio off the Electron main thread. The
// renderer supplies library IDs, never paths or PCM buffers.
const {Worker,workerData,parentPort}=require('node:worker_threads')
function alignFiles(reference,recording,start,end){
 return new Promise((resolve,reject)=>{
   const worker=new Worker(__filename,{workerData:{reference,recording,start,end}})
   worker.once('message',resolve)
   worker.once('error',reject)
   worker.once('exit',()=>reject(Error('Анализ звука прерван')))
 })
}
if(require.main===module&&parentPort){
 const read=file=>{
   const bytes=require('node:fs').readFileSync(file)
   const offset=bytes.indexOf('data')+8
   return new Int16Array(bytes.buffer,bytes.byteOffset+offset,(bytes.length-offset)/2)
 }
 const {reference,recording,start,end}=workerData
 parentPort.postMessage(align(read(reference).subarray(Math.round(start*rate),Math.round(end*rate)),read(recording)))
}
module.exports={align,alignFiles}
