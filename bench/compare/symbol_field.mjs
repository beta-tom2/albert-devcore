// One real, frozen application. Use only its committed production JS sources.
// Strip the worktree and compiler configuration from both analyses.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { syntaxHints } from '../../lib/syntax.mjs';

const ts=createRequire(import.meta.url)('typescript');
if (ts.version!=='5.9.3') throw Error('This measurement pins TypeScript 5.9.3.');
const rev='cb87f0610f5afa0e48452af91894ea58505b1f74';
const root=process.argv[2]||'.';
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'});
const names=git('ls-tree','-r','--name-only',rev).split('\n')
  .filter(p=>/^(?:devcore|lib\/[a-z-]+)\.mjs$/.test(p));
if (!names.includes('devcore.mjs') || names.length<10) throw Error('Unexpected reference tree');
const src=new Map(names.map(p=>['/'+p,git('show',rev+':'+p)]));
const options={allowJs:true,checkJs:true,noEmit:true,noLib:true,types:[],
  module:ts.ModuleKind.NodeNext,moduleResolution:ts.ModuleResolutionKind.NodeNext,target:ts.ScriptTarget.ESNext};
const host={
  getCurrentDirectory:()=>'/',
  getCanonicalFileName:f=>f, useCaseSensitiveFileNames:()=>true,
  getDefaultLibFileName:()=>'/none', getNewLine:()=>'\n',
  fileExists:f=>src.has(f), readFile:f=>src.get(f), writeFile:()=>{throw Error('Read only')},
  directoryExists:f=>f==='/'||f==='/lib', getDirectories:()=>[],
  getSourceFile:(f,target)=>src.has(f)?ts.createSourceFile(f,src.get(f),target,true,ts.ScriptKind.JS):undefined
};
const program=ts.createProgram([...src.keys()],options,host);
if(program.getSyntacticDiagnostics().length) throw Error('Syntax errors in reference checkout');
const checker=program.getTypeChecker();
const line=n=>1+n.getSourceFile().getLineAndCharacterOfPosition(n.getStart()).line;
const calls=new Map();
function inspect(n){
  if(ts.isCallExpression(n)){
    const loc=n.getSourceFile().fileName.slice(1)+'#'+line(n);
    const group=calls.get(loc)||[];
    group.push(n);
    calls.set(loc,group);
  }
  ts.forEachChild(n,inspect);
}
for (const file of program.getSourceFiles()) inspect(file);
const files=names.map(path=>({path,text:src.get('/'+path),reasons:[]}));
const {edges,stats}=syntaxHints(process.env.DEVCORE_TEST_PYTHON,files);
if (stats.truncated || stats.errors || stats.parsed!==files.length) throw Error(JSON.stringify(stats));
const proposed=new Map();
for(const e of edges) {
  if(e.from===e.to) continue;
  const key=e.from+'#'+e.line, items=proposed.get(key)||[];
  items.push(e.to+'#'+e.definition);
  proposed.set(key,items);
}
const result={rev,compiler:ts.version,files:files.length,linesWithCalls:calls.size,skipped:0,
              crossFile:0,sameFile:0,correct:0,extra:0,mistakes:[]};
for(const [site,items] of calls) {
  if(items.length!==1||!ts.isIdentifier(items[0].expression)) {result.skipped++;continue}
  const decl=checker.getResolvedSignature(items[0])?.declaration;
  if(!decl || !src.has(decl.getSourceFile().fileName) ||
    !(ts.isFunctionDeclaration(decl) || ((ts.isArrowFunction(decl)||ts.isFunctionExpression(decl)) && ts.isVariableDeclaration(decl.parent)))) {
    result.skipped++;continue;
  }
  const file=decl.getSourceFile().fileName.slice(1);
  const target=ts.isFunctionDeclaration(decl)?decl.name:decl.parent.name;
  if(!target){result.skipped++; continue}
  const expected=file===site.split('#')[0]?null:file+'#'+line(target);
  const found=proposed.get(site)||[];
  const hit=expected!==null&&found.includes(expected);
  if(expected) result.crossFile++; else result.sameFile++;
  if(hit) result.correct++;
  result.extra+=found.length-Number(hit);
  if((expected&&!hit)||found.length>Number(hit))result.mistakes.push({site,expected,found});
}
if (!result.crossFile || !result.sameFile) throw Error('Missing positive or negative cases');
console.log(JSON.stringify(result));
