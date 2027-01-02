import { test } from 'node:test';
import assert from 'node:assert/strict';
import { historyHints } from '../lib/history.mjs';

function run(focus, events, extra = [], options = {}) {
  const paths = new Set([focus,...events.flat(),...extra]);
  const git = (...args) => args.includes('log')
    ? events.flatMap((files, i) => ['\x01' + (Math.max(2000,events.length) - i), ...files.flatMap(path=>['M',path])])
    : ['false\n' + '1'.repeat(40)];
  return historyHints(git, [...paths].map(path=>({path})), new Set([focus]), undefined, options);
}

test('a same-module test has its own evidence even before the first joint edit', () => {
  const result = run('packages/app/src/cart.ts', [['packages/app/src/cart.ts']],
    ['packages/app/test/cart.spec.ts', 'packages/other/test/cart.test.ts']);
  assert.deepEqual(result.suggestions.map(s=>[s.path,s.kind,s.count]), [['packages/app/test/cart.spec.ts','test-name',0]]);
  assert.equal(result.matches.length, 0);
  assert.equal(run('index.ts', [['index.ts']], ['index.spec.ts']).suggestions.length, 0);
  assert.equal(run('src/pay.js', [['src/pay.js']], ['test/pay.test.js','other/pay.spec.js']).suggestions.length, 0);
});

test('one random edit is not evidence by default and sparse leads stay distinct', () => {
  const data = [['cart.ts','shipping.ts']];
  assert.deepEqual(run('cart.ts',data).suggestions,[]);
  assert.equal(run('cart.ts',data,[],{sparse:true}).suggestions[0].kind,'single-pair');
  assert.deepEqual(run('cart.ts',[['cart.ts','shipping.ts','address.ts']],[],{sparse:true}).suggestions,[]);
});

test('two independent links can suggest a third file without inventing a direct count', () => {
  const r = run('one.js',[['one.js','middle.js'],['one.js','middle.js'],['middle.js','other.js'],['middle.js','other.js']]);
  assert.deepEqual(r.suggestions.map(s=>[s.path,s.kind,s.count]),[['middle.js','recurring',2],['other.js','shared-neighbor',0]]);
  assert.equal(r.suggestions[1].via,'middle.js');
  assert.equal(r.matches.length,1);
});

test('repeated focused edits outrank bulk edits, output is bounded and deterministic', () => {
  const bulk = ['a.js',...Array.from({length:22},(_,i)=>'p'+i+'.js')];
  const events = [bulk,bulk,bulk,['a.js','z.js'],['a.js','z.js']];
  const one = run('a.js',events).suggestions;
  assert.equal(one.length,3);
  assert.equal(one[0].path,'z.js');
  assert.deepEqual(one,run('a.js',events.map(a=>[...a].reverse())).suggestions);
  assert.ok(one.every(s=>s.kind==='recurring' && s.path!=='a.js'));
});

test('all recurring partners keep their positions including when a likely test is available', () => {
  for (let n=1;n<9;n++) {
    const events=Array.from({length:n},(_,i)=>['checkout.ts','related'+i+'.ts']);
    const r=run('checkout.ts',[...events,...events],['checkout.spec.ts'],{sparse:true});
    const top=r.matches.slice(0,3).map(m=>m.path);
    assert.deepEqual(r.suggestions.slice(0,top.length).map(s=>s.path),top);
    assert.equal(r.suggestions.length,Math.min(n+1,3));
  }
});

test('module test lookup is opt-in, local, reciprocal and refuses ambiguous neighbors', () => {
  const options={moduleTests:true}, path='src/dates/index.ts', testPath='src/dates/test.ts';
  const extra=[testPath,'src/times/test.ts','other/index.ts'];
  assert.equal(run(path,[],extra).suggestions.length,0);
  assert.deepEqual(run(path,[],extra,options).suggestions,[{path:testPath,count:0,kind:'module-test'}]);
  assert.equal(run(testPath,[],[path,'lib/index.ts'],options).suggestions[0].path,path);
  for (const names of [[testPath,'src/dates/test.js'],[testPath,'src/dates/index.js'],['src/times/test.ts'],['src/dates/test.py']]) {
    assert.equal(run(path,[],names,options).suggestions.length,0);
  }
  assert.equal(run('index.ts',[],['test.ts'],options).suggestions.length,0);
  const a=[path,'one.ts','two.ts','three.ts'];
  assert.deepEqual(run(path,[a,a],extra,options).suggestions,run(path,[a,a],extra).suggestions);
});

test('1.4 uses recent focused work and keeps the original evidence intact', () => {
  const events=[['focus.js','fresh.js'],['focus.js','fresh.js'],...Array(1400).fill(['misc.js']),
    ...Array(4).fill(['focus.js','old.js'])];
  const before=run('focus.js',events), after=run('focus.js',events,[],{forecast:true});
  assert.equal(after.suggestions[0].path,'fresh.js');
  assert.deepEqual(after.matches,before.matches);
  assert.equal(after.matches[0].path,'old.js');
});

test('one-off suggestions need corroborating structure, broad links are separate', () => {
  const mode={forecast:true};
  const link=run('src/orders/price.js',[['src/orders/price.js','src/orders/tax.js']],[],mode);
  assert.equal(link.suggestions[0].kind,'local-pair');
  assert.equal(link.matches.length,0);
  assert.deepEqual(run('cart.ts',[['cart.ts','shipping.ts']],[],mode).suggestions,[]);
  const wide=['focus.ts',...Array.from({length:105},(_,i)=>'module'+i+'.ts')];
  const r=run('focus.ts',[wide,wide],[],mode);
  assert.equal(r.matches.length,0);
  assert.equal(r.skippedBroad,2);
  assert.ok(r.suggestions.length===3 && r.suggestions.every(s=>s.kind==='broad-pair'));
  const sweep=wide.concat(Array.from({length:120},(_,i)=>'lib'+i+'.js'));
  assert.deepEqual(run('focus.ts',[sweep,sweep],[],mode).suggestions,[]);
});

test('module test discovery in forecasts stays within an unambiguous directory',()=>{
  const mode={forecast:true};
  const src='lib/tax/index.ts', test='lib/tax/test.ts';
  assert.equal(run(src,[],[test],mode).suggestions[0].path,test);
  assert.deepEqual(run(src,[],[test,'lib/tax/test.js'],mode).suggestions,[]);
});

test('1.6 backs up a cross-folder lead with independent neighboring changes', () => {
  const events=[['src/fare.ts','ui/panel.ts','types.ts'],['src/tax.ts','ui/panel.ts'],['src/vat.ts','ui/panel.ts']];
  const result=run('src/fare.ts',events,[],{forecast:true});
  assert.equal(result.suggestions[0]?.kind,'context-pair');
  assert.equal(result.suggestions[0]?.path,'ui/panel.ts');
  assert.equal(result.suggestions[0]?.support,2);
  assert.equal(result.matches.length,0);
  assert.deepEqual(run('src/fare.ts',events,[],{forecast:'v14'}).suggestions,[]);
});

