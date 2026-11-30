// tiktok1130 (Owner console 2026-11-30, typed incl. L-22: "בניית פרסום אוטומטי לטיקטוק בחדר הסוכנים לשני החשבונות ... בלי לפרסם שום סרטון
// לציבור בלי אישור"). The TikTok module: the signed state, the connection, the token refresh, the creator info, the Owner's choices and the
// photo post - every request checked; nothing reaches TikTok without the Owner's approval of the post.
import { describe, it, expect, vi } from 'vitest';
import { signState, readState, authorizeUrl, connectTikTok, accessFor, creatorInfo, readTikTokOptions, tiktokOptionsError, tiktokTitle,
  tiktokDescription, publishTikTokPhoto, TikTokError, TT_REDIRECT, TT_SCOPES, type TikTokStore, type TikTokTokens } from './tiktok.ts';

const SECRET = 'test-secret-value';
const CFG = { key: 'client-key', secret: SECRET };
const NOW = Date.parse('2026-11-30T10:00:00Z');
const res = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const store = (init: TikTokTokens | null = null) => {
  let t = init; const saved: TikTokTokens[] = [];
  const s: TikTokStore & { saved: TikTokTokens[] } = { saved, get: async () => t, save: async (x) => { t = x; saved.push(x); } };
  return s;
};
const TOKENS: TikTokTokens = { channel: 'tt_il', openId: 'open-1', displayName: 'Tekango', access: 'acc-1', refresh: 'ref-1', scope: TT_SCOPES,
  accessExpiresAt: NOW + 3600_000, refreshExpiresAt: NOW + 300 * 86400_000 };

describe('the signed state (no state is stored)', () => {
  it('names the account, expires after 15 minutes, and any change breaks it', async () => {
    const s = await signState(SECRET, 'tt_intl', NOW, 'abc');
    expect(await readState(SECRET, s, NOW + 60_000)).toBe('tt_intl');
    expect(await readState(SECRET, s, NOW + 16 * 60_000)).toBeNull();
    expect(await readState('other-secret', s, NOW)).toBeNull();
    expect(await readState(SECRET, s.replace('tt_intl', 'tt_il'), NOW)).toBeNull();
    expect(await readState(SECRET, 'nonsense', NOW)).toBeNull();
  });
  it('the consent page: our app, the two scopes, our dashboard as the return address', async () => {
    const u = new URL(authorizeUrl('client-key', 'st'));
    expect(u.origin + u.pathname).toBe('https://www.tiktok.com/v2/auth/authorize/');
    expect(Object.fromEntries(u.searchParams)).toEqual({ client_key: 'client-key', response_type: 'code', scope: 'user.info.basic,video.publish', redirect_uri: 'https://www.tekango.com/dashboard', state: 'st' });
    expect(TT_REDIRECT).toBe('https://www.tekango.com/dashboard');
  });
});

describe('connecting an account', () => {
  it('the code becomes the tokens of the account named in the state, with its display name', async () => {
    const st = store();
    const f = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/oauth/token/')) {
        expect(new URLSearchParams(String(init?.body))).toEqual(new URLSearchParams({ client_key: 'client-key', client_secret: SECRET, code: 'the-code', grant_type: 'authorization_code', redirect_uri: TT_REDIRECT }));
        return res({ access_token: 'acc-9', refresh_token: 'ref-9', open_id: 'open-9', expires_in: 86400, refresh_expires_in: 31536000, scope: TT_SCOPES });
      }
      expect(url).toContain('/user/info/?fields=open_id,display_name');
      return res({ data: { user: { display_name: 'Tekango ישראל' } }, error: { code: 'ok' } });
    });
    const r = await connectTikTok(f, CFG, st, 'the-code', await signState(SECRET, 'tt_il', NOW, 'n'), NOW);
    expect(r).toEqual({ channel: 'tt_il', displayName: 'Tekango ישראל' });
    expect(st.saved[0]).toMatchObject({ channel: 'tt_il', openId: 'open-9', access: 'acc-9', refresh: 'ref-9', accessExpiresAt: NOW + 86400_000 });
  });
  it('a bad or old state, no code, or no app secrets: refused, nothing stored, TikTok not called', async () => {
    const st = store(); const f = vi.fn();
    await expect(connectTikTok(f, CFG, st, 'c', 'tt1.tt_il.1.x.y', NOW)).rejects.toMatchObject({ message: 'tiktok_state', definite: true });
    await expect(connectTikTok(f, CFG, st, '', await signState(SECRET, 'tt_il', NOW, 'n'), NOW)).rejects.toMatchObject({ message: 'tiktok_code' });
    await expect(connectTikTok(f, { key: '', secret: '' }, st, 'c', 's', NOW)).rejects.toMatchObject({ message: 'tiktok_not_configured' });
    expect(f).not.toHaveBeenCalled(); expect(st.saved).toEqual([]);
  });
  it('TikTok refusing the code is a definite refusal', async () => {
    const f = vi.fn(async () => res({ error: 'invalid_grant', error_description: 'x' }, 400));
    await expect(connectTikTok(f, CFG, store(), 'c', await signState(SECRET, 'tt_il', NOW, 'n'), NOW)).rejects.toMatchObject({ message: 'tiktok_invalid_grant', definite: true });
  });
});

