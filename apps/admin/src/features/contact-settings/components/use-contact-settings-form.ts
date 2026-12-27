import { type FormEvent, useEffect, useId, useRef, useState } from 'react';

import { type ParseKeys } from 'i18next';
import { flushSync } from 'react-dom';

import { useUnsavedGuard } from '@/components/form/use-unsaved-guard';
import { type ContentLocale } from '@/config/content-locales';
import { useImageUpload } from '@/features/images/components/use-image-upload';
import { IMAGE_ERROR } from '@/features/images/model/image-file-rules';
import { validationErrorsOf } from '@/features/places/api/places';
import { useBrandName } from '@/features/site-settings/api/get-site-settings';
import { fillBrand } from '@/features/site-settings/model/fill-brand';
import { isApiError } from '@/lib/api/api-error';
import { getApiAuth } from '@/lib/api/auth-bridge';
import { useSaveStatus } from '@/stores/ui/use-save-status';

import {
  type AdminContactSettings,
  type ContactChannel,
  isContactSettingsConflict,
  useSaveContactSettings,
} from '../api/contact-settings';
import { tryLinkOf } from '../model/contact-links';
import {
  channelOf,
  type ContactField,
  type ContactFieldError,
  contactFieldErrorsOf,
  contactFormOf,
  type ContactFormValues,
  contactInputOf,
  hasChanges,
  mapEmbedUrlOf,
  QR_FIELD,
  QR_FIELD_ERROR,
  validateContactSettings,
} from '../model/contact-settings-rules';

// The logic of the form of the contact channels (ADM-SET03.2–.8): the values against the saved ones, the image of the
// QR code, the language in view, the errors and their summary, the links of "Thử mở", the save of the whole form with
// what a failed one says, and the way back to what is saved. The components only lay it out; the rules are in model/.

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const FIRST_TAB: ContentLocale = 'en';

/** The message of a failed save (ADM-SET03.8), as a key of the contact-settings namespace. */
const SAVE_ERROR = {
  forbidden: 'saveErrors.forbidden',
  conflict: 'saveErrors.conflict',
  failed: 'saveErrors.failed',
} as const satisfies Record<string, ParseKeys<'contact-settings'>>;

type SaveErrorKey = (typeof SAVE_ERROR)[keyof typeof SAVE_ERROR];

/**
 * What a failed save says: no right for a 403 (AC30), saved elsewhere for a 409 (NFR7), and check the network for
 * anything else. A 401 says nothing, as the admin goes to sign in again, and neither does a 400 VALIDATION_FAILED, whose
 * errors go to their fields.
 */
function saveErrorKeyOf(error: unknown): SaveErrorKey | null {
  if (isApiError(error) && error.status === HTTP_UNAUTHORIZED) return null;
  if (isApiError(error) && error.status === HTTP_FORBIDDEN) return SAVE_ERROR.forbidden;
  if (isContactSettingsConflict(error)) return SAVE_ERROR.conflict;
  if (validationErrorsOf(error) !== null) return null;
  return SAVE_ERROR.failed;
}

/** The fields of one text each. */
type PlainField = 'address' | 'mapEmbedUrl' | 'replyFrom' | 'replyTo';

