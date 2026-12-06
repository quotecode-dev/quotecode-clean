// Owner console 2026-10-21 (typed L-12: "מאשר שינוי ב-L-12: עדכון מדיניות הפרטיות על מדידת המבקרים של גוגל, עם תאריך גרסה חדש"):
// the Google Analytics visitor measurement, which used to load from index.html on EVERY route (the dashboard and the customer quote
// links included - the quote link token reached Google as a page path), now runs ONLY:
//   - on the public marketing pages (the one public route table, publicSeoRoutes.js, plus "/");
//   - on the production host (never on the local / TEST 5186 preview);
//   - on the English website only after the visitor accepts it in the cookie notice (EU / UK visitors); the Hebrew website measures
//     by default, as disclosed in the Privacy Policy, section 4.
// Any other route sets Google's own opt-out flag (window['ga-disable-<id>']), so nothing is sent from the app, quotes or cards even
// after the tag was loaded on a public page of the same visit. The page address sent is the path + the utm_* tags only.
import { PUBLIC_SEO_ROUTES } from './publicSeoRoutes';

// Owner console 2026-10-23 (typed: "מאשר שינוי ב-L-12: סעיף 7 אפשרות א"): consent is asked by the visitor's LOCATION, not only by the
// site language - every visitor in the EU / EEA, the UK or Switzerland is asked first, on the Hebrew website too; a visitor whose country
// is unknown is asked as well (never measured by guess). The Hebrew website keeps measuring by default elsewhere, and offers an opt-out.
export const CONSENT_REGION = Object.freeze(new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK',
  'SI', 'ES', 'SE', // EU 27
  'IS', 'LI', 'NO', // EEA
  'GB', 'CH', // UK, Switzerland
  // Owner console 2026-11-11 (typed: "מאשר שינוי ב-L-12: הודעת העוגיות גם למבקרים מישראל באתר בעברית, בשחרור האחד"): Israel too -
  // after Amendment 13 and the Privacy Protection Authority consent guidance (Feb 2026), a visitor in Israel is asked first as well
  'IL',
]));
/** the visitor's country (ISO 3166-1 alpha-2) -> true (ask first) / false (no consent needed) / null (unknown: ask first) */
export function inConsentRegion(country) {
  const raw = typeof country === 'string' ? country.trim().toUpperCase() : '';
  const c = raw === 'UK' ? 'GB' : raw; // an alias some sources use for the United Kingdom
  if (!/^[A-Z]{2}$/.test(c)) return null;
  return CONSENT_REGION.has(c);
}

export const GA_MEASUREMENT_ID = 'G-YSTSKDZMCM';
export const CONSENT_KEY = 'tekango.analyticsConsent.v1';
export const CONSENT_EVENT = 'tekango:analytics-consent';
const PRODUCTION_HOSTS = new Set(['www.tekango.com', 'tekango.com']);
const MEASURED_PATHS = new Set(['/', ...PUBLIC_SEO_ROUTES.map((r) => r.path)]);

const normalizePath = (pathname) => String(pathname || '').replace(/\/+$/, '') || '/';

// Owner 2026-10-27 (stage 2 of the agents room): a guide the Owner approved lives in the database - its public page is measured too
const DATABASE_GUIDE = /^\/(he|en)\/articles\/[a-z0-9]+(-[a-z0-9]+)*$/;

export function isMeasuredPath(pathname) {
  const p = normalizePath(pathname);
  return MEASURED_PATHS.has(p) || DATABASE_GUIDE.test(p);
}

export function isProductionHost(hostname) {
  return PRODUCTION_HOSTS.has(String(hostname || '').toLowerCase());
}