test('folder evidence only uses separate edits and never fabricates a direct edit', () => {
  const query=events=>run('pkg/a.ts',events,[],{forecast:true}).suggestions;
  const data=[['pkg/a.ts'],['pkg/b.ts','test/all.ts'],['pkg/c.ts','test/all.ts']];
  assert.deepEqual(query(data),[{kind:'folder-history',path:'test/all.ts',count:0,support:2}]);
  assert.deepEqual(query(data.slice(0,2)),[]);
  assert.deepEqual(query(data.slice(1)),[]);
  assert.deepEqual(query([['pkg/a.ts'],['pkg/sub/b.ts','test/all.ts'],['pkg/sub/c.ts','test/all.ts']]),[]);
});

test('1.6 keeps sweeping edits out of fallback and protects sparse independent flags',()=>{
  const files=Array.from({length:220},(_,i)=>'src/'+i+'.js');
  assert.deepEqual(run('src/1.js',[files,files],[],{forecast:true}).suggestions,[]);
  assert.deepEqual(run('a.js',[['a.js','b.js']],[],{forecast:true}).suggestions,[]);
  assert.equal(run('a.js',[['a.js','b.js']],[],{forecast:true,sparse:true}).suggestions[0].kind,'single-pair');
});

test('1.7 recovers small repeated subgroups in large changes without adding recurring pairs',()=>{
  const focus='packages/one/src/time.js', other='packages/two/src/time.js';
  const bulk=[focus,other,...Array.from({length:350},(_,i)=>'other/'+i+'.js')];
  const r=run(focus,[bulk,bulk],[],{forecast:true});
  assert.deepEqual(r.matches,[]);
  assert.deepEqual(r.suggestions,[{kind:'batch-peer',path:other,count:0,support:2}]);
  assert.equal(r.diagnostics.batchEdits,2);
  assert.deepEqual(run(focus,[bulk],[],{forecast:true}).suggestions,[]);
  assert.deepEqual(run(focus,[bulk,bulk],[],{forecast:'v16'}).suggestions,[]);
  const huge=bulk.concat(Array.from({length:4097},(_,i)=>'tmp/'+i+'.js'));
  assert.deepEqual(run(focus,[huge,huge],[],{forecast:true}).suggestions,[]);
  const pair=[focus,'direct.js'];
  assert.equal(run(focus,[bulk,bulk,pair,pair],[],{forecast:true}).suggestions[0].path,'direct.js');
});

test('rare paths need a small local cluster or multiple recent independent edits',()=>{
  const file='pkg/thing.ts', b='pkg/calendar.ts', c='pkg/day.ts';
  const run17=(events,extra=[])=>run(file,events,extra,{forecast:true}).suggestions;
  const bulk=[file,b,c,...Array.from({length:300},(_,i)=>'misc/'+i+'.ts')];
  assert.equal(run17([bulk,bulk])[0].kind,'batch-peer');
  const log=[[b,c],[b,c],[b,c]];
  assert.deepEqual(run17(log.slice(1)),[]);
  assert.equal(run17(log)[0].kind,'folder-prior');
  assert.equal(run17(log)[0].count,0);
  assert.deepEqual(run17([['pkg/sub/day.ts','out.js'],['pkg/sub/day.ts','out.js'],['pkg/sub/day.ts','out.js']]),[]);
  assert.equal(run17([[file],...log])[0].kind,'folder-history');
});

test('1.7 breaks ties using the matching file role and keeps 1.6 reproducible',()=>{
  const a='packages/aa/src/color.ts', b='packages/bb/src/color.ts', c='packages/aa/src/a.ts';
  const log=[[a,b,c],[a,b,c]];
  const current=run(a,log,[],{forecast:true});
  assert.equal(current.suggestions[0].path,b);
  assert.equal(run(a,log,[],{forecast:'v16'}).suggestions[0].path,c);
  assert.deepEqual(current.suggestions,run(a,log.map(v=>[...v].reverse()),[],{forecast:true}).suggestions);
});

test('1.7 can use a small active folder, without turning a sweep into joint evidence',()=>{
  const focus='billing/cart.ts', peer='billing/order.ts';
  const hints=(events,extra=[])=>run(focus,events,extra,{forecast:true});
  assert.deepEqual(hints([[focus],[peer],[peer]]).suggestions,
    [{kind:'active-sibling',path:peer,count:0,support:2}]);
  assert.deepEqual(hints([[focus],[peer]]).suggestions,[]);
  assert.deepEqual(hints([[focus],[peer],[peer]],Array.from({length:15},(_,i)=>'billing/'+i+'.ts')).suggestions,[]);
  assert.deepEqual(hints([[focus],['other/order.ts'],['other/order.ts']]).suggestions,[]);
  assert.deepEqual(hints([[focus],[peer],[peer]]).matches,[]);
});

test('1.7 detects repeated layouts inside one sweep without linking arbitrary names',()=>{
  const focus='examples/blue/src/index.ts';
  const peers=['examples/red/src/index.ts','examples/green/src/index.ts'];
  const sweep=[focus,...peers,...Array.from({length:300},(_,i)=>'src/'+i+'.js')];
  const result=run(focus,[sweep],[],{forecast:true});
  assert.deepEqual(result.suggestions.map(x=>[x.kind,x.path,x.count]),
    [['layout-peer',peers[1],0],['layout-peer',peers[0],0]]);
  assert.equal(result.matches.length,0);
  assert.deepEqual(run(focus,[sweep.filter(x=>x!==peers[0])],[],{forecast:true}).suggestions,[]);
  assert.deepEqual(run(focus,[['misc.ts']],peers,{forecast:true}).suggestions,[]);
});

test('1.7 keeps a small folder inside one bulk change separate from recurring evidence',()=>{
  const path='adapters/widget/display.ts', peer='adapters/widget/state.ts';
  const sweep=[path,peer,...Array.from({length:250},(_,i)=>'sweep/'+i+'.ts')];
  const r=run(path,[sweep],[],{forecast:true});
  assert.deepEqual(r.matches,[]);
  assert.deepEqual(r.suggestions,[{kind:'batch-local',path:peer,count:0,support:1}]);
  assert.deepEqual(run(path,[...Array(2).fill(sweep)],[],{forecast:'v16'}).suggestions,[]);
});

test('1.8 considers one cross-folder edit backed by a separate change with a sibling',()=>{
  const a='src/order.ts', b='routes/list.ts';
  const review=events=>run(a,events,[],{forecast:true});
  assert.deepEqual(review([[a,b]]).suggestions,[]);
  const events=[[a,b],['src/invoice.ts',b]];
  assert.deepEqual(review(events).suggestions,[{path:b,kind:'context-pair',count:1,support:1}]);
  assert.deepEqual(review(events).matches,[]);
  assert.deepEqual(run(a,events,[],{forecast:'v17'}).suggestions,[]);
  assert.deepEqual(review([[a,b],['other/invoice.ts',b]]).suggestions,[]);
});

test('1.8 recognizes distinct roles across a small joint edit, without pairing entry points',()=>{
  const a='lib/checkout.ts', b='ui/checkout.ts';
  const review=(a,b)=>run(a,[[a,b]],[],{forecast:true});
  assert.deepEqual(review(a,b).suggestions,[{path:b,kind:'role-pair',count:1}]);
  assert.deepEqual(review('lib/index.ts','ui/index.ts').suggestions,[]);
  assert.deepEqual(review('lib/calendar.ts','ui/other.ts').suggestions,[]);
  assert.deepEqual(review(a,b).matches,[]);
});

