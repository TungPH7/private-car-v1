import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { type MarkdownBlock } from '~/lib/markdown/parse-markdown';

interface MarkdownExample {
  name: string;
  markdown: string;
  blocks: MarkdownBlock[];
  links: { target: string; accepted: boolean }[];
}

interface MarkdownExamples {
  examples: MarkdownExample[];
  targets: { target: string; accepted: boolean }[];
}

/** The examples that the tests of web, admin and api all read, so the three readers of Markdown stay the same. */
export const markdownExamples = JSON.parse(
  readFileSync(
    resolve(import.meta.dirname, '../../../../e2e/contract/markdown-examples.json'),
    'utf8',
  ),
) as MarkdownExamples;
