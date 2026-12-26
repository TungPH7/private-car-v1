import { type ReactNode, useId } from 'react';

import { useTranslation } from 'react-i18next';

import { Icon } from '@/components/icon/icon';
import { CONTENT_LOCALE_NAMES, CONTENT_LOCALES } from '@/config/content-locales';
import { ImageUpload } from '@/features/images/components/image-upload';
import { type ImageUploadField } from '@/features/images/components/use-image-upload';
import { formatDay, VIETNAM_TIME_ZONE } from '@/lib/i18n/format-date';
import { useLocale } from '@/lib/i18n/use-locale';

import { type AdminInfoPage } from '../api/info-pages';
import styles from './info-page-form.module.css';

const NS = 'info-pages';

interface SideCardProps {
  title: string;
  description?: string;
  children: ReactNode;
}

function SideCard({ title, description, children }: SideCardProps) {
  const titleId = useId();
  return (
    <section className="card" aria-labelledby={titleId}>
      <div className="card__head">
        <div>
          <h2 id={titleId} className="card__title">
            {title}
          </h2>
          {description ? <p className="card__desc">{description}</p> : null}
        </div>
      </div>
      {children}
    </section>
  );
}

/** ADM-INFO02.8: the image of the page About us, in one column as the card is narrow. */
export function ImageCard({ upload, buttonId }: { upload: ImageUploadField; buttonId: string }) {
  const { t } = useTranslation(NS);
  return (
    <SideCard title={t('imageCard.title')}>
      <div className={styles['image']}>
        <ImageUpload
          upload={upload}
          label={t('imageCard.label')}
          description={t('imageCard.description')}
          emptyText={t('imageCard.empty')}
          buttonId={buttonId}
        />
      </div>
    </SideCard>
  );
}

/** ADM-INFO02.6: which languages of the saved page have a text, and what the web does with the others. */
export function LanguagesCard({ saved }: { saved: AdminInfoPage }) {
  const { t } = useTranslation(NS);
  const complete = CONTENT_LOCALES.filter((locale) => saved.translations[locale] !== null);
  return (
    <SideCard
      title={t('languagesCard.title')}
      description={t('languagesCard.count', {
        count: complete.length,
        total: CONTENT_LOCALES.length,
      })}
    >
      <ul className={styles['languages']}>
        {CONTENT_LOCALES.map((locale) => {
          const hasText = complete.includes(locale);
          return (
            <li key={locale} className={styles['language']}>
              <span lang={locale}>{CONTENT_LOCALE_NAMES[locale]}</span>
              <span className={`pill ${hasText ? 'pill--good' : 'pill--warn'}`}>
                {t(hasText ? 'languagesCard.complete' : 'languagesCard.missing')}
              </span>
            </li>
          );
        })}
      </ul>
      <p className={styles['info']}>
        <Icon name="info" className={styles['infoIcon'] ?? ''} />
        {t('languagesCard.note')}
      </p>
    </SideCard>
  );
}

/** ADM-INFO02.7: the "Last updated" of a policy, the day the web shows: the one in Vietnam. */
export function UpdatedCard({ saved }: { saved: AdminInfoPage }) {
  const { t } = useTranslation(NS);
  const { locale } = useLocale();
  return (
    <SideCard title={t('updatedCard.title')}>
      <p className={styles['updatedHint']}>{t('updatedCard.description')}</p>
      <p className={styles['updated']}>
        <span>{t('updatedCard.shown')}</span>
        <time dateTime={saved.contentUpdatedAt} className={styles['updatedDay']}>
          {formatDay(saved.contentUpdatedAt, locale, VIETNAM_TIME_ZONE)}
        </time>
      </p>
    </SideCard>
  );
}
