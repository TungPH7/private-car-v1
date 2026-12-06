import { describe, expect, it } from 'vitest';

import { navItemAt, SHELL_NAV, visibleNavGroups } from './shell-nav';

describe('the navigation of the sidebar', () => {
  it('shows only the Settings group, with the Holiday theme page (AC8, AC10)', () => {
    const groups = visibleNavGroups();

    expect(groups.map((group) => group.id)).toEqual(['settings']);
    expect(groups[0]?.items.map((item) => item.to)).toEqual(['/settings/holiday-theme']);
  });

  it('hides a group, label included, until it has a first item (AC10)', () => {
    expect(SHELL_NAV.find((group) => group.id === 'content')?.items).toEqual([]);
    expect(
      visibleNavGroups([{ id: 'content', labelKey: 'shell.groups.content', items: [] }]),
    ).toEqual([]);
  });

  it('finds the item of a path, for the page title of the mobile top bar', () => {
    expect(navItemAt('/settings/holiday-theme')?.labelKey).toBe('nav.holidayTheme');
    expect(navItemAt('/settings/holiday-theme/')?.labelKey).toBe('nav.holidayTheme');
    expect(navItemAt('/login')).toBeUndefined();
  });
});
