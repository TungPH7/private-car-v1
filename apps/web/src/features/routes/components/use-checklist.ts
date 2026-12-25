import { useTranslations } from 'next-intl';

/** One column of the list of what the price includes. */
export interface ChecklistColumn {
  readonly kind: 'included' | 'excluded';
  /** The H3, "Included" or "Not included". */
  readonly title: string;
  /** The lines of the admin, in its order. */
  readonly lines: readonly string[];
}

/** The text of what a price includes, in the language of the page. */
export interface ChecklistText {
  /** The H2, "What's included". */
  readonly title: string;
  /** The columns with at least one line: none when both lists are empty, and then the page has no such section. */
  readonly columns: readonly ChecklistColumn[];
}

/**
 * The text of what the price of a route page, a tour page or the hourly car hire includes (USR-ROUT02.13, .14; AC18):
 * the H2, and a column for each list of the admin that has a line, "Included" first, then "Not included". An empty list
 * has no column (AC18).
 */
export function useChecklist(
  included: readonly string[],
  excluded: readonly string[],
): ChecklistText {
  const t = useTranslations('RouteDetails');
  const columns: ChecklistColumn[] = [
    { kind: 'included', title: t('included'), lines: included },
    { kind: 'excluded', title: t('excluded'), lines: excluded },
  ];

  return {
    title: t('includedTitle'),
    columns: columns.filter((column) => column.lines.length > 0),
  };
}
