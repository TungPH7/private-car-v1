import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import enMessages from '../../messages/en.json';

import { CLIENT_NAMESPACES, pickClientMessages } from './client-messages';

const SRC = resolve('src');

/** The files a component of the browser may be in: no test, no helper of the tests. */
const sources = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
  .filter((path) => /\.tsx?$/.test(path) && !/\.(test|d)\.tsx?$/.test(path))
  .map((path) => join(SRC, path))
  .filter((path) => !path.startsWith(join(SRC, 'testing')));

/** The file of `src` an import names, or undefined for a package, a stylesheet or a JSON file. */
function fileOf(specifier: string, importer: string): string | undefined {
  const base = specifier.startsWith('~/')
    ? join(SRC, specifier.slice(2))
    : specifier.startsWith('.')
      ? resolve(dirname(importer), specifier)
      : undefined;
  return base === undefined ? undefined : [`${base}.ts`, `${base}.tsx`].find(existsSync);
}

/** Whether an import clause brings a value, not only types: a type is gone from the code of the browser. */
function bringsValue(clause: string): boolean {
  if (clause.startsWith('type ')) return false;
  const names = /^\{([\s\S]*)\}$/.exec(clause.trim())?.[1];
  if (names === undefined) return true;
  return names.split(',').some((name) => name.trim() !== '' && !name.trim().startsWith('type '));
}

/** Every file of `src` that runs in the browser: the ones with 'use client', then all they import. */
function browserFiles(): Map<string, string> {
  const found = new Map<string, string>();
  const queue = sources.filter((path) => /^\s*'use client'/.test(readFileSync(path, 'utf8')));
  for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
    if (found.has(file)) continue;
    const code = readFileSync(file, 'utf8');
    found.set(file, code);
    const imports = [
      ...[...code.matchAll(/^(?:import|export)\s+([^;'"]*?)\s+from\s+'([^']+)'/gm)].filter(
        ([, clause = '']) => bringsValue(clause),
      ),
      ...code.matchAll(/(import)\(\s*'([^']+)'\s*\)/g),
    ];
    for (const [, , specifier = ''] of imports) {
      const next = fileOf(specifier, file);
      if (next !== undefined) queue.push(next);
    }
  }
  return found;
}

describe('CLIENT_NAMESPACES', () => {
  // A namespace missing here shows its raw keys to the visitor; one too many is paid for by every page.
  it('is each namespace that code of the browser reads, and no other', () => {
    const read = new Set<string>();
    for (const code of browserFiles().values()) {
      for (const [, namespace = ''] of code.matchAll(/useTranslations\(\s*'([A-Za-z]+)/g)) {
        read.add(namespace);
      }
    }

    expect([...CLIENT_NAMESPACES].toSorted()).toEqual([...read].toSorted());
  });

  it('has no call of useTranslations in the browser without the name of its namespace', () => {
    const unnamed = [...browserFiles()]
      .filter(([, code]) => /useTranslations\(\s*[^'\s]/.test(code))
      .map(([file]) => file);

    expect(unnamed).toEqual([]);
  });
});

describe('pickClientMessages', () => {
  it('keeps the namespaces of the browser whole', () => {
    const picked = pickClientMessages(enMessages);

    expect(Object.keys(picked).toSorted()).toEqual([...CLIENT_NAMESPACES].toSorted());
    expect(picked.Header).toEqual(enMessages.Header);
    expect(picked.MessageBar).toEqual(enMessages.MessageBar);
  });

  it('leaves out the text that only the server renders', () => {
    expect(pickClientMessages(enMessages)).not.toHaveProperty('DayTrips');
    expect(pickClientMessages(enMessages)).not.toHaveProperty('Footer');
  });
});
