import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { useWebUrl } from '@/config/use-runtime-config';

import { splitWordmark } from '../model/brand-rules';
import styles from './brand-form.module.css';

// ADM-SET04.5: the header of the web and a result on Google with the name being typed. A drawing, with nothing to press:
// hidden from screen readers, which read one sentence in its place. Its sample is the English web, whatever the language
// of the admin; the title is put together as the web does, "<page> · <brand>".
export function BrandPreview({ brandName }: { brandName: string }) {
  const { t } = useTranslation('brand');
  const webUrl = useWebUrl();
  const titleId = useId();
  const { lead, accent } = splitWordmark(brandName);
  const source =
    webUrl === null
      ? t('sample.sourceNoHost', { name: brandName })
      : t('sample.source', { name: brandName, host: new URL(webUrl).host });

  return (
    <section className="card" aria-labelledby={titleId}>
      <div className="card__head">
        <h2 id={titleId} className="card__title">
          {t('preview.title')}
        </h2>
      </div>
      <p className="visually-hidden">{t('preview.withName', { name: brandName })}</p>
      <div className={styles['preview']} aria-hidden="true" data-testid="brand-preview">
        <span className={styles['previewLabel']}>{t('preview.header')}</span>
        <div className={styles['webHeader']} lang="en">
          <span className={styles['wordmark']}>
            {lead}
            <span className={styles['wordmarkAccent']}>{accent}</span>
          </span>
          <span className={styles['webButton']}>{t('sample.chat')}</span>
        </div>
        <span className={styles['previewLabel']}>{t('preview.google')}</span>
        <div className={styles['result']} lang="en">
          <span className={styles['resultSource']}>{source}</span>
          <span className={styles['resultTitle']}>{t('sample.title', { name: brandName })}</span>
          <span className={styles['resultText']}>{t('sample.description')}</span>
        </div>
      </div>
    </section>
  );
}
