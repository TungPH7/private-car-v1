'use client';

import { type RefObject, useId, useState } from 'react';

import { useLocale, useTranslations } from 'next-intl';

import {
  ChatIcon,
  ChevronDownIcon,
  ExternalLinkIcon,
  PhoneIcon,
  QrIcon,
  XIcon,
} from '~/components/icon';
import { MediaImage } from '~/components/media-image';
import { defaultLocale, isLocale } from '~/config/i18n';
import { useChatSheet } from '~/features/chat-chooser/components/use-chat-sheet';
import { CopyId } from '~/features/contact/components/copy-id';
import { channelText } from '~/features/contact/model/channel-text';
import { ContactLink } from '~/features/site/components/contact-link';
import { trackLead } from '~/lib/analytics/lead';
import { type ChooserRequest, closeChooser, usePageMessage } from '~/lib/chat/chooser';
import type { ImageRef } from '~/lib/routes/route-schema';
import {
  buildContactLinks,
  channelOrderOf,
  chatAppNames,
  type ContactLink as ContactLinkModel,
} from '~/lib/site-settings/contact-links';
import type {
  ContactChannel,
  ContactChannelValues,
} from '~/lib/site-settings/site-settings-schema';

import styles from './chat-sheet.module.css';

/** The code shows 140px wide; twice that keeps every module sharp enough to scan on a plain screen (AC24). */
const QR_SIZES = '280px';

/** What the chooser shows, from the configuration of the site. */
export interface ChatSheetContent {
  /** The channels that show, their values checked. */
  readonly channels: ContactChannelValues;
  /** The opening message of the site in the language of the page; the page of a route or a tour has its own (AC14). */
  readonly message: string | undefined;
  readonly wechatQr: ImageRef | null;
}

interface ChatSheetProps extends ChatSheetContent {
  readonly request: ChooserRequest;
}

/**
 * The app chooser (USR-BOOK01.2–.8 of PCAR-152, `ld-chooser`; AC12–AC17): a sheet from the bottom over a scrim under
 * 900px, a panel above the floating button from 900px. The app most guests of the language use comes first, then the
 * others; each opens with the message of the page when the app takes one. WeChat opens no chat from a link, so its row
 * opens a section with its code and its ID. Choosing an app is the contact, and sends the lead with the place of the
 * button that opened the chooser; the chooser stays open, as the app opens in a new tab.
 */
export function ChatSheet({ request, channels, message, wechatQr }: ChatSheetProps) {
  const t = useTranslations('ChatChooser');
  const activeLocale = useLocale();
  const titleId = useId();
  const pageMessage = usePageMessage();
  const { location } = request;
  const { isSheet, scrimRef, panelRef, closeRef, wechatRowRef, wechatOpen, toggleWechat } =
    useChatSheet(request, () => trackLead('wechat', location));

  const [suggested, ...others] = buildContactLinks(channels, {
    message: pageMessage ?? message,
    order: channelOrderOf(isLocale(activeLocale) ? activeLocale : defaultLocale),
  });

  const rowOf = (link: ContactLinkModel, className: string) => {
    const { channel } = link;
    const id = channelText(channel, channels[channel] ?? '');
    return channel === 'wechat' ? (
      <WechatRow
        rowRef={wechatRowRef}
        className={className}
        id={id}
        qr={wechatQr}
        open={wechatOpen}
        onToggle={toggleWechat}
      />
    ) : (
      <ContactLink link={link} location={location} className={className}>
        <RowContent channel={channel} id={id} />
        {link.external ? (
          <>
            {' '}
            <span className={styles.srOnly}>{t('opensInNewTab')}</span>
            <ExternalLinkIcon className="ld-chooser__end" />
          </>
        ) : (
          <PhoneIcon className="ld-chooser__end" />
        )}
      </ContactLink>
    );
  };

  return (
    <>
      <div ref={scrimRef} className="ld-chooser__scrim" onClick={() => closeChooser()} />
      <div
        ref={panelRef}
        className="ld-chooser"
        role="dialog"
        aria-modal={isSheet}
        aria-labelledby={titleId}
      >
        <span className="ld-chooser__grab" />
        <div className="ld-chooser__head">
          <h2 id={titleId} className="ld-chooser__title">
            {t('title')}
          </h2>
          <button
            ref={closeRef}
            type="button"
            className="ld-iconbtn ld-iconbtn--ghost"
            aria-label={t('close')}
            onClick={() => closeChooser()}
          >
            <XIcon />
          </button>
        </div>
        <p className="ld-chooser__intro">{t('intro')}</p>
        {suggested === undefined ? null : (
          <>
            <p className="ld-chooser__label">{t('suggested')}</p>
            {rowOf(suggested, 'ld-chooser__row ld-chooser__row--suggested')}
          </>
        )}
        {others.length === 0 ? null : (
          <>
            <p className="ld-chooser__label">{t('otherApps')}</p>
            <ul className="ld-chooser__list">
              {others.map((link) => (
                <li key={link.channel}>{rowOf(link, 'ld-chooser__row')}</li>
              ))}
            </ul>
          </>
        )}
      </div>
    </>
  );
}

