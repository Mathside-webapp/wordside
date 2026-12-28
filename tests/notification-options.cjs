const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME||'/tmp/chromium',args:['--no-sandbox']});try{
for(const width of [320,390,1280]){
 const p=await b.newPage({viewport:{width,height:700}});
 await p.setContent('<dialog id="modal"></dialog>');
 await p.addStyleTag({content:fs.readFileSync('css/trust.css','utf8')});
 await p.addScriptTag({content:fs.readFileSync('js/notification-options.js','utf8').replace('export ','')});
 for(const role of ['teacher','student']){
 await p.evaluate(role=>{const modal=document.querySelector('dialog');return notificationOptions({api:{from:()=>({select:()=>({eq:async()=>({data:[]})}),upsert:async x=>{window.saved=x;return {}}})},modal,me:{id:'synthetic',role},show:(_,h)=>{modal.innerHTML=h;if(!modal.open)modal.showModal()},device:''})},role);
 const toggles=p.locator('[role=switch]');
 assert.equal(await toggles.count(),role==='teacher'?12:18);
 await p.getByText('Disable all',{exact:true}).click();await p.getByText('Saved to your account.').waitFor();assert.equal(await p.locator('input:checked').count(),0);
 await p.getByText('Enable all',{exact:true}).click();await p.getByText('Saved to your account.').waitFor();assert(await p.evaluate(()=>saved.every(r=>r.in_app&&r.push)));
 }
 console.log('Notification options passed at '+width);await p.close()
}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
