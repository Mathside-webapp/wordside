const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const handlers={},seen=[]
const self={addEventListener:(k,v)=>handlers[k]=v,registration:{scope:'https://example.invalid/',showNotification:(title,opts)=>seen.push({title,...opts})}}
vm.runInNewContext(fs.readFileSync('sw.js','utf8'),{self,URL})
for(const p of [{id:1,body:'Fictional learner scored 9'}, {id:2},{}]){
 handlers.push({data:{json:()=>p},waitUntil(){}})
 assert.equal(seen.at(-1).body,'Your classroom has an update.')
}
assert.match(fs.readFileSync('supabase/functions/wordside-push/index.ts','utf8'),/sendNotification\(d,JSON.stringify\(\{id:job.id\}\)/)
console.log('3 display cases and sender source assertion passed')
