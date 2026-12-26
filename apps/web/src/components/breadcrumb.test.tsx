import { render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it } from 'vitest';

import { Breadcrumb } from './breadcrumb';

// USR-INFO01.1 of PCAR-152, the same on the seven information pages.
describe('Breadcrumb', () => {
  it('names the path of the page, links the pages above and marks this one', () => {
    render(
      <NextIntlClientProvider locale="vi" messages={{}}>
        <Breadcrumb label="Breadcrumb" parents={[{ name: 'Home', href: '/' }]} current="About us" />
      </NextIntlClientProvider>,
    );

    const nav = screen.getByRole('navigation', { name: 'Breadcrumb' });
    const items = within(nav).getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual(['Home', 'About us']);
    expect(within(nav).getAllByRole('link')).toHaveLength(1);
    expect(within(nav).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/vi');
    expect(screen.getByText('About us')).toHaveAttribute('aria-current', 'page');
  });
});
