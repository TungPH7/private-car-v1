import { useMutation } from '@tanstack/react-query';
import { z } from 'zod';

import { env } from '@/config/env';
import { api } from '@/lib/api/api';
import { API_ENDPOINTS, mediaPath } from '@/lib/api/endpoints';

// The upload of an image (API Contract "Ảnh" of docs/specs/PCAR-52/plan.md), with image:upload:
// - POST /api/v1/admin/images, multipart/form-data with one part "file" → 201 UploadedImage. The api normalizes the
//   image, stores it, and keeps it unattached until a place or a route is saved with its id (imageId, coverImageId).
// - 400 IMAGE_TYPE_UNSUPPORTED, IMAGE_DIMENSIONS_TOO_LARGE, IMAGE_UNREADABLE; 413 IMAGE_TOO_LARGE, also from the Caddy
//   of the admin above 11 MB; 503 IMAGE_STORAGE_UNAVAILABLE. model/image-file-rules.ts turns each into what the field
//   says. A POST is never sent again by the api client, so a failed upload costs one request.

/** The part of the multipart form that holds the file. */
const FILE_PART = 'file';

/**
 * How long an upload may take. Above the 15 s of the api client: the api lets a request wait up to 30 s for its turn,
 * then gives the image up to 10 s to decode, before the time to send 10 MB on a slow line.
 */
const UPLOAD_TIMEOUT_MS = 60_000;

const uploadedImageSchema = z.object({
  id: z.string().min(1),
  // The key names the object of the image; anything but 32 lowercase hex characters is not the contract.
  key: z.string().regex(/^[0-9a-f]{32}$/),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

export type UploadedImage = z.infer<typeof uploadedImageSchema>;

/** Uploads an image, to the images of the web unless `path` says where else, such as the portraits of the drivers. */
export function uploadImage(
  file: File,
  signal?: AbortSignal,
  path: string = API_ENDPOINTS.adminImages,
): Promise<UploadedImage> {
  const form = new FormData();
  form.append(FILE_PART, file);
  // No Content-Type of our own: the browser writes multipart/form-data with its boundary.
  return api.post(path, form, {
    schema: uploadedImageSchema,
    timeout: UPLOAD_TIMEOUT_MS,
    ...(signal ? { signal } : {}),
  });
}

/** The URL of a stored image: the normalized JPEG of its key, read through the api of the admin, as a route lists it. */
export function imageSrcOf(key: string): string {
  return `${env.apiUrl}${mediaPath(key)}`;
}

export interface UploadImageVariables {
  file: File;
  signal: AbortSignal;
}

/** Uploads an image the moment it is chosen (ADM-ROUT02.14, ADM-ROUT04.8). The field says what a failure was. */
export function useUploadImage(path?: string) {
  return useMutation({
    mutationFn: ({ file, signal }: UploadImageVariables) => uploadImage(file, signal, path),
    meta: { skipGlobalError: true },
  });
}