describe('the access token', () => {
  it('a valid token is used as is; one ending within 5 minutes is refreshed and stored', async () => {
    const f = vi.fn(async () => res({ access_token: 'acc-2', refresh_token: 'ref-2', expires_in: 86400, refresh_expires_in: 31536000 }));
    expect(await accessFor(f, CFG, store(TOKENS), 'tt_il', NOW)).toBe('acc-1');
    expect(f).not.toHaveBeenCalled();
    const st = store({ ...TOKENS, accessExpiresAt: NOW + 60_000 });
    expect(await accessFor(f, CFG, st, 'tt_il', NOW)).toBe('acc-2');
    expect(new URLSearchParams(String(f.mock.calls[0][1]?.body)).get('grant_type')).toBe('refresh_token');
    expect(st.saved[0]).toMatchObject({ access: 'acc-2', refresh: 'ref-2', displayName: 'Tekango' });
  });
  it('not connected, or the refresh token ended: connect again', async () => {
    await expect(accessFor(vi.fn(), CFG, store(), 'tt_il', NOW)).rejects.toMatchObject({ message: 'not_connected' });
    await expect(accessFor(vi.fn(), CFG, store({ ...TOKENS, accessExpiresAt: NOW - 1, refreshExpiresAt: NOW - 1 }), 'tt_il', NOW)).rejects.toMatchObject({ message: 'tiktok_reconnect' });
  });
});

describe("the Owner's choices on a TikTok post (TikTok's content sharing guidelines)", () => {
  const info = { nickname: 'Tekango', username: 'tekangoisrael', privacyOptions: ['SELF_ONLY'], commentDisabled: false };
  it('the creator info is read from TikTok', async () => {
    const f = vi.fn(async () => res({ data: { creator_nickname: 'Tekango', creator_username: 'tekangoisrael', privacy_level_options: ['SELF_ONLY', 'bad value'], comment_disabled: true }, error: { code: 'ok' } }));
    expect(await creatorInfo(f, 'acc')).toEqual({ nickname: 'Tekango', username: 'tekangoisrael', privacyOptions: ['SELF_ONLY'], commentDisabled: true });
  });
  it('no privacy chosen = no options; the brand toggles count only with the commercial disclosure', () => {
    expect(readTikTokOptions({})).toBeNull();
    expect(readTikTokOptions({ privacy_level: 'SELF_ONLY', your_brand: true })).toEqual({ privacy_level: 'SELF_ONLY', allow_comment: false, commercial: false, your_brand: false, branded: false });
  });
  it('a privacy level the account does not offer, an empty disclosure, private branded content, comments the account turned off: refused', () => {
    const o = (x: Record<string, unknown>) => readTikTokOptions({ privacy_level: 'SELF_ONLY', ...x })!;
    expect(tiktokOptionsError(o({}), info)).toBeNull();
    expect(tiktokOptionsError(o({ privacy_level: 'PUBLIC_TO_EVERYONE' }), info)).toBe('tiktok_privacy');
    expect(tiktokOptionsError(o({ commercial: true }), info)).toBe('tiktok_commercial');
    expect(tiktokOptionsError(o({ commercial: true, branded: true }), info)).toBe('tiktok_branded_private');
    expect(tiktokOptionsError(o({ allow_comment: true }), { ...info, commentDisabled: true })).toBe('tiktok_comments_off');
  });
});

