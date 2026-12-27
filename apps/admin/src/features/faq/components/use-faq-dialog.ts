import { type FormEvent, useEffect, useId, useState } from 'react';

import { type ParseKeys } from 'i18next';
import { flushSync } from 'react-dom';

import { type ContentLocale } from '@/config/content-locales';
import { validationErrorsOf } from '@/features/places/api/places';
import { isApiError } from '@/lib/api/api-error';
import { getApiAuth } from '@/lib/api/auth-bridge';

import {
  type AdminFaqItem,
  isFaqFull,
  isFaqItemConflict,
  isFaqItemGone,
  useDeleteFaqItem,
  useSaveFaqItem,
} from '../api/faq';
import {
  emptyFaqForm,
  type FaqField,
  type FaqFieldError,
  faqFieldErrorsOf,
  faqFormOf,
  type FaqFormValues,
  faqInputOf,
  type FaqPart,
  sameFaqForm,
  validateFaq,
} from '../model/faq-rules';

// The logic of the dialog of a question (ADM-INFO03.5, .6; AC20 and AC21 of PCAR-152): its values, the tab in view, the
// errors of its fields, the save and the delete with what a failed one says, and the question before unsaved text is
// lost. faq-dialog.tsx lays it out; the rules are in model/faq-rules.ts.

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const FIRST_TAB: ContentLocale = 'en';

/** The message of a save or a delete that failed, as a key of the faq namespace. */
const DIALOG_ERROR = {
  forbidden: 'errors.forbidden',
  conflict: 'errors.conflict',
  full: 'errors.full',
  invalid: 'fieldErrors.invalid',
  saveFailed: 'errors.saveFailed',
  deleteFailed: 'errors.deleteFailed',
} as const satisfies Record<string, ParseKeys<'faq'>>;

type DialogErrorKey = (typeof DIALOG_ERROR)[keyof typeof DIALOG_ERROR];

/** What the dialog asks over itself. */
const QUESTION = { discard: 'discard', delete: 'delete' } as const;
type Question = (typeof QUESTION)[keyof typeof QUESTION];

export interface FaqDialogProps {
  open: boolean;
  /** The question to edit, or null for a new one. */
  item: AdminFaqItem | null;
  onClose: () => void;
  onSaved: (item: AdminFaqItem) => void;
  onDeleted: (id: string) => void;
  /** Whether the dialog holds text that is not saved, for the page to ask before it is left. */
  onUnsaved: (unsaved: boolean) => void;
}

export function useFaqDialog({
  open,
  item,
  onClose,
  onSaved,
  onDeleted,
  onUnsaved,
}: FaqDialogProps) {
  const save = useSaveFaqItem();
  const remove = useDeleteFaqItem();
  const baseId = useId();
  const [initial] = useState<FaqFormValues>(() => (item ? faqFormOf(item) : emptyFaqForm()));
  const [values, setValues] = useState(initial);
  const [tab, setTab] = useState<ContentLocale>(FIRST_TAB);
  const [errors, setErrors] = useState<FaqFieldError[]>([]);
  // After a save that failed its checks, every change checks the dialog again, so an error leaves once it is fixed.
  const [checking, setChecking] = useState(false);
  const [errorKey, setErrorKey] = useState<DialogErrorKey | null>(null);
  const [asking, setAsking] = useState<Question | null>(null);

  const busy = save.isPending || remove.isPending;
  const unsaved = open && !sameFaqForm(values, initial);

  useEffect(() => {
    onUnsaved(unsaved);
  }, [onUnsaved, unsaved]);

  // The dialog closes once saved, so it takes no text while the save runs: it would be lost.
  function change(next: FaqFormValues) {
    if (busy) return;
    setValues(next);
    if (checking) setErrors(validateFaq(next));
  }

  /** The id of a field; its hint is `<id>-hint` and its error `<id>-error`. */
  function idOf(field: FaqField): string {
    return `${baseId}-${field.replaceAll('.', '-')}`;
  }

  /** Every wrong field says why; the first one is brought into view, its tab open, with the focus. */
  function showErrors(found: FaqFieldError[]) {
    const first = found.find(({ field }) => field !== null);
    flushSync(() => {
      setErrors(found);
      setChecking(true);
      setErrorKey(found.some(({ field }) => field === null) ? DIALOG_ERROR.invalid : null);
      if (first?.locale) setTab(first.locale);
    });
    if (first?.field) document.getElementById(idOf(first.field))?.focus();
  }

  /** What a failed save or delete says; nothing for a 401, as the admin goes to sign in again. */
  function fail(error: unknown, otherwise: DialogErrorKey) {
    const status = isApiError(error) ? error.status : undefined;
    if (status === HTTP_UNAUTHORIZED) getApiAuth().onUnauthorized();
    else setErrorKey(status === HTTP_FORBIDDEN ? DIALOG_ERROR.forbidden : otherwise);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const found = validateFaq(values);
    if (found.length > 0) {
      showErrors(found);
      return;
    }
    setErrors([]);
    setErrorKey(null);
    save.mutate(
      { saved: item, input: faqInputOf(values) },
      {
        onSuccess: onSaved,
        onError: (error) => {
          const refused = validationErrorsOf(error);
          if (refused !== null) showErrors(faqFieldErrorsOf(refused));
          else if (isFaqItemConflict(error)) setErrorKey(DIALOG_ERROR.conflict);
          else if (isFaqFull(error)) setErrorKey(DIALOG_ERROR.full);
          else fail(error, DIALOG_ERROR.saveFailed);
        },
      },
    );
  }

  /** "Hủy", × and Esc: closes, after asking when there is text to lose; not while a save runs. */
  function requestClose() {
    if (busy) return;
    if (unsaved) setAsking(QUESTION.discard);
    else onClose();
  }

  function confirmDelete() {
    if (item === null || remove.isPending) return;
    setErrorKey(null);
    const { id } = item;
    remove.mutate(id, {
      onSuccess: () => {
        setAsking(null);
        onDeleted(id);
      },
      onError: (error) => {
        setAsking(null);
        // Deleted somewhere else already: the question is gone, as asked.
        if (isFaqItemGone(error)) onDeleted(id);
        else fail(error, DIALOG_ERROR.deleteFailed);
      },
    });
  }

  return {
    values,
    setGroup: (group: FaqFormValues['group']) => change({ ...values, group }),
    toggleVisible: () => change({ ...values, isVisible: !values.isVisible }),
    setText: (locale: ContentLocale, part: FaqPart, text: string) =>
      change({
        ...values,
        translations: {
          ...values.translations,
          [locale]: { ...values.translations[locale], [part]: text },
        },
      }),
    tab,
    selectTab: setTab,
    errorAt: (field: FaqField) => errors.find((error) => error.field === field)?.error,
    localeHasErrors: (locale: ContentLocale) => errors.some((error) => error.locale === locale),
    errorKey,
    idOf,
    submit,
    isSaving: save.isPending,
    requestClose,
    askDelete: () => {
      if (!busy) setAsking(QUESTION.delete);
    },
    discardQuestion: {
      open: open && asking === QUESTION.discard,
      onCancel: () => setAsking(null),
      onConfirm: () => {
        setAsking(null);
        onClose();
      },
    },
    deleteQuestion: {
      open: open && asking === QUESTION.delete,
      pending: remove.isPending,
      onCancel: () => {
        if (!remove.isPending) setAsking(null);
      },
      onConfirm: confirmDelete,
    },
  };
}

export type FaqDialogModel = ReturnType<typeof useFaqDialog>;
