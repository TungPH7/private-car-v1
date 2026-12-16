import { mediaKeyOf } from '~/lib/media/media-url';
import { readMedia } from '~/lib/media/read-media';

/**
 * The images of the web: `GET /media/{key}.jpg` (NFR5, NFR13, NFR14 of the SPEC of PCAR-52; API Contract "Ảnh" and
 * section "Ảnh", "Đọc ảnh" of its plan). The path of every image in HTML and `next/image`, and, absolute, of `og:image`
 * and JSON-LD; visitors never see a URL of the bucket or of the api.
 *
 * - The file name must be 32 lowercase hex digits then `.jpg`, with no query: any other request answers 404 and never
 *   reaches the api, so this public host cannot read another path of the api.
 * - Then the web reads the bytes from `GET /api/v1/media/{key}.jpg` on its API_URL, and passes on only those bytes: no
 *   path, query or header of the request goes to the api, and no header of the api comes back, its
 *   `X-Robots-Tag: noindex` included (SEO section of the SPEC: the images may be indexed when the flag is on).
 * - The key changes when the image changes, so the image is cached for a year. A missing image is cached for a minute,
 *   and a failure of the api is never cached.
 *
 * `proxy.ts` skips every path with a dot, so these paths do not go through the routing of languages. Next answers HEAD
 * with this GET without the body, and every other method with 405. Next 16 drops the `Content-Length` of every
 * response of a route handler (`FORBIDDEN_HEADERS` of `next/dist/server/send-response.js`) and sends the body chunked,
 * so the image goes without it.
 */

const IMAGE_HEADERS = {
  'Content-Type': 'image/jpeg',
  'Cache-Control': 'public, max-age=31536000, immutable',
  'X-Content-Type-Options': 'nosniff',
} as const;

const NOT_FOUND_HEADERS = { 'Cache-Control': 'public, max-age=60' } as const;

const BAD_GATEWAY_HEADERS = { 'Cache-Control': 'no-store' } as const;

function notFound(): Response {
  return new Response(null, { status: 404, headers: NOT_FOUND_HEADERS });
}

/**
 * Whether the URL has a query: an image has one URL only. Next drops a lone `?` before the handler runs, which leaves
 * the same URL.
 */
function hasQuery(request: Request): boolean {
  return new URL(request.url).search !== '';
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ file: string }> },
): Promise<Response> {
  const { file } = await params;
  const key = mediaKeyOf(file);
  if (key === null || hasQuery(request)) return notFound();

  const read = await readMedia(key);
  switch (read.status) {
    case 'found':
      return new Response(read.bytes, { status: 200, headers: IMAGE_HEADERS });
    case 'not-found':
      return notFound();
    case 'failed':
      return new Response(null, { status: 502, headers: BAD_GATEWAY_HEADERS });
  }
}
