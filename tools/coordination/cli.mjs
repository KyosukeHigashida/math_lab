// Usage: node tools/coordination/cli.mjs [--apply LEDGER_SHA] command ...
// Never checks out a branch, edits a worktree, starts an AI, merges or deploys.
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkBranch, guard, propose, read, report } from './ledger.mjs';

const ref = 'refs/heads/ops/coordination-ledger-v1';
const file = 'COORDINATION.json';
const git = (args, input, env) => execFileSync('git', args, {
  encoding:'utf8', input, env:{...process.env, GIT_TERMINAL_PROMPT:'0', ...env},
  timeout:30_000, maxBuffer:4*1024*1024, stdio:['pipe','pipe','pipe']
}).replace(/\n$/, '');
const print = value => console.log(JSON.stringify(value, null, 2));

function remoteHead(name) {
  const [hash, found] = git(['ls-remote','--refs','origin',name]).split('\t');
  if (found !== name || !/^[a-f0-9]{40}$/.test(hash)) throw new Error('missing or ambiguous ref: ' + name);
  return hash;
}

function snapshot() {
  const revision = remoteHead(ref);
  git(['fetch','--no-tags','--no-write-fetch-head','--no-recurse-submodules','origin',revision]);
  const ledger = JSON.parse(git(['show',revision + ':' + file]));
  return {revision, ledger};
}

function commit(parent, ledger) {
  const dir = mkdtempSync(join(tmpdir(),'quivarium-ledger-'));
  try {
    const env = {GIT_INDEX_FILE:join(dir,'index')};
    git(['read-tree',parent], undefined, env);
    const blob = git(['hash-object','-w','--stdin'], JSON.stringify(ledger, null, 2) + '\n');
    git(['update-index','--add','--cacheinfo','100644',blob,file], undefined, env);
    const tree = git(['write-tree'], undefined, env);
    // Independent contenders must have distinct commits, even for identical events.
    return git(['commit-tree',tree,'-p',parent,'-m','coordination: ' + ledger.events.at(-1).args[0] + ' ' + randomUUID()]);
  } finally {
    rmSync(dir, {recursive:true, force:true});
  }
}

function main(argv) {
  const writing = argv[0] === '--apply';
  const args = writing ? argv.slice(2) : argv;
  const [op, id] = args;
  if (!op || op === '--help') {
    console.log('node tools/coordination/cli.mjs [--apply LEDGER_SHA] status|claim|guard|renew|sync|reserve|result|release|close|pause|resume ...\nSee tools/coordination/README.md');
    return;
  }
  const {revision, ledger} = snapshot();
  if (writing && argv[1] !== revision) throw new Error('stale ledger; inspect status');
  if (op === 'status' && args.length === 1 && !writing) {
    print({revision, ...report(ledger, Date.now())});
    return;
  }

  const job = read(ledger, Date.now()).jobs.get(id);
  if (op === 'guard' && !writing) {
    const current = git(['branch','--show-current']);
    checkBranch(current);
    const remote = remoteHead('refs/heads/' + current);
    git(['merge-base','--is-ancestor',remote,'HEAD']);
    const changes = [
      git(['diff','--name-only','--no-renames','-z',remote,'HEAD','--']),
      git(['diff','--name-only','--no-renames','-z',remote,'--']),
      git(['diff','--cached','--name-only','--no-renames','-z',remote,'--']),
      git(['ls-files','--others','--exclude-standard','--full-name','-z'])
    ].flatMap(list => list.split('\0').filter(Boolean));
    if (remoteHead(ref) !== revision || remoteHead('refs/heads/' + current) !== remote) throw new Error('ledger or work branch moved');
    guard(ledger, args, Date.now(), current, remote, changes);
    print({checked:true, revision, branch:current, head:remote, files:new Set(changes).size});
    return;
  }
  let branch, head;
  if (['claim','renew','sync','reserve','close'].includes(op)) {
    branch = op === 'claim' ? args[3] : job?.branch;
    checkBranch(branch);
    head = remoteHead('refs/heads/' + branch);
  }
  const now = Date.now();
  const next = propose(ledger, args, head, now);
  if (!writing) {
    print({previewOnly:true, revision, ...report(next, now)});
    return;
  }
  // A normal fast-forward push serializes writers. Never retry an uncertain write.
  if (git(['remote','get-url','--push','--all','origin']) !== git(['remote','get-url','origin'])) {
    throw new Error('origin must have a single matching push URL');
  }
  const hash = commit(revision, next);
  if (branch && remoteHead('refs/heads/' + branch) !== head) throw new Error('work branch moved');
  if (remoteHead(ref) !== revision) throw new Error('ledger moved');
  git(['-c','remote.origin.mirror=false','push','--no-follow-tags','--recurse-submodules=no','origin',hash + ':' + ref]);
  if (remoteHead(ref) !== hash || (branch && remoteHead('refs/heads/' + branch) !== head)) {
    throw new Error('revision moved during confirmation');
  }
  const confirmed = report(next, Date.now());
  if (['claim','renew','sync','reserve'].includes(op)) {
    const target = confirmed.tasks.find(task => task.id === id);
    if (target.state !== 'held' || (op === 'reserve' && target.timedOut)) throw new Error('expired during confirmation');
  }
  print({applied:true, revision:hash, ...confirmed});
}

try {
  main(process.argv.slice(2));
} catch (error) {
  const message = error.status === undefined ? error.message : 'Git operation failed';
  console.error(message + '. STOP: check status and remote history before continuing. No automatic retry.');
  process.exitCode = 1;
}
