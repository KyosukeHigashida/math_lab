import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { normalizeWorkMetadata } from '../scripts/work-metadata.mjs';
import { discoverScenarios, runScenario } from '../scripts/browser-scenarios.mjs';
const legacy = { title:'題名',field:'分野',description:'説明',action:'操作',date:'2026-12-08' };

test('旧形式を変更せず補完し、概念と構造のタグを集約する', () => {
  const input={...legacy,concepts:['構造','保存'],structures:['保存','局所'],prerequisites:['足し算'],validation:'REPORT.md'};
  const saved=structuredClone(input),work=normalizeWorkMetadata(input,'example');
  assert.deepEqual(input,saved);assert.deepEqual(work.tags,['構造','保存','局所']);
  assert.equal(work.status,'unspecified');
  assert.equal(normalizeWorkMetadata({...legacy,status:'prototype'},'explicit').status,'prototype');
  assert.equal(work.aiValidation.status,'unverified');assert.equal(work.authorReview.status,'unreviewed');
  assert.deepEqual(normalizeWorkMetadata({...legacy,prerequisites:' 平面の座標 '},'legacy').prerequisites,['平面の座標']);
  assert.equal(work.validation,'REPORT.md');assert.deepEqual(work.prerequisites,['足し算']);
  assert.deepEqual(normalizeWorkMetadata({...input,tags:[]},'example').tags,[]);
});
test('AI成功と制作完了は著者の評価を変えない',()=>{
  const work=normalizeWorkMetadata({...legacy,status:'complete',tags:[' a ','a','b'],aiValidation:{status:'passed',date:'2026-12-08',revision:'a'.repeat(40),note:'数学・Chromium'}},'example');
  assert.deepEqual(work.tags,['a','b']);assert.equal(work.authorReview.status,'unreviewed');
  const human=normalizeWorkMetadata({...legacy,authorReview:{status:'changes-requested',date:'2026-12-08',note:'著者の指定した記録'}},'example');
  assert.equal(human.aiValidation.status,'unverified');assert.equal(human.authorReview.status,'changes-requested');
});
test('不正なメタデータを作品名付きで拒否する',()=>{
  for(const patch of [{date:'2026-02-30'},{status:'published'},{status:['prototype']},{tags:'tag'},{prerequisites:[1]},{aiValidation:{status:'passed'}},{aiValidation:{status:'passed',date:'2026-12-08',revision:'main'}},{authorReview:{status:'approved'}},{authorReview:{status:'unknown'}},{authorReview:null}]){
    assert.throws(()=>normalizeWorkMetadata({...legacy,...patch},'broken'),/broken:/);
  }
});
test('作品テストの発見、欠落の区別、実行失敗・タイムアウトの伝播',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'math-scenario-'));
  try{
    await mkdir(join(dir,'one'));await mkdir(join(dir,'missing'));await mkdir(join(dir,'invalid'));
    await writeFile(join(dir,'one','browser.scenario.mjs'),'export default async context => { context.ran = true; };');
    await writeFile(join(dir,'invalid','browser.scenario.mjs'),'export const wrong = true;');
    const scenarios=await discoverScenarios(dir,['one','missing']);assert.equal(scenarios.size,1);assert(!scenarios.has('missing'));
    const context={id:'one',ran:false};await runScenario(scenarios.get('one'),context);assert(context.ran);
    await assert.rejects(discoverScenarios(dir,['invalid']),/invalid:.*default-export/);
    await assert.rejects(runScenario(()=>{throw Error('broken assertion');},context),/broken assertion/);
    await assert.rejects(runScenario(()=>new Promise(()=>{}),context,20),/one:.*timed out/);
  }finally{await rm(dir,{recursive:true,force:true});}
});
