import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ShareImage, shareImageAccent } from '~/features/site/components/share-image';
import { shareImageTokens } from '~/lib/seo/share-image';

// The content of the shared image (Story "Ảnh chia sẻ theo ngôn ngữ" of PCAR-8; SEO section of the SPEC, "Open Graph
// và Twitter card"): the sky and sea of the placeholder photo of the hero, the wordmark of the brand of the
// configuration (AC30), the H1 and the chip of the language. No rating, no number of trips, and none of the technical
// words of the image of the template. jsdom draws nothing, so this reads the tree the image renderer receives.

const EN = {
  brandName: 'Lantern Drivers',
  chip: 'Da Nang · Hoi An · Hue',
  title: ['Private car with driver across ', shareImageAccent('Central Vietnam')],
  fontFamily: 'Zalando Sans',
  cjk: false,
};

describe('<ShareImage />', () => {
  it('draws the wordmark of the brand of the configuration, its last word in blue', () => {
    render(<ShareImage {...EN} brandName="Saigon River Cars" />);

    expect(screen.getByText('Cars')).toHaveStyle({ color: shareImageTokens['--blue-text'] });
    expect(screen.getByText('Saigon River')).toBeInTheDocument();
  });

  it('draws the H1 of the language, its highlighted words in blue', () => {
    const { container } = render(<ShareImage {...EN} />);

    expect(container).toHaveTextContent('Private car with driver across Central Vietnam');
    expect(screen.getByText('Central Vietnam')).toHaveStyle({
      color: shareImageTokens['--blue-bright'],
    });
  });

  it('draws the chip of the area in the language of the page', () => {
    render(<ShareImage {...EN} chip="Đà Nẵng · Hội An · Huế" />);

    expect(screen.getByText('Đà Nẵng · Hội An · Huế')).toBeInTheDocument();
  });

  it('lays the text on the sky and sea of the placeholder photo of the hero', () => {
    const { container } = render(<ShareImage {...EN} />);

    expect(container.firstElementChild).toHaveStyle({ fontFamily: 'Zalando Sans' });
    expect((container.firstElementChild as HTMLElement).style.backgroundImage).toContain(
      'linear-gradient',
    );
  });

  it('has none of the technical words of the image of the template, and no rating', () => {
    const { container } = render(<ShareImage {...EN} />);

    expect(container.textContent).not.toMatch(
      /Next\.js|App Router|RSC|enterprise|★|\d+(\.\d+)?\s*\/\s*5/i,
    );
  });

  it('draws the H1 of Korean, Japanese and Chinese at 700 with no tracking, as the pages do', () => {
    render(<ShareImage {...EN} title="베트남 중부 기사 포함 차량" cjk />);

    expect(screen.getByText('베트남 중부 기사 포함 차량')).toHaveStyle({ fontWeight: '700' });
  });

  it('draws the H1 of a Latin language at 800', () => {
    render(<ShareImage {...EN} title="Voiture privée avec chauffeur" />);

    expect(screen.getByText('Voiture privée avec chauffeur')).toHaveStyle({ fontWeight: '800' });
  });
});