test('1.8 uses small package clusters in sweeps, never ordinary evidence',()=>{
  const a='packages/cart/view/form.ts', b='packages/cart/model/total.ts';
  const bulk=[a,b,...Array.from({length:300},(_,i)=>'packages/other/src/'+i+'.ts')];
  const r=run(a,[bulk],[],{forecast:true});
  assert.deepEqual(r.suggestions,[{kind:'batch-module',path:b,support:1,count:0}]);
  assert.deepEqual(r.matches,[]);
  assert.deepEqual(run(a,[bulk],[],{forecast:'v17'}).suggestions,[]);
  assert.deepEqual(run(a,[[...bulk,'packages/cart/db/a.ts','packages/cart/db/b.ts','packages/cart/db/c.ts','packages/cart/db/d.ts']],[],{forecast:true}).suggestions,[]);
});

test('1.8 recent activity breaks equal pair evidence without inflating the counts',()=>{
  const focus='src/core.ts', stale='src/a.ts', active='src/z.ts';
  const edits=[[active],[active],[active],[focus,stale,active],[focus,stale,active]];
  const old=run(focus,edits,[],{forecast:'v17'});
  const now=run(focus,edits,[],{forecast:true});
  assert.equal(old.suggestions[0].path,stale);
  assert.equal(now.suggestions[0].path,active);
  assert.equal(now.suggestions[0].count,2);
  assert.deepEqual(now.matches,old.matches);
});

test('1.8 requires an active in-package destination before crossing folders on unseen files',()=>{
  const focus='packages/ui/src/button.ts', path='packages/ui/tests/controls.ts';
  const review=(p,n)=>run(focus,Array.from({length:n},(_,i)=>['packages/ui/src/card'+i+'.ts',p]),[],{forecast:true});
  assert.deepEqual(review(path,2).suggestions,[]);
  assert.deepEqual(review('packages/other/tests/controls.ts',3).suggestions,[]);
  assert.deepEqual(review(path,3).suggestions,[{kind:'folder-prior',path,count:0,support:3}]);
  assert.deepEqual(review(path,3).matches,[]);
});

test('1.8 recent hub activity cannot reorder a sweep-only focus or one isolated small edit',()=>{
  const focus='src/core.ts', stable='src/a.ts', hot='src/z.ts';
  const bulk=[focus,stable,hot,...Array.from({length:110},(_,i)=>'shared/'+i+'.ts')];
  for (const tail of [[],[[focus]]]) {
    const edits=[[hot],[hot],[hot],...tail,bulk,bulk];
    const old=run(focus,edits,[],{forecast:'v17'});
    const now=run(focus,edits,[],{forecast:true});
    assert.equal(old.suggestions[0].path,stable);
    assert.deepEqual(now.suggestions,old.suggestions);
    assert.equal(now.matches.length,0);
  }
});

test('1.9 promotes a matching module name within the existing three paths only', () => {
  const focus='src/cart-price.ts', peer='tests/cart_price.spec.ts';
  const edit=[focus,'src/model.ts',peer,'src/order.ts'];
  const events=[edit,edit];
  const before=run(focus,events,[],{forecast:'v18'});
  const now=run(focus,events,[],{forecast:true});
  assert.equal(before.suggestions[0].path,'src/model.ts');
  assert.equal(now.suggestions[0].path,peer);
  assert.deepEqual(now.diagnostics.firstChoice,{reason:'module-name',jointEdits:2});
  assert.deepEqual(now.matches,before.matches);
  assert.equal(now.suggestions.length,3);
  assert.deepEqual(new Set(now.suggestions),new Set(before.suggestions));
  assert.equal(before.diagnostics.firstChoice,undefined);
  const larger=[...edit,'src/total.ts'];
  const capped=run(focus,[larger,larger],[],{forecast:true});
  assert.ok(!capped.suggestions.some(item=>item.path===peer));
  assert.equal(capped.diagnostics.firstChoice,undefined);
});

test('1.9 ignores generic roles and leaves ordinary test and source pairs alone', () => {
  for (const [focus,peer] of [['src/index.ts','tests/index.spec.ts'],
    ['src/cart.ts','tests/pricing.spec.ts'],['src/types.ts','shared/types.ts'],
    ['src/cart.ts','tests/cart.spec.ts']]) {
    const group=[focus,'src/model.ts',peer];
    const data=[group,group];
    const now=run(focus,data,[],{forecast:true});
    assert.deepEqual(now.suggestions,run(focus,data,[],{forecast:'v18'}).suggestions);
    assert.equal(now.diagnostics.firstChoice,undefined);
  }
});

test('1.10 weighs recent joint sweeps inside the existing shortlist only',()=>{
  const focus='lib/clock.ts', before='lib/early.ts', after='lib/late.ts';
  const bulk=[focus,after,...Array.from({length:220},(_,i)=>'elsewhere/'+i+'.ts')];
  const edits=[bulk,[focus,before,after],[focus,before,after]];
  const old=run(focus,edits,[],{forecast:'v19'}), now=run(focus,edits,[],{forecast:true});
  assert.equal(old.suggestions[0].path,before);
  assert.equal(now.suggestions[0].path,after);
  assert.deepEqual(now.diagnostics.firstChoice,{reason:'shared-sweep',support:1});
  assert.deepEqual(now.matches,old.matches);
  assert.deepEqual(new Set(now.suggestions),new Set(old.suggestions));
  assert.equal(now.suggestions[0].count,2);
  assert.deepEqual(now.suggestions,run(focus,edits.map(row=>[...row].reverse()),[],{forecast:true}).suggestions);
});

test('1.10 prioritizes an observed peer with the same extension, never a fourth candidate',()=>{
  const focus='lib/clock.ts', foreign='lib/early.js', peer='lib/late.ts';
  const group=[focus,foreign,peer];
  const old=run(focus,[group,group],[],{forecast:'v19'}), now=run(focus,[group,group],[],{forecast:true});
  assert.equal(old.suggestions[0].path,foreign);
  assert.equal(now.suggestions[0].path,peer);
  assert.deepEqual(now.diagnostics.firstChoice,{reason:'file-type',jointEdits:2});
  const bigger=[...group,'lib/a.js','lib/b.js'];
  assert.deepEqual(run(focus,[bigger,bigger],[],{forecast:true}).suggestions,
    run(focus,[bigger,bigger],[],{forecast:'v19'}).suggestions);
});

test('1.10 fills spare slots in dense sweeps only with independently edited siblings',()=>{
  const focus='views/entry.ts', peer='views/view.ts', outside='unrelated/widget.ts';
  const sweep=[focus,peer,outside,...Array.from({length:225},(_,i)=>'views/p'+i+'.ts')];
  const hint=(events,forecast=true)=>run(focus,events,[],{forecast});
  const edits=[sweep,[peer],[outside]];
  assert.deepEqual(hint(edits,'v19').suggestions,[]);
  assert.deepEqual(hint([sweep,sweep]).suggestions,[]);
  const result=hint(edits);
  assert.deepEqual(result.suggestions,[{path:peer,kind:'sweep-sibling',support:1,count:0}]);
  assert.deepEqual(result.matches,[]);
  assert.deepEqual(hint([[focus,'root.ts'],[focus,'root.ts'],...edits]).suggestions.map(x=>x.path),['root.ts',peer]);
  assert.deepEqual(hint([[...sweep,...Array.from({length:4100},(_,i)=>'n/'+i+'.ts')],[peer]]).suggestions,[]);
});

