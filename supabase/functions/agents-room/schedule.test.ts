// sched1130 (Owner console 2026-11-30, typed: "מאשר שינוי ב-L-22: פרסום מתוזמן של פוסטי פייסבוק ואינסטגרם בלי לחיצה - לכל פוסט מועד (בארץ
// ראשון-חמישי 19:00, בחו"ל שני-שישי 16:00 שעון ישראל), פרסום אוטומטי במועד, כפתור "לא לפרסם", מועדים גם לפוסטים שמחכים עכשיו, טיקטוק נשאר עם
// לחיצה אחת, כולל שחרור עד הלייב"): the times, the hourly publication, "do not publish", the waiting posts and TikTok.
import { describe, it, expect, vi } from 'vitest';
import { israelInstant, spreadTimes, fillTimes, takenDays, israelWhen, SCHEDULE } from './schedule.ts';
import { handle, scheduleWaiting, DUE_PER_RUN, type StageDeps, type Action } from './manager.ts';

const iso = (s: string) => new Date(s).toISOString();

describe('the times (Israel Sunday-Thursday 19:00, international Monday-Friday 16:00 Israel time)', () => {
  it('the days and hours the Owner typed', () => {
    expect(SCHEDULE.il).toEqual({ days: [0, 1, 2, 3, 4], hour: 19 });
    expect(SCHEDULE.intl).toEqual({ days: [1, 2, 3, 4, 5], hour: 16 });
  });
  it('an Israel hour in winter (UTC+2) and in summer (UTC+3)', () => {
    expect(israelInstant('2026-12-07', 19).toISOString()).toBe(iso('2026-12-07T17:00:00Z'));
    expect(israelInstant('2026-12-07', 16).toISOString()).toBe(iso('2026-12-07T14:00:00Z'));
    expect(israelInstant('2027-07-01', 19).toISOString()).toBe(iso('2027-07-01T16:00:00Z'));
    expect(israelWhen('2026-12-07T14:00:00Z')).toBe('07/12/2026 16:00');
  });
  it('the Sunday run spreads each account over its market\'s days - never two posts of one account on one day', () => {
    const now = new Date('2026-12-06T05:30:00Z'); // Sunday 07:30 Israel
    const taken = new Set<string>();
    expect(spreadTimes('fb_intl', 'intl', 3, now, taken)).toEqual(['2026-12-07T14:00:00.000Z', '2026-12-09T14:00:00.000Z', '2026-12-11T14:00:00.000Z']); // Mon, Wed, Fri
    expect(spreadTimes('ig_intl', 'intl', 2, now, taken)).toEqual(['2026-12-08T14:00:00.000Z', '2026-12-10T14:00:00.000Z']); // Tue, Thu
    expect(spreadTimes('fb_il', 'il', 2, now, taken)).toEqual(['2026-12-07T17:00:00.000Z', '2026-12-09T17:00:00.000Z']); // Mon, Wed
    expect(spreadTimes('ig_il', 'il', 1, now, taken)).toEqual(['2026-12-08T17:00:00.000Z']); // Tue
  });
  it('a run late in the week goes on into the next week; a day the account has moves the post to its next free day', () => {
    const now = new Date('2026-12-10T12:00:00Z'); // Thursday 14:00 Israel
    expect(spreadTimes('fb_intl', 'intl', 3, now, new Set())).toEqual(['2026-12-10T14:00:00.000Z', '2026-12-11T14:00:00.000Z', '2026-12-14T14:00:00.000Z']);
    const sunday = new Date('2026-12-06T05:30:00Z');
    expect(spreadTimes('fb_intl', 'intl', 3, sunday, new Set(['fb_intl|2026-12-09']))).toEqual(['2026-12-07T14:00:00.000Z', '2026-12-10T14:00:00.000Z', '2026-12-11T14:00:00.000Z']);
    // a time closer than 10 minutes is not offered: Sunday 18:55 Israel -> the Israeli post goes to Monday
    expect(spreadTimes('ig_il', 'il', 1, new Date('2026-12-06T16:55:00Z'), new Set())[0] > '2026-12-06T23:59:59Z').toBe(true);
  });
  it('the waiting posts: one by one from tomorrow, only on the market\'s days, skipping the account\'s taken days', () => {
    const monday = new Date('2026-11-30T10:00:00Z');
    expect(fillTimes('fb_il', 'il', 3, monday, new Set())).toEqual(['2026-12-01T17:00:00.000Z', '2026-12-02T17:00:00.000Z', '2026-12-03T17:00:00.000Z']);
    expect(fillTimes('fb_il', 'il', 3, monday, new Set(['fb_il|2026-12-02']))).toEqual(['2026-12-01T17:00:00.000Z', '2026-12-03T17:00:00.000Z', '2026-12-06T17:00:00.000Z']); // no Friday / Saturday
    expect(fillTimes('ig_intl', 'intl', 2, new Date('2026-12-03T10:00:00Z'), new Set())).toEqual(['2026-12-04T14:00:00.000Z', '2026-12-07T14:00:00.000Z']); // Fri, then Mon
  });
  it('taken days: a post with a time (not cancelled) and a post published that day', () => {
    const t = takenDays([
      { action_type: 'social_post', status: 'proposed', payload: { channel: 'fb_il', publish_at: '2026-12-01T17:00:00Z' }, done_at: null },
      { action_type: 'social_post', status: 'proposed', payload: { channel: 'ig_il', publish_at: '2026-12-01T17:00:00Z', auto_off: true }, done_at: null },
      { action_type: 'social_post', status: 'rejected', payload: { channel: 'fb_intl', publish_at: '2026-12-01T14:00:00Z' }, done_at: null },
      { action_type: 'social_post', status: 'done', payload: { channel: 'ig_intl' }, done_at: '2026-12-02T09:00:00Z' },
    ]);
    expect([...t].sort()).toEqual(['fb_il|2026-12-01', 'ig_intl|2026-12-02']);
  });
});

