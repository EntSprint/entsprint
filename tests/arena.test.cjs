'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const createArena = require('../functions/arena.cjs');
function setup() {
  let now = 100000;
  const rows = new Map();
  const roster = new Set(['one','two','three']);
  for (const uid of roster) rows.set('users/'+uid, {status:'active',profile:{avatarConfig:{animal:'fox'}}});
  const db = {
    doc: path => path,
    async runTransaction(callback) {
      const writes = [];
      const res = await callback({
        async get(path) {
          assert.equal(writes.length,0);
          return {data:()=>structuredClone(rows.get(path))};
        },
        set(path,data) { writes.push(()=>rows.set(path,structuredClone(data))); },
        delete(path) { writes.push(()=>rows.delete(path)); }
      });
      writes.forEach(fn=>fn());
      return res;
    }
  };
  const bank = () => Array.from({length:10},(_,n)=>({q:'Question '+n,options:['correct','b','c','d'],correct:0}));
  const play = createArena({db,bank,roster,clock:()=>now});
  return {rows,advance:ms=>{now+=ms;},call:(uid,command,data={})=>play(uid,{command,...data},{auth_time:50})};
}
const fails = (promise,code) => assert.rejects(promise,e=>e.code===code);
test('Answers are locked, scoped to the player and not revealed before the deadline',async()=>{
  const {call,advance}=setup();
  await call('one','join');
  const {match}=await call('two','join');
  advance(4000);
  const first=await call('one','poll');
  assert.equal(first.phase,'playing');
  assert.equal(first.correct,undefined);
  assert.equal(first.opponent,undefined);
  assert.equal(first.players,undefined);
  const answer={match,round:0,choice:first.options.indexOf('correct')};
  advance(500);
  await fails(call('one','answer',{...answer,score:6}),'invalid-argument');
  await fails(call('one','answer',{...answer,match:'stale'}),'failed-precondition');
  await fails(call('one','answer',{...answer,choice:-1}),'invalid-argument');
  await call('one','answer',answer);
  advance(500);
  await fails(call('one','answer',{...answer,choice:(answer.choice+1)%4}),'already-exists');
  const retry=await call('one','answer',answer);
  assert.equal(retry.choice,answer.choice);
  const second=await call('two','poll');
  assert.equal(second.choice,null);
  assert.deepEqual(second.scores,[0,0]);
  assert.equal(second.opponent,undefined);
  advance(11000);
  await fails(call('two','answer',answer),'failed-precondition');
  const review=await call('two','poll');
  assert.equal(review.correct,answer.choice);
  assert.deepEqual(review.scores,[0,2]);
  advance(33000);
  assert.deepEqual((await call('one','poll')).scores,[2,0]);
  advance(30000);
  assert.equal((await call('two','poll')).phase,'closed');
});
test('Only current roster sessions can pair, leave or resume',async()=>{
  const {call,advance,rows}=setup();
  await fails(call('unknown','join'),'permission-denied');
  await call('one','join');
  await fails(call('one','poll'),'resource-exhausted');
  advance(500);
  rows.get('users/one').sessionCutoff=55;
  await fails(call('one','join'),'permission-denied');
  assert.equal((await call('two','join')).phase,'waiting');
  const {match}=await call('three','join');
  advance(550);
  assert.equal((await call('two','join')).match,match);
  await call('two','leave');
  assert.equal((await call('three','poll')).phase,'closed');
});
