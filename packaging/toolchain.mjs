import {execFileSync as exec} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync,mkdirSync,writeFileSync,existsSync} from 'node:fs'
const root='work/v2'
mkdirSync(root,{recursive:true})
for (const os of ['darwin-arm64','win32-x64']){
 const pin='0.177.4-'+os
 const {dist}=JSON.parse(exec('curl',['--retry','3','-fsSL','https://registry.npmjs.org/@openai%2fcodex/'+pin]))
 const dest=root+'/'+os,archive=dest+'.tgz'
 if(!existsSync(archive))exec('curl',['--retry','3','-fsSL',dist.tarball,'-o',archive])
 if('sha512-'+createHash('sha512').update(readFileSync(archive)).digest('base64')!==dist.integrity)throw Error('Integrity mismatch')
 mkdirSync(dest,{recursive:true})
 exec('tar',['xf',archive,'-C',dest])
 console.log(pin,dist.integrity)
}
exec('curl',['-fsSL','--retry','3','https://raw.githubusercontent.com/openai/codex/main/LICENSE','-o',root+'/codex-LICENSE'])
