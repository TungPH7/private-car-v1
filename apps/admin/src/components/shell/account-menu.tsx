import { useId, useRef } from 'react';

import { useTranslation } from 'react-i18next';

import { Icon } from '@/components/icon/icon';
import { useLocale } from '@/lib/i18n/use-locale';

import { initialOf, useAccountMenu } from './use-account-menu';

interface AccountMenuProps {
  /** The email of the account signed in. */
  email: string;
  onSignOut: () => void;
  isSigningOut: boolean;
}

// ADM-SET01.8: the account block at the foot of the sidebar, and its menu above it: the language of the admin, which
// changes at once and is kept, then sign out. The one place of the admin for both.
export function AccountMenu({ email, onSignOut, isSigningOut }: AccountMenuProps) {
  const { t } = useTranslation();
  const { locale, locales, labels, setLocale } = useLocale();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menu = useAccountMenu({ rootRef, buttonRef, menuRef });
  const buttonId = useId();
  const menuId = useId();
  const languageLabelId = useId();

  return (
    <div ref={rootRef} className="account">
      {menu.isOpen ? (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          tabIndex={-1}
          aria-labelledby={buttonId}
          className="menu glass"
          onKeyDown={menu.onMenuKeyDown}
        >
          <div role="group" aria-labelledby={languageLabelId}>
            <span id={languageLabelId} className="menu__label">
              {t('shell.account.language')}
            </span>
            {locales.map((value) => (
              <button
                key={value}
                type="button"
                role="menuitemradio"
                tabIndex={-1}
                aria-checked={value === locale}
                className="menu__item"
                onClick={() => {
                  setLocale(value);
                  menu.close();
                }}
              >
                {labels[value]}
                {value === locale ? <Icon name="check" className="menu__check" /> : null}
              </button>
            ))}
          </div>
          <div role="separator" className="menu__separator" />
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            className="menu__item"
            disabled={isSigningOut}
            onClick={() => {
              menu.close();
              onSignOut();
            }}
          >
            <Icon name="logOut" className="menu__icon" />
            {t('shell.account.signOut')}
          </button>
        </div>
      ) : null}
      <button
        ref={buttonRef}
        id={buttonId}
        type="button"
        className="account__button"
        aria-haspopup="menu"
        aria-expanded={menu.isOpen}
        aria-controls={menu.isOpen ? menuId : undefined}
        onClick={menu.toggle}
        onKeyDown={menu.onButtonKeyDown}
      >
        <span className="account__avatar" aria-hidden="true">
          {initialOf(email)}
        </span>
        <span className="account__text">
          <span className="account__title">{t('shell.account.title')}</span>
          <span className="account__email">{email}</span>
        </span>
        <Icon name="chevronsUpDown" className="account__icon" />
      </button>
    </div>
  );
}
