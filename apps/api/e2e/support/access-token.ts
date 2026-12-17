import { createHmac, randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// A valid access token of an account without any permission, as the api issues to a CUSTOMER (V20 gives that role no
// permission, so its scope is empty), for the tests of a 403. No environment has such an account, so the token is
// signed here with the key of the api this machine starts: APP_AUTH_JWT_SECRET, from the environment of the run or
// from apps/api/.env, which the dev command of the api reads in that order. Only the tests tagged @local may use it:
// the key of Development or Staging is not on this machine. Playwright runs from the repository root.
// adminAccessToken signs a token the same way with the permissions a test names, so that a @local test can read what
// the admin reads, such as the places, and show that a refused request changed nothing.

export type CustomerToken = { ok: true; token: string } | { ok: false; reason: string };

/** The default of app.auth.issuer in application.yml. */
const DEFAULT_ISSUER = 'learn-postgresql-api';

const NO_SECRET =
  'No signing key of the local api: set APP_AUTH_JWT_SECRET in apps/api/.env, so the api and this test share it';

/** `NAME=value` lines of a dotenv file; quotes around a value are dropped. */
function readDotenv(file: string): Record<string, string> {
  if (!existsSync(file)) return {};
  const values: Record<string, string> = {};
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (match?.[1] !== undefined && match[2] !== undefined) {
      values[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
    }
  }
  return values;
}

const base64url = (value: string | Buffer) => Buffer.from(value).toString('base64url');

/** An HS256 access token with the claims of TokenService, for an account whose role has no permission. */
export function customerAccessToken(
  env: Readonly<Record<string, string | undefined>> = process.env,
  dotenvFile = join(process.cwd(), 'apps', 'api', '.env'),
): CustomerToken {
  return signedAccessToken('CUSTOMER', [], env, dotenvFile);
}

/** An HS256 access token with the claims of TokenService, for an ADMIN account with only the given permissions. */
export function adminAccessToken(
  permissions: readonly string[],
  env: Readonly<Record<string, string | undefined>> = process.env,
  dotenvFile = join(process.cwd(), 'apps', 'api', '.env'),
): CustomerToken {
  return signedAccessToken('ADMIN', permissions, env, dotenvFile);
}

function signedAccessToken(
  roleName: string,
  permissions: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
  dotenvFile: string,
): CustomerToken {
  const dotenv = readDotenv(dotenvFile);
  const secret = env['APP_AUTH_JWT_SECRET'] || dotenv['APP_AUTH_JWT_SECRET'];
  if (!secret) return { ok: false, reason: NO_SECRET };
  const issuer = env['APP_AUTH_ISSUER'] || dotenv['APP_AUTH_ISSUER'] || DEFAULT_ISSUER;

  const now = Math.floor(Date.now() / 1000);
  const userId = randomUUID();
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const claims = base64url(
    JSON.stringify({
      iss: issuer,
      sub: userId,
      jti: randomUUID(),
      iat: now,
      exp: now + 300,
      userId,
      roleName,
      scope: permissions.join(' '),
    }),
  );
  const signature = base64url(createHmac('sha256', secret).update(`${header}.${claims}`).digest());
  return { ok: true, token: `${header}.${claims}.${signature}` };
}
