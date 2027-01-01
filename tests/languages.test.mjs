import { test } from 'node:test';
import assert from 'node:assert/strict';
import { languageEdges } from '../lib/languages.mjs';

const read = files => [...languageEdges(Object.entries(files).map(([path,text])=>({path,text})))];
function targets(files) {
  return read(files).map(({from,to,line,kind}) => {
    assert.ok(kind && !kind.includes('/'));
    assert.ok(line > 0 && line <= files[from].split('\n').length);
    return [from, to, line];
  });
}
test('Python packages, aliases, parent/sibling imports and strings', () => {
  const files = {
    'src/shop/orders/__init__.py': '# package',
    'src/shop/orders/cart.py': 'from ..money import amount\nfrom . import receipt',
    'src/shop/orders/receipt.py': 'pass',
    'src/shop/money.py': 'pass',
    'tests/test_checkout.py': '"""\nimport shop.money\n"""\n# import shop.money\nimport shop.orders.cart as subject, shop.money',
  };
  assert.deepEqual(targets(files), [
    ['src/shop/orders/cart.py','src/shop/money.py',1],
    ['src/shop/orders/cart.py','src/shop/orders/receipt.py',2],
    ['tests/test_checkout.py','src/shop/orders/cart.py',5],
    ['tests/test_checkout.py','src/shop/money.py',5]
  ]);
  assert.deepEqual(read({'src/a.py':'x','a.py':'y','tests/case.py':'from a import value'}), []);
});
test('Go imports resolve module boundaries and exclude tests and foreign packages', () => {
  const files = {
    'svc/go.mod':'module example.com/shop/v2',
    'svc/main.go':'import (\n _ "example.com/shop/v2/product"\n "other.shop/v2/product"\n)',
    'svc/product/a.go':'package product', 'svc/product/b.go':'package product',
    'svc/product/x_test.go':'package product',
    'svc/vendor/go.mod':'module different.com/shop',
    'svc/vendor/main.go':'import "example.com/shop/v2/product"'
  };
  assert.deepEqual(targets(files), [
    ['svc/main.go','svc/product/a.go',2],['svc/main.go','svc/product/b.go',2]
  ]);
});
test('JVM and C# imports resolve named types only when unique', () => {
  const files = {
    'internal/A.java':'package org.shop;\npublic class A {}',
    'tests/B.kt':'import org.shop.A as Thing',
    'tests/C.java':'import static org.shop.A.price;',
    'tests/D.scala':'import org.shop.A',
    'internal/Price.cs':'namespace Shop;\npublic class Price {}',
    'tests/E.cs':'using static Shop.Price;'
  };
  assert.deepEqual(targets(files), [
    ['tests/B.kt','internal/A.java',1], ['tests/C.java','internal/A.java',1],
    ['tests/D.scala','internal/A.java',1], ['tests/E.cs','internal/Price.cs',1]
  ]);
  files['legacy/A.java'] = files['internal/A.java'];
  assert.equal(read(files).length,1);
});
test('Rust external modules, crate qualified imports and ambiguity', () => {
  const files = {'src/lib.rs':'pub mod shop;', 'src/shop.rs':'mod price;',
    'src/shop/price.rs':'pub fn compute() {}', 'src/loan.rs':'use crate::shop::price::compute;'};
  assert.deepEqual(targets(files), [
    ['src/lib.rs','src/shop.rs',1], ['src/shop.rs','src/shop/price.rs',1],
    ['src/loan.rs','src/shop/price.rs',1]
  ]);
  assert.deepEqual(read({'lib.rs':'mod a;', 'a.rs':'', 'a/mod.rs':''}), []);
});
test('file imports use literal, eligible local paths and keep the first line', ()=>{
  for (const [source,statement,name] of [
    ['file.c','#include "api.h"','api.h'],['file.cpp','# include "a.hpp"','a.hpp'],
    ['file.rb','require_relative "price"','price.rb'],
    ['file.php',"require_once(__DIR__ . '/price.php');",'price.php'],
    ['file.dart',"export 'money.dart';",'money.dart'],
    ['file.scss','@use "palette" as colors;','_palette.scss'],
    ['file.less','@import "palette";','palette.less'],
    ['file.css','@import url("./base.css");','base.css'],
    ['file.vue','<script setup>import Widget from "./Widget.vue";</script>','Widget.vue'],
    ['file.svelte',"<script>import {price} from './utils'</script>",'utils.ts'],
    ['file.ps1','Import-Module "$PSScriptRoot\\Price.psm1"','Price.psm1'],
    ['file.lua','local x = require("util.money")','util/money.lua']
  ]) {
    const script = ['file.lua'].includes(source) ? '-- ' : /\.(?:ps1|rb)$/.test(source) ? '# ' : '// ';
    const content = script + statement + '\r\n' + statement + '\n' + statement;
    assert.deepEqual(targets({[source]:content,[name]:'x'}),[[source,name,2]],source);
  }
});
test('no links for escapes, comment bodies, assembled paths or missing records', ()=>{
  const files = {
    'x.cpp':'/*\n#include "api.h"\n*/\n#include <api.h>', 'api.h':'#pragma once',
    'x.py':'# import mod\nimport absent', 'mod.py':'x', 'old/test.py':'from ...mod import value',
    'styles.scss':'@use "mix";', 'mix.scss':'x','_mix.scss':'y',
    'x.svelte':'<!--\n<script>import "./b.js"</script>\n-->\n<script>/*\nimport "./b.js"\n*/</script>', 'b.js':'x',
    'x.rb':'require_relative "dyn" + key', 'dyn.rb':'x',
    'x.php':"require 'php.php' . $suffix;", 'php.php':'x',
    'x.dart':"import '../bad.dart';", 'bad.dart':'x',
    'x.lua':'-- require("thing")', 'thing.lua':'x',
  };
  assert.deepEqual(read(files),[]);
});
test('reports excessive fanout once without returning source text', ()=>{
  const files={'main.c':Array.from({length:600},(_,i)=>'#include "n'+i+'.h"').join('\n')};
  for(let i=0;i<600;i++) files['n'+i+'.h']='// do not show';
  const edges=read(files);
  assert.equal(edges.filter(e=>e.truncated).length,1);
  assert.ok(edges.length<=513);
  assert.ok(!JSON.stringify(edges).includes('do not show'));
});