test('1.11 can fill a vacancy with one joint edit backed by separate activity',()=>{
  const focus='checkout/tax.ts', peer='ui/report.ts';
  const review=(events,forecast=true)=>run(focus,events,[],{forecast});
  const direct=[focus,peer];
  const events=[direct,[peer],['lib/tax-line.ts',peer]];
  const before=review(events,'v110');
  const current=review(events);
  assert.deepEqual(before.suggestions,[]);
  assert.deepEqual(current.suggestions,[{kind:'active-pair',path:peer,count:1,support:2}]);
  assert.deepEqual(current.matches,before.matches);
  assert.deepEqual(current.leads,[]);
  assert.deepEqual(review(events.slice(0,2)).suggestions,[]);
  assert.deepEqual(review([direct,[focus],[focus]]).suggestions,[]);
  assert.deepEqual(review([direct,[peer], [peer,...Array.from({length:12},(_,i)=>'temp/'+i+'.js')]]).suggestions,[]);
});

test('1.11 keeps prior choices ahead of fallback peers and handles a full list',()=>{
  const focus='billing/tax.ts', peer='ui/report.ts';
  const edits=[[focus,peer],[peer],[peer]];
  for(const n of [1,2,3]){
    const existing=[focus,...['one.ts','two.ts','three.ts'].slice(0,n)];
    const log=[...edits,existing,existing];
    const current=run(focus,log,[],{forecast:true});
    const old=run(focus,log,[],{forecast:'v110'});
    assert.deepEqual(current.suggestions.slice(0,n),old.suggestions);
    assert.equal(current.suggestions.length,Math.min(n+1,3));
    assert.deepEqual(current.matches,old.matches);
    assert.deepEqual(current.suggestions,run(focus,log.map(v=>[...v].reverse()),[],{forecast:true}).suggestions);
  }
});

test('1.11 treats a shared word as support, never as a second co-edit',()=>{
  const focus='src/cartPrice.ts', peer='ui/cart-view.tsx';
  const review=(p)=>run(focus,[[focus,p]],[],{forecast:true});
  assert.deepEqual(review(peer).suggestions,[{kind:'word-pair',path:peer,count:1}]);
  assert.deepEqual(review(peer).matches,[]);
  assert.deepEqual(review('ui/cartridge.tsx').suggestions,[]);
  assert.deepEqual(run('src/create-user.test.js',[['src/create-user.test.js','ui/profile-test.ts']],[],{forecast:true}).suggestions,[]);
  assert.deepEqual(run('src/000-main.ts',[['src/000-main.ts','ui/000-main.js']],[],{forecast:true}).suggestions,[]);
});

test('1.11 finds active names in the same package and reports zero direct edits',()=>{
  const focus='packages/shop/src/cartPrice.ts', peer='packages/shop/ui/cart-view.ts';
  const other='packages/admin/ui/cart-view.ts';
  const review=(p,n)=>run(focus,Array.from({length:n},()=>[p]),[focus],{forecast:true});
  assert.deepEqual(review(peer,1).suggestions,[]);
  assert.deepEqual(review(other,3).suggestions,[]);
  assert.deepEqual(review(peer,2).suggestions,[{kind:'active-name',path:peer,count:0,support:2}]);
  assert.deepEqual(review(peer,2).matches,[]);
  assert.deepEqual(review('packages/shop/ui/cartridge.ts',4).suggestions,[]);
});

test('1.11 distinguishes an ordinary shared change from a sweep at 96 paths',()=>{
  const focus='src/total.ts',peer='test/display.ts';
  const hint=(n,forecast=true)=>run(focus,[[focus,peer,...Array.from({length:n-2},(_,i)=>'shared/'+i+'.js')],[peer],[peer]],[],{forecast});
  assert.equal(hint(96).suggestions[0]?.kind,'active-pair');
  assert.deepEqual(hint(97,'v111rc1').suggestions,[]);
  assert.deepEqual(hint(97).suggestions,[{kind:'sweep-active',path:peer,count:1,support:2}]);
});

test('1.11 follows an exact pair through a recurring peer without chaining again',()=>{
  const a='src/tax.ts', b='engine/bill.ts', c='ui/view.ts', d='tests/page.ts';
  const hints=events=>run(a,events,[],{forecast:true});
  const edits=[[a,b],[a,b],[b,c],[c,d]];
  const prior=run(a,edits,[],{forecast:'v111rc1'});
  assert.deepEqual(prior.suggestions.map(x=>x.path),[b]);
  assert.deepEqual(hints(edits).suggestions,[...prior.suggestions,
    {kind:'pair-link',path:c,via:b,count:0,support:1}]);
  assert.deepEqual(hints(edits).matches,prior.matches);
  assert.deepEqual(hints([[a,b],[a,b],[b,c,d]]).suggestions,prior.suggestions);
  assert.deepEqual(hints([[a,b],[b,c]]).suggestions,[]);
});

test('1.11 fills a slot across folders after a shared sweep and two separate edits',()=>{
  const focus='packages/ui/src/cart.ts', peer='packages/ui/view/price.ts', other='packages/api/view/title.ts';
  const files=[focus,peer,other,...Array.from({length:220},(_,i)=>'packages/ui/p'+i+'/other.ts')];
  const hints=events=>run(focus,events,[],{forecast:true}).suggestions;
  const edits=[files,[peer],[peer],[other],[other]];
  assert.deepEqual(hints(edits),[{kind:'sweep-active',path:peer,count:0,support:2}]);
  assert.deepEqual(hints(edits.slice(0,2)),[]);
  assert.deepEqual(run(focus,edits,[],{forecast:'v111rc1'}).suggestions,[]);
});

test('1.12 RC1 promotes a recent exact pair inside the old shortlist only',()=>{
  const focus='src/a.ts', pair='src/z.ts', hub='src/hub.ts';
  const edits=[[focus,pair],[focus,pair],...Array.from({length:4},(_,i)=>[focus,hub,'src/c'+i+'.ts'])];
  const old=run(focus,edits,[],{forecast:'v111'});
  const now=run(focus,edits,[],{forecast:'v112rc1'});
  assert.equal(old.suggestions[0].path,hub);
  assert.equal(now.suggestions[0].path,pair);
  assert.deepEqual(now.diagnostics.firstChoice,{reason:'compact-pair',exactPairs:2,sharedWord:false});
  assert.deepEqual(now.suggestions,[old.suggestions[1],old.suggestions[0],old.suggestions[2]]);
  assert.deepEqual(now.matches,old.matches);
  assert.deepEqual(now,run(focus,edits.map(e=>[...e].reverse()),[],{forecast:'v112rc1'}));
  const aged=[...Array.from({length:1800},()=>['src/b.ts']),...edits];
  assert.equal(run(focus,aged,[],{forecast:'v112rc1'}).suggestions[0].path,hub);
});

