import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { empty } from './ledger.mjs';

const cli = fileURLToPath(new URL('./cli.mjs', import.meta.url));
const ledger = 'ops/coordination-ledger-v1';

test('two independent clones contend, pause, resume and retire without touching production', async t => {
  const root = mkdtempSync(join(tmpdir(),'coordination-test-'));
  t.after(() => rmSync(root,{recursive:true,force:true}));
  const env = {...process.env, HOME:root, GIT_CONFIG_NOSYSTEM:'1', GIT_ALLOW_PROTOCOL:'file',
    GIT_CONFIG_GLOBAL:join(root,'no-config'), GIT_AUTHOR_NAME:'test', GIT_COMMITTER_NAME:'test',
    GIT_AUTHOR_EMAIL:'test@example.invalid', GIT_COMMITTER_EMAIL:'test@example.invalid'};
  for (const key of ['GIT_DIR','GIT_INDEX_FILE','GIT_WORK_TREE','GIT_COMMON_DIR']) delete env[key];
  const git = (cwd,...args) => execFileSync('git',args,{cwd,env,encoding:'utf8',stdio:'pipe'}).trim();
  const run = async (cwd,...args) => JSON.parse((await promisify(execFile)(process.execPath,[cli,...args],{cwd,env})).stdout);
  const repo = join(root,'origin.git'), a = join(root,'a'), b = join(root,'b');
  git(root,'init','--bare','-b','main',repo);
  git(root,'clone',repo,a);
  git(a,'commit','--allow-empty','-m','base');
  git(a,'push','origin','main','HEAD:refs/heads/claude/example','HEAD:refs/heads/codex/example');
  const head = git(a,'rev-parse','HEAD');
  git(a,'switch','-c',ledger);
  writeFileSync(join(a,'COORDINATION.json'),JSON.stringify(empty()));
  git(a,'add','COORDINATION.json');
  git(a,'commit','-m','seed ledger');
  git(a,'push','origin',ledger);
  git(a,'switch','claude/example');
  git(root,'clone',repo,b);
  git(b,'switch','codex/example');
  const request = (name) => ['claim',name+'-1',name,name+'/example','demo',head];
  const {revision} = await run(a,'status');
  assert.equal((await run(b,...request('codex'))).previewOnly,true);
  assert.equal(git(repo,'rev-parse',ledger),revision);
  const contenders = [[a,'claude'],[b,'codex']];
  const race = await Promise.allSettled(contenders.map(([dir,who]) =>
    run(dir,'--apply',revision,...request(who))));
  const winner = race.findIndex(r => r.status === 'fulfilled');
  assert.equal(race.filter(r=>r.status==='fulfilled').length,1,JSON.stringify(race));
  const [dir,who] = contenders[winner], [other,loser] = contenders[1-winner];
  const lock = [who+'-1',who,'1'];
  const current = await run(other,'status');
  assert.equal(current.tasks[0].owner,who);
  await assert.rejects(run(other,'--apply',revision,...request(loser)),/stale ledger/);
  await assert.rejects(run(other,'--apply',current.revision,...request(loser)),/conflict/);

  mkdirSync(join(dir,'works/demo'),{recursive:true});
  writeFileSync(join(dir,'works/demo/view.js'),'untouched');
  git(dir,'add','works');
  const index = git(dir,'write-tree');
  assert.equal((await run(dir,'guard',...lock)).files,1);
  writeFileSync(join(dir,'other.txt'),'untracked');
  await assert.rejects(run(dir,'guard',...lock),/outside scope/);
  const paused = await run(dir,'--apply',current.revision,'pause');
  await assert.rejects(run(other,'--apply',paused.revision,'reserve',...lock,'review'),/paused/);
  const resumed = await run(other,'--apply',paused.revision,'resume');
  const closed = await run(dir,'--apply',resumed.revision,'close',...lock);
  assert.equal(closed.tasks[0].state,'closed');
  assert.equal(git(dir,'write-tree'),index);
  assert.equal(git(dir,'branch','--show-current'),who+'/example');
  for (const branch of ['main','claude/example','codex/example']) assert.equal(git(repo,'rev-parse',branch),head);
  assert.equal(git(repo,'diff','--name-only',revision,closed.revision),'COORDINATION.json');
});
