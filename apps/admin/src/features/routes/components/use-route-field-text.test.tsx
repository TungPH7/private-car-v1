import { renderHook } from '@testing-library/react';
import { type PropsWithChildren } from 'react';

import { I18nextProvider } from 'react-i18next';
import { describe, expect, it } from 'vitest';

import { IMAGE_ERROR } from '@/features/images/model/image-file-rules';
import {
  COVER_IMAGE_FIELD_ERROR,
  ROUTE_ERROR,
  type RouteFieldError,
} from '@/features/routes/model/route-form-schema';
import { testI18n } from '@/testing/test-i18n';

import { describedBy, useRouteFieldText } from './use-route-field-text';

// The words of the route form for its fields and their errors (ADM-ROUT02.5): each message names the limit of its own
// field, and each line of the summary names its field, and its language for a field of a tab.

function Wrapper({ children }: PropsWithChildren) {
  return <I18nextProvider i18n={testI18n}>{children}</I18nextProvider>;
}

function text(imageError: Parameters<typeof useRouteFieldText>[0] = null) {
  return renderHook(() => useRouteFieldText(imageError), { wrapper: Wrapper }).result.current;
}

describe('useRouteFieldText', () => {
  it.each<[RouteFieldError, string]>([
    [
      { field: 'translations.en.slug', locale: 'en', error: ROUTE_ERROR.tooLong },
      'English, Slug: At most 100 characters.',
    ],
    [
      { field: 'translations.ko.name', locale: 'ko', error: ROUTE_ERROR.tooLong },
      'Korean, Route name (the H1 of the page): At most 120 characters.',
    ],
    [
      { field: 'translations.fr.seoDescription', locale: 'fr', error: ROUTE_ERROR.tooLong },
      'French, Meta description: At most 320 characters.',
    ],
    [
      { field: 'translations.ja.intro', locale: 'ja', error: ROUTE_ERROR.tooLong },
      'Japanese, Introduction: At most 5,000 characters.',
    ],
    [
      { field: 'translations.vi.excluded', locale: 'vi', error: ROUTE_ERROR.tooManyLines },
      'Vietnamese, Not included in the price: At most 30 lines.',
    ],
    [
      { field: 'stopPlaceIds', locale: null, error: ROUTE_ERROR.tooManyStops },
      'Stops: At most 20 stops.',
    ],
    [
      { field: 'stopPlaceIds[2]', locale: null, error: ROUTE_ERROR.placeGone },
      'Stop 3: This place no longer exists. Choose another place.',
    ],
    [
      { field: null, locale: null, error: ROUTE_ERROR.invalid },
      'Some data is not valid. Reload the page, then try again.',
    ],
  ])('words the summary line of %j as "%s"', (error, line) => {
    expect(text().summaryOf(error)).toBe(line);
  });

  it('says of the cover what its field says', () => {
    expect(text(IMAGE_ERROR.gone).summaryOf(COVER_IMAGE_FIELD_ERROR)).toBe(
      'Cover image: The chosen image can no longer be used. Choose it again.',
    );
  });
});

describe('describedBy', () => {
  it('joins the ids in the page, and gives none when there is none', () => {
    expect(describedBy('hint', false, null, undefined, '', 'error')).toBe('hint error');
    expect(describedBy(false, undefined)).toBeUndefined();
  });
});