test('1.12 promotes a whole filename word only with a compact co-edit',()=>{
  const focus='src/cartPrice.ts', peer='src/z-cart.ts', other='src/a.ts';
  function check(name,size,forecast=true) {
    const group=[focus,other,name,...Array.from({length:size-3},(_,i)=>'tmp/x'+i+'.js')];
    return run(focus,[group,group],[],{forecast});
  }
  assert.equal(check(peer,12,'v111').suggestions[0].path,other);
  const now=check(peer,12);
  assert.equal(now.suggestions[0].path,peer);
  assert.deepEqual(now.diagnostics.firstChoice,{reason:'word-support',jointEdits:2,priorEdits:2});
  for (const result of [check(peer,13),check('src/z-cartridge.ts',3)]) {
    assert.equal(result.suggestions[0].path,other);
    assert.equal(result.diagnostics.firstChoice,undefined);
  }
  const group=[focus,other,'src/b.ts','src/c.ts',peer];
  assert.ok(!run(focus,[group,group],[],{forecast:true}).suggestions.some(x=>x.path===peer));
});

test('1.12 never treats a filtered third change, deletion or rename as an exact pair',()=>{
  const focus='src/a.ts', pair='src/z.ts', hub='src/hub.ts';
  const files=[focus,pair,hub,...Array.from({length:4},(_,i)=>'src/c'+i+'.ts')];
  for (const extra of [['M','private.ts'],['D','old.ts'],['R100','from.ts','to.ts']]) {
    const events=[...Array.from({length:2},()=>['M',focus,'M',pair,...extra]),
      ...files.slice(3).map(p=>['M',focus,'M',hub,'M',p])];
    const git=(...args)=>args.includes('log')?events.flatMap((e,i)=>['\x01'+(2000-i),...e]):['false\n'+'1'.repeat(40)];
    const hints=forecast=>historyHints(git,files.map(path=>({path})),new Set([focus]),undefined,{forecast});
    const result=hints('v112rc1');
    assert.deepEqual(result,hints('v111'));
    assert.equal(result.suggestions[0].path,hub);
    assert.doesNotMatch(JSON.stringify(result),/private\.ts|old\.ts|from\.ts|to\.ts/);
  }
});

test('1.12 fills a vacancy only after a sweep and a distinct ordinary joint edit',()=>{
  const focus='src/bill.ts', peer='ui/list.ts';
  const sweep=n=>[focus,peer,...Array.from({length:n-2},(_,i)=>'assets/g'+i+'.js')];
  const hints=(events,forecast=true)=>run(focus,events,[],{forecast});
  const edits=[[focus,peer],sweep(221)];
  assert.deepEqual(hints(edits,'v111').suggestions,[]);
  assert.deepEqual(hints(edits).suggestions,[{kind:'sweep-pair',path:peer,count:1,support:1}]);
  assert.deepEqual(hints(edits).matches,[]);
  for (const events of [[sweep(97)],[sweep(201)],[sweep(221),[peer]],[[focus,peer]]]) {
    assert.deepEqual(hints(events).suggestions,[]);
  }
});

test('1.12 never lets names overrule a more frequent incumbent',()=>{
  const focus='src/cartPrice.ts', peer='src/z-cart.ts', hub='src/a.ts';
  const group=[focus,hub,peer];
  const events=[group,group,[focus,hub,'src/b.ts']];
  const hints=forecast=>run(focus,events,[],{forecast});
  assert.equal(hints('v112rc1').suggestions[0].path,peer);
  assert.equal(hints(true).suggestions[0].path,hub);
  assert.deepEqual(hints(true),hints('v111'));
});

test('1.12 keeps noisy recent pairs in their previous order without a word match',()=>{
  const focus='src/a.ts', pair='src/z.ts', hub='src/hub.ts';
  const edits=[[focus,pair],[focus,pair],...Array.from({length:4},(_,i)=>[focus,hub,'src/c'+i+'.ts'])];
  assert.deepEqual(run(focus,edits,[],{forecast:true}),run(focus,edits,[],{forecast:'v111'}));
});

test('1.13 fills only free slots after a small co-edit inside a named package',()=>{
  const focus='packages/ui/src/cart.ts', peer='packages/ui/view/total.ts';
  const other='packages/admin/view/code.ts', anchor='lib/bill.ts';
  const hints=(events,forecast=true)=>run(focus,events,[],{forecast});
  const group=[focus,peer,other];
  assert.deepEqual(hints([group],'v112').suggestions,[]);
  assert.deepEqual(hints([group]).suggestions,[{kind:'package-edit',path:peer,count:1}]);
  assert.deepEqual(hints([[focus,peer]]).suggestions,[]);
  assert.deepEqual(hints([group]).matches,[]);
  const log=[[focus,anchor],[focus,anchor],group];
  assert.deepEqual(hints(log).suggestions.map(x=>x.path),[anchor,peer]);
  assert.deepEqual(hints(log).suggestions,hints(log.map(a=>[...a].reverse())).suggestions);
  const extra=Array.from({length:10},(_,i)=>'shared/'+i+'.js');
  assert.equal(hints([[...group,...extra.slice(1)]]).suggestions.length,1);
  assert.deepEqual(hints([[...group,...extra]]).suggestions,[]);
  assert.deepEqual(run('src/pay.ts',[['src/pay.ts','ui/rate.ts',other]],[],{forecast:true}).suggestions,[]);
});

test('1.13 group evidence breaks a close contest only with support at a different size',()=>{
  const focus='src/core.ts', peer='src/z.ts', leader='src/a.ts';
  const hints=(log,forecast=true)=>run(focus,log,[],{forecast});
  const hub=[focus,leader], pair=[focus,peer];
  const group=n=>[...pair,...Array.from({length:n-2},(_,i)=>'ui/part'+i+'.ts')];
  for (const n of [3,4,5]) {
    const edits=[hub,hub,pair,group(n)];
    const before=hints(edits,'v112'), after=hints(edits);
    assert.equal(before.suggestions[0].path,leader);
    assert.deepEqual(after.suggestions,[before.suggestions[1],before.suggestions[0]]);
    assert.deepEqual(after.diagnostics.firstChoice,{reason:'group-support',jointEdits:2,groupEdits:1,priorEdits:2});
    assert.deepEqual(after.matches,before.matches);
    assert.deepEqual(after,hints(edits.map(e=>[...e].reverse())));
    assert.deepEqual(hints([...edits,hub]),hints([...edits,hub],'v112'));
  }
  for (const edits of [[hub,hub,pair,pair],[hub,hub,pair,group(6)],[hub,hub,group(3),group(4)]]) {
    assert.deepEqual(hints(edits),hints(edits,'v112'));
  }
});

