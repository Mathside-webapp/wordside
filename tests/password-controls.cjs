const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||'/tmp/chromium',args:['--no-sandbox']});
 try{
 for(const width of [320,390,1280]){
 const page=await browser.newPage({viewport:{width,height:700}});
 await page.setContent('<dialog id="modal"></dialog>');
 await page.addScriptTag({content:fs.readFileSync('js/password-controls.js','utf8').replace('export ','')});
 await page.evaluate(()=>{
 const modal=document.querySelector('dialog');
 const ctx={modal,role:'teacher',icon:()=>'*',show:(title,html)=>{modal.innerHTML='<h2>'+title+'</h2>'+html+'<div role="alert"></div>';if(!modal.open)modal.showModal()},api:{functions:{invoke:async(_,opts)=>{
 const body=opts.body;if(body.action==='verify')return {data:{ok:body.password==='correct'}};
 return {data:{ok:false,cooldown:true,retry_seconds:86400}}
 }}}};
 passwordControls(ctx);
 });
 assert.equal(await page.locator('input').count(),1);
 assert.equal(await page.locator('[name=fresh]').count(),0);
 await page.fill('[name=old]','wrong');
 await page.click('[type=submit]');
 await page.getByText('Incorrect current password.',{exact:false}).waitFor();
 await page.fill('[name=old]','correct');await page.click('[type=submit]');
 await page.locator('[name=fresh]').waitFor();
 assert.equal(await page.locator('.password-eye').count(),1);
 assert.equal(await page.locator('[name=confirm]').getAttribute('type'),'password');
 await page.locator('.password-eye').click();
 assert.equal(await page.locator('[name=fresh]').getAttribute('type'),'text');
 assert.equal(await page.locator('[name=confirm]').getAttribute('type'),'password');
 await page.fill('[name=fresh]','longvalidpassword123');await page.fill('[name=confirm]','different');
 assert(await page.locator('[type=submit]').isDisabled());
 await page.fill('[name=confirm]','longvalidpassword123');assert(await page.locator('[type=submit]').isEnabled());
 await page.click('[type=submit]');await page.getByText('Try again in 24 hours.',{exact:false}).waitFor();
 await page.close();console.log('Password controls passed at '+width);
 }
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
