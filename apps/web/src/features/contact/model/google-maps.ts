/** The page of Google Maps that searches a place: a plain link, which works when the frame of the map is blocked. */
const GOOGLE_MAPS_SEARCH_URL = 'https://www.google.com/maps/search/';

/** The link "Open in Google Maps" of an address (AC11, USR-INFO02.7), which opens the app on a phone. */
export function googleMapsUrlOf(address: string): string {
  return `${GOOGLE_MAPS_SEARCH_URL}?api=1&query=${encodeURIComponent(address)}`;
}
