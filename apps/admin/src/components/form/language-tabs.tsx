import { type ReactNode } from 'react';

import { useTranslation } from 'react-i18next';

import { Icon } from '@/components/icon/icon';

import { useLanguageTabs } from './use-language-tabs';

/** The state mark of a tab: a tick when its content is complete (such as Published), an empty ring when it is not. */
export type LanguageTabStatus = 'complete' | 'incomplete';

export interface LanguageTab {
  /** The language of the content, such as `vi`: the value of the tab and the `lang` of its panel. */
  value: string;
  /** The short code the tab shows, such as `VI`. */
  code: string;
  /** The full name of the language, written in that language, such as `Tiếng Việt`. */
  name: string;
  status: LanguageTabStatus;
  /** The state in words, already translated, such as "Đã đăng" or "Nháp". */
  statusLabel: string;
  /** A field of this language is wrong: the tab shows the error mark, selected or not. */
  invalid?: boolean;
}

interface LanguageTabsProps {
  /** The accessible name of the tab list, such as "Nội dung theo ngôn ngữ". */
  label: string;
  tabs: readonly LanguageTab[];
  /** The value of the selected tab. The form owns it, so its error summary can open the tab of a wrong field. */
  selected: string;
  onSelect: (value: string) => void;
  /** The fields of one language. Every panel stays in the page, hidden when not selected, so no text is lost. */
  renderPanel: (tab: LanguageTab) => ReactNode;
}

function TabMark({ tab }: { tab: LanguageTab }) {
  if (tab.invalid) {
    return (
      <span className="tabs__mark tabs__mark--error" aria-hidden="true">
        <Icon name="alertCircle" className="tabs__mark-icon" />
      </span>
    );
  }
  if (tab.status === 'complete') {
    return (
      <span className="tabs__mark tabs__mark--complete" aria-hidden="true">
        <Icon name="check" className="tabs__mark-icon" />
      </span>
    );
  }
  return <span className="tabs__mark tabs__mark--incomplete" aria-hidden="true" />;
}

// The language tabs of a form of content, one tab per language of the web (ADM-ROUT02.16, ADM-ROUT04.9): the Tabs
// pattern of ARIA in a .tabs. Each tab shows its code and its state mark, and is named "Tiếng Việt, Đã đăng, có lỗi".
// Each panel carries the lang of its language, so fonts and screen readers read it right.
export function LanguageTabs({ label, tabs, selected, onSelect, renderPanel }: LanguageTabsProps) {
  const { t } = useTranslation();
  const values = tabs.map((tab) => tab.value);
  const { tabId, panelId, tabRef, onKeyDown } = useLanguageTabs(values, selected, onSelect);

  return (
    <div className="tabs">
      <div role="tablist" aria-label={label} className="tabs__list">
        {tabs.map((tab, index) => {
          const isSelected = tab.value === selected;
          const name = [tab.name, tab.statusLabel, tab.invalid ? t('languageTabs.invalid') : null]
            .filter(Boolean)
            .join(', ');
          return (
            <button
              key={tab.value}
              ref={tabRef(index)}
              type="button"
              role="tab"
              id={tabId(tab.value)}
              className="tabs__tab"
              aria-label={name}
              aria-selected={isSelected}
              aria-controls={panelId(tab.value)}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => onSelect(tab.value)}
              onKeyDown={onKeyDown}
            >
              <span className="tabs__code">{tab.code}</span>
              <TabMark tab={tab} />
            </button>
          );
        })}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.value}
          role="tabpanel"
          id={panelId(tab.value)}
          className="tabs__panel"
          aria-labelledby={tabId(tab.value)}
          lang={tab.value}
          hidden={tab.value !== selected}
        >
          {renderPanel(tab)}
        </div>
      ))}
    </div>
  );
}
