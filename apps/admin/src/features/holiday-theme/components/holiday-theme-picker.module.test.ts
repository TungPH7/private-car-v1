/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const readText = (relativePath: string) =>
  readFileSync(fileURLToPath(new URL(relativePath, import.meta.url)), 'utf8');

// Vite turns a ?raw import of a .module.css into its class map, so the module is read from disk.
const pickerCss = readText('./holiday-theme-picker.module.css');
const tokensCss = readText('../../../styles/tokens.css');

// jsdom does not paint, so this reads the CSS module of the picker as text: it takes its colours from the tokens of the
// design system (docs/design-system/admin.md), never a colour of the prototype.

function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

const declared = new Set(
  [...stripComments(tokensCss).matchAll(/(--[a-z0-9-]+)\s*:/g)].map((match) => match[1]),
);

describe('holiday-theme-picker.module.css', () => {
  it('holds no colour code', () => {
    expect(stripComments(pickerCss)).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });

  it('reads only tokens that tokens.css declares', () => {
    const used = [...stripComments(pickerCss).matchAll(/var\(\s*(--[a-z0-9-]+)/g)].map(
      (match) => match[1],
    );
    expect(used.length).toBeGreaterThan(0);
    expect(used.filter((name) => !declared.has(name))).toEqual([]);
  });

  it('paints each preview from the tokens of the theme cards', () => {
    for (const token of [
      '--theme-preview-sky',
      '--theme-preview-default',
      '--theme-preview-christmas',
      '--theme-preview-snow',
    ]) {
      expect(pickerCss, token).toContain(`var(${token})`);
    }
  });

  it('shows the save status line in the place of the note only below 761px', () => {
    const mobile = /@media \(max-width: 760px\) \{([\s\S]*)\}\s*$/.exec(stripComments(pickerCss));
    expect(mobile?.[1]).toMatch(/\.status\s*\{\s*display:\s*flex;/);
    expect(mobile?.[1]).toMatch(/\.saved \.note\s*\{\s*display:\s*none;/);
  });
});
