/** What the admin types where the name of the brand goes, in a title, a text or a ready message. */
const BRAND_PLACEHOLDER = '{brand}';

/**
 * Writes the name of the brand into a text of the admin. Markdown is filled after it is read, one text at a time, so a
 * sign in the name makes no format and no link.
 */
export function fillBrand(text: string, brand: string): string {
  return text.replaceAll(BRAND_PLACEHOLDER, () => brand);
}
