// The social media agent, stage 1 (Owner console 2026-10-27: "מאשר את שלב 1 של סוכנת הרשתות"; the market rule "בארץ בעברית ובחו"ל רק
// באנגלית"; the supervisor permissions, L-22: "מאשר את שניהם"). Nothing is ever posted: posts wait for the Owner; approve = ready, the Owner
// posts and marks published. Every post is checked for its account's language and market before it is stored.
import { describe, it, expect, vi } from 'vitest';
import { handle, type StageDeps, type Action } from './manager.ts';
import { socialPostDigest } from '../_shared/socialPostDigest.js';
import { CHANNELS, POSTS_PER_WEEK, ART_KEYS, postErrors, type Post } from './social.ts';
import { brandLatin, hasHebrewBrand } from './lib.ts';
import { ART_KEYS as SITE_ART_KEYS } from '../../../src/shared/articleArt.js';

const NOW = new Date('2026-11-01T05:30:00Z'); // Sunday 07:30 Israel
const PATHS = ['/he', '/en', '/he/tools/currency', '/en/tools/units', '/he/articles/quote-by-measurements', '/en/articles/how-to-write-a-quote-clients-approve'];
const paths = async () => PATHS;

const HE = 'כמה זמן לוקח לכם לכתוב הצעת מחיר מסודרת ללקוח? עם תבניות, קטלוג פריטים ותמחור לפי מטר רבוע, הצעה ברורה יוצאת בכמה דקות, והלקוח מאשר וחותם מהטלפון.';
const EN = 'How long does it take you to write a clear quote for a client? With templates, a saved item catalog and pricing per square meter, a clear quote goes out in minutes, and the client approves and signs it from a phone.';
const post = (channel: string, over: Partial<Post> = {}): Post => {
  const c = CHANNELS.find((x) => x.id === channel)!;
  const il = c.market === 'il';
  const tiktok = c.network === 'tiktok';
  return {
    channel, text: tiktok ? (il ? 'הצעת מחיר ברורה בכמה דקות, והלקוח חותם מהטלפון.' : 'A clear quote in minutes, signed by the client on a phone.') : (il ? HE : EN),
    hashtags: il ? ['#הצעת_מחיר', '#עסק_קטן', '#TEKANGO'] : ['#smallbusiness', '#quotes', '#TEKANGO'],
    link_path: il ? '/he/tools/currency' : '/en/tools/units', art: 'quote',
    video_script: tiktok ? (il ? 'בעלת עסק פותחת את הטלפון, בוחרת תבנית ומוסיפה פריטים מהקטלוג. ההצעה נשלחת בוואטסאפ, והלקוח מאשר וחותם עוד באותו יום.' : 'A business owner opens a phone, picks a template and adds items from the catalog. The quote goes out on WhatsApp and the client signs it the same day.') : '',
    video_scenes: tiktok ? ['A tradesperson at a kitchen table opens a phone app', 'Close-up: items added to a quote from a catalog', 'The client smiles and signs on a phone screen'] : [],
    ...over,
  };
};
const week = (n = 1) => CHANNELS.flatMap((c) => Array.from({ length: c.perWeek * n }, () => post(c.id)));

