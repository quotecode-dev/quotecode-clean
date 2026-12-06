// FIVE PRE-OWNER NOT_TESTED CELLS - LOCAL (rewritten 2026-12-06 for today's screens; the September gate is in e2e-archive/2026-09).
// Owner console 2026-12-06, typed: "מאשר תוכנית כתיבה מחדש של שבעת תסריטי ה-e2e כבדיקה מקומית, כולל הפעלת דוקר וסגירתו בסוף ושער נפרד".
//   node C:\tekango-ops\journey-stack\journey-runner.mjs <checkout> <checkout>\e2e\not-tested-closure.gate.mjs <out-dir>
// Accounts: four new local accounts - Local / ILS (Hebrew), International / USD (a US business), EUR, GBP (English). The same five cells as September:
//   A the editor's amounts (row sums + the totals under the work) share ONE physical money axis (varied values 7 / 191.16 / 98,765.43),
//     no amount touches its row's other cells, the market's format (HE ₪ .00, EN $ cents) - HE + EN, 390 + 1280
//   B the finance expense rows share ONE money axis, no collision with the other cells, no sideways overflow - 4 currencies, 1280 / 390 / 320
//   C the finance KPI figures: the currency symbol, ILS .00 / the others cents, the figure inside its tile, label and figure apart
//   D an OPPOSING stored hint (proflow_cached_country + proflow_lang + ?lang on the sign-in URL) never beats the account's market after
//     sign-in, a reload and a plain visit: direction + language, the route, the currency, the short-date order (1280). The order follows
//     IRON-DATE-001 as amended by the Owner on 11/11 (applied in release ux1111): a business in the United States sees month/day, every
//     other business (Israel and the rest of the world, or no country yet) day/month - so the USD account is a US business here.
//   E the durable-draft matrix (since 11/11 a recovered draft waits as ONE row in the list - "Continue editing / Delete"):
//     new: reload / in-app navigation / leaving the app / an older app version -> restored; save -> no draft left
//     edit: reload (database untouched) / in-app navigation / an older app version -> restored; Delete -> no draft, database untouched
//     HE + EN, 390 + 1280
// The server's data is local (Docker); expenses and one dated quote are seeded through the account's own session / the local database.
import { chromium, T, STAMP, sql, lit, newContext, signUp, signIn, openNewQuote, fillClient, addRow, saveQuote, openDetailsPage, openRowDetails,
  answerAppDialogs, makeResults } from './lib/local.mjs';

const inter = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.y, b.y));
const gap = (a, b) => Math.max(Math.max(b.x - a.r, a.x - b.r, 0), Math.max(b.y - a.b, a.y - b.b, 0));
const visText = (page, text) => page.getByText(text, { exact: true }).locator('visible=true').first();
const settle = async (page) => { await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(500); };
const ACCOUNTS = [
  { key: 'ILS', lang: 'he', market: 'Local', sym: '₪', re: /^₪-?[\d,]+\.00$/, editorRe: /^-?₪[\d,]+\.00$/ },
  { key: 'USD', lang: 'en', market: 'International', sym: '$', re: /^\$-?[\d,]+\.\d{2}$/, editorRe: /^-?\$[\d,]+\.\d{2}$/, country: 'US' },
  { key: 'EUR', lang: 'en', market: 'International', sym: '€', re: /^€-?[\d,]+\.\d{2}$/ },
  { key: 'GBP', lang: 'en', market: 'International', sym: '£', re: /^£-?[\d,]+\.\d{2}$/ },
];