test('module declarations and script-relative imports', ()=>{
  for (const [source,statement,name,body] of [
    ['job.exs','alias Shop.Fee, as: Amount','core.ex','defmodule Shop.Fee do\nend'],
    ['task.ex','import Shop.Fee','module.ex','defmodule Shop.Fee do\nend'],
    ['job.sh','source "$(dirname "${BASH_SOURCE[0]}")/util.sh"','util.sh','echo yes'],
    ['task.bash','. "$(dirname "$0")/common.bash"','common.bash','echo ok'],
    ['app.jl','include("tools.jl")','tools.jl','fn(x) = x'],
    ['src/main.zig','const payment = @import("payment.zig");','src/payment.zig','const value = 5;'],
    ['pkg/message.proto','import public "root/value.proto";','root/value.proto','syntax = "proto3";'],
    ['App.hs','import qualified Project.Value as P','src/Price.hs','module Project.Value where'],
    ['tests/App.luau','local value = require("util")','util/init.luau','return 2'],
  ]) assert.deepEqual(targets({[source]:statement,[name]:body}),[[source,name,1]],source);
});
test('C# namespace imports require an unambiguous type reference', ()=>{
  const files={
    'src/Product.cs':'namespace Store { public class Product { } }',
    'src/Price.cs':'namespace Store;\nclass Price {}',
    'src/Order.cs':'using Store;\nclass Order { Product item; string hint = "Price"; }'
  };
  assert.deepEqual(targets(files),[['src/Order.cs','src/Product.cs',1]]);
  files['src/Order.cs']='using Store;\nnamespace Billing { class Order { Product item; } }';
  assert.deepEqual(targets(files),[['src/Order.cs','src/Product.cs',1]]);
  files['legacy/Product.cs']='namespace Old;\nclass Product {}';
  files['src/Order.cs']='using Old;\n'+files['src/Order.cs'];
  assert.deepEqual(read(files),[]);
});
test('missing package declarations, dynamic shell paths, mismatched module paths and comments', ()=>{
  const files = {
    'a.hs':'{-\nimport P.Value\n-}\n-- import P.Value', 'Price.hs':'module P.Value where',
    'a.exs':'# alias For.App\nalias For.App', 'one.ex':'defmodule For.App do', 'two.ex':'defmodule For.App do',
    'x.jl':'#=\ninclude("tools.jl")\n=#', 'tools.jl':'x',
    'a.sh':'source "$HOME/base.sh"\nsource "$dir/base.sh"','base.sh':'x',
    'x.zig':'// const p = @import("util.zig");', 'util.zig':'x',
    'x.kt':'import a.B', 'a/B.java':'// package a;\nclass B {}',
    'x.proto':'import "pkg/missing.proto";','pkg/other.proto':'x'
  };
  assert.deepEqual(read(files),[]);
});

