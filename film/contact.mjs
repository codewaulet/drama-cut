import sharp from 'sharp'
import fs from 'node:fs'
const [re,width='224',num='5',file='check']=process.argv.slice(2)
const w=Number(width),cols=Number(num),h=Math.round(w*16/9)
const names=fs.readdirSync('work').filter(n=>n.endsWith('.jpg')&&new RegExp(re).test(n)).sort((a,b)=>a.slice(0,2).localeCompare(b.slice(0,2))||parseFloat(a.split('-')[2])-parseFloat(b.split('-')[2]))
console.log(names.join(' '))
const cells=await Promise.all(names.map(async(n,i)=>({input:await sharp('work/'+n).resize(w,h).toBuffer(),top:h*Math.floor(i/cols),left:w*(i%cols)})))
await sharp({create:{width:w*cols,height:h*Math.ceil(cells.length/cols),channels:3,background:'#131315'}}).composite(cells).jpeg({quality:93}).toFile('work/'+file+'.jpg')
