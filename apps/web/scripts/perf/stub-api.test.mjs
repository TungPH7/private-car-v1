// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { siteSettingsSchema } from '../../src/lib/site-settings/site-settings-schema';
import { handleStubRequest, SITE_SETTINGS_PATH } from './stub-api.mjs';

/** Calls the handler of the stub with a request of `method` and `url`, and returns what it answered. */
function call(method, url) {
  const answer = { status: 0, headers: {}, body: '' };
  handleStubRequest(
    { method, url },
    {
      writeHead(status, headers) {
        answer.status = status;
        answer.headers = headers;
      },
      end(body) {
        answer.body = body;
      },
    },
  );
  return answer;
}

describe('handleStubRequest', () => {
  it('answers the site settings of the API Contract, with all six contact channels', () => {
    const answer = call('GET', SITE_SETTINGS_PATH);

    expect(answer.status).toBe(200);
    expect(answer.headers['Cache-Control']).toBe('no-cache');
    const settings = siteSettingsSchema.parse(JSON.parse(answer.body));
    expect(Object.keys(settings.contactChannels).sort()).toEqual([
      'kakaotalk',
      'line',
      'messenger',
      'phone',
      'whatsapp',
      'zalo',
    ]);
  });

  it('answers the 404 problem of the api to any other request', () => {
    const answer = call('POST', SITE_SETTINGS_PATH);

    expect(answer.status).toBe(404);
    expect(answer.headers['Content-Type']).toBe('application/problem+json');
    expect(JSON.parse(answer.body)).toMatchObject({ status: 404, instance: SITE_SETTINGS_PATH });
  });
});