test('GPU headers, F# scripts, contracts and package declarations', ()=>{
  for (const [source,statement,name,body] of [
    ['src/main.cu','#include "api.h"','src/api.h','int op();'],
    ['src/world.glsl','#include "../lights.glsl"','lights.glsl','vec4 shade();'],
    ['src/world.hlsl','#include "lighting.hlsl"','src/lighting.hlsl','float4 shade();'],
    ['tests/App.groovy','import org.shop.Tax','src/Other.groovy','package org.shop\nclass Tax {}'],
    ['src/script.fsx','#load "tools.fs"','src/tools.fs','module Tools'],
    ['scripts/app.fs','#load "tools.fsx"','scripts/tools.fsx','module Tools'],
    ['contracts/Shop.sol','import {Money as Price} from "./Money.sol";','contracts/Money.sol','contract Money {}'],
    ['contracts/Shop.sol','import "./Money.sol";','contracts/Money.sol','contract Money {}'],
    ['tests/app.d','import shop.fees : total;','lib/value.d','module shop.fees;']
  ]) assert.deepEqual(targets({[source]:statement,[name]:body}),[[source,name,1]],source);
});
test('commented, ambiguous and non-local module hints remain absent', ()=>{
  const files={
    'test.fsx':'(*\n#load "a.fs"\n*)\n// #load "b.fs"','a.fs':'x','b.fs':'x',
    'app.d':'/+\nimport shop.privateUnit;\n+/\nimport shop.fees;',
    'a.d':'module shop.fees;', 'b.d':'module shop.fees;', 'p.d':'module shop.privateUnit;',
    'a.cu':'/*\n#include "api.h"\n*/','api.h':'x',
    'a.hlsl':'// #include "api.h"','a.glsl':'#include <api.h>',
    'a.groovy':'import foo.A','A.groovy':'package foo\nclass Other {}',
    'Money.sol':'contract Money {}','Shop.sol':'import "Money.sol";\n// import "./Money.sol";'
  };
  assert.deepEqual(read(files), []);
});
test('filters long statements, unknown root names and unmatched module aliases', ()=>{
  const files={'A.hs':'import A.'+'F'.repeat(5000),'main.go':'import "fake/x"',
    'go.mod':'/*\nmodule fake\n*/\nmodule real', 'x/p.go':'package x'};
  assert.deepEqual(read(files),[{truncated:true}]);
});
test('Python groups use the first physical line, including aliases and explicit continuations', ()=>{
  const files={
    'src/pay/view.py':'# header\nfrom . import (\n    rate as r, # comment\n\n    # skip\n    total,\n)\nfrom pay.rules import \\\n    charge as compute',
    'src/pay/rate.py':'pass','src/pay/total.py':'pass','src/pay/rules.py':'pass'
  };
  assert.deepEqual(targets(files),[
    ['src/pay/view.py','src/pay/rate.py',2],['src/pay/view.py','src/pay/total.py',2],
    ['src/pay/view.py','src/pay/rules.py',8]
  ]);
  assert.deepEqual(read({...files,'src/pay/view.py':'from . import (\nrate,\n# total\n'}),[]);
  assert.deepEqual(read({...files,'src/pay/view.py':'from . import (\nrate,\n'+'a'.repeat(4100)+'\n)'}),[{truncated:true}]);
});
test('wildcards require unique names in code, excluding literals, comments and explicit imports', ()=>{
  const files={'A.java':'package shop; class A {}','B.java':'package shop; class B {}',
    'Use.java':'// header\nimport shop.*;\nclass View { A a; String b = "B"; } // B'};
  assert.deepEqual(targets(files),[['Use.java','A.java',2]]);
  files['Other.java']='package other; class A {}';
  files['Use.java']='import shop.*;\nimport other.*;\nclass View { A item; }';
  assert.deepEqual(read(files),[]);
  files['Use.java']='import shop.*;\nimport other.A;\nclass View { A item; }';
  assert.deepEqual(targets(files),[['Use.java','Other.java',2]]);
});
test('Kotlin top-level imports resolve declarations, excluding members and ambiguous overloads', ()=>{
  const files={'src/shop.kt':'package shop\nclass Vendor {\nfun inner() = 0\n}\nconst val LIMIT = 9\npublic fun calculate() = LIMIT\nprivate fun hidden() = 0',
    'a.kt':'import shop.calculate as calc','b.kt':'import shop.*\nval n = LIMIT',
    'c.kt':'import shop.inner\nimport shop.hidden'};
  assert.deepEqual(targets(files),[['a.kt','src/shop.kt',1],['b.kt','src/shop.kt',1]]);
  files['more.kt']='package shop\nfun calculate(a: Int) = a';
  assert.deepEqual(targets(files),[['b.kt','src/shop.kt',1]]);
});

