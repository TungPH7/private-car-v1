import { useTranslations } from 'next-intl';

import { ChatIcon } from '~/components/icon';
import { ChatOpener } from '~/features/site/components/chat-opener';

export interface AskForCarProps {
  /** The name of the car, which tells this button from the one of the other car. */
  readonly car: string;
  /** The message with the line of the car (AC4 of PCAR-154); none when the language has no opening message. */
  readonly message: string | undefined;
  readonly className: string;
}

/**
 * "Ask for this car" (USR-FLT01.8; AC4 of PCAR-154): opens the app chooser with a message that names the car, and gives
 * the contacts made there a `lead_location` of their own. A link to the Contact page until the script is there. The
 * strings stay on the server: only `ChatOpener` runs in the browser, which every page loads already.
 */
export function AskForCar({ car, message, className }: AskForCarProps) {
  const t = useTranslations('Cars');

  return (
    <ChatOpener
      location="cars_ask"
      className={`ld-btn ld-btn--primary ${className}`}
      ariaLabel={t('askLabel', { car })}
      message={message}
    >
      <ChatIcon />
      {t('ask')}
    </ChatOpener>
  );
}
