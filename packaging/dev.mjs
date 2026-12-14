import fs from 'node:fs'
import {resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../',import.meta.url))
const release=resolve(process.argv[2]||join(root,process.platform==='darwin'?'release/Drama Cut.app':'release/Windows'))
const bundled=join(release,process.platform==='darwin'?'Contents/Resources/app/bin':'resources/app/bin')
if(!fs.existsSync(join(bundled,'seed.bin')))throw Error('Укажите путь к распакованному приложению')
const dest=join(root,'bin')
if(fs.existsSync(dest))throw Error('Каталог bin уже существует')
fs.cpSync(bundled,dest,{recursive:true})
console.log('Готово. Запустите npm start')
