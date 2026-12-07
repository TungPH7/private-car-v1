// Reads a trace of Chrome recorded while a page scrolls, and judges the smoothness of the scroll against AC40 and NFR2
// of PCAR-8: at least 95% of the frames on time for 16.7 ms, no stall over 100 ms, no jank over 50 ms. A trace with no
// frame event fails: a check that cannot see the frames never passes. 95%, not 100%, as decided on 2026-12-07: the
// runner of CI has no GPU, and with no page changed it missed 1 of 38 mobile frames in half of its runs.
//
// The frames are the PipelineReporter events of the compositor of the page (categories `cc,benchmark,
// disabled-by-default-devtools.timeline.frame`), Chrome's own account of each frame: presented whole, presented in
// part (the compositor drew it but the main thread's update missed it), dropped, or with nothing to draw. A frame with
// nothing to draw does not count. Nor does a frame dropped or presented in part that Chrome marks as not affecting
// smoothness (`affects_smoothness: false`) because nothing moved, such as the update after the scroll ends: Chrome's
// own dropped-frame metrics leave it out too. A frame presented in part counts then as presented.
// - Late or dropped: a frame dropped or presented in part, or presented more than a 60 Hz refresh and a half after the
//   frame before it with no dropped frame between them, so at least one refresh of the screen showed nothing new.
//   A trace passes when at most 5% of its frames are late or dropped, so 1 of 38 passes (97.4%) and 2 of 38 fail.
// - Stall: the longest time between two presented frames.
// - Jank: the longest AnimationFrame of the main thread (devtools.timeline), the frame that the Long Animation Frames
//   API calls long above 50 ms.
// Only the events of the renderer that wrote the start mark count, between that mark and the end mark that
// smoothness.mjs writes with console.timeStamp() around the scroll.
//
// Run alone: node scripts/perf/trace-frames.mjs <trace.json>...
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const FRAME_BUDGET_MS = 1000 / 60;
/** The least share of the frames on time that a scroll needs, in %. */
export const MIN_ON_TIME_PERCENT = 95;
/** A presented frame later than this after the one before it missed at least one 60 Hz refresh. */
export const LATE_GAP_MS = 1.5 * FRAME_BUDGET_MS;
export const STALL_MS = 100;
export const JANK_MS = 50;

/** The labels of the console.timeStamp() calls around the scroll. */
export const SCROLL_START_MARK = 'smoothness:start';
export const SCROLL_END_MARK = 'smoothness:end';

const PRESENTED = new Set(['STATE_PRESENTED_ALL', 'STATE_PRESENTED_PARTIAL']);
const NOTHING_TO_DRAW = 'STATE_NO_UPDATE_DESIRED';
/** The states of a frame that missed its deadline. */
const MISSED = new Set(['STATE_DROPPED', 'STATE_PRESENTED_PARTIAL']);
const US_PER_MS = 1000;

/** The events of a trace file, written either as a JSON array or as `{ traceEvents: [...] }`. */
export function readTrace(path) {
  const data = JSON.parse(readFileSync(path, 'utf8'));
  return Array.isArray(data) ? data : (data.traceEvents ?? []);
}

const markName = (event) => event.args?.data?.message ?? event.args?.data?.name;
const isMark = (event, name) => event.name === 'TimeStamp' && markName(event) === name;
const asyncId = (event) => event.id2?.local ?? event.id2?.global ?? event.id;

/** Pairs the begin and end events of the async event `name` of process `pid`: `{ begin, end, args }`, in µs. */
function asyncSpans(events, name, pid) {
  const open = new Map();
  const spans = [];
  for (const event of events) {
    if (event.name !== name || event.pid !== pid) continue;
    const id = asyncId(event);
    if (event.ph === 'b') {
      open.set(id, event);
    } else if (event.ph === 'e' && open.has(id)) {
      const begin = open.get(id);
      open.delete(id);
      spans.push({ begin: begin.ts, end: event.ts, args: begin.args ?? {} });
    }
  }
  return spans.sort((a, b) => a.begin - b.begin);
}

