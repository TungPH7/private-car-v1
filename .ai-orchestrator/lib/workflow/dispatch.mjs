// The dispatcher /ao-run (C2 spec section 5): plain code, no model. Each round it reads the board, takes the next command
// of each item in its scope (nextCommand), asks decideStep whether that command would run (decide: a dry run of
// ao-step), and starts what admit lets start, the work nearest its end first. It stops at every STOP that waits for
// you, and lists those. Pure, but runDispatcher, whose effects are parameters:
//   readBoard()               { items, pulls, merged }: the items of the space in the order of the board, the open PRs,
//                             and the PRs merged lately
//   readLocks()               the locks of the ao-step commands that run now (lib/workflow/locks.mjs)
//   decide(command, arg)      the decision of ao-step <command> <arg> without --go
//   start({ command, arg })   runs ao-step <command> <arg> --go; resolves its last decision, or null when it crashed
//   spent()                   the USD of the runs it started so far
//   stopAsked()               --stop was asked
//   now(), sleep(ms), log(line)
import { admit } from './locks.mjs';
import { nextCommand, runnableRequest } from './steps.mjs';

// The work nearest its end first (spec 5.2, step 3).
export const PRIORITY = ['qa', 'review', 'fix', 'build', 'request', 'plan', 'spec'];
// The commands that run alone: they need the project folder (parallel-runs spec 5.1).
export const ALONE = ['spec', 'plan', 'request'];
// A command started this many times on one item in one /ao-run is not started again: it does not move the item on.
export const MAX_STARTS = 5;
// A board that cannot be read is read again after pollMs; only this many failures in a row, once nothing runs, end the
// run (/ao-run PCAR-52 of private-car-v1, 2026-12-16 and 2026-12-18: one "fetch failed" ended it while it only waited).
export const BOARD_TRIES = 5;
// Stops after which a command made no run: it waits for another item (full lanes, a run lock) or for a deploy, and is
// started again at the next round, not counted towards MAX_STARTS. Only a stop that waits for a fix goes to failed.
const HOLDS = ['item', 'deploy'];
// A round that takes longer is logged (/ao-run PCAR-52, 2026-12-17: no round from 07:56 to 08:33, and nothing said why).
export const SLOW_ROUND_MS = 5 * 60000;
// How many dry runs of ao-step a round asks at once (/ao-run PCAR-52 of private-car-v1: about 12 s each, so 29 items
// asked one after the other took about 6 minutes a round). Each only reads Jira, GitHub and the project folder.
export const DECIDE_AT_ONCE = 4;

// fn(item) of each item of list, at most `limit` at a time; resolves the results in the order of list.
async function mapAtMost(list, limit, fn) {
  const results = new Array(list.length);
  let next = 0;
  const worker = async () => {
    while (next < list.length) {
      const index = next;
      next += 1;
      results[index] = await fn(list[index]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, list.length) }, worker));
  return results;
}
const PROJECT = '_project';
const SHAPING = ['specifying', 'planning'];

// The items of a scope: { epic } is the Epic and its Stories, Tasks and Bugs; { keys } the items named. Sub-tasks go
// with their Story, whose command runs them. A Bug that relates to the Epic or to one of its items (the Related line of
// templates/bug.md, or a Relates link) is in its scope too once it leaves New: qa or ba opens it while working on the
// Epic, with no parent (private-car-v1, /ao-run PCAR-52 stood idle while PCAR-98 to PCAR-100 were Ready). One still in
// New waits for you to triage it, and does not hold the run.
export function scopeOf(items, scope) {
  // The board lists the items not Done; an Epic In Progress also carries every child, a Story already Done too.
  const children = items.find(({ key }) => key === scope.epic)?.children ?? [];
  const ofEpic = new Set(scope.epic ? [scope.epic, ...items.filter(({ parent }) => parent === scope.epic).map(({ key }) => key), ...children.map(({ key }) => key)] : []);
  const related = (item) => item.workType === 'bug' && item.state !== 'new' && (item.relates ?? []).some((key) => ofEpic.has(key));
  const inside = (item) => (scope.epic ? item.key === scope.epic || item.parent === scope.epic || related(item) : scope.keys.includes(item.key));
  return items.filter((item) => item.workType !== 'sub-task' && inside(item));
}

