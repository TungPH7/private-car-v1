/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** The target of a link, and whether a link may go there. */
interface TargetExample {
  target: string;
  accepted: boolean;
}

interface MarkdownExample {
  name: string;
  markdown: string;
  /** The blocks a reader gives; their type is that of the reader, in the feature. */
  blocks: unknown[];
  links: TargetExample[];
}

interface MarkdownExamples {
  examples: MarkdownExample[];
  targets: TargetExample[];
}

/**
 * The examples that the tests of web, admin and api all read, so the three readers of Markdown stay the same. They are
 * read from disk when a test runs, never imported: the image of the admin builds src without e2e/ (PCAR-199).
 */
export const markdownExamples = JSON.parse(
  readFileSync(
    resolve(import.meta.dirname, '../../../../e2e/contract/markdown-examples.json'),
    'utf8',
  ),
) as MarkdownExamples;
