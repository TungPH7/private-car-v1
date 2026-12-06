import {
  DEFAULT_THEME_CHOICE,
  SYSTEM_THEME_CHOICE,
  THEME_ATTRIBUTE,
  THEME_MODES,
  THEME_STORAGE_KEY,
} from '~/config/theme';

/** The media query of a device in dark mode. */
const DARK_DEVICE_QUERY = '(prefers-color-scheme: dark)';

/**
 * Sets the mode of the visitor's choice on `<html>`, the way the script of next-themes does: the stored choice, or the
 * default one, and the theme of the device for Same as device; `data-mode` for tokens.css and `color-scheme`, which also
 * paints the empty canvas of the browser in that mode before any stylesheet has loaded (AC18, AC19 of PCAR-8).
 *
 * It runs as the source of an inline script too (`THEME_SCRIPT`), so its body refers to nothing outside it but its
 * arguments and the globals of the browser.
 */
export function applyStoredTheme(
  attribute: string,
  storageKey: string,
  defaultChoice: string,
  systemChoice: string,
  modes: readonly string[],
  darkDeviceQuery: string,
): void {
  let choice = defaultChoice;
  try {
    choice = window.localStorage.getItem(storageKey) || defaultChoice;
  } catch {
    // The browser refuses access to localStorage, such as with site data blocked: the default choice.
  }
  const lightMode = modes[0];
  const darkMode = modes[1];
  const mode =
    choice === systemChoice
      ? window.matchMedia(darkDeviceQuery).matches
        ? darkMode
        : lightMode
      : choice;
  if (!mode || modes.indexOf(mode) === -1) return;
  const root = document.documentElement;
  root.setAttribute(attribute, mode);
  root.style.colorScheme = mode;
}

/** The arguments of `applyStoredTheme` for the web: the same attribute, key and default as the ThemeProvider. */
export const THEME_SCRIPT_ARGUMENTS = [
  THEME_ATTRIBUTE,
  THEME_STORAGE_KEY,
  DEFAULT_THEME_CHOICE,
  SYSTEM_THEME_CHOICE,
  THEME_MODES,
  DARK_DEVICE_QUERY,
] as const;

/**
 * The source of the inline script that runs `applyStoredTheme` before the first frame. The arguments are constants of
 * the web, never input of a request; JSON escapes their quotes, and `<` is escaped so the source cannot close its
 * `<script>` element.
 */
export const THEME_SCRIPT = `(${applyStoredTheme.toString()})(${JSON.stringify(
  THEME_SCRIPT_ARGUMENTS,
)
  .slice(1, -1)
  .replace(/</g, '\\u003c')})`;
