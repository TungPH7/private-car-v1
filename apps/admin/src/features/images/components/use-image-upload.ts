import { useEffect, useRef, useState } from 'react';

import { imageSrcOf, useUploadImage } from '@/features/images/api/images';
import {
  checkImageFile,
  type ImageErrorCode,
  imageErrorOf,
} from '@/features/images/model/image-file-rules';

// The logic of an image field (ADM-ROUT02.14, ADM-ROUT04.8; the part "Tải lên ngay khi chọn" of the section "Ảnh" of
// docs/specs/PCAR-52/plan.md): a chosen file is checked, previewed from the file at once, and uploaded at once; the
// form saves only the id the api gave. image-upload.tsx lays it out. A form reads `imageId` to save, `isUploading` to
// hold Save, and `error` to refuse to save until another image is chosen or this one removed (AC41).

/** An image a place or a route already has. */
export interface SavedImage {
  id: string;
  key: string;
}

export type ImageFieldState =
  | { kind: 'empty' }
  | { kind: 'saved'; id: string; src: string }
  /** `src` is an object URL of the chosen file, freed once another state replaces it. */
  | { kind: 'uploading'; src: string }
  | { kind: 'uploaded'; id: string; src: string }
  | { kind: 'rejected'; error: ImageErrorCode };

function stateOf(saved: SavedImage | null): ImageFieldState {
  return saved ? { kind: 'saved', id: saved.id, src: imageSrcOf(saved.key) } : { kind: 'empty' };
}

export function useImageUpload(saved: SavedImage | null) {
  const upload = useUploadImage();
  const [state, setState] = useState<ImageFieldState>(() => stateOf(saved));
  const controller = useRef<AbortController | null>(null);

  // The preview of a chosen file lives as long as the state that shows it: uploading, then uploaded.
  const objectUrl = state.kind === 'uploading' || state.kind === 'uploaded' ? state.src : null;
  useEffect(() => {
    if (objectUrl === null) return undefined;
    return () => URL.revokeObjectURL(objectUrl);
  }, [objectUrl]);

  // An upload still running when the form goes is of no use.
  useEffect(() => () => controller.current?.abort(), []);

  /** Stops the upload in progress, if any: only the last image chosen counts. */
  function stop() {
    controller.current?.abort();
    controller.current = null;
  }

  function choose(file: File) {
    stop();
    const refused = checkImageFile(file);
    if (refused !== null) {
      setState({ kind: 'rejected', error: refused });
      return;
    }
    const src = URL.createObjectURL(file);
    const current = new AbortController();
    controller.current = current;
    setState({ kind: 'uploading', src });
    // The callbacks of mutate run for the last call only, so an image chosen before this one cannot take its place.
    upload.mutate(
      { file, signal: current.signal },
      {
        onSuccess: (image) => setState({ kind: 'uploaded', id: image.id, src }),
        onError: (error) => {
          const code = imageErrorOf(error);
          if (code !== null) setState({ kind: 'rejected', error: code });
        },
      },
    );
  }

  function remove() {
    stop();
    setState({ kind: 'empty' });
  }

  /** Marks the image refused after the fact, as when a save finds the api no longer has it. */
  function reject(error: ImageErrorCode) {
    stop();
    setState({ kind: 'rejected', error });
  }

  /** The field of `image`, as after a save. */
  function reset(image: SavedImage | null) {
    stop();
    setState(stateOf(image));
  }

  return {
    state,
    /** The id to save: the image the place has, or the one just uploaded; null for none. */
    imageId: state.kind === 'saved' || state.kind === 'uploaded' ? state.id : null,
    isUploading: state.kind === 'uploading',
    error: state.kind === 'rejected' ? state.error : null,
    choose,
    remove,
    reject,
    reset,
  };
}

export type ImageUploadField = ReturnType<typeof useImageUpload>;