test('1.14 fills a vacancy with a sweep word only after separate evidence',()=>{
  const focus='engine/cartPrice.ts', peer='ui/cart-info.ts';
  const hints=(events,forecast=true)=>run(focus,events,[],{forecast});
  const sweep=(n,p=peer)=>[focus,p,...Array.from({length:n-2},(_,i)=>'tmp/x'+i+'.js')];
  for (const n of [97,200,201,4096]) {
    const group=sweep(n), edits=[group,[peer]];
    assert.deepEqual(hints([group]).suggestions,[]);
    const current=hints(edits);
    assert.deepEqual(hints(edits,'v113').suggestions,[]);
    assert.deepEqual(current.suggestions,[{kind:'sweep-word',path:peer,count:n<=200?1:0,support:1}]);
    assert.deepEqual(current.matches,[]);
    assert.deepEqual(current.leads,[]);
  }
  assert.deepEqual(hints([sweep(4097),[peer]]).suggestions,[]);
  const group=sweep(225);
  assert.deepEqual(hints([group,group]).suggestions,[{kind:'sweep-word',path:peer,count:0,support:2}]);
  const partial='ui/cartridge.ts';
  assert.deepEqual(hints([sweep(225,partial),[partial]]).suggestions,[]);
  const pair=[focus,'lib/other.ts'];
  assert.deepEqual(hints([group,[peer],pair,pair]).suggestions.map(x=>x.path),[pair[1],peer]);
});

test('1.14 repeated sweeps reorder direct suggestions without outvoting stronger compact evidence',()=>{
  const focus='src/cart.ts', leader='src/a.ts', peer='src/z.ts';
  const hints=(events,forecast=true)=>run(focus,events,[],{forecast});
  const big=path=>[focus,path,...Array.from({length:210},(_,i)=>'other/p'+i+'.js')];
  const group=[focus,leader,peer], large=[big(leader),big(peer),big(peer)];
  const edits=[...large,group,group];
  const before=hints(edits,'v113'), after=hints(edits);
  assert.equal(before.suggestions[0].path,leader);
  assert.deepEqual(after.suggestions,[before.suggestions[1],before.suggestions[0]]);
  assert.deepEqual(after.diagnostics.firstChoice,{reason:'sweep-support',support:2,priorSupport:1});
  assert.deepEqual(after.matches,before.matches);
  assert.deepEqual(after,hints(edits.map(e=>[...e].reverse())));
  for (const log of [[big(leader),big(peer),group,group],[...edits,big(leader)],
    [...edits,...Array(8).fill(big(peer)),[focus,leader]]]) {
    assert.deepEqual(hints(log),hints(log,'v113'));
  }
});

test('1.15 compares short edits separately from broad history when names agree',()=>{
  const focus='src/cartPrice.ts', leader='src/a.ts', peer='src/z-cart.ts';
  const hints=(events,forecast=true)=>run(focus,events,[],{forecast});
  const pairs=[[focus,leader],[focus,peer],[focus,leader],[focus,peer]];
  const wide=n=>[focus,leader,...Array.from({length:n-2},(_,i)=>'lib/t'+i+'.js')];
  const story=[...pairs,wide(13)];
  const old=hints(story,'v114'), now=hints(story);
  assert.equal(old.suggestions[0].path,leader);
  assert.equal(now.suggestions[0].path,peer);
  assert.deepEqual(now.diagnostics.firstChoice,{reason:'short-word',shortEdits:2,priorShortEdits:2});
  assert.deepEqual(now.suggestions,[old.suggestions[1],old.suggestions[0]]);
  assert.deepEqual(now.matches,old.matches);
  assert.deepEqual(now,hints(story.map(e=>[...e].reverse())));
  const compact=[...pairs,wide(12)];
  assert.deepEqual(hints(compact),hints(compact,'v114'));
});

test('1.15 keeps a sweep advantage when short edits are tied',()=>{
  const focus='src/cartPrice.ts', leader='src/a.ts', peer='src/z-cart.ts';
  const big=[focus,leader,...Array.from({length:210},(_,i)=>'other/p'+i+'.js')];
  const edits=[[focus,leader],[focus,peer],[focus,leader],[focus,peer],[focus,leader,...big.slice(2,13)],...Array(600).fill(['tmp.ts']),big];
  const hints=forecast=>run(focus,edits,[],{forecast});
  assert.equal(hints('v114').suggestions[0].path,leader);
  assert.deepEqual(hints(true),hints('v114'));
});

test('1.15 needs three separate ordinary changes for a lone link outside short edits',()=>{
  const focus='checkout/tax.ts', peer='ui/report.ts', other='api/invoice.ts';
  const edits=(n,p=peer)=>[p,...Array.from({length:n-1},(_,i)=>'shared/t'+i+'.ts')];
  const hint=(log,forecast=true)=>run(focus,log,[],{forecast});
  const direct=[focus,peer], log=[direct,[peer],edits(13)];
  assert.deepEqual(hint(log).suggestions,[]);
  assert.deepEqual(hint([...log,edits(97)]).suggestions,[]);
  const events=[...log,edits(96)];
  assert.deepEqual(hint(events,'v114').suggestions,[]);
  const lead={kind:'active-pair',path:peer,count:1,support:3};
  assert.deepEqual(hint(events).suggestions,[lead]);
  for(const size of [1,2,3]){
    const anchor=[focus,...[other,'api/code.ts','api/item.ts'].slice(0,size)];
    const story=[...events,anchor,anchor], old=hint(story,'v114'), now=hint(story);
    assert.deepEqual(now.suggestions,[...old.suggestions,lead].slice(0,3));
    assert.deepEqual(now.matches,old.matches);
    assert.deepEqual(now,hint(story.map(e=>[...e].reverse())));
  }
});

test('1.15 uses only independent ordinary changes in the same scope for name leads',()=>{
  const focus='packages/shop/src/cartPrice.ts', peer='packages/shop/ui/cart-badge.ts';
  const hint=(p,n)=>run(focus,[[p],[p,...Array.from({length:n-1},(_,i)=>'temp/'+i+'.js')]],[],{forecast:true});
  assert.deepEqual(hint(peer,96).suggestions,[{kind:'active-name',path:peer,count:0,support:2}]);
  for(const [p,n] of [[peer,97],['packages/admin/ui/cart-badge.ts',96],['packages/shop/ui/cartridge.ts',96]]) {
    assert.deepEqual(hint(p,n).suggestions,[]);
  }
});

test('1.16 distinguishes an exact test pair from a busier source file',()=>{
  const focus='src/meter.ts', lead='src/engine.ts', test='tests/render.ts';
  const hints=(log,forecast=true)=>run(focus,log,[],{forecast});
  const base=[[focus,lead],[focus,lead],[focus,test],[focus,test]];
  const story=[[lead],...base];
  const old=hints(story,'v115'), now=hints(story);
  assert.equal(old.suggestions[0].path,lead);
  assert.deepEqual(now.suggestions,[old.suggestions[1],old.suggestions[0]]);
  assert.deepEqual(now.diagnostics.firstChoice,{reason:'test-pair',exactPairs:2,priorPairs:2,separateEdits:0,priorSeparateEdits:1});
  assert.deepEqual(now.matches,old.matches);
  assert.deepEqual(now,hints(story.map(e=>[...e].reverse())));
  for (const log of [base,[[test],...story],[[focus,lead],...story],
    story.map(e=>e.map(p=>p===test?'lib/render.ts':p))]) assert.deepEqual(hints(log),hints(log,'v115'));
});

