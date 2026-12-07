// @vitest-environment node
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
  analyzeFrames,
  JANK_MS,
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
/** Ten frames presented one vsync apart, with the frame of `index` in the given state. */
function scrollWith(index, state) {
  const events = [mark(SCROLL_START_MARK, 0)];
  for (let i = 0; i < 10; i += 1) {
    events.push(
      ...frame(
        `0x${i}`,
        1_000 + i * VSYNC_US,
        1_000 + (i + 2) * VSYNC_US,
        i === index ? state : 'STATE_PRESENTED_ALL',
      ),
    );
  }
  events.push(mark(SCROLL_END_MARK, 400_000));
  return events;
}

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

  it('fails a scroll with a dropped frame', () => {
    const result = analyzeFrames(scrollWith(4, 'STATE_DROPPED'));

    expect(result.ok).toBe(false);
    expect(result.dropped).toBe(1);
    expect(result.onTimePercent).toBe(90);
  });

  it('counts a partly presented frame as not on time', () => {
    const result = analyzeFrames(scrollWith(4, 'STATE_PRESENTED_PARTIAL'));

    expect(result.ok).toBe(false);
    expect(result.partial).toBe(1);
    expect(result.onTimePercent).toBe(90);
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
