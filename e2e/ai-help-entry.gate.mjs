// AI HELP ENTRY UX GATE - LOCAL (rewritten 2026-12-06 for today's screens; the September gate is in e2e/archive-2026-09).
// Owner console 2026-12-06, typed: "מאשר תוכנית כתיבה מחדש של שבעת תסריטי ה-e2e כבדיקה מקומית, כולל הפעלת דוקר וסגירתו בסוף ושער נפרד".
//   node C:\tekango-ops\journey-stack\journey-runner.mjs <checkout> <checkout>\e2e\ai-help-entry.gate.mjs <out-dir>
// §51.15 "AI HELP ENTRY MUST BE SELF-EXPLANATORY": every in-workflow way into the ONE assistant shows the assistant icon and a visible
// label, sits inside the viewport, covers no title / Close / button of its window, works from the keyboard, and closing the assistant
// returns to the same window. Per HE / EN (a new local account each) x 320 / 360 / 390 / 412 / 1280 / 1440:
//   plans      the plans window - the help sits in the window's header row (AiModalHeader): the long label when the header is wider than
//              480 px, the short one at 480 or less (Owner 14/11); on a phone the title may wrap (Owner 02/11), never cut
//   alert      the blocked-action window: "Email" for a client with no email address -> "the client has no valid email" (nothing is sent)
//              (alert + fileError: the long label above 400 px, the short one at 400 or less, never cut - Owner 2026-12-06, findings 1-2)
//   fileError  a lifetime account attaches a 3.5 MB file -> "File Upload Error" (refused in the browser, never uploaded)
//   editor     the add-item wizard of September is replaced by the rows editor (since 08/11): its way into the assistant is the header
//              "AI Chat" button; a typed, not yet added row is still in the entry form after the assistant is closed
// Not in the browser (as in September): the SMART PACK upgrade window (a new account is in its trial and may attach files) and the draft
// conflict window - the same AiHelpButton, its label enforced by the component tests.
import { chromium, T, STAMP, sql, lit, newContext, signUp, signIn, openNewQuote, fillClient, addRow, saveQuote, openDetailsPage, makeResults } from './lib/local.mjs';

const WIDTHS = [320, 360, 390, 412, 1280, 1440];
const LONG = { he: 'צריכים עזרה? שאלו את העוזר החכם', en: 'Need help? Ask the smart assistant' };
const SHORT = { he: 'שאלו את ה-AI', en: 'Ask AI' };
const HEADER_LABEL = { he: 'צ׳אט AI', en: 'AI Chat' };
const HEADER_SURFACES = new Set(['plans']);
const nav = (page, action) => page.evaluate((a) => window.dispatchEvent(new CustomEvent('proflow-ai-navigate', { detail: { action: a, meta: null } })), action);
const settle = (page, ms = 700) => page.waitForTimeout(ms);
const lifetime = (uid, on) => sql(`set session_replication_role = replica; update public.business_settings set is_lifetime = ${on ? 'true' : 'false'} where user_id = ${lit(uid)};`);

async function reset(page, base, lang) {
  const close = page.locator('.ai-chat-popup').getByRole('button', { name: /^(Close|סגירה|סגור)$/ });
  if (await close.isVisible().catch(() => false)) await close.click();
  for (let i = 0; i < 3; i += 1) await page.keyboard.press('Escape').catch(() => {});
  await page.goto(`${base}/dashboard?lang=${lang}`, { waitUntil: 'domcontentloaded' });
  await page.locator('.dash-app-shell').waitFor({ timeout: 60000 });
  await settle(page, 1200);
}
const openRowMenu = async (page, he, client) => {
  const width = page.viewportSize().width;
  const row = page.locator('.quote-modern-row:visible, .quote-card:visible').filter({ hasText: client }).first();
  await row.waitFor({ timeout: 30000 });
  if (width < 769) await row.locator('button').first().click();
  else await row.getByRole('button', { name: he ? /הצגת פרטים נוספים/ : /Show more details/ }).first().click();
  await page.locator('[data-testid="quote-send-open"]:visible').first().click();
};

