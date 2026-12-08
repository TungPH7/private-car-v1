import { revalidateTag } from 'next/cache';

import { env } from '~/config/env/server';
import { logger } from '~/lib/logger/app-logger';
import {
  isAuthorizedRevalidation,
  MAX_REVALIDATION_TAGS,
  parseRevalidationTags,
  REVALIDATION_TAGS,
} from '~/lib/site-settings/revalidation';

/**
 * The revalidation webhook of the web: `POST /api/revalidate` (API Contract "Webhook làm mới của web" of the plan of
 * PCAR-8, NFR5, NFR12). The api calls it when it starts and after the holiday theme changes, with
 * `Authorization: Bearer <REVALIDATE_SECRET>` and `{ tags }`. The tags it names expire at once, so the next page reads
 * the brand and the theme from the api again (AC30). No version in the path: it is the internal route between two apps
 * deployed together (ADR-0006).
 *
 * The checks run in this order, so a caller without the secret learns nothing of the tags:
 * 1. the web has a usable secret, or 503 `NOT_CONFIGURED` (the server logged ERROR when it started);
 * 2. the header holds that secret, compared in constant time, or 401 `UNAUTHORIZED`;
 * 3. the body names 1 to 10 distinct tags of the allow list, or 400 `INVALID_TAGS`, and then no tag expires at all.
 */

type RevalidateErrorCode = 'UNAUTHORIZED' | 'INVALID_TAGS' | 'NOT_CONFIGURED';

interface RevalidateError {
  readonly status: number;
  readonly code: RevalidateErrorCode;
  readonly message: string;
}

const NOT_CONFIGURED: RevalidateError = {
  status: 503,
  code: 'NOT_CONFIGURED',
  message: 'The web has no usable REVALIDATE_SECRET.',
};

const UNAUTHORIZED: RevalidateError = {
  status: 401,
  code: 'UNAUTHORIZED',
  message: 'The Authorization header does not hold the secret of the webhook.',
};

const INVALID_TAGS: RevalidateError = {
  status: 400,
  code: 'INVALID_TAGS',
  message: `The body must be { "tags": [...] } with 1 to ${MAX_REVALIDATION_TAGS} distinct tags of: ${REVALIDATION_TAGS.join(', ')}.`,
};

/** Stale values are never served: the next request blocks until it reads the api again. */
const EXPIRE_NOW = { expire: 0 };

/** The only method of the webhook, for the `Allow` header of a 405. */
const ALLOWED_METHOD = 'POST';

function refuse({ status, code, message }: RevalidateError): Response {
  logger.warn('revalidate.refused', { code });
  return Response.json({ error: { code, message } }, { status });
}

/** The JSON of the body, or `undefined` when it is not JSON. */
async function readJson(request: Request): Promise<unknown> {
  try {
    return (await request.json()) as unknown;
  } catch {
    return undefined;
  }
}

export async function POST(request: Request): Promise<Response> {
  const secret = env.REVALIDATE_SECRET;
  if (!secret) return refuse(NOT_CONFIGURED);
  if (!isAuthorizedRevalidation(request.headers.get('authorization'), secret)) {
    return refuse(UNAUTHORIZED);
  }

  const tags = parseRevalidationTags(await readJson(request));
  if (!tags) return refuse(INVALID_TAGS);

  for (const tag of tags) revalidateTag(tag, EXPIRE_NOW);
  logger.info('revalidate.done', { tags });
  return Response.json({ revalidated: tags });
}

/**
 * Every other method answers 405 with `Allow: POST`. Exported, since Next would otherwise answer OPTIONS with 204, and
 * its own 405 has no `Allow` header (RFC 9110).
 */
function methodNotAllowed(): Response {
  return new Response(null, { status: 405, headers: { Allow: ALLOWED_METHOD } });
}

export {
  methodNotAllowed as DELETE,
  methodNotAllowed as GET,
  methodNotAllowed as HEAD,
  methodNotAllowed as OPTIONS,
  methodNotAllowed as PATCH,
  methodNotAllowed as PUT,
};