// a sign-in / password-recovery / expired-link return carries its session or its error in the address - never measured
export function carriesAuthState(search, hash) {
  return /access_token|refresh_token|type=(?:recovery|signup|magiclink|invite)|token_hash|[?&#]code=|[?&#]error(?:_code|_description)?=/i.test(`${search || ''}${hash || ''}`);
}

// The sign-in / recovery / expired-link marker is taken ONCE, when this module loads - before the Supabase client clears the
// address asynchronously - so a page load that started as an auth return is never measured, even after its address was cleaned
// (Codex night review 2026-10-22, finding 3).
export const bootAuthContext = typeof window === 'undefined' ? false : carriesAuthState(window.location.search, window.location.hash);

// origin + path + utm_* only (never any other query value, never the #fragment)
export function sanitizedPageLocation({ origin, pathname, search }) {
  const kept = new URLSearchParams();
  new URLSearchParams(search || '').forEach((value, key) => { if (/^utm_[a-z]+$/i.test(key)) kept.append(key, value); });
  const q = kept.toString();
  return `${origin}${normalizePath(pathname)}${q ? `?${q}` : ''}`;
}

// The referrer Google receives (Codex night review 2026-10-22, finding 1): a page of this site counts only when it is a measured
// public page and it is sent sanitized; any other page of this site (the app, a quote link, a card) is sent as empty; another
// site is sent as its origin only. Never the browser's raw document.referrer.
export function sanitizedReferrer(referrer, origin) {
  if (!referrer) return '';
  let u;
  try { u = new URL(referrer); } catch { return ''; }
  if (u.origin === origin) {
    return isMeasuredPath(u.pathname) && !carriesAuthState(u.search, u.hash) ? sanitizedPageLocation({ origin, pathname: u.pathname, search: u.search }) : '';
  }
  return /^https?:$/.test(u.protocol) ? `${u.origin}/` : '';
}

export function readConsent(storage = typeof window !== 'undefined' ? window.localStorage : null) {
  try {
    const v = storage?.getItem(CONSENT_KEY);
    return v === 'granted' || v === 'denied' ? v : null;
  } catch { return null; }
}

// a withdrawn choice also removes the measurement cookies already set (_ga, _ga_<id>) on this host and its parent domain
function clearMeasurementCookies(win) {
  try {
    const host = win.location.hostname;
    const bare = host.replace(/^www\./, '');
    const domains = ['', host, bare, `.${bare}`];
    win.document.cookie.split(';').map((c) => c.split('=')[0].trim()).filter((n) => /^_ga(_|$)/.test(n)).forEach((name) => {
      domains.forEach((d) => { win.document.cookie = `${name}=; Max-Age=0; Path=/${d ? `; Domain=${d}` : ''}`; });
    });
  } catch { /* no document */ }
}

// a withdrawn / declined choice: stop at once in THIS tab - the opt-out flag, the tag's own consent state and the cookies already set.
// Called by writeConsent and by every other open tab when the stored choice changes there (storage event; Codex finding 2).
export function applyWithdrawal(win = typeof window !== 'undefined' ? window : null) {
  if (!win) return;
  win[`ga-disable-${GA_MEASUREMENT_ID}`] = true;
  clearMeasurementCookies(win);
  try { if (typeof win.gtag === 'function') win.gtag('consent', 'update', { analytics_storage: 'denied' }); } catch { /* no tag */ }
}

export function writeConsent(value, win = typeof window !== 'undefined' ? window : null) {
  if (value !== 'granted' && win) applyWithdrawal(win);
  try {
    if (value === 'granted' || value === 'denied') win?.localStorage?.setItem(CONSENT_KEY, value);
    else win?.localStorage?.removeItem(CONSENT_KEY);
  } catch { /* storage disabled: the choice lasts for this page only */ }
  try { win?.dispatchEvent(new Event(CONSENT_EVENT)); } catch { /* no window */ }
}

// an explicit "declined" is respected on both sites; any /en address needs consent, whichever bundle renders it
// region (Owner 2026-10-23, item 7 א): true = the visitor is in the consent region, null = unknown / not known yet, false = a known
// country outside it (the default, so a caller that does not know the location keeps the former rule)
export function consentRequired({ pathname, isHebrew, region = false }) {
  return isHebrew !== true || /^\/en(?:\/|$)/.test(String(pathname || '')) || region !== false;
}
export function measurementAllowed({ pathname, search, hash, hostname, isHebrew, consent, region = false, authContext = bootAuthContext }) {
  if (authContext || !isProductionHost(hostname) || !isMeasuredPath(pathname) || carriesAuthState(search, hash)) return false;
  if (consent === 'denied') return false;
  return !consentRequired({ pathname, isHebrew, region }) || consent === 'granted';
}

function ensureGtag(win, doc, pageLocation, pageReferrer) {
  if (win.__tekangoGtagLoaded) return;
  win.__tekangoGtagLoaded = true;
  win.dataLayer = win.dataLayer || [];
  // gtag.js reads the Arguments object itself - the official snippet shape
  win.gtag = function gtag() { win.dataLayer.push(arguments); };
  win.gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
  win.gtag('js', new Date());
  win.gtag('set', { page_location: pageLocation, page_referrer: pageReferrer });
  win.gtag('config', GA_MEASUREMENT_ID, { send_page_view: false, page_location: pageLocation, page_referrer: pageReferrer });
  const s = doc.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
  doc.head.appendChild(s);
}

// Owner console 2026-11-01 (typed: "מאשר שינוי ב-L-12: אירוע נרשם אחד לגוגל בלי פרטים מזהים ועדכון סעיף 4 במדיניות הפרטיות, שחרור עד הלייב"): one sign_up event when a new
// account is created. The sign-up happens in the app, where no third-party tag may run (Codex SEC-FE-02), so it is one plain request and no script.
// It carries the visitor's own measurement ids only - no name, no e-mail, no account id - and a public page as its address, never the app's. It is sent
// only for a visitor already measured on the public pages (the _ga cookie exists, which a declined or withdrawn choice removes), under the same rules.
const cookieValue = (cookie, name) => {
  const found = String(cookie || '').split(';').map((c) => c.trim()).find((c) => c.startsWith(`${name}=`));
  return found ? found.slice(name.length + 1) : '';
};
// Owner console 2026-11-02 (typed: "מאשר את התוכנית ל-R09, R10, R18 ו-R19, כולל שינוי ב-L-22, L-02, L-15 ו-L-12, שחרור עד הלייב"), Codex R19: the same location rule as a page view; a location not known counts as needing consent, and a _ga cookie alone is not consent
export function reportSignup({ isHebrew, region = null, win = typeof window !== 'undefined' ? window : null, doc = typeof document !== 'undefined' ? document : null, consent = readConsent() }) {
  try {
    if (!win || !doc || !isProductionHost(win.location.hostname) || consent === 'denied' || (consentRequired({ pathname: win.location.pathname, isHebrew, region }) && consent !== 'granted')) return false;
    const client = /^GA\d\.\d\.(\d+\.\d+)$/.exec(cookieValue(doc.cookie, '_ga'));
    if (!client) return false;
    const session = /^GS\d\.\d\.s?(\d+)/.exec(cookieValue(doc.cookie, `_ga_${GA_MEASUREMENT_ID.slice(2)}`));
    const params = new URLSearchParams({ v: '2', tid: GA_MEASUREMENT_ID, cid: client[1], en: 'sign_up', dl: `${win.location.origin}/${isHebrew === true ? 'he' : 'en'}` });
    if (session) params.set('sid', session[1]);
    return win.navigator.sendBeacon(`https://www.google-analytics.com/g/collect?${params.toString()}`) === true;
  } catch { return false; }
}

/** Codex review 2026-10-31 F07: the measurement tag is in memory and this address is private (not a measured public page, or it carries
 *  a sign-in state) - such a navigation must be a full page load, and nothing private may render in this document. */
export function taggedPrivate(href, win = typeof window !== 'undefined' ? window : null) {
  if (!win || !win.__tekangoGtagLoaded) return false;
  try {
    const u = new URL(String(href), win.location.origin);
    return !isMeasuredPath(u.pathname) || carriesAuthState(u.search, u.hash);
  } catch { return true; }
}

// called on every route change; returns true when a page view was sent
export function syncMeasurement({ isHebrew, consent, region = false, win = window, doc = document, authContext = bootAuthContext }) {
  const loc = win.location;
  const allowed = measurementAllowed({ pathname: loc.pathname, search: loc.search, hash: loc.hash, hostname: loc.hostname, isHebrew, consent, region, authContext });
  win[`ga-disable-${GA_MEASUREMENT_ID}`] = !allowed;
  if (!allowed) {
    // Codex SEC-FE-02 (Owner 2026-10-30): a third-party tag loaded on a public page keeps its access to the URL and the page after an
    // in-app navigation - turning it off is not enough. Entering a private page (a quote, sign-in / reset, the app) with the tag in
    // memory loads that page once more from the server, without the tag (the fresh load never loads it there, so no loop).
    const privatePage = !isMeasuredPath(loc.pathname) || carriesAuthState(loc.search, loc.hash);
    // Owner console 2026-12-06, typed: "מאשר תיקון שמירת מקור הביקור עד אישור המדידה, כולל שינוי ב-L-12, שחרור עד הלייב ומראה בטסט".
    // Only a private page empties the referrer. A public page that waits for the visitor's choice (or for the country) used to empty it
    // too, so the first page view after "אישור מדידה" / Accept went to Google with no referrer and every visit counted as Direct
    // (Analytics 8/11-5/12: 100% Direct). Now the visit keeps its source (the sanitized browser referrer) until the first page view.
    if (privatePage) win.__tekangoLastMeasured = '';
    if (win.__tekangoGtagLoaded && privatePage && typeof loc.reload === 'function') {
      try { loc.reload(); } catch { /* the tag stays disabled */ }
    }
    return false;
  }
  const pageLocation = sanitizedPageLocation({ origin: loc.origin, pathname: loc.pathname, search: loc.search });
  // inside the SPA the referrer is the previous measured page (empty after a private page); the first page uses the sanitized
  // browser referrer
  const pageReferrer = win.__tekangoLastMeasured !== undefined ? (win.__tekangoLastMeasured || '') : sanitizedReferrer(doc.referrer, loc.origin);
  ensureGtag(win, doc, pageLocation, pageReferrer);
  win.gtag('consent', 'update', { analytics_storage: 'granted' });
  win.gtag('set', { page_location: pageLocation, page_referrer: pageReferrer });
  win.gtag('event', 'page_view', { page_location: pageLocation, page_referrer: pageReferrer, page_title: doc.title });
  win.__tekangoLastMeasured = pageLocation;
  return true;
}