test('1.16 a hidden third path, deletion or move never creates an exact test pair',()=>{
  const focus='src/meter.ts', lead='src/engine.ts', test='tests/render.ts';
  for(const tail of [['M','private.ts'],['D','gone.ts'],['R100','old.ts','new.ts']]){
    const log=[['M',lead],...Array(2).fill(['M',focus,'M',lead]),...Array(2).fill(['M',focus,'M',test,...tail])];
    const git=(...args)=>args.includes('log')?log.flatMap((e,i)=>['\x01'+(2000-i),...e]):['false\n'+'1'.repeat(40)];
    const hints=forecast=>historyHints(git,[focus,lead,test].map(path=>({path})),new Set([focus]),undefined,{forecast});
    assert.equal(hints(true).suggestions[0].path,lead);
    assert.deepEqual(hints(true),hints('v115'));
    assert.doesNotMatch(JSON.stringify(hints(true)),/private|gone|old\.ts|new\.ts/);
  }
});

test('1.16 requires supporting activity before a word breaks a tie from larger groups',()=>{
  const focus='src/cartPrice.ts', lead='src/a.ts', peer='src/z-cart.ts';
  const group=[focus,lead,peer,...Array.from({length:10},(_,i)=>'util/f'+i+'.js')];
  const hints=(log,forecast=true)=>run(focus,log,[],{forecast});
  const base=[group,group], edits=[...base,[peer]];
  const old=hints(edits,'v115'), now=hints(edits);
  assert.equal(old.suggestions[0].path,lead);
  assert.equal(now.suggestions[0].path,peer);
  assert.deepEqual(now.diagnostics.firstChoice,{reason:'backed-word',jointEdits:2,priorEdits:2});
  assert.deepEqual(now.matches,old.matches);
  for (const log of [base,[...edits,[focus,lead]],edits.map(e=>e.map(p=>p===peer?'src/z-cartridge.ts':p))]) {
    assert.deepEqual(hints(log),hints(log,'v115'));
  }
});

test('1.16 fills only vacancies across packages after a sweep with independent short edits',()=>{
  const focus='packages/ui/src/cart.ts', peer='packages/api/view/title.ts', anchor='lib/mod.ts';
  const big=[focus,peer,...Array.from({length:210},(_,i)=>'other/p'+i+'.js')];
  const hints=(log,forecast=true)=>run(focus,log,[],{forecast});
  for (const [events,n] of [[[big],3],[[big,big],2]]) {
    const edits=[...events,...Array(n).fill([peer])];
    const old=hints(edits,'v115'), now=hints(edits);
    assert.deepEqual(old.suggestions,[]);
    assert.deepEqual(now.suggestions,[{kind:'cross-sweep',path:peer,count:0,support:n,sweeps:events.length}]);
    assert.deepEqual(now.matches,old.matches);
    const short=edits.slice(0,-1);
    assert.deepEqual(hints(short).suggestions,[]);
    assert.deepEqual(hints([...short,[peer,...big.slice(2,14)]]).suggestions,[]);
    const more=[...edits,[focus,anchor],[focus,anchor]];
    assert.deepEqual(hints(more).suggestions,[...hints(more,'v115').suggestions,...now.suggestions]);
  }
});

const timeline = (recent, frequency, paths, gap=1600) => [
  ...Array(recent).fill(['src/core.ts','src/d.ts']),
  ...Array(gap).fill(['src/other.ts']),
  ...paths.flatMap((p,i)=>Array(frequency-i).fill(['src/core.ts',p]))
];

test('1.17 keeps the full 1.16 result for short histories and protects indistinguishable edits',()=>{
  const focus='src/core.ts', peer='src/core-b.ts', prior='src/plain.ts';
  const history=n=>[
    ...Array(3).fill([focus,peer]),
    ...Array(n-7).fill(['src/noise.ts']),
    ...Array(4).fill([focus,prior])
  ];
  const before=events=>run(focus,events,[],{forecast:'v116'});
  const after=events=>run(focus,events,[],{forecast:true});
  assert.deepEqual(after(history(69)),before(history(69)));
  assert.equal(after(history(70)).diagnostics.firstChoice?.reason,'recent-support');
  const tied=Array(70).fill([focus,'src/cart.ts','src/core.test.ts','src/other.ts','src/b.ts']);
  assert.deepEqual(after(tied),before(tied));
});

test('1.17 never admits the eleventh direct vote, even with repeated recent support',()=>{
  const focus='src/core.ts';
  const stale=Array.from({length:10},(_,i)=>'src/older'+i+'.ts');
  const replay=(peers,forecast)=>run(focus,timeline(6,70,peers,1450),[],{forecast});
  const ten=replay(stale.slice(0,9),'v117');
  assert.equal(ten.diagnostics.shortlistChange?.position,3);
  assert.equal(ten.suggestions[2].path,'src/d.ts');
  const eleven=replay(stale,'v117');
  assert.equal(eleven.suggestions.length,3);
  assert.deepEqual(eleven,replay(stale,'v116'));
  assert.ok(!eleven.suggestions.some(item=>item.path==='src/d.ts'));
});

test('1.17 recent repeated edits can put an established companion first',()=>{
  const focus='src/core.ts', events=timeline(4,36,['src/a.ts']);
  const hint=forecast=>run(focus,events,[],{forecast});
  const old=hint('v116'), now=hint(true);
  assert.equal(old.suggestions[0].path,'src/a.ts');
  assert.equal(now.suggestions[0].path,'src/d.ts');
  assert.deepEqual(now.diagnostics.firstChoice,{reason:'recent-support',ordinary:4,priorOrdinary:36});
  assert.deepEqual(old.matches,now.matches);
  assert.deepEqual(old.leads,now.leads);
});

test('1.17 a repeated challenger can replace one non-leading suggestion with an explanation',()=>{
  const focus='src/core.ts', events=timeline(6,60,['src/a.ts','src/b.ts','src/c.ts']);
  const hint=(forecast,log=events)=>run(focus,log,[],{forecast});
  const old=hint('v116'), now=hint(true);
  assert.deepEqual(old.suggestions.map(x=>x.path),['src/a.ts','src/b.ts','src/c.ts']);
  assert.deepEqual(now.suggestions.map(x=>x.path),['src/a.ts','src/b.ts','src/d.ts']);
  assert.deepEqual(now.diagnostics.shortlistChange,{position:3,ordinary:6,shortEdits:6});
  assert.deepEqual(now.matches,old.matches);
  assert.deepEqual(now,hint(true,events.map(e=>[...e].reverse())));
  const wide=Array.from({length:201},(_,i)=>'src/p'+i+'.js');
  const swept=[...events,[focus,'src/a.ts','src/b.ts','src/c.ts',...wide]];
  assert.deepEqual(hint(true,swept).suggestions,hint('v116',swept).suggestions);
  for (const log of [events.slice(5),events.map(e=>e.includes('src/d.ts')?[...e,...wide.slice(0,11)]:e)]) {
    assert.deepEqual(hint(true,log).suggestions,hint('v116',log).suggestions);
  }
});

