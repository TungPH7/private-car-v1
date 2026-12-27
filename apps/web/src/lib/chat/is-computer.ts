/** The user agents of phones and tablets. */
const MOBILE_USER_AGENT = /Android|iPhone|iPad|iPod|Mobile/i;
const MAC_USER_AGENT = /Macintosh/;

/**
 * Whether the visitor is on a computer, where the LINE app takes no message from a link (AC14 of PCAR-152). An iPad says
 * it is a Mac, and no Mac has a touch screen, so the touch points tell them apart.
 */
export function isComputer({
  userAgent,
  maxTouchPoints,
}: Pick<Navigator, 'userAgent' | 'maxTouchPoints'>): boolean {
  if (MOBILE_USER_AGENT.test(userAgent)) return false;
  return !(MAC_USER_AGENT.test(userAgent) && maxTouchPoints > 1);
}