/** The renderer of the page: the one that wrote the start mark, or the one with the most frames. */
function pageProcess(events) {
  const start = events.find((event) => isMark(event, SCROLL_START_MARK));
  if (start) return start.pid;
  const counts = new Map();
  for (const event of events) {
    if (event.name === 'PipelineReporter') counts.set(event.pid, (counts.get(event.pid) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}

/** The main layer tree of the page: the one with the most frames that had something to draw. */
function mainLayerTree(frames) {
  const counts = new Map();
  for (const frame of frames) {
    const tree = frame.args.frame_reporter?.layer_tree_host_id;
    counts.set(tree, (counts.get(tree) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}

const round = (value) => Math.round(value * 10) / 10;

/**
 * The smoothness of the scroll in `events`: counts of frames, the share on time (`onTimePercent`, rounded to 0.1), the longest gap between two presented
 * frames and the longest animation frame, in ms, and `problems`, empty when the scroll meets AC40.
 */
export function analyzeFrames(events) {
  const pid = pageProcess(events);
  const startMark = events.find((event) => isMark(event, SCROLL_START_MARK) && event.pid === pid);
  const endMark = events.find((event) => isMark(event, SCROLL_END_MARK) && event.pid === pid);
  const from = startMark?.ts ?? -Infinity;
  const to = endMark?.ts ?? Infinity;
  const inWindow = (span) => span.begin >= from && span.begin <= to;

  const stateOf = (span) => span.args.frame_reporter?.state;
  const missed = (span) =>
    MISSED.has(stateOf(span)) && span.args.frame_reporter?.affects_smoothness !== false;
  const drawn = asyncSpans(events, 'PipelineReporter', pid)
    .filter(inWindow)
    .filter((span) => stateOf(span) !== NOTHING_TO_DRAW)
    .filter((span) => stateOf(span) !== 'STATE_DROPPED' || missed(span));
  const tree = mainLayerTree(drawn);
  const frames = drawn.filter((span) => span.args.frame_reporter?.layer_tree_host_id === tree);

  const presentations = frames
    .filter((span) => PRESENTED.has(stateOf(span)))
    .map((span) => span.end)
    .sort((a, b) => a - b);
  const gaps = presentations.slice(1).map((end, i) => (end - presentations[i]) / US_PER_MS);
  const drops = frames.filter((span) => stateOf(span) === 'STATE_DROPPED').map((span) => span.end);
  // A gap that holds a dropped frame is that frame, counted once, as dropped.
  const late = gaps.filter(
    (gap, i) =>
      gap > LATE_GAP_MS &&
      !drops.some((end) => end > presentations[i] && end < presentations[i + 1]),
  ).length;
  const dropped = drops.length;
  const partial = frames.filter(
    (span) => stateOf(span) === 'STATE_PRESENTED_PARTIAL' && missed(span),
  ).length;
  const notOnTime = Math.min(frames.length, late + dropped + partial);
  const onTime = frames.length - notOnTime;
  // In whole numbers, so that 19 of 20 frames is 95% exactly.
  const enoughOnTime = onTime * 100 >= MIN_ON_TIME_PERCENT * frames.length;
  const onTimePercent = frames.length === 0 ? 0 : round((onTime / frames.length) * 100);
  const maxGapMs = gaps.length > 0 ? Math.max(...gaps) : 0;
  const longestFrameMs = Math.max(
    0,
    ...asyncSpans(events, 'AnimationFrame', pid)
      .filter(inWindow)
      .map((span) => (span.end - span.begin) / US_PER_MS),
  );

  const problems = [];
  if (frames.length === 0) {
    problems.push('no frame event in the trace: the check cannot judge the scroll');
  } else if (presentations.length < 2) {
    problems.push(`${presentations.length} presented frame: the scroll showed no motion`);
  } else {
    if (!enoughOnTime) {
      problems.push(
        `${notOnTime} of ${frames.length} frames not on time (late ${late}, dropped ${dropped}, partial ${partial}): ` +
          `${onTimePercent}% on time, under ${MIN_ON_TIME_PERCENT}%`,
      );
    }
    if (maxGapMs > STALL_MS) problems.push(`stall of ${round(maxGapMs)} ms, over ${STALL_MS} ms`);
    if (longestFrameMs > JANK_MS) {
      problems.push(`jank: an animation frame of ${round(longestFrameMs)} ms, over ${JANK_MS} ms`);
    }
  }

  return {
    ok: problems.length === 0,
    problems,
    frames: frames.length,
    late,
    dropped,
    partial,
    onTimePercent,
    maxGapMs: round(maxGapMs),
    longestFrameMs: round(longestFrameMs),
  };
}

/** One line of the result, for the log of the run. */
export function describeResult(label, result) {
  const figures = `${result.frames} frames, ${result.onTimePercent}% on time, longest gap ${result.maxGapMs} ms, longest frame ${result.longestFrameMs} ms`;
  return `${result.ok ? 'PASS' : 'FAIL'} ${label}: ${figures}${result.ok ? '' : ` — ${result.problems.join('; ')}`}`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const paths = process.argv.slice(2);
  if (paths.length === 0) {
    console.error('Usage: node scripts/perf/trace-frames.mjs <trace.json>...');
    process.exit(2);
  }
  let ok = true;
  for (const path of paths) {
    const result = analyzeFrames(readTrace(path));
    ok &&= result.ok;
    console.log(describeResult(path, result));
  }
  process.exit(ok ? 0 : 1);
}
