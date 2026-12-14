import {execFileSync} from 'node:child_process'
import {createReadStream,readFileSync,statSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const version=JSON.parse(readFileSync('package.json')).version
const release=JSON.parse(execFileSync('gh',['release','view','v'+version,'-R','codewaulet/drama-cut','--json','assets,tagName,isDraft']))
assert.equal(release.tagName,'v'+version)
const expected=['START.txt','SHA256SUMS',...['Mac-arm64','Win-x64'].map(k=>'Drama-Cut-'+version+'-'+k+'.zip')]
assert.deepEqual(release.assets.map(a=>a.name).sort(),expected.sort())
for(const asset of release.assets){
 const file='release/'+asset.name
 assert.equal(asset.size,statSync(file).size)
 const hash=createHash('sha256')
 for await(const buf of createReadStream(file))hash.update(buf)
 assert.equal(asset.digest,'sha256:'+hash.digest('hex'),file)
 console.log('Verified',asset.name,asset.size)
}
if(process.argv.includes('--draft'))assert.ok(release.isDraft)
if(process.argv.includes('--published'))assert.ok(!release.isDraft)
