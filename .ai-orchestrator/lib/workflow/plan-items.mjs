// Whether ba finished stage plan before gate ② (private-car-v1, plan of PCAR-52): its run that creates the items
// stopped on max-turns after 42 of them, with no Blocks link and no comment of their keys on the Epic, and ao-step
// still said the items were done and waited at gate ②. A later run named 12 items unlike their lines of the Task List,
// so a review found no part of the plan for them (planEntry of review-pack.mjs). Pure.

import { norm, planEntry, section, taskListTitle } from './review-pack.mjs';

// The kinds of item a line of the Task List becomes; a Bug of the Epic is no line of it.
const LINE_KINDS = ['story', 'task'];
const ITEM = /^- \[[ xX]\] /;
const KEY = /^- \[[ xX]\] ([A-Z][A-Z0-9]*-\d+)\b/;
const CHECKPOINT = /^#{3,}\s+Checkpoint\b/i;
// A dependency on the lines of an item, as ba's prompt shows it: "Phụ thuộc: Task 1, 2".
const INLINE_DEPENDENCY = /(?<!\p{L})(?:phụ thuộc|depends on)\s*:/iu;
// A note of a phase that says who waits for whom: "Task 5 chờ Task 4, vì cả hai sửa pom.xml".
const DEPENDENCY = /(?<!\p{L})(?:chờ|phụ thuộc|depends on|waits? for|blocked by)(?!\p{L})/iu;

// The items of the Task List of plan.md, and the notes of its phases that name a dependency: { items: [{ line, title,
// key, depends }], notes }, or null when the plan has no Task List. The lines under a heading "Checkpoint" are what
// must work after a phase, not items; the preamble before the first phase is no note.
export function taskListItems(plan) {
  const list = section(plan ?? '', /^##\s+Task List\s*$/i);
  if (!list) return null;
  const items = [];
  const notes = [];
  let phase = false;
  let checkpoint = false;
  let current = null;
  for (const line of list.split('\n').slice(1)) {
    if (/^#{3,}\s/.test(line)) {
      checkpoint = CHECKPOINT.test(line);
      phase = !checkpoint;
      current = null;
    } else if (checkpoint) {
      continue;
    } else if (ITEM.test(line)) {
      current = { line: line.trim(), title: taskListTitle(line), key: line.match(KEY)?.[1] ?? null, depends: INLINE_DEPENDENCY.test(line) };
      items.push(current);
    } else if (current && (line.trim() === '' || /^\s/.test(line))) {
      if (INLINE_DEPENDENCY.test(line)) current.depends = true;
    } else {
      current = null;
      if (phase && DEPENDENCY.test(line)) notes.push(line.trim());
    }
  }
  return { items, notes };
}

// The Stories and Tasks of an Epic, with their Sub-tasks, and the Blocks links among them: what a run that creates the
// items made is the difference of two counts.
export function itemCounts(epic) {
  const children = epic.children ?? [];
  return {
    items: children.reduce((n, child) => n + 1 + (child.subtasks?.length ?? 0), 0),
    links: children.reduce((n, child) => n + (child.blockedBy?.length ?? 0), 0),
  };
}

const quoted = (texts) => texts.map((text) => `"${text}"`).join(', ');

// What ba still has to do for stage plan to be done, as agents/prompts/ba.md says it: [] when nothing. epic: the facts
// of the Epic, its children with their Sub-tasks and "is blocked by" links, and keysCommented, the keys in the
// comments of ba on it (no check of them when the facts did not read them).
export function planItemsProblems(plan, epic) {
  const parsed = taskListItems(plan);
  if (!parsed) return [];
  const problems = [];
  const children = (epic.children ?? []).filter(({ workType }) => LINE_KINDS.includes(workType));
  const byKey = new Map(children.map((child) => [child.key, child]));
  const found = parsed.items.map((entry) => ({ entry, child: (entry.key && byKey.get(entry.key)) || children.find(({ summary }) => entry.title !== null && norm(summary ?? '') === norm(entry.title)) || null }));
  const missing = found.filter(({ child }) => !child).map(({ entry }) => entry.title ?? entry.line);
  if (missing.length > 0) problems.push(`the Task List has ${parsed.items.length} items and the Epic ${children.length} Stories and Tasks: no item for ${quoted(missing)}`);
  // Review and QA read the part of the plan of an item by its name (planEntry).
  const unnamed = children.filter(({ summary }) => !planEntry(plan, summary ?? ''));
  if (unnamed.length > 0) problems.push(`${unnamed.map(({ key, summary }) => `${key} "${summary}"`).join(', ')} ${unnamed.length > 1 ? 'are' : 'is'} named unlike every line of the Task List: name each item as the title of its line, which review reads its part of the plan by`);
  const unlinked = found.filter(({ entry, child }) => entry.depends && child && (child.blockedBy ?? []).length === 0).map(({ child }) => child.key);
  if (unlinked.length > 0) problems.push(`${unlinked.join(', ')} ${unlinked.length > 1 ? 'have' : 'has'} no "is blocked by" link, though ${unlinked.length > 1 ? 'their lines name' : 'its line names'} a dependency`);
  else if (itemCounts({ children }).links === 0 && (parsed.notes.length > 0 || parsed.items.some(({ depends }) => depends))) {
    problems.push(`no item has a Blocks link, though the Task List says who waits for whom: "${parsed.notes[0] ?? parsed.items.find(({ depends }) => depends).line}"`);
  }
  // A Sub-task has no PR: a link to it never counts as merged, and /ao-build waits for ever.
  const subtasks = new Set(children.flatMap(({ subtasks: subs = [] }) => subs.map(({ key }) => key)));
  for (const child of children) {
    const toSubtask = (child.blockedBy ?? []).filter((key) => subtasks.has(key));
    if (toSubtask.length > 0) problems.push(`${child.key} is blocked by the Sub-task ${toSubtask.join(', ')}: a Blocks link joins Stories and Tasks, since a Sub-task has no PR and never counts as merged`);
  }
  if (Array.isArray(epic.keysCommented)) {
    const silent = children.filter(({ key }) => !epic.keysCommented.includes(key)).map(({ key }) => key);
    if (silent.length > 0) problems.push(`the keys of ${silent.join(', ')} are not in a comment of ba on ${epic.key}`);
  }
  return problems;
}
