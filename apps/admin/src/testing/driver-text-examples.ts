/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

interface DriverTextExample {
  name: string;
  text: string;
  accepted: boolean;
}

interface DriverTextExamples {
  /** Highlights and introductions: one with a phone number is refused. */
  texts: DriverTextExample[];
  firstNames: DriverTextExample[];
}

/**
 * The examples that the tests of admin and api both read, so the two apps refuse the same text about a driver (NFR8 of
 * PCAR-154). They are read from disk when a test runs, never imported: the image of the admin builds src without e2e/
 * (PCAR-199).
 */
export const driverTextExamples = JSON.parse(
  readFileSync(
    resolve(import.meta.dirname, '../../../../e2e/contract/driver-text-examples.json'),
    'utf8',
  ),
) as DriverTextExamples;
