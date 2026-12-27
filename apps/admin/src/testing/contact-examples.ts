/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** The channels, as the features name them: this layer imports none. */
type Channel = 'whatsapp' | 'zalo' | 'messenger' | 'kakaotalk' | 'line' | 'wechat' | 'phone';

interface LinkExample {
  name: string;
  channel: Channel;
  value: string;
  message?: string;
  /** The link in the HTML of the web. */
  href: string;
  /** The link a click opens on a computer in its place: LINE with a message. */
  desktopHref?: string;
}

interface ContactExamples {
  links: LinkExample[];
  channelValues: { channel: Channel; value: string; accepted: boolean }[];
  mapEmbedUrls: { value: string; accepted: boolean }[];
}

/**
 * The examples that the tests of web, admin and api all read, so the three apps agree on the links and the values. They
 * are read from disk when a test runs, never imported: the image of the admin builds src without e2e/ (PCAR-199).
 */
export const contactExamples = JSON.parse(
  readFileSync(
    resolve(import.meta.dirname, '../../../../e2e/contract/contact-examples.json'),
    'utf8',
  ),
) as ContactExamples;
