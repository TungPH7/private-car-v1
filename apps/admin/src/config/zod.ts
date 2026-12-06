import { z } from 'zod';

/**
 * Turns off the JIT of zod (PCAR-29). Zod 4 compiles a fast parser for each object schema with `new Function`, after a
 * probe that calls it once. The CSP of the admin (apps/admin/Caddyfile) has no 'unsafe-eval', so that probe is a CSP
 * violation, which the browser reports in the console even though zod catches it and falls back. With `jitless`, zod
 * skips the probe and parses without generated code.
 *
 * Zod decides when a schema is created, and most schemas are created when their module loads, so main.tsx imports this
 * module before any other.
 */
z.config({ jitless: true });
