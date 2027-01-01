const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const expected={"FG":{"projects":24,"n":1346,"q":6457,"regular":[62.131420135751235,4532,3363,6022],"baseline":[60.1082062900395,4319,3198,5824],"moves":[62.755253799577936,4570,3394,6026],"expanded":[64.00647757950313,4633,3428,6115],"repowise":[61.571581039603174,4129,3042,5589],"rare":{"q":1463,"baseline":[715,546,1093],"regular":[921,700,1289],"moves":[925,711,1291],"expanded":[940,716,1304],"repowise":[485,369,709]}},"F":{"projects":12,"n":565,"q":2108,"regular":[56.052959809239965,1297,958,1884],"baseline":[52.845966049676974,1185,880,1788],"moves":[56.098634095622224,1306,971,1884],"expanded":[57.12039775398307,1326,983,1920],"repowise":[58.88395893254061,1224,958,1801],"rare":{"q":563,"baseline":[222,164,388],"regular":[325,233,483],"moves":[332,238,483],"expanded":[332,235,487],"repowise":[168,129,300]}},"G":{"projects":12,"n":781,"q":4349,"regular":[66.52876979577539,3235,2405,4138],"baseline":[65.36193962653735,3134,2318,4036],"moves":[67.57086216415539,3264,2423,4142],"expanded":[68.98808462357333,3307,2445,4195],"repowise":[63.51589152678672,2905,2084,3788],"rare":{"q":900,"baseline":[493,382,705],"regular":[596,467,806],"moves":[593,473,808],"expanded":[608,481,817],"repowise":[317,240,409]}},"XY":{"projects":24,"n":1631,"q":12577,"regular":[59.297692761507484,7688,5906,10487],"baseline":[57.50739444872469,6880,5322,9446],"moves":[59.90310254519933,7786,6001,10515],"expanded":[61.20193523797517,8570,6713,11397],"repowise":[56.875703602446436,7229,5373,10104]},"X":{"projects":12,"n":755,"q":4561,"regular":[60.15409250407914,3073,2427,4135],"baseline":[58.80316259229891,2907,2286,3966],"moves":[60.57494409274047,3104,2445,4141],"expanded":[61.56914288892451,3198,2518,4247],"repowise":[61.5792657537592,2866,2164,4057]},"Y":{"projects":12,"n":876,"q":8016,"regular":[58.55958567744173,4615,3479,6352],"baseline":[56.390607977950104,3973,3036,5480],"moves":[59.32406102876833,4682,3556,6374],"expanded":[60.88544919178023,5372,4195,7150],"repowise":[52.821834396691706,4363,3209,6047]}};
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
 const all=archive?'DE':'FG';
 assert.equal(await page.inputValue('#cohort'),all);
 assert.ok((await read('gitversion')).includes(archive?'1.6.0':'1.7.0'));
 await page.click('#jumpgit');
 await width();
 if(w===390||w===1280)await page.screenshot({path:'test'+w+'.png',fullPage:true});
 for(const [sample,exp] of Object.entries(expected)){
   await choose('cohort',sample);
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
 if(!archive){
   await choose('band','rare');
   assert.equal(await page.inputValue('#metric'),'1');
   assert.equal(await page.locator('#metric option').nth(0).evaluate(option=>option.disabled),true);
   assert.equal(await read('interval'),'');
   const rare=expected.FG.rare;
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
 assert.equal(await page.locator('a[href*="devcore-portable-1.7.0.zip"]').count(),1);
 assert.equal(await page.locator('a[href*="albert-devcore-1.7.0.vsix"]').count(),1);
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
