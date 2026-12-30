import type { Driver } from '~/lib/fleet/driver-schema';

// Three made-up drivers for the tests, as `GET /api/v1/drivers?locale=` gives them (Epic PCAR-154). No one is real.

/** A driver with every text in English, asked for on the English page. */
export const DEMO_AN: Driver = {
  id: '01970000-0000-7000-8000-000000001301',
  firstName: 'Demo An',
  photo: { key: 'a'.repeat(32), width: 840, height: 1050 },
  languages: ['en', 'vi'],
  drivingSince: 2012,
  homePlace: 'hue',
  highlight: { text: 'Ask me where to stop for the best view.', locale: 'en' },
  introduction: { text: 'I live in Hue.\nI like early starts.', locale: 'en' },
};

export const DEMO_BINH: Driver = {
  ...DEMO_AN,
  id: '01970000-0000-7000-8000-000000001302',
  firstName: 'Demo Bình',
  photo: { key: 'b'.repeat(32), width: 840, height: 1050 },
  languages: ['en', 'vi', 'ko'],
  drivingSince: 2016,
  homePlace: 'da-nang',
};

export const DEMO_CHI: Driver = {
  ...DEMO_AN,
  id: '01970000-0000-7000-8000-000000001303',
  firstName: 'Demo Chi',
  photo: { key: 'c'.repeat(32), width: 840, height: 840 },
  languages: ['en', 'fr'],
  drivingSince: 2019,
  homePlace: 'hoi-an',
};
