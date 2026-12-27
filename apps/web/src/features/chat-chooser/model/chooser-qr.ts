import { getImageProps } from 'next/image';

import { mediaPath } from '~/lib/media/media-url';
import { type ImageRef } from '~/lib/routes/route-schema';

/** The width of the QR code in the app chooser, `--qr-w`: 8.75rem (USR-BOOK01.6 of PCAR-152). */
const QR_WIDTH = 140;

/** The QR code of WeChat, ready for an `<img>`, with the shape of the image (AC24). */
export interface ChooserQr {
  readonly src: string;
  readonly srcSet: string | undefined;
  readonly width: number;
  readonly height: number;
}

/**
 * The QR code for the app chooser. The server works out the addresses of `next/image`, so the script of the chooser
 * needs no `next/image` of its own (NFR1).
 */
export function chooserQrOf(image: ImageRef | null): ChooserQr | null {
  if (image === null) return null;
  const { props } = getImageProps({
    src: mediaPath(image.key),
    alt: '',
    width: QR_WIDTH,
    height: Math.round((QR_WIDTH * image.height) / image.width),
  });
  return {
    src: props.src,
    srcSet: props.srcSet,
    width: Number(props.width),
    height: Number(props.height),
  };
}
