import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import type { ContactChannel } from '~/lib/site-settings/site-settings-schema';

interface LinkExample {
  name: string;
  channel: ContactChannel;
  value: string;
  message?: string;
  href: string;
  desktopHref?: string;
}

interface ContactExamples {
  links: LinkExample[];
  channelValues: { channel: ContactChannel; value: string; accepted: boolean }[];
  emails: { value: string; accepted: boolean }[];
  mapEmbedUrls: { value: string; accepted: boolean }[];
}

/** The examples that the tests of web, admin and api all read, so the three apps agree on the links and the values. */
export const contactExamples = JSON.parse(
  readFileSync(
    resolve(import.meta.dirname, '../../../../e2e/contract/contact-examples.json'),
    'utf8',
  ),
) as ContactExamples;
