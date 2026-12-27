import { type ReactNode, useId } from 'react';

import { useTranslations } from 'next-intl';

import { ClockIcon, MailIcon, PinIcon } from '~/components/icon';
import { type ContactInfo } from '~/lib/site-settings/site-settings-schema';

import styles from './contact-details.module.css';

/** What the card holds; at least one of the three is not `null`. */
export type ContactDetailsProps = Pick<ContactInfo, 'address' | 'replyHours' | 'email'>;

function Detail({ icon, name, children }: { icon: ReactNode; name: string; children: ReactNode }) {
  return (
    <div className={styles.detail}>
      <dt className={styles.name}>
        {icon}
        {name}
      </dt>
      <dd className={styles.value}>{children}</dd>
    </div>
  );
}

/**
 * The card "Address and hours" (USR-INFO02.6; AC10): the address as the admin wrote it, in every language; the hours on
 * the clock of Vietnam, which the text says; and the email. A detail the admin has not given has no line.
 */
export function ContactDetails({ address, replyHours, email }: ContactDetailsProps) {
  const t = useTranslations('Contact');
  const titleId = useId();

  return (
    <section className={styles.card} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.title}>
        {t('details')}
      </h2>
      <dl className={styles.list}>
        {address === null ? null : (
          <Detail icon={<PinIcon />} name={t('address')}>
            {address}
          </Detail>
        )}
        {replyHours === null ? null : (
          <Detail icon={<ClockIcon />} name={t('reply')}>
            {t('hours', { from: replyHours.from, to: replyHours.to })}
          </Detail>
        )}
        {email === null ? null : (
          <Detail icon={<MailIcon />} name={t('email')}>
            <a className={styles.link} href={`mailto:${email}`}>
              {email}
            </a>
          </Detail>
        )}
      </dl>
    </section>
  );
}
