const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 try{
 for(const [w,lang] of [[390,'ru'],[320,'ru'],[1280,'en'],[768,'ru']]){
 const page=await browser.newPage({viewport:{width:w,height:820}});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 await page.route('**/*',route=>route.request().url().startsWith('file:')?route.continue():route.abort());
 await page.goto('file://'+process.cwd()+'/roadmap/index.html#'+lang);
 const read=id=>page.locator('#'+id).innerText();
 assert.equal(await read('current'),'450 / 450');
 assert.equal(await read('reference'),'440 / 450');
 assert.equal(await read('previous'),'165 / 450');
 for(const k of ['js','ts','tsx','py','java','cs','go','rs','kt']){
   await page.selectOption('#langset',k);
   assert.equal(await read('current'),'50 / 50');
   assert.equal(await read('reference'),k==='go'?'40 / 50':'50 / 50');
 }
 assert.equal((await read('a')).replace(',','.'),'57.51%');
 assert.equal((await read('b')).replace(',','.'),'56.88%');
 assert.equal(await page.locator('.bars').count(),24);
 await page.selectOption('#mode','expanded');
 assert.equal((await read('a')).replace(',','.'),'59.42%');
 await page.selectOption('#cohort','R');
 assert.equal((await read('a')).replace(',','.'),'56.39%');
 for(const k of ['D','E','C']){
   await page.selectOption('#cohort',k);
   assert.equal(await page.locator('.bars').count(),12);
 }
 await page.selectOption('#mode','regular');
 await page.click('#jumpgit');
 assert.ok((await read('gitversion')).includes('1.4.0'));
 console.log(w,lang,errors,await read('a'),await read('b'),await read('effort'));
 assert.equal((await read('a')).replace(',','.'),'53.68%');assert.equal((await read('b')).replace(',','.'),'56.12%');
 await page.selectOption('#metric','1');assert.equal(await read('a'),'1740 / 2937');
 await page.selectOption('#mode','expanded');assert.equal(await read('a'),'1829 / 2937');
 await page.selectOption('#cohort','AB');
 assert.equal(await read('a'),'4929 / 7792');
 await page.selectOption('#mode','regular');
 assert.equal(await read('a'),'4595 / 7792');
 await page.selectOption('#metric','0');
 assert.equal((await read('a')).replace(',','.'),'54.84%');
 assert.equal((await read('b')).replace(',','.'),'58.52%');
 await page.selectOption('#group','mono');assert.equal(await page.locator('.bars').count(),12);
 await page.selectOption('#group','all');
 await page.selectOption('#mode','regular');
 await page.selectOption('#metric','0');
 for(let i=4;i>=0;i--)await page.locator('#steps button').nth(i).click();
 const wide=await page.evaluate(()=>document.documentElement.scrollWidth);console.log('width',wide);
 if(w===390||w===1280)await page.screenshot({path:'test'+w+'.png',fullPage:true});
 assert.ok(wide<=w);assert.equal(errors.length,0);
 await page.click('#language');assert.notEqual(await page.locator('html').getAttribute('lang'),lang);
 await page.goto('file://'+process.cwd()+'/index.html#'+lang);
 assert.equal(await page.locator('a[href*="devcore-portable-1.6.0.zip"]').count(),1);
 assert.equal(await page.locator('a[href*="albert-devcore-1.6.0.vsix"]').count(),1);
 assert.equal(errors.length,0);
 await page.close();
 }
 }finally{await browser.close()}
})()