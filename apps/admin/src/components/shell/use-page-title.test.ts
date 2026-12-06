import { type UIMatch } from 'react-router';
import { describe, expect, it } from 'vitest';

import { titleKeyOf } from './use-page-title';

// The title a route gives its page through its handle, for the top bar of the mobile layout (ADM-ERR01.2).

function match(handle: unknown): UIMatch {
  return { id: 'r', pathname: '/', params: {}, data: undefined, loaderData: undefined, handle };
}

describe('titleKeyOf', () => {
  it('takes the title of the deepest route that gives one', () => {
    expect(
      titleKeyOf([
        match({ titleKey: 'errors.accessDenied.title' }),
        match({ titleKey: 'errors.notFound.title' }),
      ]),
    ).toBe('errors.notFound.title');
  });

  it('skips routes that give no title, or a handle of another shape', () => {
    expect(
      titleKeyOf([
        match({ titleKey: 'errors.notFound.title' }),
        match(undefined),
        match({ titleKey: 3 }),
      ]),
    ).toBe('errors.notFound.title');
  });

  it('gives nothing when no route names its page', () => {
    expect(titleKeyOf([match(undefined), match(null)])).toBeUndefined();
  });
});
