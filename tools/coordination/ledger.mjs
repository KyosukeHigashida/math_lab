// Coordination is voluntary. No writes to works, worker branches or workflows.
export const limits = Object.freeze({review: 1, fix: 2, recheck: 2});
const leaseMs = 60 * 60_000;
const windowMs = 45 * 60_000;
export const empty = () => ({version: 1, events: []});
const id = /^[a-z0-9][a-z0-9_-]{0,79}$/;
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const sha = /^[0-9a-f]{40}$/;
function requireThat(ok, reason) {
  if (!ok) throw new Error(reason);
}
function validPath(path) {
  return path.length <= 240 && path.split('/').every(p => /^[A-Za-z0-9_.-]+$/.test(p) && p !== '.' && p !== '..');
}
export function checkBranch(branch) {
  requireThat(typeof branch === 'string' && branch.includes('/') && validPath(branch) &&
    !branch.startsWith('ops/') && !branch.startsWith('bootstrap/') && !branch.includes('..') &&
    !branch.endsWith('.') && !branch.split('/').some(p => p.startsWith('.') || p.endsWith('.lock')), 'invalid work branch');
}
function overlaps(a, b) {
  return a === b || a.startsWith(b + '/') || b.startsWith(a + '/');
}
function live(job, now) {
  return job.state === 'held' && now < job.until;
}
function remaining(job) {
  return Object.fromEntries(Object.entries(limits).map(([kind, cap]) =>
    [kind, cap - job.runs.filter(run => run.kind === kind).length]));
}
function owned(job, owner, version, at) {
  requireThat(job && live(job, at), 'no active lease');
  requireThat(job.owner === owner && version === String(job.generation), 'wrong owner or stale generation');
}
export function guard(ledger, args, now, branch, head, files) {
  const {jobs, paused} = read(ledger, now);
  requireThat(!paused && args.length === 4, 'paused or invalid guard');
  const job = jobs.get(args[1]);
  owned(job, args[2], args[3], now);
  requireThat(branch === job.branch && head === job.head, 'wrong branch or revision');
  for (const file of files) {
    requireThat(job.paths.some(p => file === p || file.startsWith(p + '/')), 'change outside scope');
  }
}
function apply(state, event) {
  const {at, args, head} = event;
  requireThat(Number.isSafeInteger(at) && at >= state.last && at <= 8e15, 'clock moved backwards or invalid time');
  state.last = at;
  requireThat(Array.isArray(args) && args.every(a => typeof a === 'string' && !/[\r\n]/.test(a)), 'invalid arguments');
  const [op, key, owner, version, arg, ...extra] = args;
  if (op === 'pause' || op === 'resume') {
    requireThat(args.length === 1 && state.paused !== (op === 'pause'), 'invalid mode change');
    state.paused = op === 'pause';
    return;
  }
  requireThat(!state.paused || op === 'release' || op === 'result', 'ledger paused');
  requireThat(typeof key === 'string' && id.test(key) && typeof owner === 'string' && id.test(owner), 'invalid task or owner');
  const job = state.jobs.get(key);
  if (['claim','renew','sync','reserve','close'].includes(op)) {
    requireThat(typeof head === 'string' && sha.test(head) && !/^0+$/.test(head), 'invalid branch head');
  }
  if (op === 'claim') {
    const branch = version;
    checkBranch(branch);
    requireThat(extra.shift() === head, 'work revision mismatch');
    requireThat(typeof arg === 'string' && slug.test(arg) && extra.every(validPath), 'invalid work or path');
    const paths = [...new Set(['works/' + arg, 'production/ideas/' + arg, ...extra])].sort();
    if (job) {
      requireThat(job.state !== 'closed' && !live(job, at), 'task closed or held');
      requireThat(job.slug === arg && JSON.stringify(paths) === JSON.stringify(job.paths), 'scope changed');
    }
    for (const other of state.jobs.values()) {
      if (!live(other, at)) continue;
      requireThat(other.branch !== branch && !other.paths.some(a => paths.some(b => overlaps(a,b))),
        'conflict with ' + other.id + ' (' + other.owner + ')');
    }
    const task = job ?? {id:key, slug:arg, paths, base:head, generation:0, runs:[]};
    Object.assign(task, {branch, head, owner, state:'held', generation:task.generation + 1, until:at + leaseMs});
    state.jobs.set(key, task);
    return;
  }
  owned(job, owner, version, at);
  const pending = job.runs.find(r => !r.result);
  if (op === 'result') {
    // A late result belongs to the original version. It cannot approve a newer revision.
    requireThat(args.length === 6 && pending && arg === String(job.runs.length), 'unknown reservation');
    requireThat(['ok','issues','blocked','unknown'].includes(extra[0]), 'invalid result');
    pending.result = extra[0];
    pending.finishedAt = at;
    return;
  }
  if (op === 'release' && args.length === 4) {
    job.state = 'released'; // keep counters and any uncertain reservation on handoff
    return;
  }
  if (op === 'sync' && args.length === 5) {
    requireThat(arg === head, 'work revision mismatch');
    requireThat(!pending && job.head !== head, 'pending reservation or unchanged head');
    job.head = head;
    return;
  }
  requireThat(job.head === head, 'revision changed; inspect before sync');
  if (op === 'renew' && args.length === 4) {
    job.until = at + leaseMs;
    return;
  }
  requireThat(!pending, 'reservation pending; reconcile first');
  if (op === 'close' && args.length === 4) {
    job.state = 'closed'; // administrative closure, never author approval
    return;
  }
  requireThat(op === 'reserve' && args.length === 5 && Object.hasOwn(limits, arg), 'unknown command or run type');
  const runs = job.runs;
  // Changing the label from initial review to recheck must not buy a second pass.
  const isFix = arg === 'fix';
  requireThat(!runs.some(r => r.head === head && (r.kind === 'fix') === isFix), 'duplicate run');
  requireThat(remaining(job)[arg] > 0, 'run limit reached');
  requireThat(!runs.length || at < runs[0].at + windowMs, 'time limit reached');
  runs.push({kind:arg, head, at});
}

// Replay and validate the whole history. A corrupt or newer ledger is never reset.
export function read(ledger, now) {
  requireThat(ledger?.version === 1 && Array.isArray(ledger.events), 'unknown ledger');
  const state = {last:0, paused:false, jobs:new Map()};
  for (const event of ledger.events) apply(state, event);
  requireThat(Number.isSafeInteger(now) && now >= state.last, 'clock moved backwards');
  return state;
}
export function propose(ledger, args, head, now) {
  const state = read(ledger, now);
  const event = head === undefined ? {at:now, args} : {at:now, args, head};
  apply(state, event);
  return {version:1, events:[...ledger.events, event]};
}
export function report(ledger, now) {
  const {paused, jobs} = read(ledger, now);
  return {paused, tasks:Array.from(jobs.values(), job => {
    const deadline = job.runs.length ? job.runs[0].at + windowMs : null;
    return {...job, state:job.state === 'held' && !live(job,now) ? 'expired' : job.state,
      until:new Date(job.until).toISOString(), remaining:remaining(job),
      deadline:deadline && new Date(deadline).toISOString(), timedOut:deadline !== null && now >= deadline};
  })};
}
