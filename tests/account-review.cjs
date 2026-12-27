const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 for(const width of [320,390,1280]){
 const page=await browser.newPage({viewport:{width,height:700}});
 await page.setContent('<dialog id="modal"></dialog>');
 await page.addStyleTag({content:fs.readFileSync('js/account-controls.css','utf8')});
 await page.addScriptTag({content:fs.readFileSync('js/account-controls.js','utf8').replace(/^import.*$/m,'').replaceAll('export ','')});
 await page.evaluate(()=>{
 window.ctx={show:(t,h)=>{modal.innerHTML='<h2>'+t+'</h2>'+h+'<div role="alert"></div>';modal.showModal()},modal,icon:()=>'*',device:'',me:{role:'teacher',id:'test'},api:{from:()=>({select:()=>({eq:async()=>({data:[]})}),upsert:async x=>{window.saved=x;return {}}}),auth:{getUser:async()=>({data:{user:{email:'test@example.invalid',id:'test'}}})},functions:{invoke:async(_,o)=>({data:{id:o.body.password==='correct'?'test':null}})}}};
 });
 for(const role of ['teacher','student']){
 await page.evaluate(role=>{ctx.me.role=role;return preferences(ctx)},role);
 assert.equal(await page.locator('input').count(),role==='teacher'?20:24);
 await page.click('[data-all=no]');assert.equal(await page.locator('input:checked').count(),0);
 await page.click('[data-all=yes]');assert(await page.evaluate(()=>saved.every(r=>r.in_app&&r.push)));
 assert(await page.evaluate(()=>modal.scrollWidth<=modal.clientWidth&&modal.getBoundingClientRect().width<=innerWidth));
 }
 await page.evaluate(()=>credentials(ctx));await page.fill('[name=old]','wrong');await page.click('[type=submit]');await page.getByText('Incorrect current password.').waitFor();
 await page.fill('[name=old]','correct');await page.click('[type=submit]');await page.fill('[name=fresh]','validpassword123');await page.fill('[name=confirm]','other');await page.click('[type=submit]');await page.getByText('Passwords do not match.').waitFor();
 console.log('Passed',width);await page.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
