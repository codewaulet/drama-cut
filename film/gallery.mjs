import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {styles} from '../assets/captions.js'
const titles=['Из цеха в облака','DRAMA CITY','Орбита','Глубина','Ночной Токио','Карамель','Бас','Полярное сияние','Вестерн','Золотая сцена','Десять миров']
const times=[11.6,37.76,13.4,11.86,17.39,28.28,18.96,30.43,12.25,34.8,28.27]
const movies=fs.readdirSync('out').filter(n=>n.endsWith('.mp4'))
fs.mkdirSync('out/art',{recursive:true})
for(const f of fs.readdirSync('assets').filter(f=>f.endsWith('.woff2')||f.endsWith('LICENSE')||['type.css','face.png'].includes(f)))fs.copyFileSync('assets/'+f,'out/art/'+f)
const reels=[11,1,2,3,4,5,6,7,8,9,10,101,102,105,110].map(i=>{
 const clip=i>100,id=clip?i-101:i-1
 const file=movies.find(n=>clip?n==='Clip-'+(id+1)+'.mp4':parseInt(n)===i)
 const poster='art/'+i+'.jpg'
 execFileSync('ffmpeg',['-v','error','-y','-ss',String(clip?1.54:times[id]),'-i','out/'+file,'-frames:v','1','-vf','scale=540:960','-q:v','2','out/'+poster])
 return {file,poster,clip,title:clip?styles[id]:titles[id],note:clip?'Титры':i===11?'Авторский монтаж':styles[id]}
})
const html=fs.readFileSync('film/gallery.html','utf8').replace('/*REELS*/[]',JSON.stringify(reels))
fs.writeFileSync('out/index.html',html)
