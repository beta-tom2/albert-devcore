import test from 'node:test';
import { strict as assert } from 'node:assert';
import { syntaxHints } from '../lib/syntax.mjs';

const python = process.env.DEVCORE_TEST_PYTHON;

function check(files, expected) {
  const input = Object.entries(files).map(([path,text])=>({path,text:text+'\n',reasons:[]}));
  const {stats,edges} = syntaxHints(python,input);
  assert.equal(stats.errors,0);
  assert.equal(stats.truncated,false);
  assert.equal(stats.fallback,0);
  assert.deepEqual(edges.map(e=>[e.from,e.to,e.line,e.definition]),expected);
}

test('Go imports use the package clause, alias and directory, never just a function name', {skip:!python},()=>{
  check({
    'go.mod':'module example.com/shop\n',
    'fees/rate.go':'package cost\nfunc Rate() int { return 1 }',
    'shipping/rate.go':'package cost\nfunc Rate() int { return 2 }',
    'shipping/calc.go':'package cost\nfunc Calc() int { return Rate() }',
    'cmd/main.go':`package main
import (
  "example.com/shop/fees"
  ship "example.com/shop/shipping"
)
func price() int { return cost.Rate() + ship.Rate() }
func other(ship func() int) int { return ship() }
func shadow(ship interface{ Rate() int }) int { return ship.Rate() }`,
    'external/main.go':'package main\nimport cost "outside.com/shop/fees"\nfunc run() { cost.Rate() }',
    'other/main.go':'package main\nimport "example.com/shop/fees"\nfunc run() { cost.Client.Rate() }',
  },[
    ['shipping/calc.go','shipping/rate.go',2,2],
    ['cmd/main.go','fees/rate.go',6,2],['cmd/main.go','shipping/rate.go',6,2],
  ]);
});

test('Go qualified typed receivers and block shadows do not match free functions', {skip:!python},()=>{
  check({
    'go.mod':'module example.com/shop\n',
    'sales/calculator.go':`package sales
type Calculator struct{}
func (c *Calculator) Rate() int { return 3 }
func Rate() int { return 0 }`,
    'cmd/main.go':`package main
import "example.com/shop/sales"
func use(c *sales.Calculator) int { return c.Rate() }
func price() int {
  { sales := func() int { return 1 }; _ = sales() }
  return sales.Rate()
}`,
  },[['cmd/main.go','sales/calculator.go',3,3],['cmd/main.go','sales/calculator.go',6,4]]);
});

test('Rust aliases and explicit modules select one declaration and respect shadowing', {skip:!python},()=>{
  check({
    'src/pay.rs':'pub fn rate() -> i32 { 3 }\npub fn fee() -> i32 { 1 }',
    'src/tax.rs':'pub fn rate() -> i32 { 5 }',
    'src/main.rs':`mod pay;
mod tax;
use crate::pay::{rate as cost, fee};
use crate::tax as sales;
fn total() -> i32 { cost() + sales::rate() + fee() }
fn direct() -> i32 { crate::tax::rate() + pay::rate() }
fn callback(cost: fn() -> i32) -> i32 { cost() }
fn scoped() -> i32 {
   { let cost = || 9; cost(); }
   cost()
}
fn missing() { missing::fee(); }`,
  },[
    ['src/main.rs','src/pay.rs',5,1],['src/main.rs','src/tax.rs',5,1],
    ['src/main.rs','src/pay.rs',5,2],['src/main.rs','src/tax.rs',6,1],
    ['src/main.rs','src/pay.rs',6,1],['src/main.rs','src/pay.rs',10,1],
  ]);
});

test('Rust bare calls cannot jump to unimported siblings or associated functions', {skip:!python},()=>{
  check({
    'src/base.rs':'pub fn fee() {}',
    'src/main.rs':`mod base;
struct A;
impl A { fn pay() {} }
fn pay() {}
fn main() { fee(); pay(); A::pay(); }`,
  },[['src/main.rs','src/main.rs',5,4],['src/main.rs','src/main.rs',5,3]]);
});
