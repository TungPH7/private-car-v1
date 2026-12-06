/** Between the title of a page and the brand. */
const TITLE_SEPARATOR = ' · ';

/**
 * The title of a page of the web: its own title first, the brand of the configuration last (SEO section of the SPEC
 * of PCAR-8, "Chung cho mọi trang của web"). With `%s`, the title template of the layout.
 */
export function formatPageTitle(title: string, brandName: string): string {
  return `${title}${TITLE_SEPARATOR}${brandName}`;
}