const NOW = new Date('2026-12-01T17:00:30Z'); // Tuesday 19:00:30 Israel
const base = { channel: 'fb_il', network: 'facebook', market: 'il', text: 'הצעת מחיר ברורה בכמה דקות.', hashtags: ['#TEKANGO'], link: 'https://www.tekango.com/he', art: 'quote' };
const mk = (id: string, payload: Record<string, unknown>, over: Partial<Action> = {}): Action => ({ id, created_at: '2026-11-29T06:00:00Z', run_key: 'k', source: 'social', kind: 'system',
  action_type: 'social_post', title_he: 'פוסט', title_en: 'Post', detail_he: null, detail_en: null, payload, status: 'proposed', decided_at: null, done_at: null, result: {}, error: null, ...over } as Action);
function deps(list: Action[], over: Partial<StageDeps> = {}) {
  const actions = new Map(list.map((a) => [a.id, a]));
  const mails: { subject: string; text: string; key: string }[] = [];
  const d = {
    actions, mails,
    caller: vi.fn(async () => 'cron' as const), can: vi.fn(async () => true), now: () => NOW,
    connectedChannels: () => ['fb_il', 'fb_intl', 'ig_il', 'ig_intl'],
    publishSocial: vi.fn(async () => ({ id: 'p1', url: 'https://www.facebook.com/p1' })),
    pageHtml: vi.fn(async () => '<html>ok</html>'),
    getAction: vi.fn(async (id: string) => actions.get(id) ?? null),
    recentActions: vi.fn(async () => [...actions.values()].reverse()),
    insertAction: vi.fn(async (a: Record<string, unknown>) => { const id = `m${actions.size}`; actions.set(id, { id, status: 'proposed', created_at: NOW.toISOString(), payload: {}, ...a } as unknown as Action); return id; }),
    mailOwner: vi.fn(async (subject: string, text: string, key: string) => { mails.push({ subject, text, key }); return true; }),
    updateAction: vi.fn(async (id: string, patch: Record<string, unknown>, when?: string) => { const a = actions.get(id)!; if (when && a.status !== when) return; Object.assign(a, patch); }),
    ...over,
  } as unknown as StageDeps & { actions: Map<string, Action>; mails: typeof mails };
  return d;
}
const paths = async () => ['/he'];
const due = (id: string, over: Record<string, unknown> = {}) => mk(id, { ...base, publish_at: '2026-12-01T17:00:00Z', ...over });

