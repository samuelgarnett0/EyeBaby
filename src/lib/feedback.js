// "Send feedback or report a problem": a plain email, nothing sent in the background.
import { VERSION } from './changelog.js';
import { isStoreBuild } from './native.js';

export const SUPPORT_EMAIL = 'EveryCoo.app@gmail.com';

/** mailto: link with the app version and phone type filled in (no names, no logs, no baby data). */
export function feedbackLink() {
  const ua = navigator.userAgent || '';
  const android = (ua.match(/Android [\d.]+/) || [])[0] || 'unknown device';
  const body = [
    'What happened, or what would you like?',
    '',
    '',
    '— Please keep this bit, it helps us fix things —',
    `EveryCoo ${VERSION} (${isStoreBuild ? 'Play Store' : 'personal'}) · ${android}`,
  ].join('\n');
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`EveryCoo feedback (${VERSION})`)}&body=${encodeURIComponent(body)}`;
}

export const PRIVACY_URL = 'https://samuelgarnett0.github.io/EveryCoo/privacy/';
