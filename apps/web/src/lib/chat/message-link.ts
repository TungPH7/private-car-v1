/**
 * The link that opens WhatsApp with a message (NFR12 of PCAR-52, NFR11 of PCAR-104): the link of the configuration,
 * https://wa.me/<number>, whose number is checked, and the message, encoded, as its only parameter, so what the guest
 * typed or chose stays inside `text`.
 */
export function whatsAppMessageUrl(whatsAppHref: string, message: string): string {
  return `${whatsAppHref}?text=${encodeURIComponent(message)}`;
}
