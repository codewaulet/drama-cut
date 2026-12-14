import fs from 'node:fs'
const ids=['manrope','montserrat','rubik','comfortaa','playfair-display','raleway','commissioner','jetbrains-mono','mulish','source-serif-4','russo-one','stalinist-one','alumni-sans','neucha']
let css=''
fs.mkdirSync('assets/fonts',{recursive:true})
for(const [i,id] of ids.entries()){
 const root='node_modules/@fontsource'+(i<10?'-variable':'')+'/'+id
 const weight=i<10?'wght':id==='alumni-sans'?'900':'400'
 for(const lang of ['latin','cyrillic']){
   const file=[id,lang,weight,'normal.woff2'].join('-')
   fs.copyFileSync(root+'/files/'+file,'assets/fonts/'+file)
   css+='@font-face{font-family:'+id+';src:url('+file+');font-weight:100 900;'+(lang==='latin'?'':'unicode-range:U+0400-052F;')+'}\n'
 }
 fs.copyFileSync(root+'/LICENSE','assets/fonts/'+id+'-LICENSE')
}
fs.writeFileSync('assets/fonts/all.css',css)