const name = ({ command, arg }) => `${command} ${arg}`;

// One round: { start, waiting, done }. start: the commands to start now, [{ key, command, arg, role, environment }];
// waiting: what holds the others, [{ key, waits, text, reason? }] in the order of the board; done: no item of the scope
// has work left. live: the locks that run now; failed: the commands that failed in this /ao-run, "command arg" →
// { key, state }, the state of their item when they started: one whose item is in another state now is tried again,
// and forgotten (/ao-run PCAR-52 of private-car-v1: qa PCAR-59 was held for the run after a QA fail); starts: how many
// times each was started. merged: PRs merged lately, [{ key, number }]: an item In Review whose PR is merged waits for its
// deploy, not for a fix (T14 of C2). An open PR of an item counts first.
export async function planRound({ items, pulls = [], merged = [], scope, live = [], cap, decide, failed = new Map(), starts = new Map(), agentsPerRole = {} }) {
  const inScope = scopeOf(items, scope);
  const stateOf = new Map(inScope.map(({ key, state }) => [key, state]));
  for (const [id, { key, state }] of failed) if (stateOf.has(key) && stateOf.get(key) !== state) failed.delete(id);
  const prOf = new Map([...merged.map(({ key, number }) => [key, { number, state: 'merged' }]), ...pulls.map(({ key, number, draft }) => [key, { number, draft, state: 'open' }])]);
  const busy = new Set(live.map(({ key }) => key));
  const waiting = [];
  const candidates = [];
  const tired = (command) => failed.has(name(command)) || (starts.get(name(command)) ?? 0) >= MAX_STARTS;
  const tiredText = (command, key) => `${name(command)} ${failed.has(name(command)) ? 'failed in this run' : `started ${MAX_STARTS} times in this run`}: /ao-status ${key}`;
  inScope.forEach((item, rank) => {
    const step = nextCommand(item, prOf.get(item.key) ?? null);
    // An open request to an adviser goes first, by /ao-request; on an Epic in spec or plan, /ao-spec and /ao-plan take it.
    const asked = !(item.workType === 'epic' && SHAPING.includes(item.state)) && (item.requests ?? []).some(runnableRequest);
    if (asked) candidates.push({ key: item.key, command: 'request', arg: item.key, rank });
    else if (step.command) candidates.push({ key: item.key, command: step.command, arg: step.arg, rank });
    // An Epic In Progress waits for its items, which are in the scope too. An item whose command runs waits for that
    // command, not for you (T14 of C2: "waiting for you … after the QA report" while its QA ran).
    else if (step.waits && !busy.has(item.key) && !(item.workType === 'epic' && item.state === 'in-progress')) waiting.push({ key: item.key, waits: step.waits, text: step.text, rank });
  });
  const open = inScope.filter((item) => !nextCommand(item, prOf.get(item.key) ?? null).done);
  const done = open.every((item) => item.workType === 'epic' && item.state === 'in-progress');
  // Every item of the Epic is Done or Cancelled but its findings Task, which the board leaves out once Done: the PRs of
  // its items that skipped review wait for their review after merge (SPEC-review-per-item.md 6.1). It costs agents, so
  // the dispatcher does not start it: it waits for you to type it.
  const epic = scope.epic ? inScope.find((item) => item.key === scope.epic && item.workType === 'epic' && item.state === 'in-progress') : null;
  if (epic && inScope.every((item) => item === epic || item.findings)) {
    const due = await decide('review', epic.key);
    if (due.go) {
      waiting.push({ key: epic.key, waits: 'you', text: `/ao-review ${epic.key}`, reason: 'every item is done, and the PRs of some skipped review: review them after merge before a release', rank: -1 });
    }
  }

  const runnable = [];
  candidates.sort((a, b) => PRIORITY.indexOf(a.command) - PRIORITY.indexOf(b.command) || a.rank - b.rank);
  // Each candidate is asked of ao-step, DECIDE_AT_ONCE at a time; the answers are then planned in the order above.
  const answers = await mapAtMost(candidates.filter((candidate) => !busy.has(candidate.key)), DECIDE_AT_ONCE, async (candidate) => {
    if (tired(candidate)) return { candidate, tiredOf: candidate };
    let chosen = { command: candidate.command, arg: candidate.arg };
    let decision = await decide(chosen.command, chosen.arg);
    // A STOP that hands the item to another command is asked again as that command: its own checks decide (plan, risks).
    if (!decision.go && decision.waits === 'next' && decision.then) {
      chosen = { command: decision.then.command, arg: decision.then.arg };
      if (tired(chosen)) return { candidate, tiredOf: chosen };
      decision = await decide(chosen.command, chosen.arg);
    }
    return { candidate, chosen, decision };
  });
  for (const { candidate, tiredOf, chosen, decision } of answers) {
    if (tiredOf) {
      waiting.push({ key: candidate.key, waits: 'fix', text: tiredText(tiredOf, candidate.key), rank: candidate.rank });
      continue;
    }
    if (decision.go) {
      const [first = {}] = decision.runs ?? [];
      runnable.push({ key: candidate.key, ...chosen, role: first.role ?? null, environment: first.qa?.environment ?? first.environment ?? null, rank: candidate.rank });
    } else {
      waiting.push({ key: candidate.key, waits: decision.waits ?? 'fix', text: decision.next ?? '', reason: decision.reason, rank: candidate.rank });
    }
  }

  const start = [];
  if (!live.some((lock) => lock.name === PROJECT)) {
    // A command that runs alone starts once nothing runs, and nothing new starts while it waits, so it never waits
    // for ever (spec 5.2, step 5).
    const alone = runnable.find(({ command }) => ALONE.includes(command));
    if (alone) {
      if (live.length === 0) start.push(alone);
    } else {
      const taken = [...live];
      for (const next of runnable) {
        const admitted = admit({ live: taken, command: next.command, key: next.key, role: next.role, environment: next.environment, cap, agentsPerRole });
        if (!admitted.ok) {
          waiting.push({ key: next.key, waits: 'item', text: admitted.reason, rank: next.rank });
          continue;
        }
        start.push(next);
        taken.push({ name: next.key, command: next.command, key: next.key, role: next.role, environment: next.environment, slot: admitted.slot, pid: 0 });
      }
    }
  }
  const strip = ({ rank, ...rest }) => rest;
  waiting.sort((a, b) => a.rank - b.rank);
  return { start: start.map(strip), waiting: waiting.map(strip), done };
}

