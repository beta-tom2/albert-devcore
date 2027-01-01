// Rebuild the static examples with the shipped CLI. No user checkout is read.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
const cli = fileURLToPath(new URL('../devcore.mjs', import.meta.url));
const dest = new URL('demo.js', import.meta.url);
const root = mkdtempSync(join(tmpdir(), 'devcore-shop-'));
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
env.GIT_CONFIG_NOSYSTEM = '1';
env.GIT_CONFIG_GLOBAL = join(root, '.git/unused');
const git = (...args) => execFileSync('git', ['-c', 'core.autocrlf=false', '-C', root, ...args], {env, stdio: 'pipe'});
const files = {
  'src/pricing.js': 'export const total = (price, qty) => price * qty;\n',
  'test/checkout.test.js': 'import { total } from "../src/pricing.js";\nimport assert from "node:assert/strict";\nassert.equal(total(2, 3), 6);\n',
  'src/receipt.js': 'import { total } from "./pricing.js";\nexport const receipt = (p, q) => "Due: " + total(p, q);\n',
  'src/theme.js': 'export const theme = "light";\n'
};
const write = (p, s) => {
  mkdirSync(dirname(join(root,p)), {recursive:true});
  writeFileSync(join(root,p), s);
};
try {
  git('init','--quiet','--template=');
  for(const [p,s] of Object.entries(files)) write(p,s);
  git('add','--all');
  git('-c','user.name=DevCore demo','-c','user.email=demo@example.invalid','commit','-qm','Initial shop');
  files['src/pricing.js'] = 'export const total = (price, qty = 1) => price * qty;\n';
  write('src/pricing.js',files['src/pricing.js']);
  const plans = [];
  for(const links of [true,false]) for(const budget of [96,192,320]) {
    const args = ['plan','--project',root,'--changes','--budget',String(budget),'--json'];
    if (!links) args.push('--no-links');
    const result = JSON.parse(execFileSync(process.execPath,[cli, ...args],{env, encoding:'utf8'}));
    assert.equal(result.scannedCount,4);
    assert.deepEqual(result.files.map(f=>f.path), Object.keys(files).slice(0, links ? (budget === 96 ? 1 : budget === 192 ? 2 : 3) : 1));
    assert.equal(result.omittedForBudget, links ? 3 - result.files.length : 0);
    assert.equal(result.usedBytes,result.files.reduce((sum,f)=>sum+Buffer.byteLength(files[f.path]),0));
    if (links && budget > 96) assert.ok(result.files[1].reasons.includes('imports src/pricing.js'));
    assert.equal(result.truncated,links && budget < 320);
    plans.push({links,budget,result});
  }
  const output = '// Generated with node site/generate.mjs\nconst demoData = ' + JSON.stringify({files,plans}) + ';\n';
  if(process.argv.includes('--check')) assert.equal(readFileSync(dest,'utf8').replaceAll('\r\n','\n'),output);
  else writeFileSync(dest,output);
  console.log('Verified six DevCore plans against the temporary shop repository.');
} finally { rmSync(root,{recursive:true,force:true}); }
