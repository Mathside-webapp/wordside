const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict'),path=require('path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||'/tmp/chromium',args:['--no-sandbox']});
 try {
 for(const width of [320,390,768,1440]){
 const context=await browser.newContext({viewport:{width,height:800}});
 const page=await context.newPage();
 await page.route('https://wordside.example/**',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body><main id="page"></main></body>'}));
 const boot=async()=>{
 await page.goto('https://wordside.example/');
 for(const sheet of ['design','styles','experience','library','moon','course','reader','studios','mobile'])await page.addStyleTag({path:path.join(__dirname,'../css',sheet+'.css')});
 await page.addStyleTag({path:path.join(__dirname,'../css/trust.css')});
 await page.addScriptTag({content:fs.readFileSync(path.join(__dirname,'../js/trust.js'),'utf8')});
 };
 await boot();
 const note=page.locator('#trust-note');
 await note.waitFor({state:'visible'});
 assert(await note.evaluate(n=>{const copy=n.querySelector('.storage-copy').getBoundingClientRect(),actions=n.querySelector('.storage-actions').getBoundingClientRect();return actions.top>=copy.bottom&&getComputedStyle(n).textAlign==='center'}));
 assert(await note.evaluate(n=>{const r=n.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth}));
 await note.getByText('Cookie policy',{exact:true}).click();
 await page.locator('#trust-title').getByText('Cookie Policy',{exact:true}).waitFor();
 await page.getByRole('link',{name:'Trust Center'}).click();
 await page.getByRole('link',{name:'Show Privacy Policy'}).click();
 await page.locator('#trust-title').getByText('Privacy Policy',{exact:true}).waitFor();
 assert.equal(await page.getByText('Print or save PDF').count(),0);
 assert(await page.locator('#trust-box').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
 await page.getByRole('button',{name:'Close',exact:true}).click();
 await note.waitFor({state:'visible'});
 await note.getByRole('button',{name:'Reject all'}).click();
 assert.equal(await note.count(),0);
 await boot();
 assert.equal(await note.count(),0);
 await page.evaluate(()=>location.hash='trust/preferences');
 await page.getByText('Reject all saved in this browser.').waitFor();
 await page.getByRole('button',{name:'Reject all'}).click();
 await context.close();
 console.log('Passed width '+width+' — first visit, policy navigation, acknowledgment and reload');
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
// This file intentionally uses a disposable browser context, never a real account.