// The loop (spec 5.2–5.4): a round, then wait until a command ends or pollMs passes. It ends when the scope is done,
// when nothing could start for idleMs, or, once its commands have ended, at the budget, the usage limit or --stop.
// Resolves { reason, waiting, error? }: reason is done, idle, budget, usage, stop, or board when BOARD_TRIES reads of the
// board in a row failed (error: the last one); waiting the lines that wait for you.
// report({ running, spent }), once a round, keeps what /ao-status says of the dispatcher (optional).
export async function runDispatcher({ scope, cap, agentsPerRole = {}, budgetUsd, idleMs, pollMs = 120000, readBoard, readLocks, decide, start, spent, stopAsked, now, sleep, log, report = () => {} }) {
  const running = new Map();
  const failed = new Map();
  const starts = new Map();
  let usage = false;
  let idleSince = null;
  let shown = null;
  let unreadable = 0;
  let yoursLast = [];
  const wait = () => Promise.race([...[...running.values()].map(({ promise }) => promise), sleep(pollMs)]);
  for (;;) {
    const began = now();
    let board;
    try {
      board = await readBoard();
      unreadable = 0;
    } catch (error) {
      unreadable += 1;
      const why = error?.message ?? String(error);
      // A command of its own that still runs is waited for, not left behind.
      if (unreadable >= BOARD_TRIES && running.size === 0) {
        log(`board unreadable: ${why}`);
        log(`the board could not be read ${BOARD_TRIES} times in a row: /ao-run stops`);
        return { reason: 'board', waiting: yoursLast, error: why };
      }
      log(`board unreadable: ${why}, tries again in ${duration(pollMs)}`);
      await wait();
      continue;
    }
    const locks = readLocks();
    // Its own commands count from the moment they start, before they take their locks.
    const own = [...running.values()].filter(({ key }) => !locks.some((lock) => lock.key === key)).map(({ key, command, role, environment }) => ({ name: key, key, command, role, environment, slot: -1, pid: 0 }));
    const round = await planRound({ ...board, scope, live: [...locks, ...own], cap, decide, failed, starts, agentsPerRole });
    const took = now() - began;
    if (took > SLOW_ROUND_MS) log(`a round took ${duration(took)}: reading the board and the dry runs of ao-step`);
    const yours = round.waiting.filter(({ waits }) => waits === 'you').map(({ key, text }) => `${key}: ${text}`);
    yoursLast = yours;
    // A stop that waits for a fix holds its item until someone acts too, such as Docker not running for be-dev.
    const fixes = round.waiting.filter(({ waits }) => waits === 'fix').map(({ key, reason, text }) => `${key}: ${reason ?? text}`);
    const lines = [...yours.map((line) => `waiting for you: ${line}`), ...fixes.map((line) => `needs a fix: ${line}`)];
    if (lines.join('\n') !== shown) {
      for (const line of lines) log(line);
      shown = lines.join('\n');
    }
    const halt = stopAsked() ? 'stop' : usage ? 'usage' : spent() >= budgetUsd ? 'budget' : null;
    if (!halt) {
      for (const next of round.start) {
        const id = name(next);
        const state = board.items.find(({ key }) => key === next.key)?.state ?? null;
        starts.set(id, (starts.get(id) ?? 0) + 1);
        // A command on a PR names its item: "start /ao-fix 58" read as a fix of PCAR-58, while 58 was the PR of PCAR-55.
        log(`start /ao-${next.command} ${next.arg}${String(next.arg) === next.key ? '' : ` (${next.key})`}`);
        const ended = (result) => {
          running.delete(id);
          if (!result) {
            failed.set(id, { key: next.key, state });
            log(`end /ao-${next.command} ${next.arg}: it stopped with no decision`);
            return;
          }
          if (result.waits === 'usage') usage = true;
          if (result.waits === 'fix') failed.set(id, { key: next.key, state });
          // A command that waits for another item or for a deploy made no run, as one held by full lanes: it is not a start
          // that did not move the item on, and is tried again (/ao-run PCAR-52 of private-car-v1: PCAR-58).
          if (HOLDS.includes(result.waits)) starts.set(id, starts.get(id) - 1);
          log(`end /ao-${next.command} ${next.arg}: ${result.go ? 'done' : `STOP ${result.reason}`}`);
        };
        running.set(id, { ...next, promise: Promise.resolve(start(next)).then(ended, () => ended(null)) });
      }
    }
    report({ running: [...running.keys()].map((id) => `/ao-${id}`), spent: spent() });
    if (running.size === 0) {
      if (halt) return { reason: halt, waiting: yours };
      if (round.done) return { reason: 'done', waiting: yours };
      idleSince ??= now();
      if (now() - idleSince >= idleMs) return { reason: 'idle', waiting: yours };
    } else {
      idleSince = null;
    }
    await wait();
  }
}

// 120000 → "2 min", 1500 → "2 s".
function duration(ms) {
  return ms >= 60000 ? `${Math.round(ms / 60000)} min` : `${Math.round(ms / 1000)} s`;
}