export function useContactSettingsForm(initial: AdminContactSettings) {
  const save = useSaveContactSettings();
  // What the api holds, as far as the form knows: a save goes with its version, and "Hủy thay đổi" comes back to it.
  const [saved, setSaved] = useState(initial);
  const [values, setValues] = useState<ContactFormValues>(() => contactFormOf(initial));
  // The image uploads the moment it is chosen; the save only sends its id. A refused file leaves the code in use.
  const image = useImageUpload(initial.wechatQr, { keepsImage: true });
  const { savedAt, markSaved } = useSaveStatus();
  const brand = useBrandName();
  const baseId = useId();
  const [tab, setTab] = useState<ContentLocale>(FIRST_TAB);
  const [errors, setErrors] = useState<ContactFieldError[]>([]);
  // After a save that failed its checks, every change checks the form again, so an error leaves once it is fixed.
  const [checking, setChecking] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const [summaryFocus, setSummaryFocus] = useState(0);

  // A save that could not go: the focus goes to the error summary, once it is in the page.
  useEffect(() => {
    if (summaryFocus > 0) summaryRef.current?.focus();
  }, [summaryFocus]);

  // A file was refused where no image is left: the form waits for another, or for "Gỡ".
  const imageMissing = image.error !== null && image.imageId === null;
  const unsaved =
    hasChanges(values, contactFormOf(saved)) ||
    image.isUploading ||
    imageMissing ||
    image.imageId !== (saved.wechatQr?.id ?? null);
  const guard = useUnsavedGuard(unsaved);

  function change(next: ContactFormValues) {
    setValues(next);
    if (checking) setErrors(validateContactSettings(next));
  }

  function setChannel(
    channel: ContactChannel,
    part: Partial<ContactFormValues['channels'][ContactChannel]>,
  ) {
    const channels = { ...values.channels, [channel]: { ...values.channels[channel], ...part } };
    change({ ...values, channels });
  }

  function setMessage(locale: ContentLocale, text: string) {
    change({ ...values, openingMessages: { ...values.openingMessages, [locale]: text } });
  }

  function setText(field: PlainField, text: string) {
    change({ ...values, [field]: text });
  }

  /** Leaving the map field keeps only the URL of a pasted embed code (AC32). */
  function tidyMap() {
    const url = mapEmbedUrlOf(values.mapEmbedUrl);
    if (url !== values.mapEmbedUrl) setText('mapEmbedUrl', url);
  }

  function showErrors(found: ContactFieldError[]) {
    setErrors(found);
    setChecking(true);
    setSummaryFocus((count) => count + 1);
  }

  function clearErrors() {
    setErrors([]);
    setChecking(false);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (save.isPending || image.isUploading) return;
    const found = validateContactSettings(values);
    if (found.length > 0 || imageMissing) {
      save.reset();
      showErrors(found);
      return;
    }
    clearErrors();
    // The refused file is not part of this save: the code in use is.
    image.clearError();
    save.mutate(contactInputOf(values, image.imageId, saved.version), {
      onSuccess: (settings) => {
        if (settings.savedAt !== null) markSaved(settings.savedAt);
        setSaved(settings);
        // What was typed while the save ran stays, as a change not saved yet.
        setValues((current) => (current === values ? contactFormOf(settings) : current));
      },
      onError: (error) => {
        // Signed out, or the session ended: sign in again, then the admin comes back to this page.
        if (isApiError(error) && error.status === HTTP_UNAUTHORIZED) getApiAuth().onUnauthorized();
        const refused = validationErrorsOf(error);
        if (refused === null) return;
        const refusals = contactFieldErrorsOf(refused);
        // The api no longer has the image, as one left unsaved for 24 hours: the field asks to choose it again.
        if (refusals.some(({ field }) => field === QR_FIELD)) image.reject(IMAGE_ERROR.gone);
        showErrors(refusals.filter(({ field }) => field !== QR_FIELD));
      },
    });
  }

  /** "Hủy thay đổi": the saved form back, and no message about what was there. */
  function discard() {
    setValues(contactFormOf(saved));
    image.reset(saved.wechatQr);
    clearErrors();
    save.reset();
  }

  /** The id of a field; its hint is `<id>-hint`, its error `<id>-error` and the switch of a channel `<id>-switch`. */
  function idOf(field: ContactField): string {
    return `${baseId}-${field.replaceAll('.', '-')}`;
  }

  /**
   * From a link of the error summary: the tab of the field, then the focus on it. The field of a channel that is off
   * takes no focus, so its switch does.
   */
  function goToField({ field, locale }: ContactFieldError) {
    if (field === null) return;
    if (locale !== null) flushSync(() => setTab(locale));
    const channel = channelOf(field);
    const isOff = channel !== null && !values.channels[channel].isEnabled;
    document.getElementById(isOff ? switchIdOf(channel) : idOf(field))?.focus();
  }

  function switchIdOf(channel: ContactChannel): string {
    return `${idOf(`channels.${channel}.value`)}-switch`;
  }

  /** The message of a language as the web sends it, the name of the brand in place of {brand} (AC25). */
  const messageIn = (locale: ContentLocale) => fillBrand(values.openingMessages[locale], brand);

  return {
    values,
    setChannel,
    setMessage,
    setText,
    tidyMap,
    unsaved,
    guard,
    tab,
    selectTab: setTab,
    messageIn,
    /** The link "Thử mở" of a channel opens, with the message of the language in view; null for none. */
    tryLink: (channel: ContactChannel) =>
      tryLinkOf(channel, values.channels[channel].value, messageIn(tab), navigator),
    errors: checking && imageMissing ? [...errors, QR_FIELD_ERROR] : errors,
    errorAt: (field: ContactField) => errors.find((error) => error.field === field),
    localeHasErrors: (locale: ContentLocale) => errors.some((error) => error.locale === locale),
    idOf,
    switchIdOf,
    goToField,
    summaryRef,
    image,
    submit,
    discard,
    isSaving: save.isPending,
    saveErrorKey: save.isError ? saveErrorKeyOf(save.error) : null,
    savedAt,
  };
}

export type ContactSettingsFormModel = ReturnType<typeof useContactSettingsForm>;
