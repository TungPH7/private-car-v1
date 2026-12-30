// The fleet of the stub api of the measurement server (NFR1 of PCAR-154; its plan, Testing), in the shapes of the API
// Contracts "Loại xe công khai" and "Tài xế công khai": the two vehicle types, all filled in, so /en/cars is measured
// with every block and a photo as heavy as a real one, and three drivers. The numbers are those of the design, the
// drivers are made up, as those of the Development seed, and no photo is of a real car or person.
import { imageRef } from './stub-routes.mjs';

/** The language of the texts, which the api gives for a language with no text of its own. */
const TEXT_LOCALE = 'en';
const inEnglish = (text) => ({ text, locale: TEXT_LOCALE });

const AMENITIES = ['air-conditioning', 'bottled-water', 'phone-charger', 'wifi', 'child-seat'];

const VEHICLE_TYPES = Object.freeze([
  {
    code: 'seat-4',
    seats: 4,
    passengers: 3,
    image: imageRef('car-seat-4'),
    model: inEnglish('Toyota Vios, Hyundai Accent or similar'),
    largeSuitcases: 2,
    smallBags: 2,
    amenities: AMENITIES,
  },
  {
    code: 'seat-7',
    seats: 7,
    passengers: 6,
    image: imageRef('car-seat-7'),
    model: inEnglish('Toyota Innova, Mitsubishi Xpander or similar'),
    largeSuitcases: 3,
    smallBags: 3,
    amenities: AMENITIES,
  },
]);

const driver = (id, firstName, image, languages, drivingSince, homePlace) => ({
  id,
  firstName,
  photo: imageRef(image),
  languages,
  drivingSince,
  homePlace,
  highlight: inEnglish('Knows every bend of the Hai Van Pass.'),
  introduction: inEnglish('A made-up driver of the measurement server, who drives the coast road.'),
});

const DRIVERS = Object.freeze([
  driver(
    '01970000-0000-7000-8000-000000000401',
    'Demo An',
    'stop-marble-mountains',
    ['en', 'vi'],
    2012,
    'hue',
  ),
  driver(
    '01970000-0000-7000-8000-000000000402',
    'Demo Bình',
    'stop-my-khe-beach',
    ['vi', 'ko'],
    2016,
    'da-nang',
  ),
  driver(
    '01970000-0000-7000-8000-000000000403',
    'Demo Chi',
    'tour-cover',
    ['vi', 'fr'],
    2019,
    'hoi-an',
  ),
]);

/** The response of `GET /api/v1/vehicle-types?locale=`. */
export const vehicleTypeList = (locale) => ({ locale, vehicleTypes: VEHICLE_TYPES });

/** The response of `GET /api/v1/drivers?locale=`. */
export const driverList = (locale) => ({ locale, drivers: DRIVERS });
