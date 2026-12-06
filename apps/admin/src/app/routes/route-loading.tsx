import { useTranslation } from 'react-i18next';

// The HydrateFallback of a lazy route: what the first paint shows in its place while its chunk loads. Inside the
// frame the frame paints around it at once; the sign-in page shows it alone. Without one, React Router renders nothing
// there and warns in the console.
export function RouteLoading() {
  const { t } = useTranslation();
  return <p role="status">{t('state.loading')}</p>;
}
