const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const run=(hash,store=new Map())=>{
 const node=()=>({children:[],refs:{},setAttribute(){},addEventListener(){},focus(){},remove(){this.removed=true},showModal(){this.open=true},close(){this.open=false},append(e){this.children.push(e)},querySelector(k){return this.refs[k]??=node()},insertAdjacentHTML(){},add(e){this.append(e)}})
 const body=node(),ctx={document:{body,createElement:node,querySelector:()=>true},window:{addEventListener(){}},location:{hash,hostname:'example.invalid'},localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},MutationObserver:class{observe(){}},Option:class{}}
 vm.runInNewContext(fs.readFileSync('js/trust.js','utf8'),ctx)
 return body.children
}
for(const file of ['js/home.js','js/trust.js']){
 const source=fs.readFileSync(file,'utf8')
 assert(source.includes('https://mail.google.com/mail/?view=cm&fs=1&to=learningmathside%40gmail.com'))
 assert(!source.includes('Open email app'))
}
const store=new Map(),[box,note]=run('#trust/preferences',store)
assert(box.open)
note.querySelector('button').onclick()
assert.equal(run('',store).length,1)
assert(!run('#access_token=mock')[0].open)
for(const id of ['terms','contact','privacy','center','cookies','english','filipino']){
 const [b]=run('#trust/'+id)
 assert(b.open)
 assert(b.querySelector('article').querySelector('p').textContent.length>40)

}
console.log('Trust routes, direct Gmail links, notice persistence and OAuth fragment passed in simulated DOM')
