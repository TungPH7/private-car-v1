import { type ContentLocale } from '@/config/content-locales';
import { type VehicleType } from '@/features/routes/api/routes';

/**
 * The name of each vehicle type as the web says it, fixed in the MVP: what the form shows read only (ADM-FLT02.3), and
 * what the pages of the admin call a car. The web and the api have the same names, e2e/contract/vehicle-types.json.
 */
export const VEHICLE_TYPE_NAMES: Readonly<
  Record<VehicleType, Readonly<Record<ContentLocale, string>>>
> = {
  'seat-4': {
    en: '4-seat car',
    vi: 'Xe 4 chỗ',
    ko: '4인승 차량',
    zh: '4座车',
    ja: '4人乗りの車',
    fr: 'Voiture de 4 places',
  },
  'seat-7': {
    en: '7-seat car',
    vi: 'Xe 7 chỗ',
    ko: '7인승 차량',
    zh: '7座车',
    ja: '7人乗りの車',
    fr: 'Voiture de 7 places',
  },
};