describe('the hourly publication (publish_due)', () => {
  it('only the site cron may run it', async () => {
    const d = deps([due('a1')], { caller: vi.fn(async () => 'admin' as const) });
    expect(await handle({ action: 'publish_due' }, d, paths)).toMatchObject({ status: 403 });
    expect(d.publishSocial).not.toHaveBeenCalled();
  });
  it('a post whose time came is published by itself, without any press; its link was checked first', async () => {
    const d = deps([due('a1')]);
    const r = await handle({ action: 'publish_due' }, d, paths);
    expect(r.body).toMatchObject({ ok: true, due: 1, published: 1, failed: 0 });
    expect(d.pageHtml).toHaveBeenCalledWith('https://www.tekango.com/he');
    expect(d.publishSocial).toHaveBeenCalledWith('fb_il', expect.objectContaining({ text: base.text }), expect.any(Function));
    expect(d.actions.get('a1')).toMatchObject({ status: 'done', error: null, result: { published: true, auto: true, url: 'https://www.facebook.com/p1' } });
    expect(d.mails).toHaveLength(0);
  });
  it('nothing else is published: a later time, "do not publish", a held post, TikTok, an account not connected, a post already handled', async () => {
    const d = deps([
      due('later', { publish_at: '2026-12-02T17:00:00Z' }), due('off', { auto_off: true }), due('held', { auto_hold: 'link_unavailable' }),
      due('tt', { channel: 'tt_il', network: 'tiktok' }), due('approved', {}), due('rejected', {}),
    ], { connectedChannels: () => ['fb_intl'] });
    d.actions.get('approved')!.status = 'approved'; d.actions.get('rejected')!.status = 'rejected';
    expect((await handle({ action: 'publish_due' }, d, paths)).body).toMatchObject({ due: 0, published: 0 });
    const d2 = deps([due('later', { publish_at: '2026-12-02T17:00:00Z' }), due('off', { auto_off: true }), due('held', { auto_hold: 'link_unavailable' }), due('tt', { channel: 'tt_il', network: 'tiktok' })]);
    expect((await handle({ action: 'publish_due' }, d2, paths)).body).toMatchObject({ due: 0, published: 0 });
    expect(d2.publishSocial).not.toHaveBeenCalled();
  });
  it(`at most ${DUE_PER_RUN} per run, the earliest first; the rest wait for the next hour`, async () => {
    const d = deps(['a', 'b', 'c', 'e'].map((id, i) => due(id, { channel: ['fb_il', 'ig_il', 'fb_intl', 'ig_intl'][i], publish_at: ['2026-12-01T16:30:00Z', '2026-12-01T16:00:00Z', '2026-12-01T15:30:00Z', '2026-12-01T15:00:00Z'][i] })));
    expect((await handle({ action: 'publish_due' }, d, paths)).body).toMatchObject({ due: DUE_PER_RUN, published: DUE_PER_RUN });
    expect(d.actions.get('a')!.status).toBe('proposed');
    expect(d.actions.get('e')!.status).toBe('done');
  });
  it('the page it links to does not open: not published, held with the reason, one email; never tried again by itself', async () => {
    const d = deps([due('a1')], { pageHtml: vi.fn(async () => null) });
    expect((await handle({ action: 'publish_due' }, d, paths)).body).toMatchObject({ held: 1, published: 0 });
    expect(d.publishSocial).not.toHaveBeenCalled();
    expect(d.actions.get('a1')).toMatchObject({ status: 'proposed', payload: { auto_hold: 'link_unavailable' } });
    expect(d.mails).toHaveLength(1);
    expect(d.mails[0].subject).toBe('פוסט מתוזמן לפייסבוק ישראל לא פורסם - TEKANGO');
    expect(d.mails[0].text).toContain('01/12/2026 19:00');
    expect(d.mails[0].text).toContain('הדף שהפוסט מקשר אליו לא נפתח');
    await handle({ action: 'publish_due' }, d, paths);
    expect(d.mails).toHaveLength(1);
  });
  it('a refusal stays in the list with the reason and an email; no clear answer: the same, never published again by itself', async () => {
    const refused = Object.assign(new Error('page_gone'), { definite: true });
    const d = deps([due('a1')], { publishSocial: vi.fn(async () => { throw refused; }) });
    expect((await handle({ action: 'publish_due' }, d, paths)).body).toMatchObject({ failed: 1 });
    expect(d.actions.get('a1')).toMatchObject({ status: 'approved', error: 'publish_failed: page_gone' });
    expect(d.mails.map((m) => m.subject)).toEqual(['פוסט מתוזמן לפייסבוק ישראל לא פורסם - TEKANGO']);
    const silent = Object.assign(new Error('meta_502'), { definite: false });
    const u = deps([due('a1')], { publishSocial: vi.fn(async () => { throw silent; }) });
    await handle({ action: 'publish_due' }, u, paths);
    expect(u.actions.get('a1')).toMatchObject({ status: 'approved', error: 'publish_unknown: meta_502' });
    expect(u.mails[0].text).toContain('לא ברור אם הפוסט פורסם');
    await handle({ action: 'publish_due' }, u, paths);
    expect(u.publishSocial).toHaveBeenCalledTimes(1);
  });
  it('a coded Meta refusal mails once (the existing account email), not twice', async () => {
    const meta = Object.assign(new Error('meta_400_190'), { definite: true });
    const d = deps([due('a1')], { publishSocial: vi.fn(async () => { throw meta; }) });
    await handle({ action: 'publish_due' }, d, paths);
    expect(d.mails).toHaveLength(1);
    expect(d.mails[0].subject).not.toContain('פוסט מתוזמן');
  });
  it('an Owner\'s approval in the same moment wins: the post is published once', async () => {
    const d = deps([due('a1')]);
    const realUpdate = d.updateAction;
    let first = true;
    d.updateAction = vi.fn(async (id: string, patch: Record<string, unknown>, when?: string) => {
      if (first && patch.status === 'approved') { first = false; d.actions.get(id)!.status = 'approved'; d.actions.get(id)!.error = 'publishing:owner'; return; }
      return realUpdate(id, patch, when as never);
    }) as never;
    await handle({ action: 'publish_due' }, d, paths);
    expect(d.publishSocial).not.toHaveBeenCalled();
  });
});

