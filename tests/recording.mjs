const rate=16000
// Short bursts with varying envelopes, pitch, and background noise.
export function recording(seed){
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5
 let pitch=0,gain=0
 return Int16Array.from({length:rate*12},(_,i)=>{
   if(i%1280===0){pitch=180+random()*210;gain=2400+random()*4300}
   const envelope=Math.sin(Math.PI*(i%1280)/1280)
   return gain*envelope*(Math.sin(i*2*Math.PI*pitch/rate)+random())+random()*55
 })
}
