import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';

import { paths } from '@/config/paths';

interface InfoPageTabsProps {
  /** The number of questions of the FAQ, once it is known. */
  faqCount: number | undefined;
}

// ADM-INFO01.2: "Trang" and "Câu hỏi thường gặp", two links in a .page-tabs, as each has its own URL; the one in view
// carries aria-current="page". The FAQ (ADM-INFO03) opens with the same tabs.
export function InfoPageTabs({ faqCount }: InfoPageTabsProps) {
  const { t } = useTranslation('info-pages');
  return (
    <nav className="page-tabs" aria-label={t('tabs.label')}>
      <NavLink className="page-tabs__tab" to={paths.infoPages.getHref()} end>
        {t('tabs.pages')}
      </NavLink>
      <NavLink className="page-tabs__tab" to={paths.faq.getHref()}>
        {t('tabs.faq')}
        {faqCount === undefined ? null : (
          <>
            <span className="visually-hidden">, {t('tabs.faqCount', { count: faqCount })}</span>
            <span className="page-tabs__count" aria-hidden="true">
              {faqCount}
            </span>
          </>
        )}
      </NavLink>
    </nav>
  );
}
