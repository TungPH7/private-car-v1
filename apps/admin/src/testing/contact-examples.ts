import examples from '../../../../e2e/contract/contact-examples.json';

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

/** The examples that the tests of web, admin and api all read, so the three apps agree on the links and the values. */
export const contactExamples = examples as ContactExamples;
