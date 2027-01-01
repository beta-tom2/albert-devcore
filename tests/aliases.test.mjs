import test from 'node:test';
import assert from 'node:assert/strict';
import { createAliasResolver } from '../lib/aliases.mjs';

const records = files => Object.entries(files).map(([path,value]) => ({
  path, text: typeof value === 'string' ? value : JSON.stringify(value)
}));
const resolve = files => createAliasResolver(records(files));
const config = (paths, baseUrl='.') => ({compilerOptions:{baseUrl,paths}});

test('nearest tsconfig supports comments, trailing commas, exact and most specific paths', () => {
  const match=resolve({
    'app/tsconfig.json':'{ /* note */ "compilerOptions": { "baseUrl":"./src", "paths": {\n' +
      ' "@ui/*": ["widgets/*"], // comment\n "@ui/admin/*": ["staff/*"], "@ui/home":["start"], }, }, }',
    'app/src/page.ts':'', 'app/src/widgets/nav.tsx':'', 'app/src/staff/edit/index.ts':'',
    'app/src/widgets/admin/edit.js':'', 'app/src/start.ts':'', 'app/src/widgets/home.ts':'',
    'app/nested/tsconfig.json':{}, 'app/nested/main.ts':'', 'elsewhere/main.ts':''
  });
  assert.equal(match('app/src/page.ts','@ui/nav'), 'app/src/widgets/nav.tsx');
  assert.equal(match('app/src/page.ts','@ui/home'), 'app/src/start.ts');
  assert.equal(match('app/src/page.ts','@ui/admin/edit'), 'app/src/staff/edit/index.ts');
  assert.equal(match('app/nested/main.ts','@ui/nav'), undefined);
  assert.equal(match('elsewhere/main.ts','@ui/nav'), undefined);
  assert.equal(match('absent/main.ts','@ui/nav'), undefined);
});

test('missing files, conflicting candidates and unsafe aliases stay unresolved', () => {
  const match=resolve({'tsconfig.json':config({
    'scope/*':['src/*'],'unsafe':['../bad.js'],'multi':['a','b'],'web':['https://example.org/a'],
    'good':['absent','src/ok.js'],'bad':['/src/ok.ts']
  }), 'src/ok.ts':'','src/fork.ts':'','src/fork/index.ts':'','main.ts':'','a.ts':'','b.ts':'','bad.js':''});
  assert.equal(match('main.ts','good'),'src/ok.ts');
  for(const name of ['scope/../bad.js','scope//ok','scope/fork','scope/absent','scope/%2e%2e/bad.js',
    'scope/ok?url','bad','multi','unsafe','web','./src/ok','node:fs','scope/ok#x','scope/ok\\x']) {
    assert.equal(match('main.ts',name),undefined,name);
  }
  assert.equal(match.truncated,false);
});

const root = {
  'package.json':{workspaces:{packages:['modules/*','app']}},
  'app/package.json':{dependencies:{'@demo/core':'workspace:*'}},
  'app/main.js':'',
  'modules/core/package.json':{name:'@demo/core',version:'1.0.0',exports:{
    '.':'./lib/start.js','./utils/*':'./lib/utils/*.js','./utils/hidden':null
  }},
  'modules/core/lib/start.js':'', 'modules/core/lib/utils/round.js':'',
  'modules/core/lib/utils/hidden.js':'', 'outsider/package.json':{dependencies:{'@demo/core':'*'}},
  'outsider/main.js':''
};
test('explicit workspace membership, package exports and private entry points', () => {
  const match=resolve(root);
  assert.equal(match('app/main.js','@demo/core'),'modules/core/lib/start.js');
  assert.equal(match('app/main.js','@demo/core/utils/round'),'modules/core/lib/utils/round.js');
  for(const name of ['@demo/core/lib/start.js','@demo/core/utils/hidden','@demo/core/utils/../start','@demo/core/missing']){
    assert.equal(match('app/main.js',name),undefined);
  }
  assert.equal(match('outsider/main.js','@demo/core'),undefined);
  assert.equal(match.truncated,false);
});

test('duplicate local names, undeclared imports, remote versions and unresolved exports are skipped', () => {
  for (const patch of [
    {'modules/other/package.json':{name:'@demo/core'}}, {'app/package.json':{}},
    {'app/package.json':{dependencies:{'@demo/core':'2.0.0'}}},
    {'modules/core/package.json':{name:'@demo/core',exports:'./../../app/main.js'}},
    {'modules/core/package.json':{name:'@demo/core',exports:{import:'./lib/start.js',require:'./lib/cjs.js'}}},
    {'package.json':{workspaces:['modules/*','!modules/core','app']}},
    {'package.json':'bad json'}, {'package.json':{}}
  ]) assert.equal(resolve({...root,...patch})('app/main.js','@demo/core'),undefined);
});

test('a shadowing alias blocks package fallback, and over-limit maps are reported', () => {
  const match=resolve({...root,'tsconfig.json':config({'@demo/*':['missing/*']})});
  assert.equal(match('app/main.js','@demo/core'),undefined);
  const keys=Object.fromEntries(Array.from({length:150},(_,i)=>['name'+i,['one']]));
  const capped=resolve({'main.ts':'','one.ts':'','tsconfig.json':config(keys)});
  assert.equal(capped('main.ts','name0'),undefined);
  assert.equal(capped.truncated,true);
});

test('package root string and unscoped workspace name require an explicit local dependency', () => {
  const match=resolve({'package.json':{workspaces:['packages/*'],dependencies:{math:'1.0.0'}},
    'packages/math/package.json':{name:'math',version:'1.0.0',exports:'./index.js'},
    'main.ts':'','packages/math/index.js':''});
  assert.equal(match('main.ts','math'),'packages/math/index.js');
  assert.equal(match('main.ts','math/lib'),undefined);
});

test('rejects invalid config and does not execute build-time declarations', () => {
  for (const text of ['{/* unfinished','{"a": "'.repeat(1000),'module.exports={};',
    '{"compilerOptions":{"paths":{"a":["src"]}},"extends":"./parent"}']) {
    assert.equal(resolve({'src.ts':'','main.ts':'','tsconfig.json':text})('main.ts','a'),undefined);
  }
  const large=resolve({'main.js':'','tsconfig.json':' '.repeat(131073)});
  assert.equal(large.truncated,true);
  const bad=resolve({'main.js':'','tsconfig.json':config({'a':['/etc/passwd']}),'src.ts':''});
  assert.equal(bad('main.js','a'),undefined);
});
