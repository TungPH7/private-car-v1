import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { server } from '@/testing/msw/server';

import { imageSrcOf, uploadImage } from './images';

// The upload of an image (API Contract "Ảnh" of docs/specs/PCAR-52/plan.md): POST /api/v1/admin/images, with
// image:upload, as multipart/form-data with one part "file" → 201 UploadedImage.

/** A made-up 32-hex image key, as the api names a stored image. */
const IMAGE_HEX = 'fedcba9876543210fedcba9876543210';

const UPLOADED = {
  id: '0193c1f4-7b9a-7a3c-8d2e-aa1c98dead10',
  key: IMAGE_HEX,
  width: 2048,
  height: 1365,
};

function jpeg(name = 'beach.jpg') {
  return new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], name, { type: 'image/jpeg' });
}

describe('uploadImage', () => {
  it('sends the file as the part "file" of a multipart form, and reads the image the api made', async () => {
    let body = '';
    let contentType: string | null = null;
    server.use(
      http.post('*/v1/admin/images', async ({ request }) => {
        contentType = request.headers.get('content-type');
        // The raw body: the FormData of the test runtime cannot read back a File of jsdom, and loses its name.
        body = await request.text();
        return HttpResponse.json(UPLOADED, { status: 201 });
      }),
    );

    expect(await uploadImage(jpeg())).toEqual(UPLOADED);
    expect(contentType).toMatch(/^multipart\/form-data; boundary=/);
    expect(body).toMatch(/Content-Disposition: form-data; name="file"; filename="[^"]+"/);
    expect(body).toContain('Content-Type: image/jpeg');
  });

  it('refuses an answer whose key is not the 32 hex characters of the contract', async () => {
    server.use(
      http.post('*/v1/admin/images', () =>
        HttpResponse.json({ ...UPLOADED, key: '../../etc/passwd' }, { status: 201 }),
      ),
    );

    await expect(uploadImage(jpeg())).rejects.toMatchObject({ kind: 'validation' });
  });

  it('hands back the code of a 400 of the api', async () => {
    server.use(
      http.post('*/v1/admin/images', () =>
        HttpResponse.json({ code: 'IMAGE_UNREADABLE' }, { status: 400 }),
      ),
    );

    await expect(uploadImage(jpeg())).rejects.toMatchObject({
      status: 400,
      code: 'IMAGE_UNREADABLE',
    });
  });

  it('is not sent again on a 503, as an upload is no idempotent request', async () => {
    let calls = 0;
    server.use(
      http.post('*/v1/admin/images', () => {
        calls += 1;
        return HttpResponse.json({ code: 'IMAGE_STORAGE_UNAVAILABLE' }, { status: 503 });
      }),
    );

    await expect(uploadImage(jpeg())).rejects.toMatchObject({ status: 503 });
    expect(calls).toBe(1);
  });

  it('stops when its signal aborts', async () => {
    const controller = new AbortController();
    server.use(http.post('*/v1/admin/images', () => new Promise<never>(() => undefined)));

    const upload = uploadImage(jpeg(), controller.signal);
    controller.abort();

    await expect(upload).rejects.toMatchObject({ kind: 'canceled' });
  });
});

describe('imageSrcOf', () => {
  it('is the normalized JPEG of the key, read through the api of the admin', () => {
    expect(imageSrcOf(IMAGE_HEX)).toBe(`http://localhost:3000/v1/media/${IMAGE_HEX}.jpg`);
  });
});
