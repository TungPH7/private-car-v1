import { useLocale } from 'next-intl';

import { splitWordmark } from '~/features/site/model/site';

interface WordmarkProps {
  /** The brand name of the configuration (AC30). */
  brandName: string;
}

/**
 * The wordmark of the brand, `ld-wordmark` of the design system, linked to the home page of the language of the page.
 * A plain link: the home page loads in full, as the rows of the language switcher do.
 */
export function Wordmark({ brandName }: WordmarkProps) {
  const locale = useLocale();
  const { lead, accent } = splitWordmark(brandName);

  return (
    <a className="ld-wordmark" href={`/${locale}`}>
      {lead}
      <span className="ld-wordmark__accent">{accent}</span>
    </a>
  );
}
