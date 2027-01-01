const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const expected={"JK":{"projects":24,"n":1195,"q":7374,"regular":[57.117443841630404,4752,3128,6758],"baseline":[56.76839311406485,4739,3123,6753],"moves":[58.068354629265876,4864,3159,6790],"expanded":[59.35870121676229,4954,3241,6955],"repowise":[50.638290785805616,4019,2728,5919],"rare":{"q":2413,"baseline":[1337,883,2078],"regular":[1348,893,2083],"moves":[1436,937,2107],"expanded":[1445,948,2119],"repowise":[713,547,1083]},"small":{"baseline":[1422,1007,2392],"q":2607,"n":947,"regular":[1433,1004,2393],"moves":[1454,997,2404],"expanded":[1490,1034,2477],"repowise":[1260,872,2249]},"large":{"baseline":[1139,677,1394],"q":1495,"n":8,"regular":[1143,680,1394],"moves":[1184,679,1394],"expanded":[1192,685,1402],"repowise":[846,517,970]}},"J":{"projects":12,"n":682,"q":4047,"regular":[58.19461002633189,2684,1785,3798],"baseline":[57.923678015736975,2677,1777,3797],"moves":[59.373376568188384,2777,1795,3812],"expanded":[59.441293140488966,2796,1815,3879],"repowise":[52.96246532385765,2454,1623,3567],"rare":{"q":1047,"baseline":[597,432,918],"regular":[603,435,919],"moves":[673,453,927],"expanded":[672,452,929],"repowise":[433,339,611]},"small":{"baseline":[828,594,1392],"q":1492,"n":548,"regular":[832,592,1392],"moves":[847,583,1396],"expanded":[853,596,1431],"repowise":[758,537,1367]},"large":{"baseline":[748,421,873],"q":943,"n":5,"regular":[748,422,873],"moves":[789,423,873],"expanded":[794,427,877],"repowise":[688,403,771]}},"K":{"projects":12,"n":513,"q":3327,"regular":[55.68542174033136,2068,1343,2960],"baseline":[55.23251727987306,2062,1346,2956],"moves":[56.33341318219932,2087,1364,2978],"expanded":[59.248900647597395,2158,1426,3076],"repowise":[47.54845251104637,1565,1105,2352],"rare":{"q":1366,"baseline":[740,451,1160],"regular":[745,458,1164],"moves":[763,484,1180],"expanded":[773,496,1190],"repowise":[280,208,472]},"small":{"baseline":[594,413,1000],"q":1115,"n":399,"regular":[601,412,1001],"moves":[607,414,1008],"expanded":[637,438,1046],"repowise":[502,335,882]},"large":{"baseline":[391,256,521],"q":552,"n":3,"regular":[395,258,521],"moves":[395,256,521],"expanded":[398,258,525],"repowise":[158,114,199]}},"M":{"projects":12,"n":781,"q":11039,"regular":[53.2635855708544,7448,5342,9689],"baseline":[52.83002001467034,7425,5311,9673],"moves":[54.304653878893554,7514,5383,9703],"expanded":[58.604807034011834,7784,5549,10096],"repowise":[50.70072839209153,6337,4697,8151],"rare":{"q":4760,"baseline":[3096,2256,4254],"regular":[3112,2269,4270],"moves":[3157,2295,4284],"expanded":[3159,2291,4289],"repowise":[1620,1311,2033]},"small":{"baseline":[811,601,1395],"q":1551,"n":568,"regular":[820,618,1396],"moves":[839,624,1397],"expanded":[908,669,1502],"repowise":[779,570,1373]},"large":{"baseline":[5035,3700,5942],"q":6804,"n":32,"regular":[5048,3710,5956],"moves":[5088,3741,5966],"expanded":[5182,3795,6104],"repowise":[4019,3130,4469]}},"V":{"projects":24,"n":1346,"q":6457,"regular":[62.251070375175146,4538,3356,6022],"baseline":[62.131420135751235,4532,3363,6022],"moves":[63.49481057848144,4607,3398,6026],"expanded":[64.60596887658781,4666,3433,6115],"repowise":[61.571581039603174,4129,3042,5589],"rare":{"q":1463,"baseline":[921,700,1289],"regular":[925,702,1289],"moves":[938,719,1291],"expanded":[950,724,1304],"repowise":[485,369,709]},"small":{"baseline":[1771,1370,2706],"q":2944,"n":1132,"regular":[1772,1378,2706],"moves":[1816,1421,2706],"expanded":[1856,1448,2762],"repowise":[1791,1404,2635]},"large":{"baseline":[357,320,360],"q":365,"n":3,"regular":[357,316,360],"moves":[357,316,360],"expanded":[357,316,360],"repowise":[304,250,309]}}};
const archive=false;
(async()=>{
 const executablePath=process.env.CHROME_BIN||['/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>fs.existsSync(p));
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
 for(const [w,lang] of [[390,'ru'],[320,'ru'],[1280,'en'],[768,'ru']]){
 const page=await browser.newPage({viewport:{width:w,height:820}});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 await page.route('**/*',route=>route.request().url().startsWith('file:')?route.continue():route.abort());
 await page.goto(pathToFileURL(process.cwd()+'/roadmap/index.html').href+'#'+lang);
 const read=id=>page.locator('#'+id).innerText();
 const choose=(id,value)=>page.selectOption('#'+id,value);
 const number=s=>Number(s.replace(',','.').replace('%',''));
 const width=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth)<=w,'page overflows '+w);
 assert.equal(await read('current'),'450 / 450');
 assert.equal(await read('reference'),'440 / 450');
 assert.equal(await read('previous'),'165 / 450');
 for(const k of ['js','ts','tsx','py','java','cs','go','rs','kt']){
   await choose('langset',k);
   assert.equal(await read('current'),'50 / 50');
   assert.equal(await read('reference'),k==='go'?'40 / 50':'50 / 50');
 }
 const all='JK';
 assert.equal(await page.inputValue('#cohort'),all);
 assert.ok((await read('gitversion')).includes('1.8.0'));
 await page.click('#trial summary');
 assert.ok((await read('trial')).includes(lang==='ru'?'33,65%':'33.65%'));
 await width();
 await page.click('#trial summary');
 await page.click('#jumpgit');
 await width();
 if(w===390||w===1280)await page.screenshot({path:'test'+w+'.png',fullPage:true});
 for(const [sample,exp] of Object.entries(expected)){
   await choose('cohort',sample);
   if(sample==='M')assert.equal(await page.inputValue('#band'),'97');
   await choose('band','all');
   assert.equal(await page.locator('.bars').count(),exp.projects);
   for(const mode of ['regular','baseline','expanded','moves']){
     await choose('mode',mode);
     for(const i of [0,1,2,3]){
       await choose('metric',String(i));
       for(const [k,id] of [[mode,'a'],['repowise','b']]){
         const target=exp[k][i];
         if(i){
           assert.equal(await read(id),target+' / '+exp.q);
           assert.ok(Math.abs(number(await read(id+'Rate'))-100*target/exp.q)<0.005001);
         }else assert.ok(Math.abs(number(await read(id))-target)<0.005001);
       }
       if(sample===all)assert.ok((await read('interval')).includes('95%'));
     }
   }
   await width();
 }
 await choose('cohort',all);
 await choose('mode','regular');
 await choose('group','single');
 assert.equal(await page.locator('.bars').count(),12);
 assert.equal(await read('interval'),'');
 await choose('group','all');
 await choose('metric','1');
 let total=0,hits=0;
 for(const band of ['2','5','10','24','96','97']){
   await choose('band',band);
   assert.equal(await read('interval'),'');
   const pair=await read('a');
   if(pair==='—'){assert.equal(await page.locator('.bars').count(),0);continue;}
   const [n,d]=pair.split(' / ').map(Number);total+=d;hits+=n;
   assert.ok(d>=n&&n>=0);await width();
 }
 assert.equal(total,expected[all].q);assert.equal(hits,expected[all].regular[1]);
 await choose('band','all');
 await choose('metric','0');
 for(const [preset,cohort,which,band,metric] of [
      ['small',all,'small','small',2],['mass','M','large','97',1],['rare',all,'rare','rare',2]]){
   await page.click('#'+preset);
   const v=expected[cohort][which];
   assert.equal(await page.inputValue('#cohort'),cohort);
   assert.equal(await page.inputValue('#band'),band);
   assert.equal(await page.inputValue('#metric'),String(metric));
   assert.equal(await read('a'),v.regular[metric-1]+' / '+v.q);
   assert.equal(await read('b'),v.repowise[metric-1]+' / '+v.q);
   assert.equal(await read('interval'),'');
   assert.equal(await page.locator('#'+preset).getAttribute('aria-pressed'),'true');
   await width();
 }
 await page.click('#pooled');
 await choose('cohort','V');
 assert.ok((await read('caution')).includes(lang==='ru'?'Повторная':'Replay'));
 await choose('mode','baseline');
 if(!archive)assert.equal((await read('a')).replace(',','.'),'62.13%');
 await choose('cohort','FG');await choose('mode','regular');
 assert.equal((await read('a')).replace(',','.'),'62.13%');
 assert.ok((await read('gitversion')).includes('1.7.0'));
 await page.click('#pooled');
 {
   await choose('band','rare');
   assert.equal(await page.inputValue('#metric'),'1');
   assert.equal(await page.locator('#metric option').nth(0).evaluate(option=>option.disabled),true);
   assert.equal(await read('interval'),'');
   const rare=expected.JK.rare;
   for(const i of [1,2,3]){
     await choose('metric',String(i));
     assert.equal(await read('a'),rare.q?rare.regular[i-1]+' / '+rare.q:'—');
     assert.equal(await read('b'),rare.q?rare.repowise[i-1]+' / '+rare.q:'—');
   }
   await width();
   await choose('cohort','XY');
   assert.equal(await page.inputValue('#band'),'all');
   await choose('metric','0');
   assert.ok((await read('caution')).includes(lang==='ru'?'Повторная':'Replay'));
   await choose('mode','baseline');
   assert.equal((await read('a')).replace(',','.'),'57.51%');
   assert.ok((await read('gitversion')).includes('1.6.0'));
   await choose('band','97');
   await choose('metric','1');
   assert.equal(await read('a'),'1605 / 3708');
   assert.equal(await read('b'),'1999 / 3708');
   await choose('cohort','DE');
   assert.equal(await page.locator('#sizes').isVisible(),false);
   await choose('mode','regular');await choose('metric','0');
 }
 assert.equal((await read('a')).replace(',','.'),'57.51%');
 assert.equal((await read('b')).replace(',','.'),'56.88%');
 assert.equal(await page.locator('.bars').count(),24);
 await choose('mode','expanded');
 assert.equal((await read('a')).replace(',','.'),'59.42%');
 await choose('cohort','R');
 assert.equal((await read('a')).replace(',','.'),'56.39%');
 for(const k of ['D','E','C']){
   await choose('cohort',k);
   assert.equal(await page.locator('.bars').count(),12);
 }
 await choose('mode','regular');
 assert.ok((await read('gitversion')).includes('1.4.0'));
 assert.equal((await read('a')).replace(',','.'),'53.68%');assert.equal((await read('b')).replace(',','.'),'56.12%');
 await choose('metric','1');assert.equal(await read('a'),'1740 / 2937');
 await choose('mode','expanded');assert.equal(await read('a'),'1829 / 2937');
 await choose('cohort','AB');
 assert.equal(await read('a'),'4929 / 7792');
 await choose('mode','regular');
 assert.equal(await read('a'),'4595 / 7792');
 await choose('metric','0');
 assert.equal((await read('a')).replace(',','.'),'54.84%');
 assert.equal((await read('b')).replace(',','.'),'58.52%');
 await choose('group','mono');assert.equal(await page.locator('.bars').count(),12);
 await choose('group','all');await choose('cohort',all);await choose('band','all');
 for(let i=4;i>=0;i--)await page.locator('#steps button').nth(i).click();
 await width();assert.deepEqual(errors,[]);
 await page.click('#language');assert.notEqual(await page.locator('html').getAttribute('lang'),lang);
 assert.equal(await page.inputValue('#cohort'),all);
 assert.ok(Math.abs(number(await read('a'))-expected[all].regular[0])<0.005001);
 await width();
 await page.goto(pathToFileURL(process.cwd()+'/index.html').href+'#'+lang);
 assert.equal(await page.locator('a[href*="devcore-portable-1.8.0.zip"]').count(),1);
 assert.equal(await page.locator('a[href*="albert-devcore-1.8.0.vsix"]').count(),1);
 assert.equal(await page.locator('#comparison').getAttribute('href'),'./roadmap/#'+lang);
 assert.equal(await page.locator('#tree .row').count(),3);
 for(const hasLinks of [true,false]){
   await page.locator('#links').setChecked(hasLinks);
   for(const [index,count] of [1,2,3].entries()){
     await page.locator('#budgets button').nth(index).click();
     assert.equal(await page.locator('#tree .row:not(.off)').count(),hasLinks?count:1);
   }
 }
 await width();assert.deepEqual(errors,[]);
 console.log('Verified',w,lang,'sample',all,'queries',total,'hits',hits);
 await page.close();
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
