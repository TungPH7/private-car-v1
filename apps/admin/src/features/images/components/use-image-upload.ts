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
  /** `kept` is the image the field still has, only in a form that keeps it. */
  | { kind: 'rejected'; error: ImageErrorCode; kept: SavedImage | null };

interface UseImageUploadOptions {
  /**
   * A refused file leaves the image the field had, shown and saved with the form (ADM-SET03.3, AC24 of PCAR-152); without
   * it, the field is empty until another image is chosen.
   */
  keepsImage?: boolean;
}

function stateOf(saved: SavedImage | null): ImageFieldState {
  return saved ? { kind: 'saved', id: saved.id, src: imageSrcOf(saved.key) } : { kind: 'empty' };
}

function imageIdOf(state: ImageFieldState): string | null {
  if (state.kind === 'saved' || state.kind === 'uploaded') return state.id;
  return state.kind === 'rejected' ? (state.kept?.id ?? null) : null;
}

/** What the preview shows: the image of the field, or the file on its way; null for none. */
export function previewSrcOf(state: ImageFieldState): string | null {
  if (state.kind === 'empty') return null;
  if (state.kind !== 'rejected') return state.src;
  return state.kept === null ? null : imageSrcOf(state.kept.key);
}

export function useImageUpload(
  saved: SavedImage | null,
  { keepsImage = false }: UseImageUploadOptions = {},
) {
  const upload = useUploadImage();
  const [state, setState] = useState<ImageFieldState>(() => stateOf(saved));
  const controller = useRef<AbortController | null>(null);
  /** The last image the api has for this field: the saved one, or one uploaded since. */
  const last = useRef(saved);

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

  function refuse(error: ImageErrorCode) {
    setState({ kind: 'rejected', error, kept: keepsImage ? last.current : null });
  }

  function choose(file: File) {
    stop();
    const refused = checkImageFile(file);
    if (refused !== null) {
      refuse(refused);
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
        onSuccess: (image) => {
          last.current = image;
          setState({ kind: 'uploaded', id: image.id, src });
        },
        onError: (error) => {
          const code = imageErrorOf(error);
          if (code !== null) refuse(code);
        },
      },
    );
  }

  function remove() {
    stop();
    last.current = null;
    setState({ kind: 'empty' });
  }

  /** Marks the image refused after the fact, as when a save finds the api no longer has it. */
  function reject(error: ImageErrorCode) {
    stop();
    last.current = null;
    setState({ kind: 'rejected', error, kept: null });
  }

  /** Drops the message of a refused file where the field kept its image. */
  function clearError() {
    if (state.kind === 'rejected' && state.kept !== null) setState(stateOf(state.kept));
  }

  /** The field of `image`, as after a save. */
  function reset(image: SavedImage | null) {
    stop();
    last.current = image;
    setState(stateOf(image));
  }

  return {
    state,
    /** The id to save: the image the place has, or the one just uploaded; null for none. */
    imageId: imageIdOf(state),
    isUploading: state.kind === 'uploading',
    error: state.kind === 'rejected' ? state.error : null,
    choose,
    remove,
    reject,
    clearError,
    reset,
  };
}

export type ImageUploadField = ReturnType<typeof useImageUpload>;
