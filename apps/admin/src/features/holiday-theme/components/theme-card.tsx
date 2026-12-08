import { useTranslation } from 'react-i18next';

import { Icon } from '@/components/icon/icon';
import { HOLIDAY_THEME, type HolidayThemeCode } from '@/config/holiday-themes';
import { type HolidayThemeGroup } from '@/features/holiday-theme/api/holiday-themes';

import styles from './holiday-theme-picker.module.css';

/** The preview of each theme (ADM-SET01.14, .15): its class of the CSS module, and whether snow falls on it. */
const PREVIEW: Record<HolidayThemeCode, { className: string | undefined; snow: boolean }> = {
  [HOLIDAY_THEME.default]: { className: undefined, snow: false },
  [HOLIDAY_THEME.christmas]: { className: styles['artChristmas'], snow: true },
};

interface ThemeCardProps {
  code: HolidayThemeCode;
  group: HolidayThemeGroup;
  /** The name of the radio group the card belongs to. */
  name: string;
  /** The theme in use: the accent ring and the "In use" label. */
  current: boolean;
  /** The theme chosen, saved or not: the ticked choice ring. */
  checked: boolean;
  onChoose: (code: HolidayThemeCode) => void;
}

// A theme card (ADM-SET01.14, .15): the label of a real radio, hidden from the eye, so the radio group takes the arrow
// keys. The preview is decoration; the group, the name and the description name the radio.
export function ThemeCard({ code, group, name, current, checked, onChoose }: ThemeCardProps) {
  const { t } = useTranslation();
  const preview = PREVIEW[code];

  return (
    <label className={current ? 'ptile ptile--current' : 'ptile'}>
      <input
        className="visually-hidden"
        type="radio"
        name={name}
        value={code}
        checked={checked}
        onChange={() => onChoose(code)}
      />
      <span
        className={['ptile__art', styles['art'], preview.className].filter(Boolean).join(' ')}
        aria-hidden="true"
      >
        {preview.snow ? <span className={styles['snow']} /> : null}
        <span className={styles['bar']} />
      </span>
      <span className="ptile__body">
        <span className="ptile__eyebrow">{t(`holidayTheme.groups.${group}`)}</span>
        <span className="ptile__name">{t(`holidayTheme.themes.${code}.name`)}</span>
        <span className="ptile__desc">{t(`holidayTheme.themes.${code}.description`)}</span>
      </span>
      <span className="ptile__foot">
        {current ? <span className="pill pill--good">{t('holidayTheme.inUse')}</span> : null}
        <span className="ptile__check" aria-hidden="true">
          <Icon name="check" className="ptile__check-icon" />
        </span>
      </span>
    </label>
  );
}
