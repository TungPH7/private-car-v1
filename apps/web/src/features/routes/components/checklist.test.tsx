import { describe, expect, it } from 'vitest';

import { Checklist } from '~/features/routes/components/checklist';
import { renderWithProviders, screen, within } from '~/testing/render';

// Epic PCAR-52, Story PCAR-70. What the price of a route page includes (USR-ROUT02.13, .14; AC18, AC31): a section named
// by its H2, "What's included", with two columns, "Included" with a ✓ before each line and "Not included" with a ✗, in
// the order of the admin. An empty list has no column, and the section is gone when both are empty.

const INCLUDED = ['Fuel and driver', 'Tolls and parking fees', 'Bottled water'];
const EXCLUDED = ['Entrance tickets', 'Meals'];

/** The lines of the list under a heading of the third level, in order. */
function linesUnder(title: string): string[] {
  const heading = screen.getByRole('heading', { level: 3, name: title });
  const list = heading.nextElementSibling as HTMLElement;
  return within(list)
    .getAllByRole('listitem')
    .map((item) => item.textContent ?? '');
}

describe('<Checklist />', () => {
  it('AC18 is a section named by its H2, "What\'s included"', () => {
    renderWithProviders(<Checklist included={INCLUDED} excluded={EXCLUDED} />);

    expect(screen.getByRole('region', { name: "What's included" })).toContainElement(
      screen.getByRole('heading', { level: 2, name: "What's included" }),
    );
  });

  it('AC18 lists what is included under "Included", in the order of the admin', () => {
    renderWithProviders(<Checklist included={INCLUDED} excluded={EXCLUDED} />);

    expect(linesUnder('Included')).toEqual(INCLUDED);
  });

  it('AC18 lists what is not included under "Not included", in the order of the admin', () => {
    renderWithProviders(<Checklist included={INCLUDED} excluded={EXCLUDED} />);

    expect(linesUnder('Not included')).toEqual(EXCLUDED);
  });

  it('AC18 marks each included line with a ✓ and each line not included with a ✗, hidden from screen readers', () => {
    renderWithProviders(<Checklist included={INCLUDED} excluded={EXCLUDED} />);

    const marks = (title: string) =>
      Array.from(
        screen
          .getByRole('heading', { level: 3, name: title })
          .nextElementSibling?.querySelectorAll('li > svg') ?? [],
      );
    expect(marks('Included').map((svg) => svg.getAttribute('data-icon'))).toEqual([
      'check',
      'check',
      'check',
    ]);
    expect(marks('Not included').map((svg) => svg.getAttribute('data-icon'))).toEqual(['x', 'x']);
    for (const svg of [...marks('Included'), ...marks('Not included')]) {
      expect(svg).toHaveAttribute('aria-hidden', 'true');
    }
  });

  it('AC18 with nothing "Not included", shows the included column alone', () => {
    renderWithProviders(<Checklist included={INCLUDED} excluded={[]} />);

    expect(linesUnder('Included')).toEqual(INCLUDED);
    expect(screen.queryByRole('heading', { name: 'Not included' })).toBeNull();
    expect(screen.getAllByRole('list')).toHaveLength(1);
  });

  it('AC18 with nothing "Included", shows the column of what is not included alone', () => {
    renderWithProviders(<Checklist included={[]} excluded={EXCLUDED} />);

    expect(linesUnder('Not included')).toEqual(EXCLUDED);
    expect(screen.queryByRole('heading', { name: 'Included' })).toBeNull();
  });

  it('AC18 with both lists empty, shows no section at all, not even its H2', () => {
    const { container } = renderWithProviders(<Checklist included={[]} excluded={[]} />);

    expect(container).toBeEmptyDOMElement();
  });

  it('writes its titles in the language of the page', () => {
    renderWithProviders(<Checklist included={['Xăng và tài xế']} excluded={['Bữa ăn']} />, {
      locale: 'vi',
    });

    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Giá đã gồm gì');
    expect(
      screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent),
    ).toEqual(['Đã gồm', 'Chưa gồm']);
  });

  it('NFR11 shows markup in a line as text, never as HTML', () => {
    renderWithProviders(<Checklist included={['<b>Fuel</b>']} excluded={[]} />);

    expect(screen.getByText('<b>Fuel</b>')).toBeInTheDocument();
    expect(document.querySelector('b')).toBeNull();
  });
});
