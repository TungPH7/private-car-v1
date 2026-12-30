import { type ImageSource } from '@/features/images/components/use-image-upload';
import { API_ENDPOINTS } from '@/lib/api/endpoints';

import { StoredDriverPhoto } from './driver-photo';

/** The portraits of the drivers live apart from the images of the web, which anyone can read (NFR10 of PCAR-154). */
export const DRIVER_PHOTO_SOURCE: ImageSource = {
  uploadPath: API_ENDPOINTS.adminDriverPhotos,
  StoredImage: StoredDriverPhoto,
};
