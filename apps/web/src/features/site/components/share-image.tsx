import { type CSSProperties, type ReactNode } from 'react';

import { splitWordmark } from '~/features/site/model/site';
import { shareImageTokens as token, transparent } from '~/lib/seo/share-image';

// The content of the shared image of the web (SEO section of the SPEC of PCAR-8, "Open Graph và Twitter card"), the
// tree `ImageResponse` draws into a PNG of 1200 × 630. Its renderer takes inline styles only, needs `display: flex` on
// every box with more than one child, and reads no CSS variable, so the colours are the values of the tokens from
// `shareImageTokens`. The sizes are those of the hero (USR-HOME01.9, .10) scaled to the image, where a crawler shows
// it at about half its size.

/** The inset of the content from the edges of the image. */
const PADDING = '72px 80px';
/** The width of the column of text, which leaves the right side to the photo. */
const COPY_MAX_WIDTH = 760;
/** `--text-wordmark-lg`, the large wordmark of the design system, with `--tracking-wordmark`. */
const WORDMARK = { fontSize: 40, letterSpacing: '-0.03em' } as const;
/** The display style of the H1, with `--tracking-display`; Korean, Japanese and Chinese have no tracking. */
const TITLE = { fontSize: 64, lineHeight: 1.12, letterSpacing: '-0.025em' } as const;
/** The chip `ld-chip`, scaled with the H1. */
const CHIP = { height: 48, fontSize: 24, gap: 10, padding: '0 22px', icon: 24 } as const;
/** The curved underline of the highlighted words, as thick as on the page relative to the H1. */
const UNDERLINE = { height: 14, offset: -10, stroke: 5 } as const;

/** The weights of the design system: extrabold, and bold where Korean, Japanese and Chinese stop. */
const WEIGHT_EXTRABOLD = 800;
const WEIGHT_BOLD = 700;
const WEIGHT_SEMIBOLD = 600;

export interface ShareImageProps {
  /** The brand name of the configuration (AC30). */
  readonly brandName: string;
  /** The chip of the area, `Home.chip` of the language. */
  readonly chip: string;
  /** The H1 of the home page of the language, its highlighted words drawn by `shareImageAccent`. */
  readonly title: ReactNode;
  /** The `font-family` of the image: Zalando Sans, then the Noto of the language when it has one. */
  readonly fontFamily: string;
  /** Korean, Japanese or Chinese: the H1 stops at bold and has no tracking, as on the pages (base.css). */
  readonly cjk: boolean;
}

/** The pin of the chip, the outline icon of the hero. */
function PinIcon() {
  return (
    <svg
      width={CHIP.icon}
      height={CHIP.icon}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 21s-6.5-5.6-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z" />
      <circle cx="12" cy="9.8" r="2.3" />
    </svg>
  );
}

const accentStyle: CSSProperties = {
  position: 'relative',
  display: 'flex',
  color: token['--blue-bright'],
};

const underlineStyle: CSSProperties = {
  position: 'absolute',
  left: 0,
  right: 0,
  bottom: UNDERLINE.offset,
  height: UNDERLINE.height,
};

/** The highlighted words of the H1, which each language marks with `<accent>`: blue, with the curved underline. */
export function shareImageAccent(chunks: ReactNode) {
  return (
    <span style={accentStyle}>
      {chunks}
      <svg
        style={underlineStyle}
        width="100%"
        height={UNDERLINE.height}
        viewBox="0 0 300 16"
        preserveAspectRatio="none"
      >
        <path
          d="M3 12C70 4 200 2 297 9"
          fill="none"
          stroke={token['--accent']}
          strokeWidth={UNDERLINE.stroke}
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

/**
 * A place where the H1 may break, `<wbr>`, in Japanese and Chinese. The image renderer has no `<wbr>`: it lays each run
 * of text of the H1 as an item of its wrapping flex box, so the line breaks between these runs and the tag draws nothing.
 */
function shareImageWordBreak() {
  return null;
}

/**
 * A function for every tag of the H1 `Home.title` of every language, for `t.rich`: next-intl answers the key
 * `Home.title` in place of the H1 for a tag with no function here.
 */
export const shareImageTitleTags = { accent: shareImageAccent, wbr: shareImageWordBreak };

/** The same tags for `t.markup`, which gives the words the image draws, so that Google sends their glyphs alone. */
export const shareImageTitleTextTags = {
  accent: (chunks: string) => chunks,
  wbr: () => '',
};

/**
 * The shared image: the sky and sea of the placeholder photo of the hero, faded into the background of the page on the
 * left as on the hero at 900px and wider, the wordmark of the brand at the top, then the chip of the area and the H1 of
 * the language. No rating and no number of trips (SEO section of the SPEC).
 */
export function ShareImage({ brandName, chip, title, fontFamily, cjk }: ShareImageProps) {
  const { lead, accent } = splitWordmark(brandName);

  return (
    <div
      style={{
        position: 'relative',
        display: 'flex',
        width: '100%',
        height: '100%',
        backgroundColor: token['--bg'],
        backgroundImage: token['--photo-sea'],
        fontFamily,
        color: token['--ink'],
      }}
    >
      {/* The background of the page over the left of the photo, where the text is. */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          display: 'flex',
          backgroundImage: `linear-gradient(90deg, ${token['--bg']} 0%, ${token['--bg']} 44%, ${transparent(token['--bg'])} 72%)`,
        }}
      />
      <div
        style={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          width: '100%',
          padding: PADDING,
        }}
      >
        {/* The wordmark `ld-wordmark ld-wordmark--lg`: the brand name, its last word in blue. */}
        <div
          style={{
            display: 'flex',
            fontSize: WORDMARK.fontSize,
            fontWeight: WEIGHT_EXTRABOLD,
            letterSpacing: WORDMARK.letterSpacing,
            whiteSpace: 'pre',
          }}
        >
          {lead ? <span>{lead}</span> : null}
          <span style={{ color: token['--blue-text'] }}>{accent}</span>
        </div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: 28,
            maxWidth: COPY_MAX_WIDTH,
          }}
        >
          {/* The chip `ld-chip` of USR-HOME01.9. */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: CHIP.gap,
              height: CHIP.height,
              padding: CHIP.padding,
              borderRadius: 9999,
              backgroundColor: token['--blue-tint'],
              color: token['--blue-strong'],
              fontSize: CHIP.fontSize,
              fontWeight: WEIGHT_SEMIBOLD,
            }}
          >
            <PinIcon />
            <span>{chip}</span>
          </div>
          {/* The H1 of USR-HOME01.10. */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              // Keeps the space between the highlighted words and the rest of the H1, such as in Korean.
              whiteSpace: 'pre-wrap',
              fontSize: TITLE.fontSize,
              fontWeight: cjk ? WEIGHT_BOLD : WEIGHT_EXTRABOLD,
              lineHeight: TITLE.lineHeight,
              letterSpacing: cjk ? 0 : TITLE.letterSpacing,
            }}
          >
            {title}
          </div>
        </div>
      </div>
    </div>
  );
}
