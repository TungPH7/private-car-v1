import { describe, expect, it } from 'vitest';

import {
  matchAirport,
  matchPlace,
  type MessagePlace,
  normalizePlaceName,
} from '~/features/message-bar/model/match-airport';

// How the message bar knows a place the guest typed (AC5 of PCAR-52, NFR22): the text of the field and the names of
// the places are compared after the same normalization, in the language of the page or in English.

const DA_NANG_AIRPORT_VI: MessagePlace = {
  name: 'Sân bay Đà Nẵng',
  nameEn: 'Da Nang Airport',
  isAirport: true,
};
const HUE_VI: MessagePlace = { name: 'Huế', nameEn: 'Hue', isAirport: false };
const HOI_AN_VI: MessagePlace = { name: 'Hội An', nameEn: 'Hoi An', isAirport: false };
const PLACES_VI = [DA_NANG_AIRPORT_VI, HUE_VI, HOI_AN_VI];

const DA_NANG_AIRPORT_JA: MessagePlace = {
  name: 'ダナン空港',
  nameEn: 'Da Nang Airport',
  isAirport: true,
};

describe('normalizePlaceName', () => {
  it('drops the spaces at both ends and joins the spaces between words into one', () => {
    expect(normalizePlaceName('  Da   Nang \t Airport  ')).toBe('da nang airport');
  });

  it('treats the ideographic space U+3000 as a space', () => {
    expect(normalizePlaceName('　ダナン　空港　')).toBe(normalizePlaceName('ダナン 空港'));
  });

  it('ignores case and accents, and turns đ and Đ into d', () => {
    expect(normalizePlaceName('SÂN BAY ĐÀ NẴNG')).toBe('san bay da nang');
    expect(normalizePlaceName('sân bay đà nẵng')).toBe('san bay da nang');
    expect(normalizePlaceName('Aéroport de Da Nang')).toBe('aeroport de da nang');
  });

  it('reads the same text in NFC and in NFD as one', () => {
    expect(normalizePlaceName('Huế'.normalize('NFD'))).toBe(
      normalizePlaceName('Huế'.normalize('NFC')),
    );
  });
});

describe('matchPlace', () => {
  it('finds the place whose name in the language of the page is the text', () => {
    expect(matchPlace('Huế', PLACES_VI)).toBe(HUE_VI);
  });

  it('finds the place whose English name is the text', () => {
    expect(matchPlace('hoi an', PLACES_VI)).toBe(HOI_AN_VI);
  });

  it('finds no place for a text that is only part of a name', () => {
    expect(matchPlace('Hội', PLACES_VI)).toBeUndefined();
  });

  it('finds no place for an empty field', () => {
    expect(matchPlace('   ', PLACES_VI)).toBeUndefined();
    expect(matchPlace('', [{ name: '', nameEn: '', isAirport: false }])).toBeUndefined();
  });
});

describe('matchAirport', () => {
  it('AC5 knows "Sân bay Đà Nẵng" on /vi', () => {
    expect(matchAirport('Sân bay Đà Nẵng', PLACES_VI)).toBe(true);
  });

  it('AC5 knows "da nang airport", in English, on /vi and on /ja', () => {
    expect(matchAirport('da nang airport', PLACES_VI)).toBe(true);
    expect(matchAirport('da nang airport', [DA_NANG_AIRPORT_JA])).toBe(true);
  });

  it('AC5 knows the airport typed with no accents, other case and extra spaces', () => {
    expect(matchAirport('  san bay  DA NANG ', PLACES_VI)).toBe(true);
    expect(matchAirport('ダナン空港　', [DA_NANG_AIRPORT_JA])).toBe(true);
  });

  it('AC5 does not take a place that is no airport', () => {
    expect(matchAirport('Huế', PLACES_VI)).toBe(false);
  });

  it('AC5 does not take a text that is no place', () => {
    expect(matchAirport('Da Nang', PLACES_VI)).toBe(false);
    expect(matchAirport('Four Seasons The Nam Hai', PLACES_VI)).toBe(false);
    expect(matchAirport('', PLACES_VI)).toBe(false);
  });
});
