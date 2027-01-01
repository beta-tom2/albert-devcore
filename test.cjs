const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const expected={"PQ":{"projects":24,"n":1310,"q":9443,"baseline":[58.38684184439369,6332,4423,8427],"regular":[58.408458891756105,6351,4494,8479],"moves":[59.2109150049086,6487,4616,8529],"expanded":[60.30576331238282,6604,4710,8699],"repowise":[59.60952592819344,6171,4482,8242],"outputs":[64.36075536389994,6809,4924,8930],"rare":{"q":2680,"baseline":[1726,1215,2431],"regular":[1745,1241,2483],"moves":[1829,1304,2532],"expanded":[1838,1311,2538],"repowise":[1099,800,1622],"outputs":[1746,1242,2483]},"small":{"baseline":[1523,1075,2394],"q":2576,"n":944,"regular":[1523,1070,2400],"moves":[1529,1071,2411],"expanded":[1556,1094,2445],"repowise":[1481,1032,2327],"outputs":[1609,1135,2485]},"large":{"baseline":[1029,705,1190],"q":1278,"n":10,"regular":[1036,736,1199],"moves":[1042,746,1200],"expanded":[1068,765,1235],"repowise":[933,671,1077],"outputs":[1036,736,1199]}},"P":{"projects":12,"n":743,"q":5150,"baseline":[65.30843104607548,3485,2259,4789],"regular":[65.33442092826206,3494,2309,4833],"moves":[66.13625198468075,3551,2334,4846],"expanded":[66.87649971345158,3617,2382,4950],"repowise":[61.028561878608784,3202,2152,4512],"outputs":[65.26712617725263,3493,2309,4833],"rare":{"q":1649,"baseline":[1002,693,1500],"regular":[1011,717,1544],"moves":[1055,733,1557],"expanded":[1061,739,1562],"repowise":[723,523,1124],"outputs":[1011,717,1544]},"small":{"baseline":[973,705,1439],"q":1488,"n":553,"regular":[973,706,1444],"moves":[976,706,1447],"expanded":[984,711,1460],"repowise":[903,632,1364],"outputs":[972,706,1444]},"large":{"baseline":[412,160,541],"q":590,"n":4,"regular":[413,180,544],"moves":[418,187,544],"expanded":[438,202,571],"repowise":[395,228,507],"outputs":[413,180,544]}},"Q":{"projects":12,"n":567,"q":4293,"baseline":[49.3167522908671,2847,2164,3638],"regular":[49.3326391507968,2857,2185,3646],"moves":[50.13591434182092,2936,2282,3683],"expanded":[51.69543324890117,2987,2328,3749],"repowise":[57.750013210100676,2969,2330,3730],"outputs":[63.17304193476229,3316,2615,4097],"rare":{"q":1031,"baseline":[724,522,931],"regular":[734,524,939],"moves":[774,571,975],"expanded":[777,572,976],"repowise":[376,277,498],"outputs":[735,525,939]},"small":{"baseline":[550,370,955],"q":1088,"n":391,"regular":[550,364,956],"moves":[553,365,964],"expanded":[572,383,985],"repowise":[578,400,963],"outputs":[637,429,1041]},"large":{"baseline":[617,545,649],"q":688,"n":6,"regular":[623,556,655],"moves":[624,559,656],"expanded":[630,563,664],"repowise":[538,443,570],"outputs":[623,556,655]}},"MASS":{"projects":12,"n":781,"q":11039,"baseline":[53.2635855708544,7448,5348,9689],"regular":[53.47787848196096,7819,5826,10050],"moves":[54.515745765672335,7883,5869,10057],"expanded":[58.81589892079061,8153,6031,10450],"repowise":[50.70072839209153,6337,4697,8151],"outputs":[53.489789613820705,7834,5840,10065],"rare":{"q":4760,"baseline":[3112,2276,4270],"regular":[3483,2675,4631],"moves":[3526,2695,4638],"expanded":[3528,2692,4643],"repowise":[1620,1311,2033],"outputs":[3486,2678,4631]},"small":{"baseline":[820,614,1396],"q":1551,"n":568,"regular":[821,613,1398],"moves":[840,622,1399],"expanded":[909,663,1504],"repowise":[779,570,1373],"outputs":[821,613,1398]},"large":{"baseline":[5048,3710,5956],"q":6804,"n":32,"regular":[5398,4168,6299],"moves":[5438,4198,6304],"expanded":[5532,4253,6442],"repowise":[4019,3130,4469],"outputs":[5414,4182,6314]}},"NO110":{"projects":24,"n":1423,"q":8438,"baseline":[59.01308358443858,5212,3724,6966],"regular":[59.02862357409534,5220,3736,6980],"moves":[59.248919484206866,5244,3742,6988],"expanded":[60.037143257769145,5321,3797,7142],"repowise":[61.98876774976124,5742,4447,7561],"outputs":[65.5505675325222,5970,4470,7706],"rare":{"q":1561,"baseline":[1029,647,1459],"regular":[1036,666,1473],"moves":[1055,681,1478],"expanded":[1055,680,1485],"repowise":[606,426,857],"outputs":[1046,671,1475]},"small":{"baseline":[1766,1336,2669],"q":2944,"n":1119,"regular":[1766,1312,2674],"moves":[1776,1303,2677],"expanded":[1793,1317,2735],"repowise":[1759,1347,2760],"outputs":[1879,1417,2786]},"large":{"baseline":[1283,877,1438],"q":1677,"n":8,"regular":[1286,870,1444],"moves":[1289,876,1446],"expanded":[1299,888,1464],"repowise":[1195,943,1305],"outputs":[1312,894,1472]}}};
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
 const all='PQ';
 assert.equal(await page.inputValue('#cohort'),all);
 assert.ok((await read('gitversion')).includes('1.10.0'));
 await page.click('#criteria summary');
 await width();
 const limits=page.locator('#criteria tbody tr');
 assert.equal(await limits.count(),4);
 for(const i of [0,1,2,3]){
  for(const [j,key] of ['P','Q','PQ'].entries()){
   const snapshot=expected[key];
   const diff=(snapshot.regular[i]-snapshot.repowise[i])*(i?100/snapshot.q:1);
   const value=await limits.nth(i).locator('td b').nth(j).innerText();
   assert.ok(Math.abs(number(value.replace('−','-'))-diff)<0.005001);
  }
 }
 await page.click('#criteria summary');
 await page.click('#trial summary');
 assert.match(await read('trial'),/1\.9/);
 await width();
 const sliceRows=page.locator('#trial tbody tr');
 for(const [index,[sample,which,metric]] of [[all,'small',1],[all,'rare',1],['PQ','large',1],['MASS','large',1]].entries()){
   const stats=expected[sample][which];
   const cells=await sliceRows.nth(index).locator('td').allTextContents();
   for(const [i,key] of ['baseline','regular','repowise'].entries()){
     assert.ok(Math.abs(number(cells[i])-100*stats[key][metric]/stats.q)<0.005001);
   }
 }
 await page.click('#trial summary');
 await page.click('#regression summary');
 assert.ok((await read('regression')).includes('--tracked-outputs'));
 assert.match(await read('regression'),/N .* O/);
 assert.ok((await read('regression')).includes('webpack-cli'));
 assert.ok((await read('regression')).includes('DOMPurify'));
 assert.equal(await page.locator('#regression tbody tr').count(),5);
 await width();
 await page.click('#regression summary');
 await page.click('#jumpgit');
 await width();
 if(w===390||w===1280)await page.screenshot({path:'test'+w+'.png',fullPage:true});
 for(const [sample,exp] of Object.entries(expected)){
   await choose('cohort',sample);
   if(sample==='NO110')assert.match(await read('caution'),/Puppeteer/);
   if(sample==='MASS')assert.equal(await page.inputValue('#band'),'97');
   await choose('band','all');
   assert.equal(await page.locator('.bars').count(),exp.projects);
   for(const mode of ['regular','baseline','expanded','moves','outputs']){
     await choose('mode',mode);
     assert.equal((await read('versus')).includes('DevCore 1.9'),mode!=='baseline');
     assert.equal((await read('same')).includes('1.10'),!['baseline','regular'].includes(mode));
     assert.equal((await read('caution')).includes('--tracked-outputs'),mode==='outputs');
     for(const i of [0,1,2,3]){
       await choose('metric',String(i));
       for(const [k,id] of [[mode,'a'],['repowise','b']]){
         const target=exp[k][i];
         if(i){
           assert.equal(await read(id),target+' / '+exp.q);
           assert.ok(Math.abs(number(await read(id+'Rate'))-100*target/exp.q)<0.005001);
         }else assert.ok(Math.abs(number(await read(id))-target)<0.005001);
       }
       assert.equal(/ 95%[ -]/.test(await read('versus')),i===2&&mode==='regular');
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
      ['small',all,'small','small',2],['mass','MASS','large','97',2],['rare',all,'rare','rare',2]]){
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
 await page.click('#tracked');
 assert.equal(await page.inputValue('#cohort'),'NO110');
 assert.equal(await page.inputValue('#mode'),'outputs');
 assert.equal(await page.inputValue('#metric'),'2');
 assert.equal(await read('a'),expected.NO110.outputs[2]+' / '+expected.NO110.q);
 assert.match(await read('same'),/1\.10/);
 await width();
 await choose('cohort','NO');
 assert.equal(await page.inputValue('#mode'),'regular');
 assert.equal(await page.locator('#mode option[value="outputs"]').evaluate(el=>el.disabled&&el.hidden),true);
 assert.match(await read('caution'),/Puppeteer/);
 await choose('metric','0');
 assert.equal((await read('a')).replace(',','.'),'58.57%');
 await choose('cohort','Q18');
 await choose('metric','1');
 assert.equal(await read('a'),'5048 / 6804');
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
   const rare=expected.PQ.rare;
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
   if(i===0||i===4)assert.match(await read('effort'),/1\.10/);
   if(i===2||i===3)assert.match(await read('effort'),/1\.9/);
   if(i===0)assert.match(await read('now'),/--tracked-outputs/);
   if(i===2){
     const now=await read('now');
     for(const phrase of ['Vue','Svelte','Rust'])assert.ok(now.includes(phrase));
     assert.match(await page.getAttribute('#guide','href'),/v1\.10\.0\/docs\/GRAPH\.md$/);
   }
   if(i===3)assert.match(await read('now'),/Boltons/);
   await width();
 }
 for(const path of ['v1.10.0/bench/compare/IMPACT_19.md','v1.10.0/bench/compare/RELEASE_110.md','v1.9.0/bench/compare/RELEASE_19.md','v1.8.0/bench/compare/RELEASE_18.md']){
   assert.ok(await page.locator('a[href$="'+path+'"]').count());
 }
 await width();assert.deepEqual(errors,[]);
 await page.click('#language');assert.notEqual(await page.locator('html').getAttribute('lang'),lang);
 assert.equal(await page.inputValue('#cohort'),all);
 assert.ok(Math.abs(number(await read('a'))-expected[all].regular[0])<0.005001);
 await width();
 await page.goto(pathToFileURL(process.cwd()+'/index.html').href+'#'+lang);
 assert.equal(await page.locator('a[href*="devcore-portable-1.10.0.zip"]').count(),1);
 assert.equal(await page.locator('a[href*="albert-devcore-1.10.0.vsix"]').count(),1);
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
