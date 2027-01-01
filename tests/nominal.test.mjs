import test from 'node:test';
import { strict as assert } from 'node:assert';
import { syntaxHints } from '../lib/syntax.mjs';

const python = process.env.DEVCORE_TEST_PYTHON;
function check(sources, expected) {
  const files = Object.entries(sources).map(([path,text])=>({path,text:text+'\n',reasons:[]}));
  const {edges,stats}=syntaxHints(python,files);
  assert.equal(stats.errors,0,JSON.stringify(stats));
  assert.deepEqual(edges.map(e=>[e.from,e.to,e.line,e.definition]),expected);
}

test('Java resolves receivers, static imports and overloads without conflating packages', {skip:!python},()=>{
  check({
    'sales/Fee.java':`package sales;
public class Fee {
 public int rate(int a){return a;}
 public int rate(String s){return 1;}
 public static int base(){return 2;}
}`,
    'other/Fee.java':'package other; public class Fee { public int rate(int a){return 0;} }',
    'Cart.java':`import sales.Fee;
import static sales.Fee.base;
class Cart {
 int price(Fee f){
   return f.rate(2) + f.rate("a") + base();
 }
 int shipping(other.Fee f){ return f.rate(3); }
 int unknown(Unknown Fee){return Fee.base();}
}`,
    'Child.java': 'import sales.Fee; class Child extends Fee { int cost(){ return rate(1); } }'
  },[['Cart.java','sales/Fee.java',5,3],['Cart.java','sales/Fee.java',5,4],
     ['Cart.java','sales/Fee.java',5,5],['Cart.java','other/Fee.java',7,1],
     ['Child.java','sales/Fee.java',1,3]]);
});

test('C# namespace, alias, arity and unknown receiver protection', {skip:!python},()=>{
  check({
    'Sales.cs':`namespace Sales {
public class Fee {
 public int Rate(){return 1;}
 public int Rate(int n){return n;}
 public static int Base(){return 42;}
}}`,
    'Other.cs':'namespace Other { public class Fee { public int Rate(){return 2;} } }',
    'Cart.cs':`using Sales;
using Tax = Sales.Fee;
class Cart {
 int Price(Fee item){return item.Rate()+item.Rate(1);}
 int Post(){return Tax.Base();}
 int Bad(Unknown Tax){return Tax.Base();}
}`
  },[['Cart.cs','Sales.cs',4,3],['Cart.cs','Sales.cs',4,4],['Cart.cs','Sales.cs',5,5]]);
});

test('Kotlin aliases and typed receivers keep top-level calls separate', {skip:!python},()=>{
  check({
    'Sales.kt':'package sales\nfun rate(): Int = 2\nclass Fee {\n fun rate(n: Int): Int = n\n}',
    'Other.kt':'package other\nfun rate(): Int = 0',
    'Cart.kt':`package ui
import sales.rate as price
import sales.Fee
fun total(f: Fee) = price() + f.rate(2)
fun ignore(price: () -> Int) = price()`
  },[['Cart.kt','Sales.kt',4,2],['Cart.kt','Sales.kt',4,4]]);
});

test('C# file-scoped namespace, object creation and a parameter shadowing an instance field', {skip:!python},()=>{
  check({
    'Fee.cs':'namespace Sales;\npublic class Fee { public int Rate(){return 10;} }',
    'Cart.cs':`namespace Sales;
class Cart {
  Fee f = new Fee();
  int Charge(Unknown f){return this.f.Rate()+f.Rate();}
  int Total(){return new Fee().Rate();}
  // ${'padding '.repeat(80)}
}`
  },[['Cart.cs','Fee.cs',4,2],['Cart.cs','Fee.cs',5,2]]);
});

test('Java overloads with unknown argument types remain ambiguous and arity is bounded', {skip:!python},()=>{
  const params=Array.from({length:33},(_,i)=>'int a'+i).join(',');
  const {edges,stats}=syntaxHints(python,[
    {path:'Price.java',text:'class Price { int rate(String n){return 1;} int rate(int n){return n;} }'},
    {path:'Cart.java',text:`class Cart {
      int total(Price p, Object value){return p.rate(value);}
      int large(${params}){return 0;}
    }`}
  ]);
  assert.equal(stats.errors,0);
  assert.equal(stats.ambiguous,1);
  assert.equal(stats.truncated,true);
  assert.deepEqual(edges,[]);
});

test('C# block namespaces stay on the receiver and its inherited declarations', {skip:!python},()=>{
  check({
    'Tax.cs':`namespace Sales {
public class Base { public int Rate(){return 1;} }
public class Tax : Base {}
}
namespace Other { public class Base { public int Rate(){return 2;} } }`,
    'Invoice.cs':'namespace Sales { class Invoice { int Get(Tax t){return t.Rate();} } }'
  },[['Invoice.cs','Tax.cs',1,2]]);
});
