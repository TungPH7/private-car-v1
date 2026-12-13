import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

/**
 * Follows the imports of a page from its entry files, and returns every stylesheet it reaches: the CSS that Next puts
 * in the `<style>` tags of that page (inline CSS, ADR-0007). The design system tests use it to hold the CSS of the home
 * page under the budget of NFR4 of PCAR-8, and to show that a stylesheet of other pages never reaches it.
 *
 * It reads `import … from '…'`, `import '…'` and `export … from '…'` of `.ts` and `.tsx` files, relative or through
 * the `~/` alias of `src`, and leaves packages out: the CSS of the web is all in `src`.
 */
export function cssReachedFrom(entries: string[], srcRoot: string): string[] {
  const seen = new Set<string>();
  const stylesheets: string[] = [];
  const queue = [...entries];

  while (queue.length > 0) {
    const file = queue.shift();
    if (file === undefined || seen.has(file)) continue;
    seen.add(file);
    if (file.endsWith('.css')) {
      stylesheets.push(file);
      continue;
    }
    const source = readFileSync(file, 'utf8');
    for (const [, specifier] of source.matchAll(
      /(?:^|\n)\s*(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/g,
    )) {
      const resolved = resolveSpecifier(specifier ?? '', dirname(file), srcRoot);
      if (resolved) queue.push(resolved);
    }
  }
  return stylesheets;
}

function resolveSpecifier(specifier: string, fromDir: string, srcRoot: string): string | undefined {
  let base: string;
  if (specifier.startsWith('~/')) base = resolve(srcRoot, specifier.slice(2));
  else if (specifier.startsWith('.')) base = resolve(fromDir, specifier);
  else return undefined;

  for (const candidate of [base, `${base}.ts`, `${base}.tsx`]) {
    if (existsSync(candidate) && /\.(css|tsx?)$/.test(candidate)) return candidate;
  }
  return undefined;
}
