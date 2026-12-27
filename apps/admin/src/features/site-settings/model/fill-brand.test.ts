import { describe, expect, it } from 'vitest';

import { fillBrand } from './fill-brand';

describe('fillBrand', () => {
  it('AC25 writes the name of the brand in place of every {brand}, its signs left alone', () => {
    expect(fillBrand('Hi {brand}, {brand}!', 'A $& B')).toBe('Hi A $& B, A $& B!');
    expect(fillBrand('Hi {Brand}', 'A')).toBe('Hi {Brand}');
  });
});
