import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { MAX_IMAGE_BYTES } from '@/features/images/model/image-file-rules';
import { UPLOADED_IMAGE } from '@/testing/api-fixtures';
import { server } from '@/testing/msw/server';
import { fireEvent, renderWithProviders, screen, waitFor } from '@/testing/render';
import { testI18n } from '@/testing/test-i18n';

import { ImageUpload } from './image-upload';
import { type ImageSource, type SavedImage, useImageUpload } from './use-image-upload';

// The image field of a place (ADM-ROUT04.8), as ADM-ROUT02.14 draws it for the cover of a route: the preview, Choose
// image, Remove image, the line of limits, and what a refused image says (AC35, AC41). In English (the test i18n)
// unless a test says otherwise. The 160 × 120 preview and the layout below 761px are the E2E's: jsdom does not paint.

const HINT =
  'JPEG or PNG, up to 10 MB. Best about 3,000 px on the long side; the system scales it down to 2,048 px.';
const TYPE_UNSUPPORTED =
  'This image format is not supported. Only JPEG and PNG are accepted. Save the image as a JPEG, then upload it.';
const TOO_LARGE = 'The image is larger than 10 MB.';
const DIMENSIONS_TOO_LARGE =
  'The image is too large. Scale it down to about 3,000 px on the long side, then upload it.';
const UNREADABLE =
  'The image cannot be read; the file may be damaged. Open the image, save it again as a JPEG, then upload it.';
const SAVED: SavedImage = { id: '0193c1f4-7b9a-7a3c-8d2e-aa1c98dead99', key: 'a'.repeat(32) };

/** The field and what a form reads of it: the id it would save, and whether an upload runs. */
function Harness({ saved = null }: { saved?: SavedImage | null }) {
  const upload = useImageUpload(saved);
  return (
    <>
      <ImageUpload
        upload={upload}
        label="Image"
        description="Shown at the stop on a route page. Optional."
        emptyText="No image yet"
      />
      <p data-testid="image-id">{upload.imageId ?? 'none'}</p>
      <p data-testid="uploading">{upload.isUploading ? 'yes' : 'no'}</p>
      <button type="button" onClick={() => upload.reset(null)}>
        Reset
      </button>
    </>
  );
}

function renderField(saved: SavedImage | null = null) {
  return renderWithProviders(<Harness saved={saved} />);
}

function fileOf(type: string, name: string, bytes?: number) {
  const file = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], name, { type });
  if (bytes !== undefined) Object.defineProperty(file, 'size', { value: bytes });
  return file;
}

const JPEG = () => fileOf('image/jpeg', 'beach.jpg');

function input(): HTMLInputElement {
  return screen.getByTestId<HTMLInputElement>('image-upload-input');
}

/** Chooses `file` as the file picker hands it: no filter by type, as a picker that shows every file does. */
function choose(file: File) {
  fireEvent.change(input(), { target: { files: [file] } });
}

function chooseButton() {
  return screen.getByRole('button', { name: /^(Choose image|Change image)$/ });
}

function preview() {
  return screen.queryByRole('img', { name: 'Preview of the image' });
}

function imageId() {
  return screen.getByTestId('image-id');
}

function answerUpload(resolver: Parameters<typeof http.post>[1]) {
  server.use(http.post('*/v1/admin/images', resolver));
}