test('1.18 favors a dedicated companion when the focus normally changes in small edits',()=>{
  const focus='src/core.ts', popular='src/a.ts', partner='src/z.ts';
  const bulk=[popular,...Array.from({length:6},(_,i)=>'util/helper'+i+'.ts')];
  const events=[...Array(4).fill([focus,popular]),...Array(3).fill([focus,partner]),
    ...Array(350).fill(['src/noise.ts']),...Array(80).fill(bulk)];
  const old=run(focus,events,[],{forecast:'v117'});
  const now=run(focus,events,[],{forecast:true});
  assert.equal(old.suggestions[0].path,popular);
  assert.equal(now.suggestions[0].path,partner);
  assert.deepEqual(now.diagnostics.firstChoice,{reason:'pair-history',ordinary:3,priorOrdinary:4,
    compact:7,total:7});
  assert.deepEqual(now.suggestions[1],old.suggestions[0]);
  assert.deepEqual(now.matches,old.matches);
  assert.deepEqual(now.leads,old.leads);
  assert.deepEqual(now,run(focus,events.map(e=>[...e].reverse()),[],{forecast:true}));
});

test('1.18 can replace one lower vote without evicting either leader',()=>{
  const focus='src/core.ts', peer='src/d.ts';
  const hints=(size,forecast='v118')=>run(focus,timeline(6,85,
    Array.from({length:size},(_,i)=>'src/older'+i+'.ts'),1450),[],{forecast});
  const old=hints(10,'v117'), now=hints(10);
  assert.deepEqual(now.suggestions.slice(0,2),old.suggestions.slice(0,2));
  assert.equal(now.suggestions[2].path,peer);
  assert.deepEqual(now.diagnostics.pairReplacement,{position:3,ordinary:6,shortEdits:6});
  assert.deepEqual(now.matches,old.matches);
  assert.equal(hints(13).suggestions[2].path,peer);
  assert.deepEqual(hints(14),hints(14,'v117'));
  const expanded=hints(14,true);
  assert.equal(expanded.suggestions[0].path,hints(14).suggestions[0].path);
  assert.equal(expanded.suggestions[2].path,peer);
  assert.equal(expanded.diagnostics.alternative.position,3);
});

test('1.18 counts hidden paths in change size without listing them or reading extra history',()=>{
  const focus='src/core.ts', popular='src/a.ts', partner='src/z.ts';
  const events=[...Array(4).fill([focus,popular]),...Array(3).fill([focus,partner]),
    ...Array(350).fill(['src/noise.ts']),
    ...Array(80).fill([popular,...Array.from({length:6},(_,i)=>'util/helper'+i+'.ts')])];
  const records=[...new Set(events.flat())].map(path=>({path}));
  function hint(hidden,forecast) {
    const calls=[];
    const git=(...args)=>{
      calls.push(args);
      return args.includes('log') ? events.flatMap((files,i)=>['\x01'+(2000-i),
        ...[...files,...(i<7?hidden:[])].flatMap(p=>['M',p])]) : ['false\n'+'1'.repeat(40)];
    };
    return {calls,result:historyHints(git,records,new Set([focus]),undefined,{forecast})};
  }
  const compact=hint(['private/a.ts'],true);
  assert.equal(compact.result.diagnostics.firstChoice.compact,7);
  const hidden=['private/a.ts','private/b.ts','private/c.ts','private/d.ts'];
  const large=hint(hidden,true), previous=hint(hidden,'v117');
  assert.equal(large.result.suggestions[0].path,popular);
  assert.deepEqual(large.calls,previous.calls);
  for (const {result} of [compact,large]) assert.ok(!JSON.stringify(result).includes('private/'));
});

test('1.19 reserves a lower slot for a different recurring group without changing the lead',()=>{
  const focus='src/core.ts', group=[focus,'src/a.ts','src/b.ts','src/c.ts'];
  const second=[focus,'src/z.ts','src/q.ts'];
  const events=[...Array(6).fill(group),...Array(4).fill(second),...Array(70).fill(['src/noise.ts'])];
  const hints=(log,forecast=true)=>run(focus,log,[],{forecast});
  const old=hints(events,'v118'), now=hints(events);
  assert.deepEqual(old.suggestions.map(x=>x.path),group.slice(1));
  assert.deepEqual(now.suggestions.map(x=>x.path),['src/a.ts','src/b.ts','src/q.ts']);
  assert.deepEqual(now.diagnostics.alternative,{position:3,ordinary:4,distinct:4,priorDistinct:0});
  assert.deepEqual(now.matches,old.matches);
  assert.deepEqual(now.leads,old.leads);
  assert.deepEqual(now,hints(events.map(paths=>paths.slice().reverse())));
  assert.deepEqual(hints(events.slice(0,69)),hints(events.slice(0,69),'v118'));
});

test('1.19 keeps broad-only and identical histories out of the alternative pass',()=>{
  const focus='src/core.ts', group=[focus,'src/a.ts','src/b.ts','src/c.ts'];
  const sweep=[focus,...Array.from({length:110},(_,i)=>'other/f'+i+'.ts')];
  for (const events of [Array(80).fill([...group,'src/d.ts']),
    [...Array(80).fill(group),sweep,sweep],Array(80).fill(group.slice(0,3))]) {
    assert.deepEqual(run(focus,events,[],{forecast:true}),run(focus,events,[],{forecast:'v118'}));
  }
});

test('1.20 finds a recently active neighbor beyond a repeated three-file group',()=>{
  const focus='src/core.ts', peer='src/core-panel.ts', base=[focus,'src/a.ts','src/b.ts','src/c.ts'];
  const activity=Array.from({length:12},(_,i)=>[peer,'ui/widget'+i+'.ts','views/group'+i+'.ts']);
  const edits=[...activity,...Array(950).fill(['other/noise.ts']),...Array(3).fill(base)];
  const hints=(log,forecast=true)=>run(focus,log,[],{forecast});
  const old=hints(edits,'v119'), now=hints(edits);
  assert.deepEqual(old.suggestions.map(x=>x.path),base.slice(1));
  assert.deepEqual(now.suggestions.slice(0,2),old.suggestions.slice(0,2));
  assert.deepEqual(now.suggestions[2],{path:peer,kind:'active-context',count:0,support:12});
  assert.deepEqual(now.diagnostics.activeContext,{position:3,independent:12,linked:0,local:12});
  assert.deepEqual(now.matches,old.matches);
  assert.deepEqual(now.leads,old.leads);
  assert.deepEqual(now,hints(edits.map(paths=>paths.slice().reverse())));
});

test('1.20 needs recent independent co-edits of admitted paths with a connection',()=>{
  const focus='src/core.ts', peer='src/core-panel.ts';
  const base=[focus,'src/a.ts','src/b.ts','src/c.ts'];
  const noise=Array(70).fill(['other/plain.ts']), joint=Array(3).fill(base);
  const old=log=>run(focus,log,[],{forecast:'v119'});
  const hint=log=>run(focus,log,[],{forecast:true});
  for(const sample of [[peer],[peer,'other/x.ts'],['unrelated/core-panel.ts','other/noise.ts'],
    [peer,'other/x.ts',...Array.from({length:11},(_,i)=>'other/f'+i+'.ts')]]){
    const repeat=sample.length===2&&sample[0]===peer?1:24;
    const edits=[...Array(repeat).fill(sample),...noise,...joint];
    assert.deepEqual(hint(edits),old(edits));
  }
  const short=[...Array(12).fill([peer,'ui/label.ts']),...joint];
  assert.deepEqual(hint(short),old(short));
  const stale=[...joint,...Array(750).fill(['other/plain.ts']),...Array(12).fill([peer,'ui/label.ts'])];
  assert.deepEqual(hint(stale),old(stale));
});
