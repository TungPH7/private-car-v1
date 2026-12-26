import { describe, expect, it } from 'vitest';

import { fillBrand } from './fill-brand';

describe('fillBrand', () => {
  it('writes the brand in every place of a text', () => {
    expect(fillBrand('{brand}: about {brand}', 'Lantern')).toBe('Lantern: about Lantern');
  });

  it('writes a brand with signs of a replacement pattern as it is', () => {
    expect(fillBrand('{brand} cars', "$& $' $1")).toBe("$& $' $1 cars");
  });

  it('leaves a text with no place for the brand', () => {
    expect(fillBrand('{Brand} cars', 'Lantern')).toBe('{Brand} cars');
  });
});
