/** A deterministic 24 fps sequencer. Works with either Motion.glb, no DOM required. */
import * as T from 'three'
const clamp=T.MathUtils.clamp
const mate=(a,b)=>['RunIn/Run','Run/Run','Run/RunOut','RunOut/RunIn'].includes(a+'/'+b)
const smooth=t=>t*t*(3-2*t)
export const effects={auto:'По движению',none:'Без эффектов',wind:'Скорость',impact:'Ударная волна',stars:'Искры',orbit:'Орбита',burst:'Вспышка',confetti:'Конфетти',heart:'Сердца',step:'Следы'}
export function compile(catalog,recipe) {
  const {items,blend=6,loop=false}=recipe
  if(recipe.version!==1||!Array.isArray(items)||!items.length||items.length>64||!Number.isInteger(blend)||blend<0||blend>24)throw Error('Проверьте версию, длину и переходы')
  const rows=[]
  let frames=0
  for(const [index,item] of items.entries()){
    const clip=catalog.clips.find(c=>c.id===item.id),repeat=item.repeat??1,fx=item.fx??'auto'
    if(!clip||!Number.isInteger(repeat)||repeat<1||repeat>16||(!clip.loop&&repeat!==1)||!Object.hasOwn(effects,fx))throw Error('Проверьте движение № '+(index+1))
    const next=items[index+1]||(loop?items[0]:null)
    const gap=next&&!mate(item.id,next.id)&&!(clip.loop&&next.id===item.id)?blend:0
    const end=frames+clip.frames*repeat
    rows.push({clip,index,repeat,fx:fx==='auto'?clip.fx:fx,start:frames,end,gap})
    frames=end+gap
  }
  return {frames,rows,loop,at(f){
    f=clamp(f,0,frames)
    const row=rows.find(r=>f<r.end+r.gap)||rows.at(-1)
    const t=f-row.start,n=row.clip.frames
    const local=f>=row.end?n:t%n
    const mix=row.gap&&f>=row.end?smooth((f-row.end)/row.gap):0
    const next=rows[(row.index+1)%rows.length]
    return {...row,t,local,mix,next,velocity:T.MathUtils.lerp(row.clip.speed,next.clip.speed,mix)}
  }}
}
export class CatPlayer {
  constructor(gltf,catalog){
    this.catalog=catalog
    this.model=gltf.scene
    this.mixer=new T.AnimationMixer(this.model)
    this.joints={}
    this.eyes=[]
    this.model.traverse(o=>{
      if(o.isBone&&o.userData.joint)this.joints[o.userData.joint]=o
      if(o.isMesh){
        o.frustumCulled=false
        if(o.morphTargetInfluences?.length)this.eyes.push(o)
      }
    })
    this.actions=Object.fromEntries(gltf.animations.map(c=>{
      const a=this.mixer.clipAction(c).setLoop(T.LoopOnce,1)
      a.clampWhenFinished=true
      return [c.name,a]
    }))
    this.active=new Set()
    this.manual={}
    this.undo=[]
    this.rate=1
    this.load('Idle')
  }
  load(what){
    if(typeof what==='string')what={version:1,items:[{id:what}],loop:this.catalog.clips.find(c=>c.id===what)?.loop??false,blend:0}
    const track=compile(this.catalog,what)
    this.recipe=what
    this.track=track
    this.done=false
    return this.seek(0)
  }
  seek(frame){
    while(this.undo.length)this.undo.pop()()
    const {track}=this
    this.frame=clamp(frame,0,track.frames)
    const state=track.at(this.frame)
    const weights=[[state.clip.id,state.local,1-state.mix]]
    if(state.mix>0)weights.push([state.next.clip.id,0,state.mix])
    for(const a of this.active)if(!weights.some(([k])=>this.actions[k]===a)){a.stop();this.active.delete(a)}
    for(const [id,f,w] of weights){
      const a=this.actions[id]
      if(!this.active.has(a)){a.reset().play();this.active.add(a)}
      a.paused=true;a.time=Math.min(a.getClip().duration,f/this.catalog.fps);a.setEffectiveWeight(w)
    }
    this.mixer.update(0)
    // Non-destructive pose layer. Bounds limit the offsets, not the underlying clip.
    const {yaw=0,pitch=0,tilt=0,blink=0,ears=0,tail=0}=this.manual
    const offset=(bone,x,y,z)=>{
      if(!(x||y||z))return
      const b=this.joints[bone],q=b.quaternion.clone()
      this.undo.push(()=>b.quaternion.copy(q))
      const r=Math.PI/180
      b.quaternion.multiply(new T.Quaternion().setFromEuler(new T.Euler(x*r,y*r,z*r,'YXZ')))
    }
    for(const [b,r] of [['neck',.28],['head',.72]])offset(b,clamp(pitch,-10,10)*r,clamp(yaw,-30,30)*r,-clamp(tilt,-12,12)*r)
    for(const s of [-1,1])offset(s<0?'ear.R':'ear.L',0,0,-s*clamp(ears,-12,12))
    for(let i=1;i<=7;i++)offset('tail.0'+i,0,0,clamp(tail,-1,1)*2.8)
    if(blink>0)for(const m of this.eyes){
      const old=m.morphTargetInfluences[0]
      this.undo.push(()=>m.morphTargetInfluences[0]=old)
      m.morphTargetInfluences[0]=T.MathUtils.lerp(old,1,clamp(blink,0,1))
    }
    this.model.updateMatrixWorld(true)
    this.done=!track.loop&&this.frame>=track.frames
    return this.state=state
  }
  update(dt) {
    const f=this.frame+Math.max(0,dt)*this.catalog.fps*this.rate
    return this.seek(this.track.loop?f%this.track.frames:f)
  }
  dispose(){
    while(this.undo.length)this.undo.pop()()
    this.mixer.stopAllAction()
    this.mixer.uncacheRoot(this.model)
  }
}
