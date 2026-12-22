// @vitest-environment node
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
  layoutClientMessages,
  messageBarClientMessages,
  tripBookingClientMessages,
} from '~/i18n/client-messages';

import messages from '../../messages/en.json';

// The strings the HTML of a page gives the browser (Epic PCAR-104, Story PCAR-117): only those of its client components,
// as every string there makes the first bytes of the page heavier (AC10). A client component that reads another string
// would show a raw key (AC13), so the first test follows the imports of every client file.

const SRC = fileURLToPath(new URL('..', import.meta.url));
/** The forms that have a provider of their own, with their strings: message-bar.tsx and trip-booking.tsx. */
const MESSAGE_BAR_FORM = join(SRC, 'features/message-bar/components/message-bar-form.tsx');
const TRIP_BOOKING_FORM = join(SRC, 'features/trip-booking/components/trip-booking-form.tsx');

const sourceFiles = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
  .filter((path) => /\.tsx?$/.test(path) && !/\.(test|d)\.tsx?$/.test(path))
  .map((path) => join(SRC, path));

/** The files of src a file runs: its imports, but not those of types alone. */
function importsOf(file: string): string[] {
  const source = readFileSync(file, 'utf8');
  return [...source.matchAll(/^(?:import|export) (?!type )[^;]*?from '((?:~|\.)[^']+)'/gms)]
    .map(([, path = '']) =>
      path.startsWith('~/') ? join(SRC, path.slice(2)) : join(dirname(file), path),
    )
    .flatMap((path) => [`${path}.ts`, `${path}.tsx`].filter((candidate) => existsSync(candidate)));
}

/** A file and every file of src it runs. */
function reachableFrom(entry: string): Set<string> {
  const seen = new Set([entry]);
  for (const file of seen) for (const imported of importsOf(file)) seen.add(imported);
  return seen;
}

/** The namespaces the files translate from, such as `MessageBar.message`. */
function namespacesOf(files: Iterable<string>): string[] {
  const names = [...files].flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(/useTranslations\('([^']+)'\)/g)].map(
      ([, name = '']) => name,
    ),
  );
  return [...new Set(names)].sort();
}

const topOf = (namespace: string) => namespace.split('.')[0] ?? '';

describe('layoutClientMessages', () => {
  it('has the strings of every client component under the layout, and no other', () => {
    const inForms = new Set(
      [MESSAGE_BAR_FORM, TRIP_BOOKING_FORM].flatMap((form) => [...reachableFrom(form)]),
    );
    const clientFiles = sourceFiles.filter(
      (file) => /^'use client';/.test(readFileSync(file, 'utf8')) && !inForms.has(file),
    );
    const read = namespacesOf(new Set(clientFiles.flatMap((file) => [...reachableFrom(file)])));

    expect(Object.keys(layoutClientMessages(messages)).sort()).toEqual([
      ...new Set(read.map(topOf)),
    ]);
  });

  it('keeps the strings as they are', () => {
    expect(layoutClientMessages(messages).Header).toBe(messages.Header);
  });
});

describe('messageBarClientMessages', () => {
  it('has the strings the message bar reads', () => {
    expect([...new Set(namespacesOf(reachableFrom(MESSAGE_BAR_FORM)).map(topOf))]).toEqual([
      'MessageBar',
    ]);
    expect(messageBarClientMessages(messages)).toEqual({ MessageBar: messages.MessageBar });
  });
});

describe('tripBookingClientMessages', () => {
  it('has the strings the form reads, and only the names of the cars of Routes', () => {
    expect([...new Set(namespacesOf(reachableFrom(TRIP_BOOKING_FORM)).map(topOf))]).toEqual([
      'Routes',
      'TripBooking',
    ]);
    expect(tripBookingClientMessages(messages)).toEqual({
      Routes: { vehicle: messages.Routes.vehicle },
      TripBooking: messages.TripBooking,
    });
  });
});
