/** What the admin types where the name of the brand goes, in a title, a text or a message, as the web fills it. */
const BRAND_PLACEHOLDER = '{brand}';

/** Writes the name of the brand into a text of the admin, as fill-brand.ts of the web does. */
export function fillBrand(text: string, brand: string): string {
  return text.replaceAll(BRAND_PLACEHOLDER, () => brand);
}