/** The dot, the name and the number or the ID of an app, as on the cards of the Contact page. */
function RowContent({ channel, id }: { channel: ContactChannel; id: string }) {
  const t = useTranslations('ContactChannel');
  const isPhone = channel === 'phone';

  return (
    <>
      <span className={`ld-chat__dot ld-chat__dot--${channel}`}>
        {isPhone ? <PhoneIcon /> : <ChatIcon />}
      </span>
      <span className="ld-chooser__text">
        <span className="ld-chooser__name">{isPhone ? t('phone') : chatAppNames[channel]}</span>{' '}
        <span className="ld-chooser__id">{id}</span>
      </span>
    </>
  );
}

interface WechatRowProps {
  readonly rowRef: RefObject<HTMLButtonElement | null>;
  readonly className: string;
  readonly id: string;
  readonly qr: ImageRef | null;
  readonly open: boolean;
  readonly onToggle: () => void;
}

/**
 * The row of WeChat and its section (USR-BOOK01.6, .7; AC15): the code to scan, which loads only once the section opens,
 * and the ID to copy or search. With no code, or when it does not load, the ID alone, and no word about scanning.
 */
function WechatRow({ rowRef, className, id, qr, open, onToggle }: WechatRowProps) {
  const t = useTranslations('ChatChooser');
  const sectionId = useId();
  const [qrFailed, setQrFailed] = useState(false);
  const code = qrFailed ? null : qr;

  return (
    <div>
      <button
        ref={rowRef}
        type="button"
        className={className}
        aria-expanded={open}
        aria-controls={open ? sectionId : undefined}
        onClick={onToggle}
      >
        <RowContent channel="wechat" id={id} />
        {open ? (
          <ChevronDownIcon className="ld-chooser__end" />
        ) : (
          <QrIcon className="ld-chooser__end" />
        )}
      </button>
      {open ? (
        <div id={sectionId} className="ld-chooser__wechat">
          {code === null ? null : (
            <span className="ld-qr">
              <MediaImage
                image={code}
                alt={t('qrAlt')}
                sizes={QR_SIZES}
                onError={() => setQrFailed(true)}
              />
            </span>
          )}
          <div className="ld-chooser__side">
            <p className="ld-chooser__hint">{t(code === null ? 'wechatHintNoQr' : 'wechatHint')}</p>
            <CopyId
              id={id}
              labels={{
                copy: t('copy'),
                copied: t('copied'),
                copiedStatus: t('copiedStatus'),
                copyFailed: t('copyFailed'),
              }}
            />
            {code === null ? null : <p className="ld-chooser__scan">{t('scan')}</p>}
          </div>
        </div>
      ) : null}
    </div>
  );
}