test('PowerShell follows script-root paths, stable local bindings and module manifests',()=>{
  const files={
    'cli/run.ps1':[
      '$common = Join-Path $PSScriptRoot "..\\common.ps1"',
      '. $COMMON',
      'Import-Module -Name (Join-Path $PSScriptRoot "cost.psd1") -Force',
      '. (Join-Path -Path $PSScriptRoot -ChildPath \'lib/sum.ps1\')'
    ].join('\r\n'),
    'cli/cost.psd1':"@{\n RootModule = 'cost.psm1'\n}",
    'cli/cost.psm1':'function Get-Cost { 1 }',
    'cli/lib/sum.ps1':'function Get-Sum { 3 }',
    'common.ps1':'function Show-Cost { Get-Cost }'
  };
  assert.deepEqual(targets(files),[
    ['cli/run.ps1','common.ps1',2],
    ['cli/run.ps1','cli/cost.psd1',3],
    ['cli/run.ps1','cli/lib/sum.ps1',4],
    ['cli/cost.psd1','cli/cost.psm1',2]
  ]);
});

test('PowerShell rejects module searches, escaped roots, rebinding, wildcards, comments and here strings',()=>{
  const files={
    'helper.psm1':'function Get-Cost { 2 }',
    'oops.ps1':[
      '@"','Import-Module "$PSScriptRoot/helper.psm1"','"@',
      '<#','Import-Module "$PSScriptRoot/helper.psm1"','#>',
      'Import-Module helper', 'Import-Module "$PSScriptRoot/../helper.psm1"',
      'Import-Module "$PSScriptRoot/$helper.psm1"',
      'Import-Module "$PSScriptRoot/*.psm1"',
      '$p = Join-Path $PSScriptRoot "helper.psm1"', '$P = $unknown', '. $p',
      '. (Join-Path $PSScriptRoot ("helper.psm1" + $suffix))'
    ].join('\n')
  };
  assert.deepEqual(read(files),[]);
});

test('component script blocks isolate JS requests, skip markup and preserve source offsets',()=>{
  const files = {
    'src/page.svelte': [
      '<!-- <script>import "./ignored"</script> -->',
      '<p>import "./ignored"</p>',
      '<script context="module">',
      'export { x } from "./api.js"; import "./init";',
      '</script>',
      '<script lang="ts">',
      'const sample = `import "./ignored"`; /* import "./ignored" */',
      'const widget = import("./Widget.vue");',
      'import("./ignored" + v); import "./ambiguous";',
      '</script>'
    ].join('\n'),
    'src/ignored.ts':'', 'src/api.ts':'', 'src/Widget.vue':'', 'src/init.mjs':'',
    'src/ambiguous.ts':'', 'src/ambiguous/index.js':''
  };
  assert.deepEqual(targets(files),[
    ['src/page.svelte','src/api.ts',4],['src/page.svelte','src/init.mjs',4],
    ['src/page.svelte','src/Widget.vue',8]
  ]);
  assert.deepEqual(read({'page.vue':'<script>import "./x";'.concat('import "./x";'.repeat(512),'</script>'),'x.js':''}).at(-1),{truncated:true});
});

test('Rust use groups resolve individual modules and renamed items without a spurious parent',()=>{
  const files = {
    'src/lib.rs':'', 'src/store/mod.rs':'', 'src/store/price.rs':'', 'src/store/cart/mod.rs':'',
    'src/store/sale.rs':'', 'src/store/sale/mod.rs':'',
    'src/api.rs':'// facade\npub(crate) use crate::store::{\n price::compute as amount, // price\n cart::Item, sale::Coupon,\n};',
    'src/store/view.rs':'use super::price::compute as total;\nuse super::{cart, sale};'
  };
  assert.deepEqual(targets(files),[
    ['src/api.rs','src/store/price.rs',2],['src/api.rs','src/store/cart/mod.rs',2],
    ['src/store/view.rs','src/store/price.rs',1],['src/store/view.rs','src/store/cart/mod.rs',2]
  ]);
  assert.deepEqual(read({'src/lib.rs':'use crate::{cart,\n'+ '\n'.repeat(64)+'order};','src/cart.rs':''}),[{truncated:true}]);
  assert.deepEqual(read({'src/lib.rs':'use crate::{cart,','src/cart.rs':''}),[]);
});

test('non-script component content, incomplete blocks and ambiguous aliases are ignored',()=>{
  assert.deepEqual(read({
    'tsconfig.json':'{"compilerOptions":{"paths":{"@/*":["src/*","backup/*"]}}}',
    'src/x.ts':'', 'backup/x.ts':'',
    'app.vue':[
      '<script type="application/json">import "./src/x"</script>',
      '<script lang="coffee">import "./src/x"</script>',
      '<script>import "@/x"</script>',
      '<script>import "./src/x"'
    ].join('\n')
  }),[]);
});
