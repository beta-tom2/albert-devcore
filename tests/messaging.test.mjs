import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { messageTrace } from '../lib/messaging.mjs';

function repo(t,files) {
  const root=mkdtempSync(join(tmpdir(),'devcore contracts '));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  execFileSync('git',['init','-q','--template=',root]);
  for (const [file,body] of Object.entries(files)) writeFileSync(join(root,file),body);
  return root;
}

test('gRPC uses package, service and method identity and returns the schema line only',t=>{
  const project=repo(t,{'client.py':[
    '# channel.unary_unary("/billing.v1.Orders/Create")',
    'read = channel.unary_unary("/billing.v1.Orders/Read", request_serializer=encode)',
    'create = channel.unary_unary("/billing.v2.Orders/Create")',
    'missing = channel.unary_unary("/billing.v1.Orders/Create")',
    'other = channel.unary_unary("/billing.v1.Orders/" + name)'
  ].join('\n')});
  const api=repo(t,{
    'one.proto':'syntax = "proto3";\npackage billing.v1;\nservice Orders {\n rpc Read (Order) returns (Invoice);\n}\nservice Shipping {rpc Create (Order) returns (Invoice);}',
    'two.proto':'package billing.v2; service Orders {rpc Create(Order) returns (Invoice);}',
    'hidden.proto':'package billing.v1; service Orders { rpc Create(Order) returns (Invoice); }',
    'ignore.proto':'package billing.v1; // service Orders { rpc Read(Order) returns (Invoice); }'
  });
  const result=messageTrace({project,peers:[api],focus:'client.py',exclusions:['hidden.proto']});
  assert.deepEqual(result.calls.map(c=>[c.kind,c.line,c.status]),[['grpc',2,'matched'],['grpc',3,'matched'],['grpc',4,'unresolved']]);
  assert.deepEqual(result.calls[0].candidates,[{root:1,path:'one.proto',line:4}]);
  assert.doesNotMatch(JSON.stringify(result),/billing|Invoice|Order|hidden|encode/);
});

test('queue protocols stay separate and duplicate consumers are ambiguous',t=>{
  const project=repo(t,{'send.ts':[
    'channel.sendToQueue("invoices.ready", payload);',
    'producer.send({messages: [{value: data}], topic: "invoices.ready"});',
    'channel.sendToQueue("not-here", data);',
    'channel.sendToQueue("not-" + variable, data);',
    'channel.sendToQueue(`invoices.${name}`, payload);',
    'producer.send({topic:"invoices.ready", ...other});',
    '// producer.send({topic:"noop",messages:[]});'
  ].join('\n')});
  const peer=repo(t,{
    'read.js':'await channel.consume("invoices.ready", read)',
    'events.js':'consumer.subscribe({topic:"invoices.ready",fromBeginning:true})',
    'read.py':'channel.basic_consume(queue="invoices.ready", on_message_callback=run)',
    'private.py':'channel.basic_consume(queue="not-here", on_message_callback=run)'
  });
  const args={project,peers:[peer],focus:'send.ts'};
  const data=messageTrace(args);
  assert.deepEqual(data.calls.map(c=>[c.kind,c.status,c.candidates.length]),[['queue','ambiguous',2],['queue','matched',1],['queue','unresolved',0]]);
  assert.equal(data.calls[1].candidates[0].path,'events.js');
  const cli=fileURLToPath(new URL('../devcore.mjs',import.meta.url));
  const result=execFileSync(process.execPath,[cli,'messages','--project',project,'--peer',peer,'--focus','send.ts','--json'],{encoding:'utf8'});
  assert.deepEqual(JSON.parse(result),data);
  assert.doesNotMatch(result,/invoices|not-here|payload|private/);
});

test('AMQP default-exchange literal delivery and partial limits fail closed',t=>{
  const project=repo(t,{
    'publisher.py':'channel.basic_publish(exchange="", routing_key="invoices", body=data)\nchannel.basic_publish(exchange="unknown",routing_key="invoices",body=data)\nchannel.basic_publish(exchange="",routing_key=var,body=data)',
    'handler.js':'channel.consume("invoices", read)',
    'many.js':'channel.sendToQueue("invoices",data);\n'.repeat(257),
  });
  const out=messageTrace({project,focus:'publisher.py'});
  assert.equal(out.calls.length,1);
  assert.equal(out.calls[0].status,'matched');
  const partial=messageTrace({project,focus:'many.js'});
  assert.ok(partial.truncated);
  assert.equal(partial.calls.length,256);
  assert.ok(partial.calls.every(c=>c.status==='partial'));
  assert.throws(()=>messageTrace({project,peers:[project],focus:'many.js'}));
  assert.throws(()=>messageTrace({project,focus:'many.js',exclusions:['many.js']}));
});

test('malformed, computed, filtered and unrelated broker lookalikes cannot supply evidence',t=>{
  const project=repo(t,{
    'client.js':[
      'throw new Error("never execute")',
      'channel.sendToQueue("invoices.ready", body)',
      'client.makeUnaryRequest("/demo.Order/Read", serializer, parser, data)',
      'producer.send({messages:[],topic:name})',
      'producer.send({topic:"invoices.ready",topic:"x",messages:[]})',
      'producer.send({["topic"]:"invoices.ready",messages:[]})',
      'producer.send({topic:"invoices.ready",messages:[]})'
    ].join('\n'),
    'handler.js':'channel.consume("invoices.ready", read)',
    'service.proto':'package demo; service Order { rpc Read (A) returns (B); }',
    'more.proto':'package demo; service Order { rpc Read (A) returns (B); }',
    'private.proto':'package demo; service Order { rpc Read (A) returns (B); }',
    'other.js':'// consumer.subscribe({topic:"invoices.ready"})\nconsumer.subscribe({topic:buildTopic()})'
  });
  const result=messageTrace({project,focus:'client.js'});
  assert.deepEqual(result.calls.map(c=>c.status),['matched','ambiguous','unresolved']);
  assert.equal(result.calls[1].candidates.length,2);
  assert.doesNotMatch(JSON.stringify(result),/demo|invoices|never execute|private/);
});

test('a malformed source never supplies a partial declaration',t=>{
  const project=repo(t,{
    'client.js':'channel.sendToQueue("invoices.ready", body);',
    'broken.js':'channel.consume("invoices.ready", read); function unfinished() {'
  });
  const result=messageTrace({project,focus:'client.js'});
  assert.equal(result.truncated,true);
  assert.equal(result.calls[0].status,'partial');
  assert.deepEqual(result.calls[0].candidates,[]);
});
