import test from 'node:test';
import assert from 'node:assert/strict';
import {empty, guard, propose, report} from './ledger.mjs';

const a = 'a'.repeat(40), b = 'b'.repeat(40), c = 'c'.repeat(40);
const minute = 60_000;
const claim = ['claim','t1','claude','claude/demo','demo',a];
const other = ['claim','t2','codex','codex/demo','demo',a];
const cmd = (op,...rest) => [op,'t1','claude','1',...rest];
const start = (...paths) => propose(empty(), [...claim,...paths], a, 0);
const act = (state, args, head=a, at=0) => propose(state,args,head,at);
const done = (state, n, result='ok') => act(state, cmd('result',String(n),result));

test('same work across branches conflicts; independent works can proceed', () => {
  const s = start();
  assert.throws(() => act(s,other),/conflict/);
  const next = act(s,[...other.slice(0,4),'demo-two',a]);
  assert.equal(report(next,0).tasks.length,2);
  assert.throws(() => act(s,['claim','t3','codex','claude/demo','different',a]),/conflict/);
});

test('files, parent directories and prototype paths overlap in both directions', () => {
  const claim2 = p => [...other.slice(0,4),'second',a,p];
  for (const [x,y] of [['scripts','scripts/build.mjs'],['scripts/build.mjs','scripts'],['assets','assets']]) {
    assert.throws(() => act(start(x),claim2(y)),/conflict/);
  }
  assert.throws(() => act(start(),claim2('production/ideas/demo/prototype')),/conflict/);
  assert.doesNotThrow(() => act(start('scripts'),claim2('scripts-old')));
  for (const path of ['../x','x/./y','/a','a//b','a/','a\\b']) assert.throws(()=>start(path));
});

test('guard checks generation, exact branch, remote revision and actual scope', () => {
  const s = start('assets/token.css');
  const check = (files, branch='claude/demo', head=a) => guard(s,cmd('guard'),0,branch,head,files);
  check(['works/demo/view.js','assets/token.css','production/ideas/demo/prototype/index.html']);
  assert.throws(() => check(['works/demo-two/view.js']), /scope/);
  assert.throws(() => check([], 'codex/demo'), /branch/);
  assert.throws(() => check([], 'claude/demo', b), /revision/);
  assert.throws(() => act(s,['release','t1','codex','1']), /wrong owner/);
  assert.throws(() => act(s,cmd('sync',b), c), /mismatch/);
  assert.throws(() => act(s,cmd('reserve','fix'), b), /revision/);
});

test('expiry and takeover invalidate the old generation even for the same owner', () => {
  const s = act(start(),cmd('renew'),a,10*minute);
  assert.throws(() => act(s,other,a,69*minute),/conflict/);
  assert.equal(report(s,70*minute).tasks[0].state,'expired');
  const next = act(s,claim,a,70*minute);
  assert.throws(() => act(next,cmd('release'),a,70*minute),/generation/);
  assert.throws(() => act(next,cmd('close'),a,69*minute),/clock/);
});

test('reserve once, reject duplicate even after result; no silent refund on handoff', () => {
  const s = act(start(),cmd('reserve','review'));
  assert.throws(() => act(s,cmd('reserve','fix')),/pending/);
  assert.throws(() => act(s,cmd('sync',b),b),/pending/);
  assert.throws(() => act(s,cmd('result','2','ok')),/unknown/);
  assert.throws(() => act(done(s,1),cmd('reserve','review')),/duplicate/);
  assert.throws(() => act(done(s,1),cmd('reserve','recheck')),/duplicate/);
  const held = act(act(s,cmd('release')),['claim','t1','codex','codex/demo','demo',b],b);
  assert.throws(() => act(held,['reserve','t1','codex','2','review'],b),/pending/);
  const resolved = act(held,['result','t1','codex','2','1','unknown']);
  assert.throws(() => act(resolved,['reserve','t1','codex','2','review'],b),/limit/);
  assert.equal(report(resolved,0).tasks[0].runs[0].head,a);
});

test('one review and two fixes/rechecks across revisions; no reset after release', () => {
  let s = start();
  for (const [i, rev] of [a,b,c].entries()) {
    if (i) s = act(s,cmd('sync',rev),rev);
    const kind = i ? 'recheck' : 'review';
    s = done(act(s,cmd('reserve',kind),rev),2*i+1,'issues');
    if (i<2) s = done(act(s,cmd('reserve','fix'),rev),2*i+2);
  }
  assert.deepEqual(report(s,0).tasks[0].remaining,{review:0,fix:0,recheck:0});
  assert.throws(() => act(s,cmd('reserve','fix'),c),/limit/);
  const released = act(s,cmd('release'));
  assert.throws(() => act(released,[...claim,'assets']),/scope changed/);
  const newer = 'd'.repeat(40);
  const again = act(released,[...claim.slice(0,5),newer],newer);
  assert.throws(() => act(again,['reserve','t1','claude','2','recheck'],newer),/limit/);
});

test('pause blocks new operations; resuming and renewing do not extend the run window', () => {
  const s = done(act(start(),cmd('reserve','review')),1);
  const paused = act(s,['pause']);
  assert.throws(() => act(paused,other),/paused/);
  assert.throws(() => guard(paused,cmd('guard'),0,'claude/demo',a,[]),/paused/);
  const resumed = act(act(paused,['resume']),cmd('renew'),a,44*minute);
  assert.throws(() => act(resumed,cmd('reserve','fix'),a,45*minute),/time limit/);
  const closed = act(resumed,cmd('close'),a,45*minute);
  assert.throws(() => act(closed,claim,a,45*minute),/closed/);
  assert.doesNotThrow(() => act(closed,other,a,45*minute));
});

test('malformed history and unsafe refs fail closed', () => {
  for (const input of [{},null,{version:2,events:[]},{version:1,events:[{}]}]) {
    assert.throws(() => report(input,0));
  }
  for (const name of ['main','ops/coordination-ledger-v1','bootstrap/foo','refs/../bad','codex/*']) {
    assert.throws(() => act(empty(),['claim','t1','me',name,'demo',a]));
  }
  assert.throws(() => act(start(),cmd('reserve','constructor')), /unknown/);
});
