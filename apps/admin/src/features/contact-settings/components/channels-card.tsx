import { useTranslation } from 'react-i18next';

import { Icon } from '@/components/icon/icon';
import { FieldError } from '@/features/routes/components/route-field-parts';
import { describedBy } from '@/features/routes/components/use-route-field-text';

import { CONTACT_CHANNELS, type ContactChannel } from '../api/contact-settings';
import { isNumberChannel } from '../model/contact-links';
import styles from './channels-card.module.css';
import { SettingsCard } from './settings-card';
import { type ContactSettingsFormModel } from './use-contact-settings-form';
import { type ContactSettingsText } from './use-contact-settings-text';

const NS = 'contact-settings';

/** What the field already has before its value: every number starts with "+", and a page of Facebook with its domain. */
const NUMBER_PREFIX = '+';
const PREFIXES: Partial<Record<ContactChannel, string>> = { messenger: 'm.me/' };

function prefixOf(channel: ContactChannel): string | undefined {
  return isNumberChannel(channel) ? NUMBER_PREFIX : PREFIXES[channel];
}

interface ChannelsCardProps {
  form: ContactSettingsFormModel;
  text: ContactSettingsText;
}

/** ADM-SET03.2: a row per channel, with its value, "Thử mở" and its switch. */
export function ChannelsCard({ form, text }: ChannelsCardProps) {
  const { t } = useTranslation(NS);
  return (
    <SettingsCard title={t('channels.title')} description={t('channels.description')}>
      <ul className={styles['rows']}>
        {CONTACT_CHANNELS.map((channel) => (
          <ChannelRow key={channel} channel={channel} form={form} text={text} />
        ))}
      </ul>
    </SettingsCard>
  );
}

function ChannelRow({ channel, form, text }: ChannelsCardProps & { channel: ContactChannel }) {
  const { t } = useTranslation(NS);
  const field = `channels.${channel}.value` as const;
  const id = form.idOf(field);
  const { value, isEnabled } = form.values.channels[channel];
  const name = t(`channels.names.${channel}`);
  const prefix = prefixOf(channel);
  const error = form.errorAt(field);
  const errorId = error === undefined ? undefined : `${id}-error`;

  return (
    <li className={styles['row']}>
      <span className={`${styles['dot'] ?? ''} ${styles[channel] ?? ''}`} aria-hidden="true">
        <Icon
          name={channel === 'phone' ? 'phone' : 'messageCircle'}
          className={styles['dotIcon'] ?? ''}
        />
      </span>
      <div className={styles['body']}>
        <label className={styles['name']} htmlFor={id}>
          {name}
        </label>
        <div className="field__control">
          {prefix === undefined ? null : (
            <span className="field__prefix" aria-hidden="true">
              {prefix}
            </span>
          )}
          <input
            id={id}
            className={`input ${styles['value'] ?? ''}`}
            type="text"
            inputMode={isNumberChannel(channel) ? 'numeric' : undefined}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            // The prefix is part of the name, as a screen reader does not read it from the field.
            aria-label={prefix === undefined ? name : t('channels.withPrefix', { name, prefix })}
            aria-invalid={error !== undefined || undefined}
            aria-describedby={describedBy(`${id}-hint`, errorId)}
            disabled={!isEnabled}
            value={value}
            onChange={(event) => form.setChannel(channel, { value: event.target.value })}
          />
        </div>
        <p id={`${id}-hint`} className="field__hint">
          {t(isEnabled ? `channels.hints.${channel}` : `channels.off.${channel}`)}
        </p>
        <FieldError id={`${id}-error`} message={error && text.messageOf(error)} />
        {/* The app of WeChat opens no chat from a link, and the web hides a channel that is off. */}
        {channel !== 'wechat' && isEnabled ? (
          <TryLink href={form.tryLink(channel)} name={name} />
        ) : null}
      </div>
      <button
        id={form.switchIdOf(channel)}
        type="button"
        role="switch"
        className={`switch ${styles['switch'] ?? ''}`}
        aria-checked={isEnabled}
        aria-label={t('channels.enable', { name })}
        // The field of a channel that is off takes no focus: its error is read from here.
        aria-describedby={isEnabled ? undefined : errorId}
        onClick={() => form.setChannel(channel, { isEnabled: !isEnabled })}
      >
        <span className="switch__knob" />
      </button>
    </li>
  );
}

/** "Thử mở": the link of the web for the value typed, in a new tab; off while the value is empty or wrong (AC22). */
function TryLink({ href, name }: { href: string | null; name: string }) {
  const { t } = useTranslation(NS);
  const shared = {
    className: styles['tryLink'],
    'aria-label': t('channels.tryName', { name }),
  };
  const content = (
    <>
      <Icon name="externalLink" className={styles['tryIcon'] ?? ''} />
      {t('channels.try')}
    </>
  );
  if (href === null) {
    return (
      <span {...shared} role="link" aria-disabled="true">
        {content}
      </span>
    );
  }
  return (
    <a {...shared} href={href} target="_blank" rel="noreferrer">
      {content}
    </a>
  );
}
