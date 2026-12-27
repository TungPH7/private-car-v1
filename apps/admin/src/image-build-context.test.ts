/// <reference types="node" />
import { posix } from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

// The image of the admin is built from the root of the repo without what .dockerignore drops: every e2e/ folder, docs/
// and *.md. Its first step, `tsc -b`, reads all of src, the tests and src/testing too, so an import of a file that the
// image does not have breaks the deploy while CI, which has the whole repo, stays green (PCAR-199). A test that needs
// such a file reads it from disk when it runs, as src/testing/markdown-examples.ts does.

const sources = import.meta.glob<string>('./**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** The path of an import from apps/admin, or null for an import of a package. */
function resolveImport(file: string, specifier: string): string | null {
  if (specifier.startsWith('@/')) return posix.join('src', specifier.slice('@/'.length));
  if (specifier.startsWith('.')) return posix.join('src', posix.dirname(file), specifier);
  return null;
}

/** The imports of a file under src that the build of the image cannot resolve. `file` is relative to src. */
function importsMissingFromImage(file: string, source: string): string[] {
  const isTest = /\.test\.tsx?$/.test(file);
  return ts
    .preProcessFile(source, true, true)
    .importedFiles.map(({ fileName }) => fileName)
    .filter((specifier) => {
      const path = resolveImport(file, specifier);
      if (path === null) return false;
      // tsc takes the type of every `?raw` import from vite/client, without the file; Vite bundles no test.
      if (isTest && path.endsWith('.md?raw')) return false;
      return path.startsWith('../') || path.startsWith('e2e/');
    });
}

describe('the build context of the admin image', () => {
  it('finds each kind of import that leaves the image', () => {
    const source = [
      "import examples from '../../../../e2e/contract/examples.json';",
      "import type { Fixture } from '../../e2e/fixtures';",
      "import '@/../../web/src/styles/tokens.css';",
      "export { doc } from '../../../../docs/page.md?raw';",
      "const load = () => import('../../../../e2e/contract/lazy.json');",
    ].join('\n');

    expect(importsMissingFromImage('./testing/sample.ts', source)).toEqual([
      '../../../../e2e/contract/examples.json',
      '../../e2e/fixtures',
      '@/../../web/src/styles/tokens.css',
      '../../../../docs/page.md?raw',
      '../../../../e2e/contract/lazy.json',
    ]);
  });

  it('allows packages, files of src, and the text of a .md file in a test', () => {
    const source = [
      "import { expect } from 'vitest';",
      "import tokensCss from '@/styles/tokens.css?raw';",
      "import { renderApp } from '../testing/render';",
      "import adminDoc from '../../../../docs/design-system/admin.md?raw';",
    ].join('\n');

    expect(importsMissingFromImage('./styles/sample.test.ts', source)).toEqual([]);
  });

  it('has every file that src imports', () => {
    expect(Object.keys(sources)).toContain('./testing/markdown-examples.ts');

    const missing = Object.entries(sources).flatMap(([file, source]) =>
      importsMissingFromImage(file, source).map((specifier) => `${file}: ${specifier}`),
    );
    expect(missing).toEqual([]);
  });
});
