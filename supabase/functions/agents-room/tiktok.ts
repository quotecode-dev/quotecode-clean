// Owner console 2026-11-30, typed: "מאשר שינוי ב-L-22: בניית פרסום אוטומטי לטיקטוק בחדר הסוכנים לשני החשבונות, בדיקה בסביבת הניסיון של
// טיקטוק, השלמת פרטי האפליקציה בפורטל המפתחים, סרטון הדגמה והגשה לבדיקה של טיקטוק, כולל שחרור עד הלייב, בלי לפרסם שום סרטון לציבור בלי אישור".
// TikTok automatic posting (the TEKANGO Social app, TikTok for Developers): the Owner connects each TikTok account once (Login Kit, web),
// and an approved TikTok post is published as a PHOTO post with its library image (Content Posting API, Direct Post). Only the Owner's
// choices on the post (privacy from the account's own options, comments, commercial content) are sent; until TikTok audits the app every
// post is private (SELF_ONLY) - nothing reaches the public. Pure logic: the fetch, the clock and the token store are injected (tested).
export const ORIGIN = 'https://www.tekango.com'; // the same site as social.ts ORIGIN (kept here so this module imports nothing)

export const TT_CHANNELS = Object.freeze(['tt_il', 'tt_intl'] as const);
export type TikTokChannel = typeof TT_CHANNELS[number];
export const isTikTokChannel = (c: unknown): c is TikTokChannel => TT_CHANNELS.includes(c as TikTokChannel);
export const TT_PROFILE: Readonly<Record<TikTokChannel, string>> = Object.freeze({
  tt_il: 'https://www.tiktok.com/@tekangoisrael', tt_intl: 'https://www.tiktok.com/@tekangoglobal',
});
export const TT_AUTHORIZE = 'https://www.tiktok.com/v2/auth/authorize/';
export const TT_API = 'https://open.tiktokapis.com/v2';
export const TT_SCOPES = 'user.info.basic,video.publish';
// the address TikTok returns to after the Owner allows the app (registered in the app; the dashboard opens the social screen)
export const TT_REDIRECT = `${ORIGIN}/dashboard`;
const STATE_MS = 15 * 60 * 1000;
const REFRESH_MARGIN_MS = 5 * 60 * 1000;

export type TikTokConfig = { key: string; secret: string };
export type TikTokTokens = { channel: TikTokChannel; openId: string; displayName: string; access: string; refresh: string; scope: string;
  accessExpiresAt: number; refreshExpiresAt: number };
export type TikTokStore = { get(channel: TikTokChannel): Promise<TikTokTokens | null>; save(t: TikTokTokens): Promise<void> };
type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/** definite = TikTok refused (a 4xx or its own error code) and nothing was posted; anything else may already be online */
export class TikTokError extends Error {
  definite: boolean;
  constructor(code: string, definite: boolean) { super(code); this.definite = definite; }
}