describe('the posts that were already waiting get their times', () => {
  it('Facebook / Instagram posts of a connected account, from tomorrow, oldest first; never TikTok, never a cancelled one', async () => {
    const monday = new Date('2026-11-30T10:00:00Z');
    const d = deps([
      mk('old', { ...base }, { created_at: '2026-11-20T06:00:00Z' }), mk('new', { ...base }, { created_at: '2026-11-25T06:00:00Z' }),
      mk('ig', { ...base, channel: 'ig_intl', network: 'instagram', market: 'intl' }), mk('tt', { ...base, channel: 'tt_il', network: 'tiktok' }),
      mk('off', { ...base, auto_off: true }), mk('timed', { ...base, publish_at: '2026-12-02T17:00:00Z' }),
    ], { now: () => monday });
    expect(await scheduleWaiting(d, await d.recentActions())).toBe(3);
    expect(d.actions.get('old')!.payload.publish_at).toBe('2026-12-01T17:00:00.000Z');
    expect(d.actions.get('new')!.payload.publish_at).toBe('2026-12-03T17:00:00.000Z'); // Wednesday is the timed post's day
    expect(d.actions.get('ig')!.payload.publish_at).toBe('2026-12-01T14:00:00.000Z');
    expect(d.actions.get('tt')!.payload.publish_at).toBeUndefined();
    expect(d.actions.get('off')!.payload.publish_at).toBeUndefined();
    expect(d.actions.get('old')!.payload.text).toBe(base.text); // the text does not change
    expect(await scheduleWaiting(d, await d.recentActions())).toBe(0); // once
  });
  it('the hourly run gives the times first, and publishes nothing that is not due', async () => {
    const d = deps([mk('w', { ...base })], { now: () => new Date('2026-11-30T10:00:00Z') });
    expect((await handle({ action: 'publish_due' }, d, paths)).body).toMatchObject({ scheduled: 1, due: 0 });
    expect(d.publishSocial).not.toHaveBeenCalled();
  });
});

describe('"do not publish"', () => {
  it('the Owner: the post keeps waiting, now only for a manual approval; again = already handled', async () => {
    const d = deps([due('a1', { publish_at: '2026-12-03T17:00:00Z' })], { caller: vi.fn(async () => 'admin' as const) });
    expect((await handle({ action: 'unschedule', id: 'a1' }, d, paths)).body).toEqual({ ok: true, status: 'unscheduled' });
    expect(d.actions.get('a1')).toMatchObject({ status: 'proposed', payload: { auto_off: true, publish_at: '2026-12-03T17:00:00Z' } });
    expect(await handle({ action: 'unschedule', id: 'a1' }, d, paths)).toMatchObject({ status: 409, body: { code: 'not_pending' } });
    const later = deps([...d.actions.values()], { now: () => new Date('2026-12-03T17:00:30Z') });
    expect((await handle({ action: 'publish_due' }, later, paths)).body).toMatchObject({ due: 0 });
  });
  it('a supervisor needs both social permissions; a post without a time, or the cron, is refused', async () => {
    const sup = (can: boolean) => deps([due('a1', { publish_at: '2026-12-03T17:00:00Z' })], { caller: vi.fn(async () => null), can: vi.fn(async () => can) });
    expect(await handle({ action: 'unschedule', id: 'a1' }, sup(false), paths)).toMatchObject({ status: 403 });
    expect((await handle({ action: 'unschedule', id: 'a1' }, sup(true), paths)).body).toMatchObject({ ok: true });
    const admin = deps([mk('a2', { ...base })], { caller: vi.fn(async () => 'admin' as const) });
    expect(await handle({ action: 'unschedule', id: 'a2' }, admin, paths)).toMatchObject({ status: 409 });
    expect(await handle({ action: 'unschedule', id: 'a1' }, deps([due('a1')]), paths)).toMatchObject({ status: 403 });
  });
});