describe('the photo post', () => {
  const payload = { text: 'שורה ראשונה של הפוסט\nועוד שורה', hashtags: ['#TEKANGO', '#הצעת_מחיר'], market: 'il', video_image: 'gym-clean' };
  const IMG = 'https://www.tekango.com/social/video/gym-clean-he.jpg';
  const opts = readTikTokOptions({ privacy_level: 'SELF_ONLY', allow_comment: true })!;
  const wait = { sleep: vi.fn(async () => undefined), tries: 3, ms: 1 };
  it("the library image from our site, the post's first line as the title, the text and hashtags, exactly the Owner's choices", async () => {
    const calls: { url: string; body: Record<string, unknown> }[] = [];
    const f = vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init?.body ?? '{}')) });
      expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer acc');
      if (url.endsWith('/content/init/')) return res({ data: { publish_id: 'p_1' }, error: { code: 'ok' } });
      return res({ data: { status: calls.length > 2 ? 'PUBLISH_COMPLETE' : 'PROCESSING_DOWNLOAD' }, error: { code: 'ok' } });
    });
    const r = await publishTikTokPhoto(f, 'acc', 'tt_il', IMG, payload, opts, wait);
    expect(r).toEqual({ id: 'p_1', url: 'https://www.tiktok.com/@tekangoisrael', status: 'PUBLISH_COMPLETE' });
    expect(calls[0].body).toEqual({
      post_info: { title: 'שורה ראשונה של הפוסט', description: 'שורה ראשונה של הפוסט\nועוד שורה\n\n#TEKANGO #הצעת_מחיר', privacy_level: 'SELF_ONLY',
        disable_comment: false, auto_add_music: true, brand_content_toggle: false, brand_organic_toggle: false },
      source_info: { source: 'PULL_FROM_URL', photo_cover_index: 0, photo_images: [IMG] }, post_mode: 'DIRECT_POST', media_type: 'PHOTO',
    });
    expect(calls[1]).toEqual({ url: 'https://open.tiktokapis.com/v2/post/publish/status/fetch/', body: { publish_id: 'p_1' } });
  });
  it('an image that is not on our site is refused before TikTok is called', async () => {
    const f = vi.fn();
    await expect(publishTikTokPhoto(f, 'acc', 'tt_il', 'https://x.supabase.co/a.jpg', payload, opts, wait)).rejects.toMatchObject({ message: 'tiktok_image_domain', definite: true });
    expect(f).not.toHaveBeenCalled();
  });
  it('TikTok failing the post is definite; no answer to the post request is unknown (it may be online)', async () => {
    const failed = vi.fn(async (url: string) => (url.endsWith('/content/init/') ? res({ data: { publish_id: 'p_2' }, error: { code: 'ok' } }) : res({ data: { status: 'FAILED', fail_reason: 'picture_size_check_failed' }, error: { code: 'ok' } })));
    await expect(publishTikTokPhoto(failed, 'acc', 'tt_il', IMG, payload, opts, wait)).rejects.toMatchObject({ definite: true });
    const silent = vi.fn(async () => { throw new Error('network'); });
    const e = await publishTikTokPhoto(silent, 'acc', 'tt_il', IMG, payload, opts, wait).catch((x) => x);
    expect(e).toBeInstanceOf(TikTokError); expect(e.definite).toBe(false);
  });
  it('a long first line is cut to TikTok\'s 90 characters', () => {
    expect(tiktokTitle({ text: 'א'.repeat(120) })).toHaveLength(90);
    expect(tiktokDescription({ text: 'x', hashtags: [] })).toBe('x');
  });
});
