import examples from '../../../../e2e/contract/markdown-examples.json';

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

/** The examples that the tests of web, admin and api all read, so the three readers of Markdown stay the same. */
export const markdownExamples = examples as MarkdownExamples;