const enc = new TextEncoder();
const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function hmac(secret: string, text: string): Promise<string> {
  const k = await crypto.subtle.importKey('raw', enc.encode(`agents-room/tiktok-state/${secret}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(text))));
}
/** a signed, 15-minute state naming the account being connected - no state is stored anywhere */
export async function signState(secret: string, channel: TikTokChannel, now: number, nonce: string): Promise<string> {
  const body = `tt1.${channel}.${now + STATE_MS}.${nonce.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32)}`;
  return `${body}.${await hmac(secret, body)}`;
}
export async function readState(secret: string, state: unknown, now: number): Promise<TikTokChannel | null> {
  const parts = String(state ?? '').split('.');
  if (parts.length !== 5 || parts[0] !== 'tt1' || !isTikTokChannel(parts[1])) return null;
  const exp = Number(parts[2]);
  if (!Number.isFinite(exp) || exp < now) return null;
  const expected = await hmac(secret, parts.slice(0, 4).join('.'));
  // constant-time comparison
  if (expected.length !== parts[4].length) return null;
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) diff |= expected.charCodeAt(i) ^ parts[4].charCodeAt(i);
  return diff === 0 ? parts[1] : null;
}
export const authorizeUrl = (key: string, state: string) => `${TT_AUTHORIZE}?${new URLSearchParams({
  client_key: key, response_type: 'code', scope: TT_SCOPES, redirect_uri: TT_REDIRECT, state })}`;

async function ttJson(f: Fetch, url: string, init: RequestInit): Promise<Record<string, unknown>> {
  let r: Response;
  try { r = await f(url, init); } catch { throw new TikTokError('tiktok_no_answer', false); }
  let j: Record<string, unknown> = {};
  try { j = await r.json(); } catch { /* the status says enough */ }
  const err = (j.error ?? {}) as { code?: unknown };
  const code = typeof err.code === 'string' ? err.code : (typeof j.error === 'string' ? j.error : '');
  if (!r.ok || (code && code !== 'ok')) throw new TikTokError(`tiktok_${code || r.status}`.slice(0, 80), r.status >= 400 && r.status < 500 || (!!code && code !== 'ok' && r.ok));
  return j;
}
const form = (o: Record<string, string>): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o).toString() });
const bearer = (access: string, body: unknown): RequestInit => ({ method: 'POST', headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json; charset=UTF-8' }, body: JSON.stringify(body) });

function tokensFrom(j: Record<string, unknown>, channel: TikTokChannel, now: number, displayName: string): TikTokTokens {
  const access = String(j.access_token ?? ''); const refresh = String(j.refresh_token ?? '');
  if (!access || !refresh) throw new TikTokError('tiktok_no_token', true);
  return { channel, openId: String(j.open_id ?? ''), displayName, access, refresh, scope: String(j.scope ?? ''),
    accessExpiresAt: now + Number(j.expires_in ?? 0) * 1000, refreshExpiresAt: now + Number(j.refresh_expires_in ?? 0) * 1000 };
}

/** the return from TikTok: the code becomes the account's tokens (stored encrypted by the store); the account's display name is kept to show */
export async function connectTikTok(f: Fetch, cfg: TikTokConfig, store: TikTokStore, code: unknown, state: unknown, now: number):
  Promise<{ channel: TikTokChannel; displayName: string }> {
  if (!cfg.key || !cfg.secret) throw new TikTokError('tiktok_not_configured', true);
  const channel = await readState(cfg.secret, state, now);
  if (!channel) throw new TikTokError('tiktok_state', true);
  const c = String(code ?? '').trim();
  if (!c || c.length > 2000) throw new TikTokError('tiktok_code', true);
  const j = await ttJson(f, `${TT_API}/oauth/token/`, form({ client_key: cfg.key, client_secret: cfg.secret, code: c, grant_type: 'authorization_code', redirect_uri: TT_REDIRECT }));
  let displayName = '';
  try {
    const u = await ttJson(f, `${TT_API}/user/info/?fields=open_id,display_name`, { headers: { Authorization: `Bearer ${String(j.access_token ?? '')}` } });
    displayName = String(((u.data as Record<string, unknown>)?.user as Record<string, unknown>)?.display_name ?? '').slice(0, 120);
  } catch { /* the name is only shown */ }
  const t = tokensFrom(j, channel, now, displayName);
  await store.save(t);
  return { channel, displayName };
}

/** a valid access token for the account, refreshed (and stored) when it ends within 5 minutes */
export async function accessFor(f: Fetch, cfg: TikTokConfig, store: TikTokStore, channel: TikTokChannel, now: number): Promise<string> {
  const t = await store.get(channel);
  if (!t) throw new TikTokError('not_connected', true);
  if (t.accessExpiresAt - REFRESH_MARGIN_MS > now) return t.access;
  if (t.refreshExpiresAt && t.refreshExpiresAt <= now) throw new TikTokError('tiktok_reconnect', true);
  const j = await ttJson(f, `${TT_API}/oauth/token/`, form({ client_key: cfg.key, client_secret: cfg.secret, grant_type: 'refresh_token', refresh_token: t.refresh }));
  const next = tokensFrom(j, channel, now, t.displayName);
  await store.save(next);
  return next.access;
}

export type CreatorInfo = { nickname: string; username: string; privacyOptions: string[]; commentDisabled: boolean };
export async function creatorInfo(f: Fetch, access: string): Promise<CreatorInfo> {
  const j = await ttJson(f, `${TT_API}/post/publish/creator_info/query/`, bearer(access, {}));
  const d = (j.data ?? {}) as Record<string, unknown>;
  return { nickname: String(d.creator_nickname ?? '').slice(0, 120), username: String(d.creator_username ?? '').slice(0, 120),
    privacyOptions: (Array.isArray(d.privacy_level_options) ? d.privacy_level_options : []).map(String).filter((x) => /^[A-Z_]{3,40}$/.test(x)),
    commentDisabled: d.comment_disabled === true };
}

// the Owner's choices on a TikTok post (TikTok's content sharing guidelines): a privacy level from the account's options (no default),
// comments, and the commercial content disclosure - "your brand" and / or "branded content" (branded content can never be private)
export type TikTokOptions = { privacy_level: string; allow_comment: boolean; commercial: boolean; your_brand: boolean; branded: boolean };
export function readTikTokOptions(x: unknown): TikTokOptions | null {
  const o = (x ?? {}) as Record<string, unknown>;
  if (typeof o.privacy_level !== 'string' || !/^[A-Z_]{3,40}$/.test(o.privacy_level)) return null;
  return { privacy_level: o.privacy_level, allow_comment: o.allow_comment === true, commercial: o.commercial === true,
    your_brand: o.commercial === true && o.your_brand === true, branded: o.commercial === true && o.branded === true };
}
export function tiktokOptionsError(o: TikTokOptions, c: CreatorInfo): string | null {
  if (!c.privacyOptions.includes(o.privacy_level)) return 'tiktok_privacy';
  if (o.commercial && !o.your_brand && !o.branded) return 'tiktok_commercial';
  if (o.branded && o.privacy_level === 'SELF_ONLY') return 'tiktok_branded_private';
  if (o.allow_comment && c.commentDisabled) return 'tiktok_comments_off';
  return null;
}

// title: the post's first line (TikTok allows 90 characters on a photo post); description: the text and the hashtags
const firstLine = (s: string) => (s.split(/\r?\n/)[0] ?? '').trim();
export const tiktokTitle = (p: { text?: unknown }) => { const l = firstLine(String(p.text ?? '')); return l.length <= 90 ? l : `${l.slice(0, 89).trimEnd()}…`; };
export const tiktokDescription = (p: { text?: unknown; hashtags?: unknown }) =>
  [String(p.text ?? ''), (Array.isArray(p.hashtags) ? p.hashtags : []).join(' ')].filter(Boolean).join('\n\n').slice(0, 4000);

export type Wait = { sleep: (ms: number) => Promise<void>; tries: number; ms: number };
const realWait: Wait = { sleep: (ms) => new Promise((res) => setTimeout(res, ms)), tries: 10, ms: 3000 };

/** publishes one approved TikTok post as a photo post; the image must be on our own verified site */
export async function publishTikTokPhoto(f: Fetch, access: string, channel: TikTokChannel, image: string, payload: Record<string, unknown>,
  opts: TikTokOptions, wait: Wait = realWait): Promise<{ id: string; url: string; status: string }> {
  if (!image.startsWith(`${ORIGIN}/social/`)) throw new TikTokError('tiktok_image_domain', true);
  const j = await ttJson(f, `${TT_API}/post/publish/content/init/`, bearer(access, {
    post_info: { title: tiktokTitle(payload), description: tiktokDescription(payload), privacy_level: opts.privacy_level,
      disable_comment: !opts.allow_comment, auto_add_music: true, brand_content_toggle: opts.branded, brand_organic_toggle: opts.your_brand },
    source_info: { source: 'PULL_FROM_URL', photo_cover_index: 0, photo_images: [image] },
    post_mode: 'DIRECT_POST', media_type: 'PHOTO',
  }));
  const id = String(((j.data ?? {}) as Record<string, unknown>).publish_id ?? '');
  if (!id) throw new TikTokError('tiktok_no_id', false);
  // TikTok downloads and processes the image: read the status a few times; still processing = sent (TikTok finishes it)
  let status = 'PROCESSING';
  for (let i = 0; i < wait.tries; i += 1) {
    try {
      const s = await ttJson(f, `${TT_API}/post/publish/status/fetch/`, bearer(access, { publish_id: id }));
      const d = (s.data ?? {}) as Record<string, unknown>;
      status = String(d.status ?? status);
      if (status === 'FAILED') throw new TikTokError(`tiktok_failed_${String(d.fail_reason ?? '').slice(0, 40)}`, true);
      if (status === 'PUBLISH_COMPLETE') break;
    } catch (e) { if (e instanceof TikTokError && e.definite && status === 'FAILED') throw e; }
    if (i < wait.tries - 1) await wait.sleep(wait.ms);
  }
  return { id, url: TT_PROFILE[channel], status };
}
