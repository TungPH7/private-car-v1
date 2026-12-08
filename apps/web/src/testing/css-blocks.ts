/**
 * A small reader of stylesheets for the tests that guard the design system and the CSS modules: jsdom computes no
 * styles, so those tests read the CSS files as text.
 */

/** One innermost block of a stylesheet: the preludes that enclose it (`@layer`, `@media`, selectors…) and its declarations. */
export type CssBlock = { path: string[]; declarations: Map<string, string> };

/** Splits a stylesheet into its innermost blocks, each with the preludes that enclose it (`@layer`, `@media`…). */
export function parseCssBlocks(css: string): CssBlock[] {
  const source = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const blocks: CssBlock[] = [];
  const stack: string[] = [];
  let buffer = '';
  for (const char of source) {
    if (char === '{') {
      stack.push(buffer.trim().replace(/\s+/g, ' '));
      buffer = '';
    } else if (char === '}') {
      const declarations = new Map<string, string>();
      for (const declaration of buffer.split(';')) {
        const colon = declaration.indexOf(':');
        if (colon > 0) {
          declarations.set(declaration.slice(0, colon).trim(), declaration.slice(colon + 1).trim());
        }
      }
      if (declarations.size > 0) blocks.push({ path: [...stack], declarations });
      stack.pop();
      buffer = '';
    } else if (char === ';' && buffer.trim().startsWith('@') && !buffer.includes(':')) {
      // A statement at-rule such as `@layer reset, tokens;`.
      buffer = '';
    } else {
      buffer += char;
    }
  }
  return blocks;
}
