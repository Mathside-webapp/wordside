import {readFileSync as read} from 'node:fs'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
for(const f of ['app','mobile','supabase'])execFileSync('node',['--input-type=module','--check'],{input:read('../js/'+f+'.js')})
const {onRequest}=await import('data:text/javascript;base64,'+read('../functions/mobile/[file].js').toString('base64'))
const env={WORDSIDE_RELEASES:{get:async key=>({size:key.length,body:key})}}
for(const [file,method,status] of [['latest.json','GET',200],['1.apk','GET',200],['1.apk','HEAD',200],['../1.apk','GET',404],['uploads','GET',404],['1.apk','PUT',405]]){
 const res=await onRequest({params:{file},request:{method},env})
 assert.equal(res.status,status)
 if(method==='HEAD')assert.equal(await res.text(),'')
 if(file==='latest.json')assert.equal(res.headers.get('cache-control'),'no-store')
}
console.log('Passed module syntax and release route tests')