// the independent review of 2026-11-30 (scope-security, read-only): the races and the gaps it found, closed
describe('the review of sched1130', () => {
  it('"do not publish" that lands between the read and the claim wins: the claim is given back, nothing is published', async () => {
    const d = deps([due('a1')]);
    const realUpdate = d.updateAction;
    d.updateAction = vi.fn(async (id: string, patch: Record<string, unknown>, when?: string) => {
      if (patch.status === 'approved') d.actions.get(id)!.payload = { ...d.actions.get(id)!.payload, auto_off: true }; // the Owner's press, a moment earlier
      return realUpdate(id, patch, when as never);
    }) as never;
    await handle({ action: 'publish_due' }, d, paths);
    expect(d.publishSocial).not.toHaveBeenCalled();
    expect(d.actions.get('a1')).toMatchObject({ status: 'proposed', error: null, decided_at: null, payload: { auto_off: true } });
  });
  it('"do not publish" pressed after the list was read: the post is read again before the claim and skipped', async () => {
    const d = deps([due('a1')]);
    const list = d.recentActions;
    d.recentActions = vi.fn(async () => { const r = await (list as () => Promise<Action[]>)(); d.actions.get('a1')!.payload = { ...d.actions.get('a1')!.payload, auto_off: true }; return r.map((x) => ({ ...x, payload: { ...x.payload, auto_off: undefined } })); }) as never;
    await handle({ action: 'publish_due' }, d, paths);
    expect(d.publishSocial).not.toHaveBeenCalled();
  });
  it('the social posts are read on their own: a post outside the newest 100 actions is still published at its time', async () => {
    const d = deps([due('a1')]);
    const posts = [...d.actions.values()];
    d.recentActions = vi.fn(async () => []) as never;
    (d as unknown as { socialPosts: () => Promise<Action[]> }).socialPosts = vi.fn(async () => posts);
    expect((await handle({ action: 'publish_due' }, d, paths)).body).toMatchObject({ published: 1 });
  });
  it('a post found more than 3 hours after its time (the cron was down) gets a new time on its market\'s days, not a late publication', async () => {
    const d = deps([due('a1', { publish_at: '2026-12-01T13:00:00Z' })]); // 15:00 Israel, found at 19:00
    expect((await handle({ action: 'publish_due' }, d, paths)).body).toMatchObject({ retimed: 1, due: 0, published: 0 });
    expect(d.publishSocial).not.toHaveBeenCalled();
    expect(d.actions.get('a1')!.payload.publish_at).toBe('2026-12-02T17:00:00.000Z'); // Wednesday 19:00 Israel
  });
  it('a rewrite that landed meanwhile is kept when the time is written', async () => {
    const d = deps([mk('w', { ...base })], { now: () => new Date('2026-11-30T10:00:00Z') });
    const listed = await d.recentActions();
    d.actions.get('w')!.payload = { ...d.actions.get('w')!.payload, text: 'טקסט חדש אחרי בקשת תיקון.' };
    await scheduleWaiting(d, listed);
    expect(d.actions.get('w')!.payload).toMatchObject({ text: 'טקסט חדש אחרי בקשת תיקון.', publish_at: '2026-12-01T17:00:00.000Z' });
  });
  it('stopped half-way after the claim: never tried again by itself, and the Owner is told', async () => {
    const d = deps([due('a1')], { publishSocial: vi.fn(async () => { throw new Error('x'); }) });
    d.updateAction = vi.fn(async (id: string, patch: Record<string, unknown>, when?: string) => {
      const a = d.actions.get(id)!; if (when && a.status !== when) return;
      if (typeof patch.error === 'string' && patch.error.startsWith('publish_')) throw new Error('database');
      Object.assign(a, patch);
    }) as never;
    await handle({ action: 'publish_due' }, d, paths);
    expect(d.actions.get('a1')!.status).toBe('approved');
    expect(d.mails.some((m) => m.subject.startsWith('פוסט מתוזמן'))).toBe(true);
    await handle({ action: 'publish_due' }, d, paths);
    expect(d.publishSocial).toHaveBeenCalledTimes(1);
  });
});
