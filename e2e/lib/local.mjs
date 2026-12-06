// LOCAL e2e helpers (Owner console 2026-12-06, typed: "מאשר תוכנית כתיבה מחדש של שבעת תסריטי ה-e2e כבדיקה מקומית, כולל הפעלת דוקר
// וסגירתו בסוף ושער נפרד"). The seven old gates ran against the hosted TEST backend with the fixed synthetic personas and clicked the
// add-item wizard of September; they now run on this machine only, against the local Supabase stack in Docker (project tekango-journey,
// C:\tekango-ops\journey-stack), with accounts each gate creates for itself - no remote data, no stored password.
//
// Run a gate:   node C:\tekango-ops\journey-stack\journey-runner.mjs <checkout> <checkout>\e2e\<gate>.mjs <out-dir>
// The runner starts Vite on 127.0.0.1:5199 (VITE_SUPABASE_URL = its proxy on :55400 -> the local stack + the local function containers)
// and calls the gate's  export async function run({ base, api, anon, out })  -> true when every cell passed.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { chromium } from 'playwright';

export { chromium };
export const T = (he, a, b) => (he ? a : b);
export const STAMP = Date.now().toString(36);
// a person's phone browser: the server ignores a first view / view count from an automated (headless) user agent (30/10)
export const CUSTOMER_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

// the local database (the journey stack's Postgres container), read / seed only - never a remote database
export function sql(q) {
  const r = spawnSync('docker', ['exec', '-i', 'supabase_db_tekango-journey', 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-F', '|', '-v', 'ON_ERROR_STOP=1'], { input: q, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`sql failed: ${r.stderr}`);
  return r.stdout.trim();
}
export const lit = (s) => `'${String(s).replace(/'/g, "''")}'`;

// a browser context that can reach only this machine (the dev page loads Google Analytics), consent and install prompts answered
export async function newContext(browser, { width = 1440, height = 900, mobile = false, userAgent } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, ...(mobile ? { isMobile: true, hasTouch: true } : {}), ...(userAgent ? { userAgent } : {}) });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1[:/])/, (route) => route.abort());
  await ctx.addInitScript(() => { try { localStorage.setItem('tekango.analyticsConsent.v1', 'denied'); localStorage.setItem('tekango.pwaInstallDismissed', '1'); } catch { /* none */ } });
  return ctx;
}

// a new account through the real sign-up screen; the language decides the market (he = Local / ILS, en = International / USD).
// The first quote needs a business name, phone and tax id (business settings) - filled through the account's own session.
export async function signUp(page, { base, lang, tag }) {
  const he = lang === 'he';
  const email = `e2e.${tag}.${lang}.${STAMP}@tekango.com`;
  const password = `E2e-${STAMP}-Aa1!`;
  await page.goto(`${base}/dashboard?signup=true&lang=${lang}`, { waitUntil: 'domcontentloaded' });
  await page.locator('input[name="user_email_field"]').waitFor({ timeout: 60000 });
  await page.fill('input[name="user_email_field"]', email);
  await page.fill('input[name="user_password_field"]', password);
  await page.check('[data-testid="signup-terms-consent"]');
  await page.click('button[type="submit"]');
  await page.locator('.dash-app-shell').waitFor({ timeout: 90000 });
  const uid = sql(`select id from auth.users where email = ${lit(email)};`);
  const r = await page.evaluate(async ({ uid, he }) => {
    const { supabase } = await import('/src/shared/supabase.js');
    const { error } = await supabase.from('business_settings').update({ phone: '050-1234567', tax_id: '515151515', business_name: he ? 'עסק לדוגמה' : 'Sample Co' }).eq('user_id', uid);
    return error ? error.message : 'ok';
  }, { uid, he });
  if (r !== 'ok') throw new Error(`business settings: ${r}`);
  await page.reload();
  await page.locator('.dash-app-shell').waitFor({ timeout: 90000 });
  return { uid, email, password };
}

// sign in an existing account through the real sign-in screen
export async function signIn(page, { base, lang, email, password }) {
  await page.goto(`${base}/dashboard?lang=${lang}`, { waitUntil: 'domcontentloaded' });
  await page.locator('input[name="user_email_field"]').waitFor({ timeout: 60000 });
  await page.fill('input[name="user_email_field"]', email);
  await page.fill('input[name="user_password_field"]', password);
  await page.click('button[type="submit"]');
  await page.locator('.dash-app-shell').waitFor({ timeout: 90000 });
}

export async function clearTips(page) {
  for (let k = 0; k < 2; k += 1) {
    if (await page.locator('[data-testid="daily-tip"] .tk-tip-x').count()) { await page.waitForTimeout(800); await page.locator('[data-testid="daily-tip"] .tk-tip-x').first().click({ timeout: 8000 }).catch(() => {}); await page.waitForTimeout(400); }
  }
}

