import { type FaqGroup, faqGroups, type FaqItem } from '~/lib/info-pages/faq-schema';

/** A group of the FAQ with a question in the language of the page. */
export interface FaqGroupItems {
  readonly group: FaqGroup;
  readonly items: readonly FaqItem[];
}

/**
 * The groups of the FAQ (USR-INFO04.2, .3 of Epic PCAR-152; AC8) in their fixed order, each with its questions in the
 * order of the admin. A group with no question is not there, so the page draws neither its title nor its chip.
 */
export function faqGroupsOf(items: readonly FaqItem[]): FaqGroupItems[] {
  return faqGroups
    .map((group) => ({ group, items: items.filter((item) => item.group === group) }))
    .filter((group) => group.items.length > 0);
}
