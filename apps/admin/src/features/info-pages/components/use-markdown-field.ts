import { type KeyboardEvent, useRef, useState } from 'react';

import { flushSync } from 'react-dom';

import { isMoveKey, KEY_MOVES, targetIndex } from '@/components/form/use-language-tabs';

import { formatMarkdown, MARKDOWN_FORMATS, type MarkdownFormat } from '../model/markdown-format';

// The logic of the field of the short Markdown (ADM-INFO02.5): what a button of the toolbar does to the text and its
// selection, and the keyboard of the toolbar. markdown-field.tsx only lays it out.

export const MARKDOWN_MODE = { write: 'write', preview: 'preview' } as const;
export type MarkdownMode = (typeof MARKDOWN_MODE)[keyof typeof MARKDOWN_MODE];

interface UseMarkdownFieldOptions {
  /** The text of a link made with none selected. */
  linkText: string;
  /** The toolbar does nothing, as over the preview. */
  disabled: boolean;
  onChange: (value: string) => void;
}

export function useMarkdownField({ linkText, disabled, onChange }: UseMarkdownFieldOptions) {
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  // The toolbar is one stop of Tab: the button last focused in it.
  const [current, setCurrent] = useState(0);

  function apply(format: MarkdownFormat) {
    const area = areaRef.current;
    if (disabled || area === null) return;
    // The text of the textarea, not the value it was given: the browser counts a line break as one character.
    const { value: text, selectionStart: start, selectionEnd: end } = area;
    const next = formatMarkdown(format, { text, start, end }, linkText);
    // The new text has to be in the textarea before its selection can be set.
    flushSync(() => onChange(next.text));
    area.focus();
    area.setSelectionRange(next.start, next.end);
  }

  /** The Toolbar pattern of ARIA: the arrows, Home and End move the focus from button to button. */
  function onToolbarKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (!isMoveKey(event.key)) return;
    event.preventDefault();
    const target = targetIndex(KEY_MOVES[event.key], current, MARKDOWN_FORMATS.length);
    setCurrent(target);
    buttons.current[target]?.focus();
  }

  return {
    areaRef,
    apply,
    onToolbarKeyDown,
    /** The ref callback of the button at `index`, so a key can move the focus to it. */
    buttonRef: (index: number) => (element: HTMLButtonElement | null) => {
      buttons.current[index] = element;
    },
    current,
    setCurrent,
  };
}
