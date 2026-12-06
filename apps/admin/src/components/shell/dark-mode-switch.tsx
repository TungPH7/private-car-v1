import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { Icon } from '@/components/icon/icon';
import { useDarkMode } from '@/stores/theme/use-dark-mode';

// ADM-SET01.7: the "Dark mode" row at the foot of the sidebar. The admin follows the device until it is switched, then
// keeps the choice across reloads (AC20). On the rail the label leaves the screen and stays the name of the switch.
export function DarkModeSwitch() {
  const { t } = useTranslation();
  const { isDark, toggle } = useDarkMode();
  const labelId = useId();

  return (
    <div className="side__setting">
      <Icon name="moon" className="side__setting-icon" />
      <span id={labelId} className="side__setting-label">
        {t('shell.darkMode')}
      </span>
      <button
        type="button"
        role="switch"
        className="switch"
        aria-checked={isDark}
        aria-labelledby={labelId}
        onClick={toggle}
      >
        <span className="switch__knob" />
      </button>
    </div>
  );
}
