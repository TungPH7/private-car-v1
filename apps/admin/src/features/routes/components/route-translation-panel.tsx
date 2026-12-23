import { useTranslation } from 'react-i18next';

import { type ContentLocale } from '@/config/content-locales';

import { TranslationFields } from './translation-fields';
import { useRouteFieldText } from './use-route-field-text';
import { type RouteFormModel } from './use-route-form';

interface RouteTranslationPanelProps {
  form: RouteFormModel;
  locale: ContentLocale;
}

// The fields of one language of a route (ADM-ROUT02.17–.24), in the panel of its tab.
export function RouteTranslationPanel({ form, locale }: RouteTranslationPanelProps) {
  const { t } = useTranslation('routes');
  const text = useRouteFieldText(form.image.error);
  const linesPlaceholder = t('form.linesPlaceholder');

  return (
    <TranslationFields
      locale={locale}
      values={form.values.translations[locale]}
      slugPath="/routes/"
      slugRedirects={form.slugRedirects(locale)}
      placeholders={{
        name: t('form.namePlaceholder'),
        included: linesPlaceholder,
        excluded: linesPlaceholder,
      }}
      idOf={form.idOf}
      labelOf={(part) => text.labelOf(`translations.${locale}.${part}`)}
      errorOf={(field) => {
        const error = form.errorOf(field);
        return error ? text.messageOf({ field, locale, error }) : undefined;
      }}
      onStatus={(status) => form.setStatus(locale, status)}
      onText={(part, value) => form.setText(locale, part, value)}
    />
  );
}
