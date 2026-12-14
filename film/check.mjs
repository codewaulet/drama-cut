import {execFileSync as run} from 'node:child_process'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const rows=[]
for(const name of fs.readdirSync('out').filter(n=>n.endsWith('.mp4')).sort()){
 const f='out/'+name
 const [v,a]=JSON.parse(run('ffprobe',['-v','error','-show_streams','-of','json',f])).streams
 const n=name.startsWith('Clip')?145:920
 assert.equal(v.width,1080);assert.equal(v.height,1920);assert.equal(v.codec_name,'h264');assert.equal(a.codec_name,'aac')
 assert.equal(Number(v.nb_frames),n);assert(Math.abs(a.duration-n/24)<.043)
 const log=run('ffmpeg',['-v','error','-xerror','-i',f,'-map','0:v','-vf','scale=54:96,format=gray','-f','framemd5','-'],{encoding:'utf8'})
 const frames=log.trim().split('\n').filter(l=>!l.startsWith('#')).map(s=>s.split(',').at(-1))
 const unique=new Set(frames).size
 assert.equal(frames.length,n);assert(unique>n*.88)
 const hash=run('ffmpeg',['-v','error','-xerror','-i',f,'-map','0:a','-f','hash','-'],{encoding:'utf8'}).trim()
 rows.push({name,frames:n,unique,audio:hash,seconds:a.duration})
 console.log(name,n,unique,a.duration)
}
for(const prefix of [true,false])assert.equal(new Set(rows.filter(r=>r.name.startsWith('Clip')===prefix).map(r=>r.audio)).size,1)
fs.writeFileSync('work/checks.json',JSON.stringify(rows,null,2))