export async function run({ base, out }) {
  const R = makeResults('FIVE NOT_TESTED CELLS (local)');
  const browser = await chromium.launch();
  const shotFail = (page, name) => page.screenshot({ path: `${out}/ntc-fail-${name}.png` }).catch(() => {});
  try {
    // ---------------------------------------------------------------- the accounts and their seeds
    for (const a of ACCOUNTS) {
      const ctx = await newContext(browser, { width: 1280, height: 1000 });
      const page = await ctx.newPage();
      Object.assign(a, await signUp(page, { base, lang: a.lang, tag: `ntc${a.key.toLowerCase()}` }));
      if (a.key === 'EUR' || a.key === 'GBP' || a.country) {
        const patch = a.country ? { country: a.country } : { currency: a.key };
        const r = await page.evaluate(async ({ uid, patch }) => { const { supabase } = await import('/src/shared/supabase.js'); const { error } = await supabase.from('business_settings').update(patch).eq('user_id', uid); return error ? error.message : 'ok'; }, { uid: a.uid, patch });
        if (r !== 'ok') throw new Error(`currency ${a.key}: ${r}`);
        await page.reload(); await page.locator('.dash-app-shell').waitFor({ timeout: 90000 });
      }
      const today = new Date().toISOString().slice(0, 10);
      const r = await page.evaluate(async ({ uid, today }) => {
        const { supabase } = await import('/src/shared/supabase.js');
        const rows = [['IRONSTRESS expense small', 7.5], ['IRONSTRESS expense medium', 1234.56], ['IRONSTRESS expense large', 98765.43]]
          .map(([description, amount]) => ({ user_id: uid, description, amount, category: 'Other', expense_date: today, is_recurring: false }));
        const { error } = await supabase.from('expenses').insert(rows); return error ? error.message : 'ok';
      }, { uid: a.uid, today });
      if (r !== 'ok') throw new Error(`expenses ${a.key}: ${r}`);
      // one saved quote, dated 13/09/2026 (a day above 12 tells the date order apart) - for cell D's list
      const he = a.lang === 'he';
      await openNewQuote(page, he);
      await fillClient(page, { name: `Dated ${STAMP} ${a.key}`, type: 'private' });
      await addRow(page, { name: T(he, 'עבודה', 'Work'), method: 'fixed', price: '191.16' });
      await saveQuote(page, he);
      sql(`update public.quotes set created_at = '2026-09-13 10:00:00+00' where user_id = ${lit(a.uid)};`);
      await ctx.close();
    }
    const acc = Object.fromEntries(ACCOUNTS.map((a) => [a.key, a]));

    // ---------------------------------------------------------------- A: the editor's money axis
    for (const a of [acc.ILS, acc.USD]) {
      const he = a.lang === 'he';
      for (const width of [390, 1280]) {
        const mobile = width < 700;
        const ctx = await newContext(browser, { width, height: 1000, mobile });
        const page = await ctx.newPage();
        const c = R.cell(`A/${a.key}/${width}/editor-money-axis`);
        try {
          await signIn(page, { base, lang: a.lang, ...a });
          await openNewQuote(page, he);
          await fillClient(page, { name: `Totals ${STAMP} ${width}`, type: 'business' });
          for (const [n, p] of [['one', '7'], ['two', '191.16'], ['three', '98765.43']]) await addRow(page, { name: `${T(he, 'פריט', 'Item')} ${n}`, method: 'fixed', price: p });
          await page.locator('[data-testid="sq-totals"]').scrollIntoViewIfNeeded(); await settle(page);
          const m = await page.evaluate(() => {
            const ink = (el) => { const rg = document.createRange(); rg.selectNodeContents(el); const r = rg.getBoundingClientRect(); return { x: r.left, r: r.right, y: r.top, b: r.bottom, text: el.textContent.trim() }; };
            const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
            const rows = [...document.querySelectorAll('[data-testid="qt-editor"] [data-testid="qt-row"], [data-testid="sq-totals"] .qt-ir')].filter(vis).map((row) => {
              const sum = row.querySelector('.qt-ir-s');
              const others = [...row.querySelectorAll('*')].filter((k) => k !== sum && !sum.contains(k) && !k.contains(sum) && k.childElementCount === 0 && vis(k) && k.textContent.trim()).map(ink);
              return { sum: ink(sum), others };
            });
            const bar = document.querySelector('[data-testid="qt-bar"] .qt-tot b');
            return { rows, bar: bar ? ink(bar) : null, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
          });
          const rights = m.rows.map((r) => r.sum.r); const spread = Math.max(...rights) - Math.min(...rights);
          const values = m.rows.map((r) => r.sum.text);
          const coll = m.rows.flatMap((r) => r.others.map((o) => ({ money: r.sum.text, with: o.text.slice(0, 24), inter: inter(r.sum, o), gap: +gap(r.sum, o).toFixed(1) }))).filter((p) => p.inter > 0 || p.gap < 4);
          R.check(c, 'rows + totals end on one physical money axis (<= 0.5 px)', m.rows.length >= 5 && spread <= 0.5, { amounts: m.rows.length, spreadPx: +spread.toFixed(2), rights: rights.map((v) => +v.toFixed(1)), barRight: m.bar ? +m.bar.r.toFixed(1) : null });
          R.check(c, 'no amount touches its row\'s other cells (gap >= 4 px), no sideways overflow', coll.length === 0 && m.overflow <= 1, { collisions: coll.slice(0, 4), overflow: m.overflow });
          R.check(c, he ? 'every amount ₪ with .00 (a minus before the symbol)' : 'every amount $ with cents (a minus before the symbol)', values.every((v) => a.editorRe.test(v)), values);
          await page.screenshot({ path: `${out}/A-${a.key}-${width}.png`, fullPage: false }).catch(() => {});
          R.done(c);
        } catch (e) { R.fail(c.id, e); await shotFail(page, `A-${a.key}-${width}`); }
        await ctx.close();
      }
    }

    // ---------------------------------------------------------------- B + C: finance expense rows + KPI figures
    for (const a of ACCOUNTS) {
      const he = a.lang === 'he';
      for (const width of [1280, 390, 320]) {
        const mobile = width < 700;
        const ctx = await newContext(browser, { width, height: 1400, mobile });
        const page = await ctx.newPage();
        const cb = R.cell(`B/${a.key}/${width}/expense-rows-money-axis`);
        let cc = null;
        try {
          await signIn(page, { base, lang: a.lang, ...a });
          await visText(page, T(he, 'פיננסים', 'Finances')).click();
          await page.locator('.fin-exp-titlebar').first().waitFor({ timeout: 30000 });
          await page.waitForTimeout(1500); await settle(page);
          const m = await page.evaluate(() => {
            const ink = (el) => { const rg = document.createRange(); rg.selectNodeContents(el); const r = rg.getBoundingClientRect(); return { x: r.left, r: r.right, y: r.top, b: r.bottom, text: el.textContent.trim() }; };
            const box = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, r: r.right, y: r.top, b: r.bottom }; };
            const kpis = [...document.querySelectorAll('.pf-kpi-card')].map((card) => { const money = card.querySelector('.pf-kpi-money'); const label = card.firstElementChild; return { card: box(card), money: money ? ink(money) : null, label: label ? ink(label) : null }; });
            const rows = [...document.querySelectorAll('[data-testid="expense-row-amount"]')].map((el) => {
              const tr = el.closest('tr'); const own = el.closest('td');
              const cells = [...tr.children].filter((td) => td !== own).map((td) => { const kids = [...td.querySelectorAll('*')].filter((k) => k.childElementCount === 0 && k.getBoundingClientRect().width > 0); const r = kids.length ? kids.map((k) => k.getBoundingClientRect()) : [td.getBoundingClientRect()]; return { x: Math.min(...r.map((q) => q.left)), r: Math.max(...r.map((q) => q.right)), y: Math.min(...r.map((q) => q.top)), b: Math.max(...r.map((q) => q.bottom)), text: td.innerText.trim().slice(0, 30), w: td.getBoundingClientRect().width }; }).filter((x) => x.w > 0 && x.text);
              return { amount: ink(el), cells, desc: tr.children[0].innerText.trim() };
            });
            const body = document.querySelector('.dash-main-content .pf-screen-body');
            return { kpis, rows, overflow: body ? body.scrollWidth - body.clientWidth : 0, pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
          });
          const fx = m.rows.filter((r) => r.desc.startsWith('IRONSTRESS'));
          const rights = fx.map((r) => r.amount.r); const spread = fx.length ? Math.max(...rights) - Math.min(...rights) : NaN;
          const coll = fx.flatMap((r) => r.cells.map((x) => ({ money: r.amount.text, with: x.text, inter: inter(r.amount, x), gap: +gap(r.amount, x).toFixed(1) }))).filter((p) => p.inter > 0 || p.gap < 4);
          R.check(cb, 'the three expense amounts end on one money axis (<= 0.5 px)', fx.length === 3 && spread <= 0.5, { rows: fx.length, spreadPx: spread, amounts: fx.map((r) => r.amount.text) });
          R.check(cb, 'no amount touches the other cells, no sideways overflow', fx.length === 3 && coll.length === 0 && m.overflow <= 1 && m.pageOverflow <= 1, { collisions: coll.slice(0, 4), bodyOverflow: m.overflow, pageOverflow: m.pageOverflow });
          R.check(cb, 'the amounts in the account\'s format', fx.length === 3 && fx.every((r) => a.re.test(r.amount.text)), fx.map((r) => r.amount.text));
          R.done(cb);
          cc = R.cell(`C/${a.key}/${width}/kpi-figures`);
          const money = m.kpis.filter((k) => k.money);
          R.check(cc, 'currency symbol and precision (ILS .00, the others cents)', money.length === 3 && money.every((k) => a.re.test(k.money.text)), { values: money.map((k) => k.money.text), rule: String(a.re) });
          R.check(cc, 'every figure inside its tile', money.length === 3 && money.every((k) => k.money.x >= k.card.x - 0.5 && k.money.r <= k.card.r + 0.5), money.map((k) => ({ text: k.money.text, ink: [+k.money.x.toFixed(1), +k.money.r.toFixed(1)], card: [+k.card.x.toFixed(1), +k.card.r.toFixed(1)] })));
          R.check(cc, 'label and figure apart (gap >= 2 px)', money.every((k) => !k.label || (inter(k.money, k.label) === 0 && gap(k.money, k.label) >= 2)), money.map((k) => ({ label: k.label?.text, value: k.money.text, gap: k.label ? +gap(k.money, k.label).toFixed(2) : null })));
          R.done(cc);
          if (width !== 320) await page.screenshot({ path: `${out}/BC-${a.key}-${width}.png`, fullPage: true }).catch(() => {});
        } catch (e) { R.fail(cb.id, e); await shotFail(page, `BC-${a.key}-${width}`); }
        await ctx.close();
      }
    }

    // ---------------------------------------------------------------- D: an opposing stored hint never beats the account's market
    for (const a of ACCOUNTS) {
      const exp = a.market === 'Local' ? { dir: 'rtl', lang: 'he', dayFirst: true } : { dir: 'ltr', lang: 'en', dayFirst: a.country !== 'US' };
      const hint = a.market === 'Local' ? { country: 'International', lang: 'en' } : { country: 'Local', lang: 'he' };
      const ctx = await newContext(browser, { width: 1280, height: 1000 });
      const page = await ctx.newPage();
      const c = R.cell(`D/${a.market}-${a.key}/stored-hint-cannot-override-account-market`);
      try {
        await page.goto(`${base}/`, { waitUntil: 'domcontentloaded' });
        await page.evaluate((h) => { localStorage.setItem('proflow_cached_country', h.country); localStorage.setItem('proflow_lang', h.lang); }, hint);
        await signIn(page, { base, lang: hint.lang, ...a }); // the sign-in URL itself carries the OPPOSING ?lang
        const snap = async () => {
          await page.locator('[data-status-key]:visible').first().waitFor({ timeout: 30000 }).catch(() => {});
          await page.waitForTimeout(2500);
          return page.evaluate(() => ({ url: location.href, dir: document.documentElement.dir, lang: document.documentElement.lang, text: document.querySelector('.dash-main-content')?.innerText || '', cached: localStorage.getItem('proflow_cached_country') }));
        };
        const judge = (s, phase) => {
          const qLang = new URL(s.url).searchParams.get('lang');
          const dates = [...s.text.matchAll(/\b(\d{2})\/(\d{2})\/(\d{4})\b/g)].map((x) => [x[0], +x[1], +x[2]]);
          const orderOk = dates.length > 0 && dates.every(([, x, y]) => (exp.dayFirst ? x <= 31 && y <= 12 : x <= 12 && y <= 31)) && dates.some(([, x, y]) => (exp.dayFirst ? x > 12 : y > 12));
          const money = s.text.match(/[₪$€£]\s?[\d,]+\.\d{2}/g) || [];
          R.check(c, `${phase}: direction + language`, s.dir === exp.dir && s.lang === exp.lang, { dir: s.dir, lang: s.lang });
          R.check(c, `${phase}: the route keeps no opposing ?lang`, qLang === null || qLang === exp.lang, s.url.replace(base, ''));
          R.check(c, `${phase}: the account's currency (${a.sym})`, money.length > 0 && money.every((v) => v.startsWith(a.sym)), money.slice(0, 4));
          R.check(c, `${phase}: the short-date order (${exp.dayFirst ? 'day/month' : 'month/day'})`, orderOk, dates.slice(0, 4).map((d) => d[0]));
          if (phase === 'plain visit') R.check(c, `${phase}: the stored hint is rewritten to the account's market`, s.cached === a.market, s.cached);
        };
        judge(await snap(), 'after sign-in');
        await page.reload({ waitUntil: 'domcontentloaded' }); await page.locator('.dash-app-shell').waitFor({ timeout: 60000 });
        judge(await snap(), 'after a reload');
        await page.goto(`${base}/dashboard`, { waitUntil: 'domcontentloaded' }); await page.locator('.dash-app-shell').waitFor({ timeout: 60000 });
        judge(await snap(), 'plain visit');
        await page.screenshot({ path: `${out}/D-${a.key}.png` }).catch(() => {});
        R.done(c);
      } catch (e) { R.fail(c.id, e); await shotFail(page, `D-${a.key}`); }
      await ctx.close();
    }

    // ---------------------------------------------------------------- E: the durable-draft matrix
    for (const a of [acc.ILS, acc.USD]) {
      const he = a.lang === 'he';
      for (const width of [390, 1280]) {
        const mobile = width < 700;
        const ctx = await newContext(browser, { width, height: mobile ? 860 : 1000, mobile });
        const page = await ctx.newPage();
        const client = `Matrix ${STAMP} ${a.key}${width}`;
        const project = `${T(he, 'פרויקט מטריצה', 'Matrix project')} ${STAMP}`;
        const rowName = T(he, 'פריט מטריצה', 'Matrix item');
        const tag = `E/${a.key}/${width}`;
        const draftCount = () => page.evaluate(() => { let n = 0; for (let i = 0; i < localStorage.length; i += 1) if (localStorage.key(i).startsWith('tekango:quote-draft:v1:')) n += 1; return n; });
        const bumpVersion = () => page.evaluate(() => { let n = 0; for (let i = 0; i < localStorage.length; i += 1) { const k = localStorage.key(i); if (!k.startsWith('tekango:quote-draft:v1:')) continue; const e = JSON.parse(localStorage.getItem(k)); e.appBuildSha = '0000000000000000000000000000000000000000'; localStorage.setItem(k, JSON.stringify(e)); n += 1; } return n; });
        const toDashboard = async () => { await page.locator('.dash-app-shell').waitFor({ timeout: 60000 }); };
        const waiting = () => page.locator('[data-testid="pending-draft-row"]').waitFor({ timeout: 15000 }).then(() => true).catch(() => false);
        const readProject = async () => { await openDetailsPage(page, 'project'); const v = await page.inputValue('#sq-project'); await page.locator('[data-testid="sq-details-close"]').click().catch(() => {}); return v; };
        const setProject = async (v) => { await openDetailsPage(page, 'project'); await page.fill('#sq-project', v); await page.locator('[data-testid="sq-details-save"]').click(); await page.waitForTimeout(1500); };
        // the waiting row -> Continue editing -> what came back
        const restored = async () => {
          const row = await waiting();
          if (!row) return { row };
          await page.locator('[data-testid="pending-draft-continue"]').click();
          await page.locator('[data-testid="qt-editor"]').waitFor({ timeout: 30000 });
          const main = await page.locator('.dash-main-content').innerText();
          return { row, notice: await page.locator('[data-testid="draft-recovered-banner"]').isVisible().catch(() => false), client: main.includes(client), item: (await page.locator('[data-testid="qt-editor"]').innerText()).includes(rowName), project: await readProject() };
        };
        // in-app navigation: Clients, then Quotes (leaving the editor asks once - "the draft stays stored on this device" - Yes). On a phone
        // the editor has no bottom bar: its Back arrow leaves first (a new quote's work screen goes back to the client card, then out)
        const inApp = async () => {
          const dialogs = [];
          for (let k = 0; k < 3 && !(await visText(page, T(he, 'לקוחות', 'Clients')).isVisible().catch(() => false)); k += 1) {
            await page.locator('[data-testid="editor-back"]:visible').first().click().catch(() => {});
            await answerAppDialogs(page, dialogs, { ms: 1500 });
          }
          await visText(page, T(he, 'לקוחות', 'Clients')).click();
          await answerAppDialogs(page, dialogs, { ms: 2000 });
          await visText(page, T(he, 'הצעות מחיר', 'Quotes')).click().catch(() => {});
          await page.waitForTimeout(900);
          return dialogs;
        };
        const dbProject = (qid) => sql(`select coalesce(project_name, '') from public.quotes where id = ${lit(qid)};`);
        const cell = (id) => R.cell(`${tag}/${id}`);
        let c = null;
        try {
          await signIn(page, { base, lang: a.lang, ...a });
          // new quote
          c = cell('new/reload-restores');
          await openNewQuote(page, he);
          await fillClient(page, { name: client, type: 'private' });
          await addRow(page, { name: rowName, method: 'fixed', price: '321.5' });
          await setProject(project);
          await page.reload({ waitUntil: 'domcontentloaded' }); await toDashboard();
          let s = await restored();
          R.check(c, 'the waiting row, then client + row + project back with the notice', s.row && s.notice && s.client && s.item && s.project === project, s); R.done(c);
          c = cell('new/in-app-navigation-then-reload-restores');
          const d1 = await inApp();
          await page.reload({ waitUntil: 'domcontentloaded' }); await toDashboard();
          s = await restored();
          R.check(c, 'restored after Clients -> Quotes and a reload', s.row && s.client && s.project === project, { ...s, dialogs: d1 }); R.done(c);
          c = cell('new/leaving-the-app-restores');
          await page.goto(`${base}/`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(1500);
          await page.goto(`${base}/dashboard`, { waitUntil: 'domcontentloaded' }); await toDashboard();
          s = await restored();
          R.check(c, 'restored after the landing page and back', s.row && s.client && s.project === project, s); R.done(c);
          c = cell('new/older-app-version-restores');
          const bumped = await bumpVersion();
          await page.reload({ waitUntil: 'domcontentloaded' }); await toDashboard();
          s = await restored();
          R.check(c, 'a draft written by an older build still restores', bumped > 0 && s.row && s.client && s.project === project, { bumped, ...s }); R.done(c);
          c = cell('new/save-clears-the-draft');
          await saveQuote(page, he);
          await page.reload({ waitUntil: 'domcontentloaded' }); await toDashboard();
          await page.locator('[data-status-key]:visible').first().waitFor({ timeout: 30000 }); await page.waitForTimeout(2500);
          const qid = sql(`select q.id from public.quotes q join public.clients c on c.id = q.client_id where q.user_id = ${lit(a.uid)} and c.company_name = ${lit(client)} order by q.created_at desc limit 1;`);
          R.check(c, 'no waiting row and no stored draft after the save', (await page.locator('[data-testid="pending-draft-row"]').count()) === 0 && (await draftCount()) === 0, { drafts: await draftCount() });
          R.check(c, 'DB: saved with the project name', !!qid && dbProject(qid) === project, qid); R.done(c);
          // edit of the saved quote
          c = cell('edit/reload-restores-database-untouched');
          if (mobile) await page.locator('.quote-card:visible').filter({ hasText: client }).first().locator('button').first().click();
          else await openRowDetails(page, he, client);
          await page.getByRole('button', { name: T(he, /^עריכה$/, /^Edit$/) }).locator('visible=true').first().click();
          await page.locator('[data-testid="qt-editor"]').waitFor({ timeout: 30000 });
          await setProject(`${project} EDIT`);
          await page.reload({ waitUntil: 'domcontentloaded' }); await toDashboard();
          const db1 = dbProject(qid);
          s = await restored();
          R.check(c, 'the unsaved edit is back, the database still holds the saved name', s.row && s.project === `${project} EDIT` && db1 === project, { ...s, db: db1 }); R.done(c);
          c = cell('edit/in-app-navigation-then-reload-restores');
          const d2 = await inApp();
          await page.reload({ waitUntil: 'domcontentloaded' }); await toDashboard();
          s = await restored();
          R.check(c, 'restored after Clients -> Quotes and a reload', s.row && s.project === `${project} EDIT`, { ...s, dialogs: d2 }); R.done(c);
          c = cell('edit/older-app-version-restores');
          const b2 = await bumpVersion();
          await page.reload({ waitUntil: 'domcontentloaded' }); await toDashboard();
          s = await restored();
          R.check(c, 'an edit draft written by an older build still restores', b2 > 0 && s.row && s.project === `${project} EDIT`, { bumped: b2, ...s }); R.done(c);
          c = cell('edit/delete-clears-the-draft-database-untouched');
          await page.reload({ waitUntil: 'domcontentloaded' }); await toDashboard();
          R.check(c, 'the waiting row is shown', await waiting());
          const d3 = [];
          await page.locator('[data-testid="pending-draft-delete"]').click();
          await answerAppDialogs(page, d3, { ms: 2500 });
          await page.reload({ waitUntil: 'domcontentloaded' }); await toDashboard();
          await page.locator('[data-status-key]:visible').first().waitFor({ timeout: 30000 }); await page.waitForTimeout(2500);
          const db2 = dbProject(qid);
          R.check(c, 'after Delete: no waiting row, no stored draft, the database untouched', (await page.locator('[data-testid="pending-draft-row"]').count()) === 0 && (await draftCount()) === 0 && db2 === project, { drafts: await draftCount(), db: db2, dialogs: d3 });
          R.done(c);
        } catch (e) { if (c) R.fail(c.id, e); else R.check(cell('flow'), 'flow completed', false, String(e.message).split('\n')[0]); await shotFail(page, `E-${a.key}-${width}`); }
        await ctx.close();
      }
    }
  } finally { await browser.close(); }
  return R.finish(out);
}
