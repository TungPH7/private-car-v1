import { type ReactNode, useCallback } from 'react';

import { Icon } from '@/components/icon/icon';
import { type StoredImageProps } from '@/features/images/components/use-image-upload';

import { useDriverPhoto } from '../api/drivers';

interface DriverPhotoProps extends StoredImageProps {
  /** What stands in place of the photo until it is there, or when it does not load. */
  placeholder: ReactNode;
}

// The portrait of a driver. The api gives it to the session alone, as a hidden driver has one too (NFR10 of PCAR-154),
// so an <img> cannot read its URL: the photo comes with the token, and the <img> draws it from an object URL.
export function DriverPhoto({ imageKey, className, alt, placeholder }: DriverPhotoProps) {
  const { data: photo } = useDriverPhoto(imageKey);

  /** Gives the photo its object URL, freed once the image leaves the page or takes another photo. */
  const draw = useCallback(
    (image: HTMLImageElement | null) => {
      if (image === null || photo === undefined) return undefined;
      const url = URL.createObjectURL(photo);
      image.src = url;
      return () => URL.revokeObjectURL(url);
    },
    [photo],
  );

  if (photo === undefined) return placeholder;
  return <img ref={draw} className={className} alt={alt} />;
}

/** The portrait in the round preview of the form (ADM-FLT04.2). */
export function StoredDriverPhoto(props: StoredImageProps) {
  return (
    <DriverPhoto {...props} placeholder={<Icon name="user" className="upload__empty-icon" />} />
  );
}
