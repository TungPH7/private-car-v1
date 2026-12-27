import { useTranslation } from 'react-i18next';

import { Icon } from '@/components/icon/icon';
import { CONTENT_LOCALE_NAMES, type ContentLocale } from '@/config/content-locales';

import { type ContactChannel } from '../api/contact-settings';
import { SettingsCard } from './settings-card';
import styles from './suggested-apps-card.module.css';

const NS = 'contact-settings';

/** The app the web puts first in each language (AC12), fixed in the MVP: the web holds the whole order. */
const FIRST_APPS: readonly { locales: readonly ContentLocale[]; channel: ContactChannel }[] = [
  { locales: ['vi'], channel: 'zalo' },
  { locales: ['en', 'fr'], channel: 'whatsapp' },
  { locales: ['ja'], channel: 'line' },
  { locales: ['ko'], channel: 'kakaotalk' },
  { locales: ['zh'], channel: 'wechat' },
];

/** ADM-SET03.7: read only. */
export function SuggestedAppsCard() {
  const { t } = useTranslation(NS);
  return (
    <SettingsCard title={t('suggested.title')}>
      <dl className={styles['apps']}>
        {FIRST_APPS.map(({ locales, channel }) => (
          <div key={channel} className={styles['app']}>
            <dt>
              {locales.map((locale, index) => (
                <span key={locale}>
                  {index === 0 ? null : ', '}
                  <span lang={locale}>{CONTENT_LOCALE_NAMES[locale]}</span>
                </span>
              ))}
            </dt>
            <dd className={styles['name']}>{t(`channels.names.${channel}`)}</dd>
          </div>
        ))}
      </dl>
      <p className="note">
        <Icon name="info" className="note__icon" />
        {t('suggested.note')}
      </p>
    </SettingsCard>
  );
}
