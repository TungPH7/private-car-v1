// @vitest-environment node
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
  analyzeFrames,
  JANK_MS,
  MIN_ON_TIME_PERCENT,
  readTrace,
  SCROLL_END_MARK,
  SCROLL_START_MARK,
  STALL_MS,
} from './trace-frames.mjs';

const fixture = (name) => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));

// Builders of the few trace events trace-frames reads, as Chrome writes them, for the cases the fixtures do not cover.
const PID = 1;
const VSYNC_US = 16_667;
const mark = (name, ts) => ({
  cat: 'devtools.timeline',
  name: 'TimeStamp',
  ph: 'I',
  pid: PID,
  tid: 2,
  ts,
  args: { data: { message: name } },
});
function asyncPair(name, local, begin, end, args = {}) {
  return [
    { cat: 'test', name, ph: 'b', pid: PID, tid: 3, ts: begin, id2: { local }, args },
    { cat: 'test', name, ph: 'e', pid: PID, tid: 3, ts: end, id2: { local }, args: {} },
  ];
}
const frame = (local, begin, end, state) =>
  asyncPair('PipelineReporter', local, begin, end, {
    frame_reporter: { state, layer_tree_host_id: 1 },
  });
/** `count` frames presented one vsync apart, those of `missed` (index → state) in the state given there. */
function scrollOf(count, missed = {}) {
  const events = [mark(SCROLL_START_MARK, 0)];
  for (let i = 0; i < count; i += 1) {
    events.push(
      ...frame(
        `0x${i.toString(16)}`,
        1_000 + i * VSYNC_US,
        1_000 + (i + 2) * VSYNC_US,
        missed[i] ?? 'STATE_PRESENTED_ALL',
      ),
    );
  }
  events.push(mark(SCROLL_END_MARK, 1_000 + (count + 3) * VSYNC_US));
  return events;
}
/** Ten frames presented one vsync apart, with the frame of `index` in the given state. */
const scrollWith = (index, state) => scrollOf(10, { [index]: state });
/** `n` frames in `state` at the indexes `from`, `from + step`…, spread over a scroll, none next to another. */
const spread = (n, step, state, from = 5) =>
  Object.fromEntries(Array.from({ length: n }, (_, i) => [from + i * step, state]));

