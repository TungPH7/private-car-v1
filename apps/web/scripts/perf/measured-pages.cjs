// The pages that `perf:lighthouse` (PCAR-32) and `perf:smoothness` (PCAR-33) measure, one list for both, with the
// thresholds of AC39 and AC40 of PCAR-8 (AC32 of PCAR-52):
// - /en, and /ja, whose text uses the fonts of the system (AC16 of PCAR-8): the home page, with the message bar;
// - the page of the route of the stub api that has every block of NFR8 of PCAR-52 (PCAR-69), in English, the one
//   language the stub has it in.
// CommonJS, so the Lighthouse CI configs can read it when Lighthouse CI loads them.

/** The slug of the route of the stub api with every block, in English (stub-api.mjs). */
const MEASURED_ROUTE_SLUG = 'da-nang-airport-to-hoi-an';

/** The measured pages, in the order both scripts measure them. */
const MEASURED_PATHS = Object.freeze(['/en', '/ja', `/en/routes/${MEASURED_ROUTE_SLUG}`]);

module.exports = { MEASURED_ROUTE_SLUG, MEASURED_PATHS };