function deps(over: Partial<StageDeps> = {}, aiPosts: Post[] | null = week()) {
  const runs = new Map<string, Record<string, unknown>>();
  const actions = new Map<string, Action & { dedupe_key?: string }>();
  const mails: string[] = [];
  let seq = 0; let cost = 0;
  const d: StageDeps & { runs: typeof runs; actions: typeof actions; mails: typeof mails } = {
    runs, actions, mails,
    caller: vi.fn(async () => 'admin' as const),
    can: vi.fn(async () => false),
    connectedChannels: () => [], // stage 2: no Meta account connected unless a test says so
    publishSocial: vi.fn(async () => { throw new Error('not_connected'); }),
    now: () => NOW,
    claim: vi.fn(async (agent, key, trigger) => { const id = `${agent}|${key}`; if (runs.has(id)) return null; runs.set(id, { id, agent, run_key: key, trigger, status: 'running' }); return id; }),
    finish: vi.fn(async (id: string, patch: Record<string, unknown>) => { Object.assign(runs.get(id)!, patch); cost += Number(patch.ai_cost_usd ?? 0); }),
    monthCostUsd: vi.fn(async () => cost),
    recentRuns: vi.fn(async () => [] as never),
    gsc: null,
    serviceStats: vi.fn(async () => ({ inquiries: {}, openItems: 0, topItems: [], chatQuestions: 0 })),
    fetchHead: vi.fn(async () => ({ status: 200, headers: {} })),
    versionJson: vi.fn(async () => null),
    complete: vi.fn(async () => ({ content: JSON.stringify(aiPosts === null ? { nope: 1 } : { posts: aiPosts }), promptTokens: 4000, completionTokens: 3000 })) as never,
    mailOwner: vi.fn(async (_s: string, text: string) => { mails.push(text); return true; }),
    profiles: vi.fn(async () => [{ agent: 'social', name_he: 'שירה', name_en: 'Shira' }] as never),
    setProfile: vi.fn(async () => undefined),
    recentActions: vi.fn(async () => [...actions.values()].reverse()),
    insertAction: vi.fn(async (a) => {
      if (a.dedupe_key && [...actions.values()].some((x) => x.dedupe_key === a.dedupe_key)) return null;
      const id = `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;
      actions.set(id, { id, created_at: NOW.toISOString(), detail_he: null, detail_en: null, payload: {}, status: 'proposed', decided_at: null, done_at: null, result: {}, error: null, ...a } as never);
      return id;
    }),
    // honours whenStatus like the real one (a decision taken meanwhile wins)
    updateAction: vi.fn(async (id: string, patch: Record<string, unknown>, whenStatus?: string) => { const a = actions.get(id)!; if (whenStatus && a.status !== whenStatus) return; Object.assign(a, patch); }),
    getAction: vi.fn(async (id: string) => actions.get(id) ?? null),
    insertArticle: vi.fn(async () => 'x'), updateArticle: vi.fn(async () => undefined), getArticle: vi.fn(async () => null),
    articleSlugs: vi.fn(async () => []), lastPublishedAt: vi.fn(async () => null), deployHook: vi.fn(async () => 'not_configured' as const),
    ...over,
  };
  return d;
}
const posts = (d: ReturnType<typeof deps>) => [...d.actions.values()].filter((a) => a.action_type === 'social_post');

describe('the accounts and the week (the Owner: "מה שאתה ממליץ")', () => {
  it('six accounts, each ONE market; 10 posts a week - 6 international, 4 Israel; the international accounts are not open yet', () => {
    expect(CHANNELS.map((c) => `${c.id}:${c.perWeek}`)).toEqual(['fb_intl:3', 'fb_il:2', 'ig_intl:2', 'ig_il:1', 'tt_intl:1', 'tt_il:1']);
    expect(POSTS_PER_WEEK).toBe(10);
    expect(CHANNELS.filter((c) => c.market === 'intl').reduce((a, c) => a + c.perWeek, 0)).toBe(6);
    // the international Facebook page opened 2026-10-27 (stage 2); the international TikTok opened 2026-10-29 (Owner, L-22): every account is open
    expect(CHANNELS.filter((c) => !c.accountOpen).map((c) => c.id)).toEqual([]);
    expect(CHANNELS.find((c) => c.id === 'tt_intl')!.accountOpen).toBe(true);
  });
  it('the images are the eight guide illustrations of the site', () => {
    expect([...ART_KEYS]).toEqual([...SITE_ART_KEYS]);
  });
});

describe('a post is checked for its account before it is stored', () => {
  const c = (id: string) => CHANNELS.find((x) => x.id === id)!;
  it('valid posts pass for every account', () => {
    for (const ch of CHANNELS) expect(postErrors(post(ch.id), ch, PATHS)).toEqual([]);
  });
  it('Israel: Hebrew only - no English words (but the brand), no dollars; the link is a Hebrew page', () => {
    expect(postErrors(post('fb_il', { text: `${HE} Try it now` }), c('fb_il'), PATHS)).toContain('english_in_hebrew');
    expect(postErrors(post('fb_il', { text: `${HE} בעלות של $20` }), c('fb_il'), PATHS)).toEqual(expect.arrayContaining(['foreign_money']));
    expect(postErrors(post('fb_il', { link_path: '/en/tools/units' }), c('fb_il'), PATHS)).toContain('link');
    expect(postErrors(post('fb_il', { hashtags: ['#quotes', '#TEKANGO'] }), c('fb_il'), PATHS)).toContain('english_in_hebrew');
  });
  it('international: English only - no Hebrew, no shekels / Israel / VAT; the link is an English page', () => {
    expect(postErrors(post('fb_intl', { text: `${EN} שלום` }), c('fb_intl'), PATHS)).toContain('hebrew_in_english');
    expect(postErrors(post('fb_intl', { text: `${EN} Prices include VAT.` }), c('fb_intl'), PATHS)).toContain('israel_abroad');
    expect(postErrors(post('ig_intl', { link_path: '/he' }), c('ig_intl'), PATHS)).toContain('link');
  });
  it('never a price, a plan, a discount or a trial; the link must be a real public page; the image one of the eight', () => {
    expect(postErrors(post('fb_intl', { text: `${EN} Start a free trial today.` }), c('fb_intl'), PATHS)).toContain('commercial_claim');
    expect(postErrors(post('fb_il', { text: `${HE} מבצע לחודש הקרוב.` }), c('fb_il'), PATHS)).toContain('commercial_claim');
    expect(postErrors(post('fb_intl', { link_path: '/en/pricing' }), c('fb_intl'), PATHS)).toContain('link');
    expect(postErrors(post('fb_intl', { art: 'logo' }), c('fb_intl'), PATHS)).toContain('art');
  });
  it('TikTok needs a script in the account\'s language and 3-8 scene prompts; lengths fit each network', () => {
    expect(postErrors(post('tt_il', { video_script: 'קצר' }), c('tt_il'), PATHS)).toContain('video_script');
    expect(postErrors(post('tt_intl', { video_scenes: ['one scene only, nothing else'] }), c('tt_intl'), PATHS)).toContain('video_scenes');
    expect(postErrors(post('tt_il', { video_script: 'A business owner opens a phone, picks a template and adds items. The quote goes out and the client signs it.' }), c('tt_il'), PATHS)).toContain('english_in_hebrew');
    expect(postErrors(post('ig_intl', { text: 'Too short.' }), c('ig_intl'), PATHS)).toContain('length');
  });
  // Owner 2026-10-29 (L-22): both Hebrew posts of that week wrote "בטקנגו" / "של טקנגו" - the brand is TEKANGO in Latin letters
  it('the brand in Hebrew letters becomes TEKANGO before the post is stored, and never passes the checks', async () => {
    expect(brandLatin('בטקנגו אפשר לבנות הצעה. במחשבון של טקנגו, ולטקנגו יש תבניות. #טקנגו (טקאנגו)'))
      .toBe('ב-TEKANGO אפשר לבנות הצעה. במחשבון של TEKANGO, ול-TEKANGO יש תבניות. #TEKANGO (TEKANGO)');
    expect(brandLatin(EN)).toBe(EN);
    expect(hasHebrewBrand('ב-TEKANGO')).toBe(false);
    expect(postErrors(post('fb_il', { text: `${HE} בטקנגו` }), c('fb_il'), PATHS)).toContain('brand_hebrew');
    expect(postErrors(post('fb_il', { text: `${HE} ב-TEKANGO` }), c('fb_il'), PATHS)).toEqual([]);
    const d = deps({}, week().map((p) => (p.channel === 'fb_il' || p.channel === 'tt_il'
      ? { ...p, text: `${p.text} בטקנגו זה פשוט.`, hashtags: ['#הצעת_מחיר', '#טקנגו'], video_script: p.video_script ? `${p.video_script} של טקנגו.` : '' } : p)));
    await handle({ action: 'run', agent: 'social' }, d, paths);
    const il = posts(d).filter((a) => a.payload.channel === 'fb_il' || a.payload.channel === 'tt_il');
    expect(il.length).toBeGreaterThan(0);
    for (const a of il) {
      expect(a.payload.text).toMatch(/ב-TEKANGO זה פשוט\.$/);
      expect(a.payload.hashtags).toContain('#TEKANGO');
      expect(JSON.stringify(a.payload)).not.toMatch(/טקא?נגו/);
    }
  });
});

describe('the weekly run', () => {
  it('"run now" (Owner): the week\'s 10 posts wait for approval at the manager - nothing is posted; each carries its account, market, text, image and link', async () => {
    const d = deps();
    const r = await handle({ action: 'run', agent: 'social' }, d, paths);
    expect(r.body).toMatchObject({ ok: true, results: [{ agent: 'social', status: 'done' }] });
    const p = posts(d);
    expect(p).toHaveLength(10);
    expect(p.every((a) => a.kind === 'system' && a.status === 'proposed' && a.source === 'social')).toBe(true);
    const fb = p.find((a) => a.payload.channel === 'fb_il')!;
    expect(fb.payload).toMatchObject({ network: 'facebook', market: 'il', accountOpen: true, link: 'https://www.tekango.com/he/tools/currency', art: 'quote' });
    expect(fb.title_he).toMatch(/^פוסט לפייסבוק ישראל: כמה זמן לוקח/);
    const tt = p.find((a) => a.payload.channel === 'tt_intl')!;
    expect(tt.payload.video_scenes).toHaveLength(3);
    expect(tt.title_he).toMatch(/^פוסט לטיקטוק חו״ל: /);
    expect(d.runs.get('social|admin:2026-11-01T07')).toMatchObject({ status: 'done', summary: 'הוכנו 10 פוסטים לשבוע הזה, והם מחכים לאישורכם אצל מנהלת הסוכנים.' });
    expect(d.mails).toHaveLength(0); // "run now" never emails
  });

  it('once per week per account: a second run in the same week adds nothing; a run in the next hour neither', async () => {
    const d = deps({}, week(2));
    await handle({ action: 'run', agent: 'social' }, d, paths);
    expect(posts(d)).toHaveLength(10);
    const later = { ...d, now: () => new Date(NOW.getTime() + 3 * 3_600_000) };
    await handle({ action: 'run', agent: 'social' }, later, paths);
    expect(posts(d)).toHaveLength(10);
    expect([...d.runs.values()].at(-1)).toMatchObject({ summary: 'הפוסטים של השבוע כבר הוכנו. ההכנה הבאה ביום ראשון.' });
  });

  it('a post that fails the checks is dropped and counted, never stored', async () => {
    const bad = week().map((p) => (p.channel === 'fb_il' ? { ...p, text: `${HE} Sign up now` } : p));
    const d = deps({}, bad);
    await handle({ action: 'run', agent: 'social' }, d, paths);
    expect(posts(d)).toHaveLength(8);
    expect((d.runs.get('social|admin:2026-11-01T07')!.findings as { he: string }[]).some((f) => f.he === '2 פוסטים לא עברו את בדיקות השפה והשוק ולא נשמרו')).toBe(true);
  });

  it('no AI answer = the run fails honestly; the monthly cap skips it', async () => {
    const d = deps({}, null);
    await handle({ action: 'run', agent: 'social' }, d, paths);
    expect(d.runs.get('social|admin:2026-11-01T07')).toMatchObject({ status: 'failed', error: 'ai_unavailable' });
    const capped = deps({ monthCostUsd: vi.fn(async () => 20) });
    await handle({ action: 'run', agent: 'social' }, capped, paths);
    expect(capped.complete).not.toHaveBeenCalled();
    expect(capped.runs.get('social|admin:2026-11-01T07')).toMatchObject({ status: 'skipped_cap' });
  });
});

describe('the Owner\'s decisions on a post', () => {
  it('approve = ready (nothing is posted); "published" closes it; not now removes it', async () => {
    const d = deps();
    await handle({ action: 'run', agent: 'social' }, d, paths);
    const [a, b] = posts(d);
    expect((await handle({ action: 'decide', id: a.id, decision: 'approve', digest: socialPostDigest(a.payload) }, d, paths)).body).toMatchObject({ ok: true, status: 'ready' });
    expect(d.actions.get(a.id)).toMatchObject({ status: 'approved' });
    expect(d.mailOwner).not.toHaveBeenCalled();
    expect((await handle({ action: 'mark_done', id: a.id }, d, paths)).body).toMatchObject({ ok: true, status: 'done' });
    expect(d.actions.get(a.id)).toMatchObject({ status: 'done', result: { published: true } });
    expect((await handle({ action: 'mark_done', id: b.id }, d, paths)).status).toBe(409); // not approved yet
    expect((await handle({ action: 'decide', id: b.id, decision: 'reject' }, d, paths)).body).toMatchObject({ status: 'rejected' });
  });

  it('ask for a change: the same account, rewritten, still waiting; a rewrite that fails the checks changes nothing', async () => {
    const d = deps();
    await handle({ action: 'run', agent: 'social' }, d, paths);
    const a = posts(d).find((x) => x.payload.channel === 'ig_il')!;
    const rewritten = post('ig_il', { text: `${HE} עכשיו גם עם מעקב צפייה.` });
    (d.complete as ReturnType<typeof vi.fn>).mockResolvedValueOnce({ content: JSON.stringify({ posts: [rewritten] }), promptTokens: 1000, completionTokens: 500 });
    const r = await handle({ action: 'revise', id: a.id, note: 'להזכיר את מעקב הצפייה' }, d, paths);
    expect(r.body).toMatchObject({ ok: true, status: 'revised' });
    expect(d.actions.get(a.id)).toMatchObject({ status: 'proposed' });
    expect(String(d.actions.get(a.id)!.payload.text)).toMatch(/מעקב צפייה/);
    (d.complete as ReturnType<typeof vi.fn>).mockResolvedValueOnce({ content: JSON.stringify({ posts: [post('ig_il', { text: 'English text only, which is wrong here for sure.' })] }), promptTokens: 1, completionTokens: 1 });
    expect((await handle({ action: 'revise', id: a.id, note: 'עוד שינוי' }, d, paths)).status).toBe(502);
    expect(String(d.actions.get(a.id)!.payload.text)).toMatch(/מעקב צפייה/);
  });
});

describe('the security review of 2026-10-27', () => {
  it('a rewrite that finishes after the post was approved meanwhile is dropped - the approved text stays', async () => {
    const d = deps();
    await handle({ action: 'run', agent: 'social' }, d, paths);
    const a = posts(d).find((x) => x.payload.channel === 'fb_il')!;
    const approvedText = a.payload.text;
    (d.complete as ReturnType<typeof vi.fn>).mockImplementationOnce(async () => {
      d.actions.get(a.id)!.status = 'approved'; // the Owner approves while the AI writes
      return { content: JSON.stringify({ posts: [post('fb_il', { text: `${HE} גרסה אחרת לגמרי.` })] }), promptTokens: 1, completionTokens: 1 };
    });
    const r = await handle({ action: 'revise', id: a.id, note: 'לשנות' }, d, paths);
    expect(r).toMatchObject({ status: 409, body: { code: 'not_pending' } });
    expect(d.actions.get(a.id)!.payload.text).toBe(approvedText);
  });
  it('at most 3 rewrites per post', async () => {
    const d = deps();
    await handle({ action: 'run', agent: 'social' }, d, paths);
    const a = posts(d).find((x) => x.payload.channel === 'fb_il')!;
    (d.complete as ReturnType<typeof vi.fn>).mockImplementation(async () => ({ content: JSON.stringify({ posts: [post('fb_il')] }), promptTokens: 1, completionTokens: 1 }));
    for (let i = 0; i < 3; i += 1) expect((await handle({ action: 'revise', id: a.id, note: `שינוי ${i}` }, d, paths)).body).toMatchObject({ ok: true });
    expect(await handle({ action: 'revise', id: a.id, note: 'רביעי' }, d, paths)).toMatchObject({ status: 409, body: { code: 'revise_limit' } });
  });
  it('a supervisor needs both permissions to act, and nothing is read before the check', async () => {
    const owner = deps();
    await handle({ action: 'run', agent: 'social' }, owner, paths);
    const [a] = posts(owner);
    const getAction = vi.fn(owner.getAction);
    const onlyPublish = deps({ caller: vi.fn(async () => null), can: vi.fn(async (p: string) => p === 'social.publish'), getAction });
    expect((await handle({ action: 'decide', id: a.id, decision: 'approve' }, onlyPublish, paths)).status).toBe(403);
    expect(getAction).not.toHaveBeenCalled();
  });
});

describe('the supervisor (L-22, Owner 2026-10-27 "מאשר את שניהם")', () => {
  const sup = (perms: string[], over: Partial<StageDeps> = {}) => deps({ caller: vi.fn(async () => null), can: vi.fn(async (p: string) => perms.includes(p)), ...over });
  it('social.view reads the posts only; without it, nothing', async () => {
    const owner = deps();
    await handle({ action: 'run', agent: 'social' }, owner, paths);
    const d = sup(['social.view'], { recentActions: owner.recentActions, getAction: owner.getAction });
    const r = await handle({ action: 'social_state' }, d, paths);
    expect(r.status).toBe(200);
    expect((r.body.posts as Action[]).every((a) => a.action_type === 'social_post')).toBe(true);
    expect(r.body).toMatchObject({ canPublish: false, profile: { agent: 'social' } });
    expect((await handle({ action: 'state' }, d, paths)).status).toBe(403); // never the agents room itself
    expect((await handle({ action: 'social_state' }, sup([]), paths)).status).toBe(403);
  });
  it('social.publish acts on social posts only - never on an article, a code task or a run', async () => {
    const owner = deps();
    await handle({ action: 'run', agent: 'social' }, owner, paths);
    const [a] = posts(owner);
    const d = sup(['social.view', 'social.publish'], { recentActions: owner.recentActions, getAction: owner.getAction, updateAction: owner.updateAction });
    expect((await handle({ action: 'decide', id: a.id, decision: 'approve', digest: socialPostDigest(a.payload) }, d, paths)).body).toMatchObject({ ok: true, status: 'ready' });
    expect((await handle({ action: 'mark_done', id: a.id }, d, paths)).body).toMatchObject({ ok: true });
    const task = await owner.insertAction({ run_key: 'k', source: 'manager', kind: 'claude', action_type: 'claude_task', title_he: 'x', title_en: 'x', payload: { prompt_he: 'x'.repeat(50) } });
    expect((await handle({ action: 'decide', id: task!, decision: 'approve' }, d, paths)).status).toBe(403);
    expect((await handle({ action: 'run', agent: 'social' }, d, paths)).status).toBe(403);
    expect((await handle({ action: 'rename', agent: 'social', name_he: 'x', name_en: 'x' }, d, paths)).status).toBe(403);
    const viewer = sup(['social.view'], { getAction: owner.getAction });
    expect((await handle({ action: 'decide', id: a.id, decision: 'reject' }, viewer, paths)).status).toBe(403);
  });
});

// Owner console 2026-11-29, typed (L-22): "מאשר שינוי ב-L-22: כל פוסט חדש של מאמר יקבל את התמונה הבאה בתור מספריית התמונות מהסרטונים, בלי חזרה עד
// שכולן שומשו, כולל העלאת הפונקציה לשרת ושחרור עד הלייב, בלי לפרסם שום פוסט"
describe('the library image of every new post (Owner 2026-11-29, L-22)', () => {
  // ttimg1129 (Owner console 2026-11-29, typed incl. L-22: "גם פוסטי טיקטוק יקבלו את התמונה הבאה בתור מספריית הסרטונים"): TikTok joins the turn
  it('a week: each post (Facebook / Instagram / TikTok) takes the next library image of its market, none twice; nothing is posted', async () => {
    const d = deps();
    await handle({ action: 'run', agent: 'social' }, d, paths);
    const all = posts(d);
    for (const m of ['il', 'intl']) {
      const imgs = all.filter((a) => a.payload.market === m).map((a) => a.payload.video_image);
      expect(imgs.length).toBe(m === 'il' ? 4 : 6);
      expect(new Set(imgs).size).toBe(imgs.length);
      expect(imgs).toEqual(['cafe-card', 'beach-clean', 'hardware-card', 'bbq-clean', 'gym-card', 'soccer-clean'].slice(0, imgs.length));
      expect(all.filter((a) => a.payload.market === m).map((a) => a.payload.video_seq)).toEqual([0, 1, 2, 3, 4, 5].slice(0, imgs.length));
    }
    expect(all.filter((a) => a.payload.network === 'tiktok').length).toBe(2);
    expect(all.filter((a) => a.payload.network === 'tiktok').every((a) => typeof a.payload.video_image === 'string')).toBe(true);
    expect(d.publishSocial).not.toHaveBeenCalled();
    expect(all.every((a) => a.status === 'proposed')).toBe(true);
  });
  it('a rewrite of the text keeps the post image (the turn is not taken again)', async () => {
    const d = deps();
    await handle({ action: 'run', agent: 'social' }, d, paths);
    const a = posts(d).find((x) => x.payload.channel === 'ig_il')!;
    const img = a.payload.video_image; const seq = a.payload.video_seq;
    expect(img).toBeTruthy();
    (d.complete as ReturnType<typeof vi.fn>).mockResolvedValueOnce({ content: JSON.stringify({ posts: [post('ig_il', { text: `${HE} עכשיו גם עם מעקב צפייה.` })] }), promptTokens: 1000, completionTokens: 500 });
    expect((await handle({ action: 'revise', id: a.id, note: 'להזכיר את מעקב הצפייה' }, d, paths)).body).toMatchObject({ ok: true, status: 'revised' });
    expect(d.actions.get(a.id)!.payload.video_image).toBe(img);
    expect(d.actions.get(a.id)!.payload.video_seq).toBe(seq);
  });
});

describe('the agents room list fills the library images of the posts already waiting (Owner 2026-11-29, L-22)', () => {
  it('opening the posts list gives the waiting posts their images once; the screen gets them; nothing is approved or published', async () => {
    const d = deps();
    await handle({ action: 'run', agent: 'social' }, d, paths);
    for (const a of posts(d)) { delete (a.payload as Record<string, unknown>).video_image; delete (a.payload as Record<string, unknown>).video_seq; }
    (d.can as ReturnType<typeof vi.fn>).mockResolvedValue(true);
    const r = await handle({ action: 'social_state' }, d, paths);
    expect(r.status).toBe(200);
    const shown = (r.body as { posts: Action[] }).posts;
    expect(shown.length).toBe(10);
    expect(shown.every((a) => typeof a.payload.video_image === 'string')).toBe(true);
    expect(new Set(shown.filter((a) => a.payload.market === 'intl').map((a) => a.payload.video_image)).size).toBe(6);
    expect(posts(d).every((a) => a.status === 'proposed')).toBe(true);
    expect(d.publishSocial).not.toHaveBeenCalled();
    const before = JSON.stringify(posts(d).map((a) => a.payload));
    await handle({ action: 'social_state' }, d, paths);
    expect(JSON.stringify(posts(d).map((a) => a.payload))).toBe(before);
  });
});

// tiktok1130 (Owner console 2026-11-30, typed incl. L-22: "בניית פרסום אוטומטי לטיקטוק בחדר הסוכנים לשני החשבונות ... בלי לפרסם שום סרטון לציבור
// בלי אישור"): a connected TikTok account publishes on approve, only with the Owner's TikTok choices; an unconnected one stays manual
describe('TikTok automatic posting (Owner 2026-11-30, L-22)', () => {
  const creator = { nickname: 'Tekango ישראל', username: 'tekangoisrael', privacyOptions: ['SELF_ONLY'], commentDisabled: false };
  const tiktok = (connected: string[] = ['tt_il']) => ({
    connected: vi.fn(async () => connected.map((channel) => ({ channel, displayName: 'Tekango ישראל' }))),
    authUrl: vi.fn(async (channel: string) => `https://www.tiktok.com/v2/auth/authorize/?state=${channel}`),
    connect: vi.fn(async () => ({ channel: 'tt_il', displayName: 'Tekango ישראל' })),
    creatorInfo: vi.fn(async () => creator),
  });
  const ttPost = async (d: ReturnType<typeof deps>) => {
    await handle({ action: 'run', agent: 'social' }, d, paths);
    return posts(d).find((x) => x.payload.channel === 'tt_il')!;
  };
  it('the posts list shows the connected TikTok accounts; a connected one publishes on approve', async () => {
    const d = deps({ tiktok: tiktok() });
    (d.can as ReturnType<typeof vi.fn>).mockResolvedValue(true);
    const r = await handle({ action: 'social_state' }, d, paths);
    expect(r.body).toMatchObject({ autoChannels: ['tt_il'], tiktok: { configured: true, accounts: [{ channel: 'tt_il', displayName: 'Tekango ישראל' }] } });
  });
  it('approve without the TikTok choices, or with a privacy level the account does not offer: refused, nothing published', async () => {
    const d = deps({ tiktok: tiktok() });
    const a = await ttPost(d);
    const digest = socialPostDigest(a.payload);
    expect((await handle({ action: 'decide', id: a.id, decision: 'approve', digest }, d, paths)).body).toMatchObject({ ok: false, code: 'tiktok_options' });
    expect((await handle({ action: 'decide', id: a.id, decision: 'approve', digest, tiktok: { privacy_level: 'PUBLIC_TO_EVERYONE' } }, d, paths)).body).toMatchObject({ ok: false, code: 'tiktok_privacy' });
    expect(d.publishSocial).not.toHaveBeenCalled();
    expect(d.actions.get(a.id)!.status).toBe('proposed');
  });
  it('approve with the choices: the choices are kept on the post and the post is published once', async () => {
    const d = deps({ tiktok: tiktok(), publishSocial: vi.fn(async () => ({ url: 'https://www.tiktok.com/@tekangoisrael', id: 'p_1' })) });
    const a = await ttPost(d);
    const r = await handle({ action: 'decide', id: a.id, decision: 'approve', digest: socialPostDigest(a.payload), tiktok: { privacy_level: 'SELF_ONLY', allow_comment: true } }, d, paths);
    expect(r.body).toMatchObject({ ok: true, status: 'published' });
    expect(d.publishSocial).toHaveBeenCalledTimes(1);
    const [channel, payload] = (d.publishSocial as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(channel).toBe('tt_il');
    expect(payload.tiktok_options).toEqual({ privacy_level: 'SELF_ONLY', allow_comment: true, commercial: false, your_brand: false, branded: false });
    expect(d.actions.get(a.id)!.status).toBe('done');
  });
  it('a TikTok account that is not connected stays manual: approve = ready, no choices needed', async () => {
    const d = deps({ tiktok: tiktok([]) });
    const a = await ttPost(d);
    expect((await handle({ action: 'decide', id: a.id, decision: 'approve', digest: socialPostDigest(a.payload) }, d, paths)).body).toMatchObject({ ok: true, status: 'ready' });
    expect(d.publishSocial).not.toHaveBeenCalled();
  });
  it('connecting: the consent address for a valid account only; the supervisor needs both social permissions', async () => {
    const t = tiktok(); const d = deps({ tiktok: t });
    expect((await handle({ action: 'tiktok_auth_url', channel: 'tt_intl' }, d, paths)).body).toEqual({ ok: true, url: 'https://www.tiktok.com/v2/auth/authorize/?state=tt_intl' });
    expect((await handle({ action: 'tiktok_auth_url', channel: 'fb_il' }, d, paths)).body).toMatchObject({ ok: false, code: 'tiktok_channel' });
    expect((await handle({ action: 'tiktok_connect', code: 'c', state: 's' }, d, paths)).body).toEqual({ ok: true, channel: 'tt_il', displayName: 'Tekango ישראל' });
    expect((await handle({ action: 'tiktok_creator_info', channel: 'tt_il' }, d, paths)).body).toEqual({ ok: true, creator });
    const sup = deps({ tiktok: t, caller: vi.fn(async () => null) as never });
    (sup.can as ReturnType<typeof vi.fn>).mockImplementation(async (p: string) => p === 'social.view');
    expect((await handle({ action: 'tiktok_auth_url', channel: 'tt_il' }, sup, paths)).status).toBe(403);
    (sup.can as ReturnType<typeof vi.fn>).mockResolvedValue(true);
    expect((await handle({ action: 'tiktok_auth_url', channel: 'tt_il' }, sup, paths)).status).toBe(200);
  });
  // tiktokfix1130 (Owner console 2026-11-30, typed incl. L-22: "טופס הטיקטוק גם בפוסטי טיקטוק שכבר אושרו ומחכים לפרסום, כך ש\"פרסום עכשיו\" יפרסם עם הבחירות")
  it('a TikTok post approved before the account was connected: publish now needs the choices, checks them, keeps them, publishes once', async () => {
    const d = deps({ tiktok: tiktok([]), publishSocial: vi.fn(async () => ({ url: 'https://www.tiktok.com/@tekangoisrael', id: 'p_9' })) });
    const a = await ttPost(d);
    expect((await handle({ action: 'decide', id: a.id, decision: 'approve', digest: socialPostDigest(a.payload) }, d, paths)).body).toMatchObject({ status: 'ready' });
    d.tiktok = tiktok(['tt_il']);
    expect((await handle({ action: 'publish_now', id: a.id }, d, paths)).body).toMatchObject({ ok: false, code: 'tiktok_options' });
    expect((await handle({ action: 'publish_now', id: a.id, tiktok: { privacy_level: 'FOLLOWER_OF_CREATOR' } }, d, paths)).body).toMatchObject({ ok: false, code: 'tiktok_privacy' });
    expect(d.publishSocial).not.toHaveBeenCalled();
    const r = await handle({ action: 'publish_now', id: a.id, tiktok: { privacy_level: 'SELF_ONLY' } }, d, paths);
    expect(r.body).toMatchObject({ ok: true, status: 'published' });
    expect(d.publishSocial).toHaveBeenCalledTimes(1);
    expect((d.publishSocial as ReturnType<typeof vi.fn>).mock.calls[0][1].tiktok_options).toEqual({ privacy_level: 'SELF_ONLY', allow_comment: false, commercial: false, your_brand: false, branded: false });
    expect(d.actions.get(a.id)!.status).toBe('done');
  });
  it('no app secrets: the TikTok actions say it is not configured', async () => {
    const d = deps();
    expect((await handle({ action: 'tiktok_auth_url', channel: 'tt_il' }, d, paths)).body).toMatchObject({ ok: false, code: 'tiktok_not_configured' });
  });
});

// sched1130 (Owner console 2026-11-30, typed: "מאשר שינוי ב-L-22: פרסום מתוזמן של פוסטי פייסבוק ואינסטגרם בלי לחיצה - לכל פוסט מועד (בארץ
// ראשון-חמישי 19:00, בחו"ל שני-שישי 16:00 שעון ישראל) ... טיקטוק נשאר עם לחיצה אחת ..."): the week's posts get their times
describe('the scheduled publication (sched1130)', () => {
  const connected = () => ['fb_il', 'fb_intl', 'ig_il', 'ig_intl'];
  it('every connected Facebook / Instagram post gets its time, spread over the week; TikTok gets none', async () => {
    const d = deps({ connectedChannels: connected });
    await handle({ action: 'run', agent: 'social' }, d, paths);
    const at = (ch: string) => posts(d).filter((a) => a.payload.channel === ch).map((a) => a.payload.publish_at).sort();
    expect(at('fb_intl')).toEqual(['2026-11-02T14:00:00.000Z', '2026-11-04T14:00:00.000Z', '2026-11-06T14:00:00.000Z']); // Mon, Wed, Fri 16:00 Israel
    expect(at('ig_intl')).toEqual(['2026-11-03T14:00:00.000Z', '2026-11-05T14:00:00.000Z']);
    expect(at('fb_il')).toEqual(['2026-11-02T17:00:00.000Z', '2026-11-04T17:00:00.000Z']); // Mon, Wed 19:00 Israel
    expect(at('ig_il')).toEqual(['2026-11-03T17:00:00.000Z']);
    expect(posts(d).filter((a) => a.payload.network === 'tiktok').every((a) => a.payload.publish_at === undefined)).toBe(true);
    expect(d.runs.get('social|admin:2026-11-01T07')).toMatchObject({ summary: 'הוכנו 10 פוסטים לשבוע הזה. 8 פוסטים לפייסבוק ולאינסטגרם יתפרסמו לבד במועד שלהם, והשאר מחכים לכם אצל מנהלת הסוכנים.' });
  });
  it('an account that is not connected gets no time', async () => {
    const d = deps({ connectedChannels: () => ['fb_il'] });
    await handle({ action: 'run', agent: 'social' }, d, paths);
    expect(posts(d).filter((a) => a.payload.publish_at).map((a) => a.payload.channel)).toEqual(['fb_il', 'fb_il']);
  });
  it('a rewrite keeps the post\'s time and the Owner\'s "do not publish"', async () => {
    const d = deps({ connectedChannels: connected });
    await handle({ action: 'run', agent: 'social' }, d, paths);
    const a = posts(d).find((x) => x.payload.channel === 'ig_il')!;
    const at = a.payload.publish_at;
    a.payload = { ...a.payload, auto_off: true };
    (d.complete as ReturnType<typeof vi.fn>).mockResolvedValueOnce({ content: JSON.stringify({ posts: [post('ig_il', { text: `${HE} עכשיו גם עם מעקב צפייה.` })] }), promptTokens: 1000, completionTokens: 500 });
    expect((await handle({ action: 'revise', id: a.id, note: 'להזכיר את מעקב הצפייה' }, d, paths)).body).toMatchObject({ ok: true, status: 'revised' });
    expect(d.actions.get(a.id)!.payload).toMatchObject({ publish_at: at, auto_off: true });
    expect(String(d.actions.get(a.id)!.payload.text)).toMatch(/מעקב צפייה/);
  });
});
