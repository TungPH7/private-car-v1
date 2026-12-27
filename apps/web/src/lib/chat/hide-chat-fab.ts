/** On <html> while the button that sends a WhatsApp form is on the screen: components.css hides the floating button. */
const IN_VIEW_ATTRIBUTE = 'data-whatsapp-form-in-view';

/**
 * The `ref` of the button that sends a WhatsApp form, on the home page, on the page of a tour and on the one of the
 * hourly car hire (AC16 of PCAR-152): the floating contact button hides while this one is on the screen, and comes back
 * once it is out of it. An attribute of <html>, as the form and the floating button share no parent but the page.
 */
export function hideChatFabInView(button: HTMLElement | null): (() => void) | undefined {
  if (button === null) return undefined;
  const root = document.documentElement;
  const observer = new IntersectionObserver((entries) => {
    const latest = entries.at(-1);
    if (latest !== undefined) root.toggleAttribute(IN_VIEW_ATTRIBUTE, latest.isIntersecting);
  });
  observer.observe(button);
  return () => {
    observer.disconnect();
    root.removeAttribute(IN_VIEW_ATTRIBUTE);
  };
}
