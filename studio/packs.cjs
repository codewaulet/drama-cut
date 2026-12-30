const fs=require('node:fs')
const path=require('node:path')
const {pathToFileURL}=require('node:url')

// Keep local motion collections outside the public application. Only offer
// regular WebMs from the pack directory, never paths embedded in a manifest.
function motionPacks(base){
 const root=path.join(base,'motion')
 if(!fs.existsSync(root))return []
 const packs=[]
 for(const dir of fs.readdirSync(root,{withFileTypes:true})){
   if(!dir.isDirectory()||dir.name.startsWith('.'))continue
   const folder=path.join(root,dir.name)
   try{
     const files=new Set(fs.readdirSync(folder,{withFileTypes:true}).filter(f=>f.isFile()).map(f=>f.name))
     if(!files.has('pack.json'))continue
     const {items}=JSON.parse(fs.readFileSync(path.join(folder,'pack.json'),'utf8'))
     if(!Array.isArray(items))continue
     const clips=[]
     for(const item of items){
       if(!files.has(item?.file)||!item.file.toLowerCase().endsWith('.webm'))continue
       const file=path.join(folder,item.file)
       const image=item.file+'.webp',thumb=path.join(folder,image)
       const poster=files.has(image)&&fs.statSync(thumb).size<200000?'data:image/webp;base64,'+fs.readFileSync(thumb).toString('base64'):''
       const title=String(item.title||path.parse(file).name).slice(0,80)
       const y=Number.isFinite(item.y)&&item.y>=0&&item.y<=1?item.y:.5
       clips.push({title,y,file,src:pathToFileURL(file).href,poster})
     }
     if(clips.length)packs.push({name:dir.name,clips})
   }catch{ /* A broken or partially installed pack should not block startup. */ }
 }
 return packs
}
module.exports={motionPacks}