describe('analyzeFrames', () => {
  it('passes a scroll whose frames all came on time', () => {
    const result = analyzeFrames(readTrace(fixture('smooth.trace.json')));

    expect(result.ok).toBe(true);
    expect(result.problems).toEqual([]);
    expect(result.frames).toBe(30);
    expect(result.onTimePercent).toBe(100);
    expect(result.maxGapMs).toBeCloseTo(16.7, 1);
    expect(result.longestFrameMs).toBeCloseTo(8, 1);
  });

  it('fails a scroll with a stall of more than 100 ms between two frames', () => {
    const result = analyzeFrames(readTrace(fixture('stall.trace.json')));

    expect(result.ok).toBe(false);
    expect(result.maxGapMs).toBeGreaterThan(STALL_MS);
    expect(result.late).toBe(1);
    expect(result.problems).toContainEqual(expect.stringContaining('stall'));
  });

  it('fails a trace with no frame event rather than passing it', () => {
    const result = analyzeFrames(readTrace(fixture('no-frames.trace.json')));

    expect(result.ok).toBe(false);
    expect(result.frames).toBe(0);
    expect(result.problems).toEqual([expect.stringContaining('no frame')]);
  });

  it('fails a scroll of 10 frames with a dropped one, 90% on time', () => {
    const result = analyzeFrames(scrollWith(4, 'STATE_DROPPED'));

    expect(result.ok).toBe(false);
    expect(result.dropped).toBe(1);
    expect(result.onTimePercent).toBe(90);
  });

  it('counts a partly presented frame as not on time, and fails 9 of 10 frames on time', () => {
    const result = analyzeFrames(scrollWith(4, 'STATE_PRESENTED_PARTIAL'));

    expect(result.ok).toBe(false);
    expect(result.partial).toBe(1);
    expect(result.onTimePercent).toBe(90);
  });

  it('AC40 passes a scroll with 97% of its frames on time', () => {
    const result = analyzeFrames(scrollOf(100, spread(3, 30, 'STATE_DROPPED')));

    expect(result.frames).toBe(100);
    expect(result.dropped).toBe(3);
    expect(result.onTimePercent).toBe(97);
    expect(result.problems).toEqual([]);
    expect(result.ok).toBe(true);
  });

  it('AC40 fails a scroll with 94% of its frames on time, and names the share', () => {
    const result = analyzeFrames(
      scrollOf(100, {
        ...spread(3, 30, 'STATE_DROPPED'),
        ...spread(3, 30, 'STATE_PRESENTED_PARTIAL', 15),
      }),
    );

    expect(result.frames).toBe(100);
    expect(result.dropped).toBe(3);
    expect(result.partial).toBe(3);
    expect(result.onTimePercent).toBe(94);
    expect(result.ok).toBe(false);
    expect(result.problems).toEqual([
      expect.stringContaining(`94% on time, under ${MIN_ON_TIME_PERCENT}%`),
    ]);
  });

  it('AC40 passes 1 late frame of the 38 of a mobile run (97.4%), and fails 2 (94.7%)', () => {
    const one = analyzeFrames(scrollOf(38, { 20: 'STATE_DROPPED' }));
    const two = analyzeFrames(scrollOf(38, { 10: 'STATE_DROPPED', 25: 'STATE_DROPPED' }));

    expect(one.onTimePercent).toBe(97.4);
    expect(one.ok).toBe(true);
    expect(two.onTimePercent).toBe(94.7);
    expect(two.ok).toBe(false);
  });

  it('AC40 passes a scroll with 95% of its frames on time exactly', () => {
    const result = analyzeFrames(scrollOf(20, { 10: 'STATE_DROPPED' }));

    expect(result.onTimePercent).toBe(MIN_ON_TIME_PERCENT);
    expect(result.ok).toBe(true);
  });

  it('AC40 still fails a stall over 100 ms in a scroll with 97% of its frames on time', () => {
    // From frame 50 on, every event comes 120 ms later: the screen shows nothing new for that long.
    const events = scrollOf(100, spread(3, 30, 'STATE_DROPPED')).map((event) =>
      event.ts >= 1_000 + 50 * VSYNC_US ? { ...event, ts: event.ts + 120_000 } : event,
    );

    const result = analyzeFrames(events);

    expect(result.onTimePercent).toBeGreaterThanOrEqual(MIN_ON_TIME_PERCENT);
    expect(result.maxGapMs).toBeGreaterThan(STALL_MS);
    expect(result.ok).toBe(false);
    expect(result.problems).toContainEqual(expect.stringContaining('stall'));
  });

  it('fails a scroll with an animation frame longer than 50 ms', () => {
    const events = scrollWith(-1, 'STATE_PRESENTED_ALL');
    events.push(...asyncPair('AnimationFrame', '0xa1', 20_000, 20_000 + (JANK_MS + 5) * 1000));

    const result = analyzeFrames(events);

    expect(result.ok).toBe(false);
    expect(result.longestFrameMs).toBeCloseTo(JANK_MS + 5, 1);
    expect(result.problems).toEqual([expect.stringContaining('jank')]);
  });

  it('counts a frame that came a whole vsync late, though under the stall threshold', () => {
    const events = [mark(SCROLL_START_MARK, 0)];
    for (const [i, begin] of [0, VSYNC_US, 3 * VSYNC_US, 4 * VSYNC_US].entries()) {
      events.push(...frame(`0x${i}`, begin, begin + VSYNC_US, 'STATE_PRESENTED_ALL'));
    }
    events.push(mark(SCROLL_END_MARK, 200_000));

    const result = analyzeFrames(events);

    expect(result.late).toBe(1);
    expect(result.onTimePercent).toBe(75);
    expect(result.ok).toBe(false);
  });

  it('leaves out the frames before the start mark and after the end mark', () => {
    const events = [
      ...frame('0x1', 0, 200_000, 'STATE_DROPPED'),
      mark(SCROLL_START_MARK, 300_000),
      ...frame('0x2', 310_000, 310_000 + VSYNC_US, 'STATE_PRESENTED_ALL'),
      ...frame('0x3', 310_000 + VSYNC_US, 310_000 + 2 * VSYNC_US, 'STATE_PRESENTED_ALL'),
      mark(SCROLL_END_MARK, 400_000),
      ...frame('0x4', 900_000, 990_000, 'STATE_DROPPED'),
    ];

    const result = analyzeFrames(events);

    expect(result.frames).toBe(2);
    expect(result.ok).toBe(true);
  });

  it('leaves out the frames Chrome marks as not affecting smoothness, such as an update after the scroll ends', () => {
    const events = scrollWith(-1, 'STATE_PRESENTED_ALL');
    const afterScroll = frame('0xb1', 300_000, 307_000, 'STATE_DROPPED');
    afterScroll[0].args.frame_reporter.affects_smoothness = false;
    events.push(...afterScroll);

    const result = analyzeFrames(events);

    expect(result.frames).toBe(10);
    expect(result.dropped).toBe(0);
    expect(result.ok).toBe(true);
  });

  it('fails a scroll with a single frame, which shows no motion', () => {
    const events = [
      mark(SCROLL_START_MARK, 0),
      ...frame('0x1', 1_000, 20_000, 'STATE_PRESENTED_ALL'),
      mark(SCROLL_END_MARK, 50_000),
    ];

    expect(analyzeFrames(events).ok).toBe(false);
  });
});

describe('readTrace', () => {
  it('reads the events of a trace file of Chrome', () => {
    const events = readTrace(fixture('no-frames.trace.json'));

    expect(events.some((event) => event.name === 'TimeStamp')).toBe(true);
  });
});