// ---- today's quote editor (since 08/11 the rows editor; the add-item wizard opens only for a restored old draft) ----
// from the dashboard: the new-quote action (desktop: the primary button; phone: the bottom bar "New") and "Fill it in yourselves"
export async function openNewQuote(page, he) {
  await clearTips(page);
  const width = page.viewportSize()?.width || 1440;
  if (width < 768.02) await page.getByRole('button', { name: T(he, 'חדש', 'New'), exact: true }).last().click();
  else await page.locator('.quote-primary-action:visible').first().click();
  await page.locator('[data-choice="standard"]:visible').first().click();
  await page.locator('#sq-client-name').waitFor({ timeout: 30000 });
}
// the client card -> the rows editor (the client is saved on Continue)
export async function fillClient(page, { name, type = 'private', taxId = null }) {
  await page.fill('#sq-client-name', name);
  await page.click(`[data-testid="sq-client-type-${type}"]`);
  if (taxId || type === 'business') await page.fill('[data-testid="sq-client-tax-id"]', taxId || '515151515');
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.click('[data-testid="sq-client-continue"]');
  await page.locator('[data-testid="qt-editor"]').waitFor({ timeout: 30000 });
}
// one row through the open row form: method = units | hour | day | kg | fixed | area | linear ...
export async function addRow(page, { name, method = 'units', qty = null, price = null, width = null, height = null }) {
  const form = page.locator('[data-testid="qt-form"]:visible').first(); // the editor keeps hidden row forms in the page
  await form.locator('input[id$="-name"]').fill(name);
  await form.locator('input[id$="-name"]').press('Tab'); // closes the catalog suggestions that open under the name
  await form.locator('select').first().selectOption(method);
  if (width != null) await form.locator('input[id$="-w"], input[id$="-width"]').first().fill(String(width));
  if (height != null) await form.locator('input[id$="-h"], input[id$="-height"]').first().fill(String(height));
  if (qty != null && method !== 'fixed') await form.locator('input[id$="-qty"]').fill(String(qty));
  if (price != null) await form.locator('input[id$="-price"]').fill(String(price));
  // 'Add' is qt-add in the narrow layout and qt-add2 beside the row at wide widths - exactly one of them is shown
  await page.locator('[data-testid="qt-add"]:visible, [data-testid="qt-add2"]:visible').first().click();
  await page.waitForTimeout(300);
}
// "Save the quote" -> the saved screen; a "save as a template?" question, when shown, is answered No
export async function saveQuote(page, he) {
  await page.locator('[data-testid="sq-save"]').first().click();
  await page.locator('[data-testid="quote-saved-screen"]').waitFor({ timeout: 30000 });
  const ask = page.getByText(T(he, 'האם לשמור הצעה זאת כתבנית?', 'Save this quote as a template?'), { exact: true });
  if (await ask.waitFor({ timeout: 3000 }).then(() => true).catch(() => false)) {
    await page.getByRole('button', { name: T(he, 'לא', 'No'), exact: true }).click();
    await page.waitForTimeout(400);
  }
}
// the saved screen -> the quote list
export async function toQuoteList(page) {
  await page.locator('[data-testid="quote-saved-list"]').click();
  await page.locator('[data-status-key]:visible').first().waitFor({ timeout: 30000 }); // the desktop table and the phone cards
}
// the list row of a client: its shown status key (utils/quoteStatusDisplay.js), its shown label and its whole text
export async function listRow(page, name) {
  const row = page.locator('.quote-modern-row:visible, .quote-card:visible').filter({ hasText: name }).filter({ has: page.locator('[data-status-key]') }).first(); // the desktop table row | the phone card
  await row.waitFor({ timeout: 20000 });
  const st = row.locator('[data-status-key]').first();
  return { row, key: await st.getAttribute('data-status-key'), label: (await st.innerText()).replace(/\s+/g, ' ').replace(/\s*[•·]\s*/g, ' · ').trim(), text: (await row.innerText()).replace(/\s+/g, ' ').replace(/\s*[•·]\s*/g, ' · ') };
}
// "More quote details" -> one details window (project | notes | terms | discount | files | design | status). The edit loads the saved
// quote after the editor shows - open the panel once it settled, again if a reload closed it.
export async function openDetailsPage(page, key) {
  await page.waitForTimeout(1200);
  for (let k = 0; k < 3 && !(await page.locator(`[data-testid="sq-extra-${key}"]:visible`).count()); k += 1) {
    const tg = page.locator('[data-testid="sq-more-details-toggle"]:visible').first();
    if ((await tg.getAttribute('aria-expanded')) !== 'true') await tg.click();
    await page.locator(`[data-testid="sq-extra-${key}"]:visible`).first().waitFor({ timeout: 5000 }).catch(() => {});
  }
  await page.locator(`[data-testid="sq-extra-${key}"]:visible`).first().click();
  await page.locator('[data-testid="sq-details-page"]').waitFor({ timeout: 15000 });
}
// the quote list: open the row's details ("Show more details")
export async function openRowDetails(page, he, rowText = null) {
  const scope = rowText ? page.locator('.quote-modern-row:visible, .quote-card:visible').filter({ hasText: rowText }).first() : page;
  await scope.getByRole('button', { name: he ? /הצגת פרטים נוספים/ : /Show more details/ }).first().click();
}
// since 26/10 the app asks / informs in its own window (AppDialog): collect every such window that opens within `ms` (its text goes to
// `sink`) and answer it the way a person continues - "Yes" / "OK", or a choice window's first answer
export async function answerAppDialogs(page, sink, { ms = 6000 } = {}) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const text = page.locator('[data-testid="app-dialog-text"]:visible').first();
    if (await text.count()) {
      sink.push((await text.innerText()).trim());
      await page.locator('[data-testid="app-dialog-yes"]:visible, [data-testid^="app-dialog-choice-"]:visible, [data-testid="app-dialog-close"]:visible').first().click();
      await page.waitForTimeout(500);
      continue;
    }
    await page.waitForTimeout(250);
  }
}