describe('ImageUpload', () => {
  // ADM-FLT04.2 and ADM-FLT02.2 of PCAR-154: the portrait of a driver in a circle, the photo of a car in 16:10. The
  // sizes are those of components.css, which design-system.test.ts reads.
  it.each([
    [undefined, 'upload'],
    ['round', 'upload upload--round'],
    ['wide', 'upload upload--wide'],
    ['whole', 'upload upload--whole'],
  ] as const)('frames the preview of frame %s with the classes "%s"', (frame, classes) => {
    function Framed() {
      return (
        <ImageUpload
          upload={useImageUpload(SAVED)}
          label="Image"
          description="Shown on the web."
          emptyText="No image yet"
          frame={frame}
        />
      );
    }
    const { container } = renderWithProviders(<Framed />);

    expect(container.querySelector('.upload')?.className).toBe(classes);
    expect(container.querySelector('.upload__preview')).toContainElement(preview());
  });

  it('takes a line of limits and a name of Remove image of its own, as the QR code of WeChat does (ADM-SET03.3)', () => {
    function WithWords() {
      return (
        <ImageUpload
          upload={useImageUpload(SAVED)}
          label="Image"
          description="Shown on the web."
          emptyText="No image yet"
          hint="Take it from WeChat."
          removeLabel="Remove"
        />
      );
    }
    renderWithProviders(<WithWords />);

    expect(chooseButton()).toHaveAccessibleDescription('Take it from WeChat.');
    expect(screen.queryByText(HINT)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove' })).toBeInTheDocument();
  });

  // PCAR-194: the portraits of the drivers have a path of their own, and need a token to be read.
  it('AC16 sends a file where its source says, and draws a stored image as the source does', async () => {
    server.use(
      http.post('*/v1/admin/portraits', () => HttpResponse.json(UPLOADED_IMAGE, { status: 201 })),
    );
    const source: ImageSource = {
      uploadPath: '/v1/admin/portraits',
      StoredImage: ({ imageKey, className, alt }) => (
        <img className={className} alt={alt} src={`stored:${imageKey}`} />
      ),
    };
    function WithSource() {
      const upload = useImageUpload(SAVED, { source, keepsImage: true });
      return (
        <>
          <ImageUpload upload={upload} label="Image" description="A face." emptyText="No image" />
          <p data-testid="image-id">{upload.imageId ?? 'none'}</p>
        </>
      );
    }
    renderWithProviders(<WithSource />);
    expect(preview()).toHaveAttribute('src', `stored:${SAVED.key}`);

    choose(JPEG());
    expect(preview()).toHaveAttribute('src', expect.stringMatching(/^blob:/));
    await waitFor(() => expect(imageId()).toHaveTextContent(UPLOADED_IMAGE.id));

    // A refused file leaves the image just uploaded, which the source draws from now on.
    choose(fileOf('image/webp', 'beach.webp'));
    expect(await screen.findByRole('alert')).toHaveTextContent(TYPE_UNSUPPORTED);
    expect(preview()).toHaveAttribute('src', `stored:${UPLOADED_IMAGE.key}`);
  });

  it('AC15 says what the form finds wrong with it, unless a file was refused', async () => {
    function WithFormError() {
      return (
        <ImageUpload
          upload={useImageUpload(null)}
          label="Image"
          description="A face."
          emptyText="No image"
          fieldError="Add a photo first."
        />
      );
    }
    renderWithProviders(<WithFormError />);
    expect(chooseButton()).toHaveAccessibleDescription(`${HINT} Add a photo first.`);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    choose(fileOf('image/webp', 'beach.webp'));

    expect(await screen.findByRole('alert')).toHaveTextContent(TYPE_UNSUPPORTED);
    expect(screen.queryByText('Add a photo first.')).not.toBeInTheDocument();
  });

  it('shows its label, what it is for, "No image yet", Choose image and the line of limits', () => {
    renderField();

    expect(screen.getByRole('group', { name: 'Image' })).toHaveAccessibleDescription(
      'Shown at the stop on a route page. Optional.',
    );
    expect(screen.getByText('No image yet')).toBeInTheDocument();
    expect(preview()).not.toBeInTheDocument();
    expect(chooseButton()).toHaveTextContent('Choose image');
    expect(screen.queryByRole('button', { name: 'Remove image' })).not.toBeInTheDocument();
    expect(screen.getByText(HINT)).toBeInTheDocument();
    expect(chooseButton()).toHaveAccessibleDescription(HINT);
    expect(imageId()).toHaveTextContent('none');
  });

  it('opens the file picker of JPEG and PNG only from Choose image', async () => {
    const { user } = renderField();
    const click = vi.spyOn(input(), 'click');

    await user.click(chooseButton());

    expect(click).toHaveBeenCalledTimes(1);
    expect(input()).toHaveAttribute('type', 'file');
    expect(input()).toHaveAttribute('accept', 'image/jpeg,image/png');
  });

  it('AC35 previews a chosen JPEG at once from the file, uploads it, then keeps the id the api gave', async () => {
    answerUpload(async () => {
      await delay(50);
      return HttpResponse.json(UPLOADED_IMAGE, { status: 201 });
    });
    renderField();

    choose(JPEG());

    expect(preview()).toHaveAttribute('src', expect.stringMatching(/^blob:/));
    expect(screen.getByRole('status')).toHaveTextContent('Uploading the image…');
    expect(screen.getByTestId('uploading')).toHaveTextContent('yes');
    expect(imageId()).toHaveTextContent('none');

    await waitFor(() => expect(imageId()).toHaveTextContent(UPLOADED_IMAGE.id));
    expect(screen.getByTestId('uploading')).toHaveTextContent('no');
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(chooseButton()).toHaveTextContent('Change image');
    expect(screen.getByRole('button', { name: 'Remove image' })).toBeInTheDocument();
    expect(screen.getByText(HINT)).toBeInTheDocument();
  });

  it('AC35 accepts a PNG', async () => {
    renderField();

    choose(fileOf('image/png', 'map.png'));

    await waitFor(() => expect(imageId()).toHaveTextContent(UPLOADED_IMAGE.id));
  });

  it('AC41 refuses a WebP before it sends anything, with the words of IMAGE_TYPE_UNSUPPORTED', async () => {
    const sent = vi.fn();
    answerUpload(() => {
      sent();
      return HttpResponse.json(UPLOADED_IMAGE, { status: 201 });
    });
    renderField();

    choose(fileOf('image/webp', 'beach.webp'));

    expect(await screen.findByText(TYPE_UNSUPPORTED)).toBeInTheDocument();
    expect(sent).not.toHaveBeenCalled();
    expect(preview()).not.toBeInTheDocument();
    expect(imageId()).toHaveTextContent('none');
    expect(chooseButton()).toHaveAccessibleDescription(`${HINT} ${TYPE_UNSUPPORTED}`);
    expect(screen.getByText(HINT)).toBeInTheDocument();
  });

  it('AC41 refuses a file above 10 MB before it sends anything', async () => {
    const sent = vi.fn();
    answerUpload(() => {
      sent();
      return HttpResponse.json(UPLOADED_IMAGE, { status: 201 });
    });
    renderField();

    choose(fileOf('image/jpeg', 'huge.jpg', MAX_IMAGE_BYTES + 1));

    expect(await screen.findByText(TOO_LARGE)).toBeInTheDocument();
    expect(sent).not.toHaveBeenCalled();
    expect(screen.getByText(HINT)).toBeInTheDocument();
  });

  it.each([
    ['IMAGE_TYPE_UNSUPPORTED', 400, TYPE_UNSUPPORTED],
    ['IMAGE_DIMENSIONS_TOO_LARGE', 400, DIMENSIONS_TOO_LARGE],
    ['IMAGE_UNREADABLE', 400, UNREADABLE],
    ['IMAGE_TOO_LARGE', 413, TOO_LARGE],
  ] as const)(
    'AC41 says what a %s of the api means, and keeps no image',
    async (code, status, words) => {
      answerUpload(() => HttpResponse.json({ code }, { status }));
      renderField();

      choose(JPEG());

      expect(await screen.findByText(words)).toBeInTheDocument();
      expect(preview()).not.toBeInTheDocument();
      expect(imageId()).toHaveTextContent('none');
      expect(screen.getByTestId('uploading')).toHaveTextContent('no');
      expect(screen.getByText(HINT)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Remove image' })).toBeInTheDocument();
    },
  );

  it('says a 413 of Caddy, which has no code, is a file above 10 MB', async () => {
    answerUpload(() => new HttpResponse('Request Entity Too Large', { status: 413 }));
    renderField();

    choose(JPEG());

    expect(await screen.findByText(TOO_LARGE)).toBeInTheDocument();
  });

  it.each([
    [
      'a 403',
      () => HttpResponse.json({ code: 'ACCESS_DENIED' }, { status: 403 }),
      'This account may not upload images.',
    ],
    [
      'a 503',
      () => HttpResponse.json({ code: 'IMAGE_STORAGE_UNAVAILABLE' }, { status: 503 }),
      'The image cannot be stored right now. Choose it again in a few minutes.',
    ],
    [
      'no answer',
      () => HttpResponse.error(),
      'The image was not uploaded. Check the network, then choose the image again.',
    ],
  ])('says what %s means', async (_, resolver, words) => {
    answerUpload(resolver);
    renderField();

    choose(JPEG());

    expect(await screen.findByText(words)).toBeInTheDocument();
    expect(imageId()).toHaveTextContent('none');
  });

  it('AC41 drops a refused image and its message on Remove image', async () => {
    answerUpload(() => HttpResponse.json({ code: 'IMAGE_UNREADABLE' }, { status: 400 }));
    const { user } = renderField();
    choose(JPEG());
    await screen.findByText(UNREADABLE);

    await user.click(screen.getByRole('button', { name: 'Remove image' }));

    expect(screen.queryByText(UNREADABLE)).not.toBeInTheDocument();
    expect(screen.getByText('No image yet')).toBeInTheDocument();
    expect(chooseButton()).toHaveTextContent('Choose image');
    expect(screen.queryByRole('button', { name: 'Remove image' })).not.toBeInTheDocument();
    expect(chooseButton()).toHaveFocus();
  });

  it('AC41 drops the message once another image is chosen, and uploads that one', async () => {
    renderField();
    choose(fileOf('image/webp', 'beach.webp'));
    await screen.findByText(TYPE_UNSUPPORTED);

    choose(JPEG());

    expect(screen.queryByText(TYPE_UNSUPPORTED)).not.toBeInTheDocument();
    await waitFor(() => expect(imageId()).toHaveTextContent(UPLOADED_IMAGE.id));
  });

  it('keeps only the last image chosen while the first one still uploads', async () => {
    answerUpload(async ({ request }) => {
      // The first file is the JPEG, the second the PNG; the first, slower, would answer last.
      const first = (await request.text()).includes('Content-Type: image/jpeg');
      await delay(first ? 200 : 10);
      return HttpResponse.json(
        { ...UPLOADED_IMAGE, id: first ? 'first-image' : 'second-image' },
        { status: 201 },
      );
    });
    renderField();

    choose(JPEG());
    choose(fileOf('image/png', 'map.png'));

    await waitFor(() => expect(imageId()).toHaveTextContent('second-image'));
    await delay(250);
    expect(imageId()).toHaveTextContent('second-image');
  });

  it('stops an upload on Remove image, and keeps no image', async () => {
    answerUpload(async () => {
      await delay(100);
      return HttpResponse.json(UPLOADED_IMAGE, { status: 201 });
    });
    const { user } = renderField();
    choose(JPEG());

    await user.click(screen.getByRole('button', { name: 'Remove image' }));
    await delay(150);

    expect(imageId()).toHaveTextContent('none');
    expect(screen.getByTestId('uploading')).toHaveTextContent('no');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('frees the preview of a file once another one replaces it, and when the field goes', async () => {
    const revoke = vi.spyOn(URL, 'revokeObjectURL');
    const { unmount } = renderField();
    choose(JPEG());
    const first = preview()?.getAttribute('src');
    await waitFor(() => expect(imageId()).toHaveTextContent(UPLOADED_IMAGE.id));

    choose(fileOf('image/png', 'map.png'));
    expect(revoke).toHaveBeenCalledWith(first);
    const second = preview()?.getAttribute('src');
    await waitFor(() => expect(imageId()).toHaveTextContent(UPLOADED_IMAGE.id));

    unmount();
    expect(revoke).toHaveBeenCalledWith(second);
  });

  it('shows the saved image of the place from the api, keeps its id, and drops it on Remove image', async () => {
    const { user } = renderField(SAVED);

    expect(preview()).toHaveAttribute('src', `http://localhost:3000/v1/media/${SAVED.key}.jpg`);
    expect(imageId()).toHaveTextContent(SAVED.id);
    expect(chooseButton()).toHaveTextContent('Change image');

    await user.click(screen.getByRole('button', { name: 'Remove image' }));

    expect(preview()).not.toBeInTheDocument();
    expect(imageId()).toHaveTextContent('none');
  });

  it('starts again from an image of the form, as after a save', async () => {
    const { user } = renderField(SAVED);
    choose(fileOf('image/webp', 'beach.webp'));
    await screen.findByText(TYPE_UNSUPPORTED);

    await user.click(screen.getByRole('button', { name: 'Reset' }));

    expect(screen.queryByText(TYPE_UNSUPPORTED)).not.toBeInTheDocument();
    expect(imageId()).toHaveTextContent('none');
  });

  it('lets the same file be chosen again after it was refused', async () => {
    renderField();
    choose(fileOf('image/webp', 'beach.webp'));
    await screen.findByText(TYPE_UNSUPPORTED);

    expect(input().value).toBe('');
  });

  it('speaks Vietnamese when the admin does', async () => {
    await testI18n.changeLanguage('vi');
    renderField();

    expect(
      screen.getByText(
        'JPEG hoặc PNG, tối đa 10 MB. Nên dùng ảnh có cạnh dài khoảng 3.000 px; hệ thống tự thu nhỏ về 2.048 px.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Chọn ảnh' })).toBeInTheDocument();

    choose(fileOf('image/webp', 'beach.webp'));

    expect(
      await screen.findByText(
        'Định dạng ảnh không hỗ trợ. Chỉ nhận JPEG và PNG. Hãy lưu lại ảnh dạng JPEG rồi tải lên.',
      ),
    ).toBeInTheDocument();
  });

  it.each([
    [
      'IMAGE_DIMENSIONS_TOO_LARGE',
      400,
      'Ảnh quá lớn. Hãy thu nhỏ ảnh còn cạnh dài khoảng 3.000 px rồi tải lên.',
    ],
    [
      'IMAGE_UNREADABLE',
      400,
      'Không đọc được ảnh, file có thể bị hỏng. Hãy mở ảnh và lưu lại dạng JPEG rồi tải lên.',
    ],
    ['IMAGE_TOO_LARGE', 413, 'Ảnh lớn hơn 10 MB.'],
  ] as const)('says %s in Vietnamese', async (code, status, words) => {
    await testI18n.changeLanguage('vi');
    answerUpload(() => HttpResponse.json({ code }, { status }));
    renderField();

    choose(JPEG());

    expect(await screen.findByText(words)).toBeInTheDocument();
  });
});

// The QR code of WeChat (ADM-SET03.3, AC24 of PCAR-152): a refused file leaves the image in use where it is.
describe('ImageUpload of a form that keeps its image', () => {
  function KeepingHarness({ saved = SAVED }: { saved?: SavedImage | null }) {
    const upload = useImageUpload(saved, { keepsImage: true });
    return (
      <>
        <ImageUpload upload={upload} label="Image" description="Shown." emptyText="No image yet" />
        <p data-testid="image-id">{upload.imageId ?? 'none'}</p>
        <button type="button" onClick={upload.clearError}>
          Clear
        </button>
        <button type="button" onClick={() => upload.reject('gone')}>
          Reject
        </button>
      </>
    );
  }
  const SAVED_SRC = `http://localhost:3000/v1/media/${SAVED.key}.jpg`;

  it('AC24 says why a file is refused, and keeps the saved image and its id', async () => {
    const { user } = renderWithProviders(<KeepingHarness />);

    choose(fileOf('image/webp', 'code.webp'));

    expect(await screen.findByText(TYPE_UNSUPPORTED)).toBeInTheDocument();
    expect(preview()).toHaveAttribute('src', SAVED_SRC);
    expect(imageId()).toHaveTextContent(SAVED.id);
    expect(chooseButton()).toHaveTextContent('Change image');

    await user.click(screen.getByRole('button', { name: 'Clear' }));

    expect(screen.queryByText(TYPE_UNSUPPORTED)).not.toBeInTheDocument();
    expect(preview()).toHaveAttribute('src', SAVED_SRC);
    expect(imageId()).toHaveTextContent(SAVED.id);
  });

  it('AC24 goes back to the image uploaded before the one the api refuses', async () => {
    renderWithProviders(<KeepingHarness />);
    choose(JPEG());
    await waitFor(() => expect(imageId()).toHaveTextContent(UPLOADED_IMAGE.id));
    answerUpload(() => HttpResponse.json({ code: 'IMAGE_UNREADABLE' }, { status: 400 }));

    choose(JPEG());

    expect(await screen.findByText(UNREADABLE)).toBeInTheDocument();
    expect(preview()).toHaveAttribute(
      'src',
      `http://localhost:3000/v1/media/${UPLOADED_IMAGE.key}.jpg`,
    );
    expect(imageId()).toHaveTextContent(UPLOADED_IMAGE.id);
  });

  it('has no image to go back to when there was none, or when it was removed', async () => {
    const { user } = renderWithProviders(<KeepingHarness />);
    await user.click(screen.getByRole('button', { name: 'Remove image' }));

    choose(fileOf('image/webp', 'code.webp'));

    expect(await screen.findByText(TYPE_UNSUPPORTED)).toBeInTheDocument();
    expect(preview()).not.toBeInTheDocument();
    expect(imageId()).toHaveTextContent('none');
    // The message stays: the field has nothing to show in its place.
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByText(TYPE_UNSUPPORTED)).toBeInTheDocument();
  });

  it('drops the image the api no longer has', async () => {
    const { user } = renderWithProviders(<KeepingHarness />);

    await user.click(screen.getByRole('button', { name: 'Reject' }));

    expect(preview()).not.toBeInTheDocument();
    expect(imageId()).toHaveTextContent('none');
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });
});
