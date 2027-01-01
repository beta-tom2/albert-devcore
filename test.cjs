const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const expected={"NO":{"projects":23,"n":1290,"q":8013,"regular":[58.571538455288966,4938,3536,6544],"baseline":[58.571538455288966,4938,3514,6544],"moves":[58.749947561300864,4957,3531,6552],"expanded":[59.61771516405815,5033,3584,6704],"repowise":[62.3668763381118,5486,4267,7149],"rare":{"q":1539,"baseline":[1015,635,1437],"regular":[1015,637,1437],"moves":[1034,652,1442],"expanded":[1034,651,1449],"repowise":[600,420,848]},"small":{"baseline":[1562,1186,2347],"q":2622,"n":999,"regular":[1562,1196,2347],"moves":[1569,1182,2350],"expanded":[1587,1196,2408],"repowise":[1576,1214,2446]},"large":{"baseline":[1283,885,1438],"q":1677,"n":8,"regular":[1283,877,1438],"moves":[1286,880,1440],"expanded":[1296,892,1458],"repowise":[1195,943,1305]}},"N":{"projects":12,"n":639,"q":3356,"regular":[63.8931504654918,2359,1606,3203],"baseline":[63.8931504654918,2359,1590,3203],"moves":[63.80199692605553,2359,1595,3204],"expanded":[64.582997218991,2382,1612,3255],"repowise":[59.044031254348134,2058,1551,2901],"rare":{"q":813,"baseline":[552,316,790],"regular":[552,318,790],"moves":[558,322,791],"expanded":[559,322,792],"repowise":[299,224,426]},"small":{"baseline":[901,700,1345],"q":1432,"n":549,"regular":[901,709,1345],"moves":[901,695,1345],"expanded":[911,704,1371],"repowise":[846,666,1337]},"large":{"baseline":[640,325,776],"q":787,"n":4,"regular":[640,323,776],"moves":[642,323,777],"expanded":[641,324,781],"repowise":[449,327,533]}},"O":{"projects":11,"n":651,"q":4657,"regular":[53.34802067568896,2579,1930,3341],"baseline":[53.34802067568896,2579,1924,3341],"moves":[53.79102353045874,2598,1936,3348],"expanded":[54.74395904562176,2651,1972,3449],"repowise":[65.62847082125309,3428,2716,4248],"rare":{"q":726,"baseline":[463,319,647],"regular":[463,319,647],"moves":[476,330,651],"expanded":[475,329,657],"repowise":[301,196,422]},"small":{"baseline":[661,486,1002],"q":1190,"n":450,"regular":[661,487,1002],"moves":[668,487,1005],"expanded":[676,492,1037],"repowise":[730,548,1109]},"large":{"baseline":[643,560,662],"q":890,"n":4,"regular":[643,554,662],"moves":[644,557,663],"expanded":[655,568,677],"repowise":[746,616,772]}},"T":{"projects":24,"n":1423,"q":8438,"regular":[59.01308358443858,5212,3724,6966],"baseline":[59.01308358443858,5212,3701,6966],"moves":[59.2333794945501,5236,3719,6974],"expanded":[60.021603268112365,5313,3774,7128],"repowise":[61.98876774976124,5742,4447,7561],"rare":{"q":1561,"baseline":[1029,645,1459],"regular":[1029,647,1459],"moves":[1048,662,1464],"expanded":[1048,661,1471],"repowise":[606,426,857]},"small":{"baseline":[1766,1327,2669],"q":2944,"n":1119,"regular":[1766,1336,2669],"moves":[1776,1321,2672],"expanded":[1793,1335,2730],"repowise":[1759,1347,2760]},"large":{"baseline":[1283,885,1438],"q":1677,"n":8,"regular":[1283,877,1438],"moves":[1286,880,1440],"expanded":[1296,892,1458],"repowise":[1195,943,1305]}},"S":{"projects":12,"n":781,"q":11039,"regular":[53.2635855708544,7448,5348,9689],"baseline":[53.2635855708544,7448,5342,9689],"moves":[54.304653878893554,7514,5387,9703],"expanded":[58.604807034011834,7784,5546,10096],"repowise":[50.70072839209153,6337,4697,8151],"rare":{"q":4760,"baseline":[3112,2269,4270],"regular":[3112,2276,4270],"moves":[3157,2302,4284],"expanded":[3159,2298,4289],"repowise":[1620,1311,2033]},"small":{"baseline":[820,618,1396],"q":1551,"n":568,"regular":[820,614,1396],"moves":[839,620,1397],"expanded":[908,661,1502],"repowise":[779,570,1373]},"large":{"baseline":[5048,3710,5956],"q":6804,"n":32,"regular":[5048,3710,5956],"moves":[5088,3741,5966],"expanded":[5182,3793,6104],"repowise":[4019,3130,4469]}},"W":{"projects":24,"n":1195,"q":7374,"regular":[57.117443841630404,4752,3139,6758],"baseline":[57.117443841630404,4752,3128,6758],"moves":[58.068354629265876,4864,3172,6790],"expanded":[59.35870121676229,4954,3253,6955],"repowise":[50.638290785805616,4019,2728,5919],"rare":{"q":2413,"baseline":[1348,893,2083],"regular":[1348,894,2083],"moves":[1436,938,2107],"expanded":[1445,949,2119],"repowise":[713,547,1083]},"small":{"baseline":[1433,1004,2393],"q":2607,"n":947,"regular":[1433,1001,2393],"moves":[1454,994,2404],"expanded":[1490,1031,2477],"repowise":[1260,872,2249]},"large":{"baseline":[1143,680,1394],"q":1495,"n":8,"regular":[1143,686,1394],"moves":[1184,685,1394],"expanded":[1192,691,1402],"repowise":[846,517,970]}},"LM":{"projects":24,"n":1329,"q":7925,"regular":[54.42102310617994,4980,3505,6963],"baseline":[54.42102310617994,4980,3517,6963],"moves":[55.78661401967934,5075,3527,6990],"expanded":[57.66175317489599,5228,3642,7271],"repowise":[51.666068541343044,4667,3275,6699],"rare":{"q":2032,"baseline":[1183,899,1732],"regular":[1183,898,1732],"moves":[1202,895,1758],"expanded":[1219,906,1779],"repowise":[669,476,1057]},"small":{"baseline":[1501,1069,2591],"q":2857,"n":1017,"regular":[1501,1069,2591],"moves":[1539,1096,2599],"expanded":[1594,1130,2740],"repowise":[1425,995,2492]},"large":{"baseline":[756,613,810],"q":986,"n":5,"regular":[756,617,810],"moves":[761,610,812],"expanded":[781,630,833],"repowise":[692,518,739]}},"L":{"projects":12,"n":556,"q":3275,"regular":[47.2297773517719,1817,1292,2634],"baseline":[47.2297773517719,1817,1275,2634],"moves":[49.326725280126205,1857,1315,2642],"expanded":[51.347265208975614,1941,1373,2818],"repowise":[42.64213993892252,1662,1153,2473],"rare":{"q":1099,"baseline":[664,501,953],"regular":[664,500,953],"moves":[678,510,961],"expanded":[685,511,968],"repowise":[366,241,511]},"small":{"baseline":[559,387,1055],"q":1224,"n":428,"regular":[559,401,1055],"moves":[588,429,1056],"expanded":[614,443,1146],"repowise":[497,339,988]},"large":{"baseline":[299,258,324],"q":475,"n":3,"regular":[299,258,324],"moves":[299,256,326],"expanded":[318,274,345],"repowise":[239,159,264]}},"M":{"projects":12,"n":773,"q":4650,"regular":[59.59351034997149,3163,2213,4329],"baseline":[59.59351034997149,3163,2242,4329],"moves":[60.4330540445067,3218,2212,4348],"expanded":[62.20360997832643,3287,2269,4453],"repowise":[58.156759748258715,3005,2122,4226],"rare":{"q":933,"baseline":[519,398,779],"regular":[519,398,779],"moves":[524,385,797],"expanded":[534,395,811],"repowise":[303,235,546]},"small":{"baseline":[942,682,1536],"q":1633,"n":589,"regular":[942,668,1536],"moves":[951,667,1543],"expanded":[980,687,1594],"repowise":[928,656,1504]},"large":{"baseline":[457,355,486],"q":511,"n":2,"regular":[457,359,486],"moves":[462,354,486],"expanded":[463,356,488],"repowise":[453,359,475]}}};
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
 const all='NO';
 assert.equal(await page.inputValue('#cohort'),all);
 assert.ok((await read('gitversion')).includes('1.9.0'));
 await page.click('#trial summary');
 assert.match(await read('trial'),/1\.8/);
 await width();
 const sliceRows=page.locator('#trial tbody tr');
 for(const [index,[sample,which,metric]] of [[all,'small',1],[all,'rare',1],['NO','large',1],['S','large',1]].entries()){
   const stats=expected[sample][which];
   const cells=await sliceRows.nth(index).locator('td').allTextContents();
   for(const [i,key] of ['baseline','regular','repowise'].entries()){
     assert.ok(Math.abs(number(cells[i])-100*stats[key][metric]/stats.q)<0.005001);
   }
 }
 await page.click('#trial summary');
 await page.click('#regression summary');
 assert.ok((await read('regression')).includes(lang==='ru'?'43,99%':'43.99%'));
 assert.match(await read('regression'),/N .* O/);
 await width();
 await page.click('#regression summary');
 await page.click('#jumpgit');
 await width();
 if(w===390||w===1280)await page.screenshot({path:'test'+w+'.png',fullPage:true});
 for(const [sample,exp] of Object.entries(expected)){
   await choose('cohort',sample);
   if(['T','O','NO'].includes(sample))assert.match(await read('caution'),/Puppeteer/);
   if(sample==='S')assert.equal(await page.inputValue('#band'),'97');
   await choose('band','all');
   assert.equal(await page.locator('.bars').count(),exp.projects);
   for(const mode of ['regular','baseline','expanded','moves']){
     await choose('mode',mode);
     assert.equal((await read('versus')).includes('DevCore 1.8'),mode!=='baseline');
     for(const i of [0,1,2,3]){
       await choose('metric',String(i));
       for(const [k,id] of [[mode,'a'],['repowise','b']]){
         const target=exp[k][i];
         if(i){
           assert.equal(await read(id),target+' / '+exp.q);
           assert.ok(Math.abs(number(await read(id+'Rate'))-100*target/exp.q)<0.005001);
         }else assert.ok(Math.abs(number(await read(id))-target)<0.005001);
       }
       assert.equal(/ 95%[ -]/.test(await read('versus')),!archive&&i===2&&mode==='regular');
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
      ['small',all,'small','small',2],['mass','S','large','97',2],['rare',all,'rare','rare',2]]){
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
 await choose('cohort','W');
 assert.ok((await read('caution')).includes(lang==='ru'?'Повторная':'Replay'));
 await choose('mode','baseline');
 assert.equal((await read('versus')),'');
 assert.ok((await read('gitversion')).includes('1.8.0'));
 if(!archive)assert.equal((await read('a')).replace(',','.'),'57.12%');
 await choose('cohort','JK');await choose('mode','regular');
 assert.equal((await read('a')).replace(',','.'),'57.12%');
 assert.ok((await read('gitversion')).includes('1.8.0'));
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
   const rare=expected.NO.rare;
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
 for(let i=4;i>=0;i--){
   await page.locator('#steps button').nth(i).click();
   if(i!==1)assert.match(await read('effort'),/1\.9/);
   if(i===2){
     const now=await read('now');
     for(const phrase of ['Vue','Svelte','Rust'])assert.ok(now.includes(phrase));
     assert.match(await page.getAttribute('#guide','href'),/v1\.9\.0\/docs\/GRAPH\.md$/);
   }
   if(i===3)assert.match(await read('now'),/Boltons/);
   await width();
 }
 for(const path of ['v1.9.0/bench/compare/IMPACT_19.md','v1.9.0/bench/compare/RELEASE_19.md','v1.8.0/bench/compare/RELEASE_18.md']){
   assert.ok(await page.locator('a[href$="'+path+'"]').count());
 }
 await width();assert.deepEqual(errors,[]);
 await page.click('#language');assert.notEqual(await page.locator('html').getAttribute('lang'),lang);
 assert.equal(await page.inputValue('#cohort'),all);
 assert.ok(Math.abs(number(await read('a'))-expected[all].regular[0])<0.005001);
 await width();
 await page.goto(pathToFileURL(process.cwd()+'/index.html').href+'#'+lang);
 assert.equal(await page.locator('a[href*="devcore-portable-1.9.0.zip"]').count(),1);
 assert.equal(await page.locator('a[href*="albert-devcore-1.9.0.vsix"]').count(),1);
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