const SURFACES = {
  plans: { testId: 'ai-help-plans', reach: async (page) => { await nav(page, 'open_plan_information'); } },
  alert: { testId: 'ai-help-alert', reach: async (page, { he, acct }) => {
    await openRowMenu(page, he, acct.client);
    await page.locator('[data-testid="quote-email"]:visible').first().click();
  } },
  fileError: { testId: 'ai-help-file-error', lifetime: true, reach: async (page, { he }) => {
    await openNewQuote(page, he);
    await fillClient(page, { name: `File ${STAMP}`, type: 'private' });
    await openDetailsPage(page, 'files');
    const [ch] = await Promise.all([page.waitForEvent('filechooser', { timeout: 15000 }), page.getByRole('button', { name: T(he, /צירוף קובץ ללקוח/, /Attach file for client/) }).click()]);
    await ch.setFiles({ name: 'synthetic-oversize.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(3.5 * 1024 * 1024, 0x20) });
  } },
  editor: { header: true, reach: async (page, { he }) => {
    await openNewQuote(page, he);
    await fillClient(page, { name: `Editor ${STAMP}`, type: 'private' });
    await page.locator('[data-testid="qt-form"]:visible input[id$="-name"]').first().fill(T(he, 'שורה שהוקלדה', 'Typed row'));
    await page.keyboard.press('Tab');
  } },
};

async function measure(entry) {
  return entry.evaluate((el) => {
    const r = el.getBoundingClientRect(); const svg = el.querySelector('svg'); const sr = svg && svg.getBoundingClientRect();
    let m = el.parentElement; while (m && getComputedStyle(m).position !== 'fixed') m = m.parentElement;
    const scope = m || el.closest('header, .dash-topbar, .dash-header') || document.body;
    const others = [...scope.querySelectorAll('h1,h2,h3,button,[role="button"],input,select,textarea,a')].filter((o) => o !== el && !el.contains(o) && !o.contains(el) && o.offsetParent !== null);
    const hit = others.map((o) => ({ o, b: o.getBoundingClientRect() })).filter(({ b }) => b.width > 0 && b.height > 0 && b.left < r.right - 0.5 && r.left < b.right - 0.5 && b.top < r.bottom - 0.5 && r.top < b.bottom - 0.5)
      .map(({ o }) => `${o.tagName}:${(o.getAttribute('aria-label') || o.textContent || '').trim().slice(0, 30)}`);
    const head = el.closest('.pf-modal-head'); let hg = null;
    if (head) {
      const hb = head.getBoundingClientRect(); const t = head.querySelector('.pf-modal-head-title-text'); const cl = head.querySelector('.pf-modal-head-close-btn');
      const tb = t && t.getBoundingClientRect(); const cb = cl && cl.getBoundingClientRect();
      const lh = t ? parseFloat(getComputedStyle(t).lineHeight) || parseFloat(getComputedStyle(t).fontSize) * 1.3 : 0;
      hg = { width: hb.width, height: hb.height, headCenter: hb.x + hb.width / 2, aiCenter: r.x + r.width / 2,
        title: tb ? { top: tb.top, bottom: tb.bottom, clipped: t.scrollWidth > t.clientWidth + 1, lines: Math.round(tb.height / lh), fontPx: parseFloat(getComputedStyle(t).fontSize) } : null,
        close: cb ? { top: cb.top, bottom: cb.bottom } : null, aiFontPx: parseFloat(getComputedStyle(el).fontSize) };
    }
    // a label cut by the CSS ellipsis still reads whole in innerText - measured apart and recorded as an observation (not a check)
    const cut = [el, ...el.querySelectorAll('span')].some((x) => x.offsetParent !== null && x.scrollWidth > x.clientWidth + 1);
    return { cut, hg, text: el.innerText.replace(/\s+/g, ' ').trim(), rect: { x: r.x, y: r.y, w: r.width, h: r.height }, icon: !!sr && sr.width > 0 && sr.height > 0, aria: el.getAttribute('aria-label') || '',
      dir: el.getAttribute('dir') || getComputedStyle(el).direction, overlaps: hit, vw: window.innerWidth, vh: window.innerHeight, scrollW: document.documentElement.scrollWidth, inModal: !!m };
  });
}

async function cell(R, page, { surface, lang, width, acct, base }) {
  const he = lang === 'he';
  const s = SURFACES[surface];
  const c = R.cell(`${lang.toUpperCase()}/${width}/${surface}`);
  try {
    if (s.lifetime) { lifetime(acct.uid, true); await page.reload(); await page.locator('.dash-app-shell').waitFor({ timeout: 60000 }); await settle(page, 1200); }
    await s.reach(page, { he, acct, base });
    const entry = s.header ? page.locator('.dash-header-ai-btn:visible').first() : page.getByTestId(s.testId);
    await entry.waitFor({ state: 'visible', timeout: 15000 });
    await settle(page, 700); // the windows' entrance animation ends before the geometry is read
    const g = await measure(entry);
    if (g.cut) R.observations.push({ cell: c.id, label: g.text, note: 'the label is shown cut with an ellipsis (CSS text-overflow); the full text is in innerText and the title' });
    if (s.header) {
      R.check(c, `the header button reads "${HEADER_LABEL[lang]}"`, g.text === HEADER_LABEL[lang], g.text);
    } else if (HEADER_SURFACES.has(surface)) {
      const hg = g.hg; const desktop = width > 600;
      R.check(c, 'in the window\'s header row (.pf-modal-head)', !!hg);
      if (hg) {
        const vOverlap = (a, b) => Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
        const ai = { top: g.rect.y, bottom: g.rect.y + g.rect.h };
        if (hg.title) R.check(c, 'the same row as the title', vOverlap(ai, hg.title));
        if (hg.close) R.check(c, 'the same row as Close', vOverlap(ai, hg.close));
        if (hg.title) R.check(c, 'the title is whole (not cut)', !hg.title.clipped);
        if (desktop && hg.title) R.check(c, 'desktop: the title on one line', hg.title.lines <= 1, hg.title.lines);
        R.check(c, `the label by the header's width (${hg.width > 480 ? 'long' : 'short'}, header ${Math.round(hg.width)} px)`, g.text === (hg.width > 480 && desktop ? LONG[lang] : SHORT[lang]), g.text);
        if (desktop) R.check(c, 'desktop: the help is centred in the header (<= 2 px)', Math.abs(hg.aiCenter - hg.headCenter) <= 2, +(hg.aiCenter - hg.headCenter).toFixed(2));
        else { R.check(c, 'phone: the smaller title font (<= 14.1 px)', !hg.title || hg.title.fontPx <= 14.1, hg.title?.fontPx); R.check(c, 'phone: the smaller help font (< 13.6 px)', hg.aiFontPx < 13.6, hg.aiFontPx); }
      }
    } else {
      // Owner console 2026-12-06 (findings 1-2 plan + "א"): the in-window long label shows the short one at 400px or less (it was cut)
      const want = width <= 400 ? SHORT[lang] : LONG[lang];
      R.check(c, `the label "${want}" (${width <= 400 ? 'short at 400 px or less' : 'long'})`, g.text === want, g.text);
      R.check(c, 'the label is whole (no ellipsis)', !g.cut, g.text);
    }
    R.check(c, 'the assistant icon is drawn', g.icon);
    R.check(c, 'an accessible name', /AI|העוזר החכם/.test(g.aria), g.aria);
    R.check(c, 'the direction of the language', g.dir === (he ? 'rtl' : 'ltr'), g.dir);
    if (!s.header) R.check(c, 'inside its window', g.inModal);
    R.check(c, 'whole inside the viewport', g.rect.x >= -0.5 && g.rect.y >= -0.5 && g.rect.x + g.rect.w <= g.vw + 0.5 && g.rect.y + g.rect.h <= g.vh + 0.5, g.rect);
    R.check(c, 'covers no title / Close / button / field', g.overlaps.length === 0, g.overlaps.join(' | '));
    R.check(c, 'no sideways page overflow', g.scrollW <= g.vw + 1, `${g.scrollW} > ${g.vw}`);
    R.check(c, s.header || HEADER_SURFACES.has(surface) ? 'touch target >= 30 px (header)' : 'touch target >= 44 px', g.rect.h >= (s.header || HEADER_SURFACES.has(surface) ? 29.5 : 43.5), g.rect.h);
    await page.screenshot({ path: `${R.out}/entry-${surface}-${lang}-${width}.png` }).catch(() => {});
    await entry.focus();
    R.check(c, 'keyboard focusable', await entry.evaluate((el) => document.activeElement === el));
    await page.keyboard.press('Enter');
    const popup = page.locator('.ai-chat-popup'); await popup.waitFor({ state: 'visible', timeout: 10000 });
    R.check(c, 'Enter opens the ONE assistant', (await page.locator('.ai-chat-popup').count()) === 1);
    await popup.getByRole('button', { name: /^(Close|סגירה|סגור)$/ }).first().click();
    await popup.waitFor({ state: 'hidden', timeout: 10000 });
    if (s.header) {
      R.check(c, 'the editor is still open', await page.locator('[data-testid="qt-editor"]').isVisible());
      const typed = await page.locator('[data-testid="qt-form"]:visible input[id$="-name"]').first().inputValue().catch(() => '');
      R.check(c, 'the typed row is kept', typed === T(he, 'שורה שהוקלדה', 'Typed row'), typed);
    } else {
      R.check(c, 'its window is still open after the assistant closes', await entry.isVisible());
    }
    R.done(c);
  } catch (e) { R.fail(c.id, e); await page.screenshot({ path: `${R.out}/entry-fail-${surface}-${lang}-${width}.png` }).catch(() => {}); }
  if (s.lifetime) lifetime(acct.uid, false);
}

export async function run({ base, out }) {
  const R = makeResults('AI HELP ENTRY UX GATE (local)'); R.out = out; R.observations = [];
  const browser = await chromium.launch();
  try {
    for (const lang of ['he', 'en']) {
      const he = lang === 'he';
      let acct = null;
      for (const width of WIDTHS) {
        const mobile = width < 800;
        const ctx = await newContext(browser, { width, height: mobile ? 844 : 900, mobile });
        await ctx.route('**/functions/v1/send-quote-email', (r) => r.abort('failed')); // nothing is ever sent
        const page = await ctx.newPage();
        try {
          if (!acct) {
            acct = await signUp(page, { base, lang, tag: 'aientry' });
            // one saved quote whose client has no email address (the blocked "Email")
            acct.client = `No email ${STAMP} ${lang}`;
            await openNewQuote(page, he);
            await fillClient(page, { name: acct.client, type: 'private' });
            await addRow(page, { name: T(he, 'עבודה', 'Work'), method: 'fixed', price: '100' });
            await saveQuote(page, he);
            await reset(page, base, lang);
          } else await signIn(page, { base, lang, ...acct });
          for (const surface of Object.keys(SURFACES)) { await cell(R, page, { surface, lang, width, acct, base }); await reset(page, base, lang); }
        } catch (e) { const c = R.cell(`${lang.toUpperCase()}/${width}/flow`); R.check(c, 'flow completed', false, String(e.message).split('\n')[0]); }
        await ctx.close();
      }
    }
  } finally { await browser.close(); }
  if (R.observations.length) console.log(`OBSERVATIONS (not checks): ${JSON.stringify(R.observations)}`);
  return R.finish(out, { observations: R.observations });
}
