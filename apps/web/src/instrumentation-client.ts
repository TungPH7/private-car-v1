import * as z from 'zod';

/**
 * The client entry of Next (`instrumentation-client.ts`): it runs before the code of the app in the browser.
 *
 * Zod builds a fast parser of each object schema with `new Function`, and first probes whether it may with
 * `new Function("")`. The CSP of production allows no eval (`script-src 'self' 'unsafe-inline'`,
 * config/security-headers.ts), and Firefox logs the blocked probe as an error of the console even though Zod catches
 * it (AC7 of PCAR-8). Jitless, Zod neither probes nor compiles: it parses the same, with no eval and no CSP violation.
 * Zod reads this setting when a schema is built, so it is set here, before any module of the app builds one.
 */
z.config({ jitless: true });