// ---- results: every cell starts open; only its own end closes it, so an interrupted cell can never read as PASS ----
export function makeResults(gate) {
  const cells = [];
  let current = null;
  const cell = (id) => { const c = { id, checks: [], completed: false, notTested: [] }; cells.push(c); current = c; return c; };
  const check = (c, name, ok, detail) => { c.checks.push({ name, ok: !!ok, detail: detail === undefined ? undefined : String(typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 400) }); console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${c.id} :: ${name}${ok || detail === undefined ? '' : ` ${String(typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 300)}`}`); };
  const done = (c) => { c.completed = true; };
  const notTested = (c, what) => { c.notTested.push(what); console.log(`  NOT TESTED ${c.id} :: ${what}`); };
  const fail = (id, e) => { if (current && !current.completed) check(current, 'cell completed (not interrupted)', false, String(e?.message || e).split('\n')[0]); };
  const finish = (out, extra = {}) => {
    for (const c of cells) c.status = c.checks.length && c.checks.every((x) => x.ok) && c.completed ? 'PASS' : 'FAIL';
    const failed = cells.filter((c) => c.status !== 'PASS');
    const summary = { gate, at: new Date().toISOString(), cells: cells.length, failed: failed.length, verdict: failed.length ? 'FAIL' : 'PASS', notTested: cells.flatMap((c) => c.notTested.map((n) => `${c.id}: ${n}`)), ...extra, results: cells };
    if (out) { fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(`${out}/${gate.replace(/\W+/g, '-').toLowerCase()}.json`, JSON.stringify(summary, null, 1)); }
    console.log(`${gate}: ${summary.verdict} (${cells.length - failed.length}/${cells.length} cells PASS${summary.notTested.length ? `, ${summary.notTested.length} NOT TESTED locally` : ''})`);
    return failed.length === 0;
  };
  return { cell, check, done, notTested, fail, finish, cells };
}

// element geometry in CSS pixels
export async function rect(locator) {
  const b = await locator.boundingBox();
  return b ? { l: +b.x.toFixed(1), r: +(b.x + b.width).toFixed(1), t: +b.y.toFixed(1), b: +(b.y + b.height).toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) } : null;
}

// ---- sharing: window.open is stubbed in the business browser (nothing leaves the machine); the WhatsApp link carries the customer link ----
export async function stubWindowOpen(ctx) {
  await ctx.addInitScript(() => {
    window.__opened = [];
    window.open = (u) => {
      if (u) window.__opened.push(String(u));
      const loc = {}; Object.defineProperty(loc, 'href', { set(v) { window.__opened.push(String(v)); }, get() { return ''; } });
      return { close() {}, closed: false, location: loc, opener: null };
    };
  });
}
// the list row's Send menu -> WhatsApp; returns the customer link (rewritten to the local base) or null
export async function shareWhatsApp(page, he, base, rowText = null) {
  await openRowDetails(page, he, rowText);
  await page.locator('[data-testid="quote-send-open"]:visible').first().click();
  await page.locator('[data-testid="quote-whatsapp"]:visible').first().click();
  await page.waitForTimeout(3000);
  const opened = await page.evaluate(() => window.__opened || []);
  const wa = opened.find((u) => /wa\.me|whatsapp/.test(u)) || '';
  const m = decodeURIComponent(wa).match(/https?:\/\/[^\s]+\/public-quote\/[^\s]+/);
  return m ? m[0].replace(/^https?:\/\/[^/]+/, base) : null;
}
