// AI HELP V4 - FULL-INTERFACE BROWSER COVERAGE - LOCAL (rewritten 2026-12-06 for today's screens; the September gate is in
// e2e/archive-2026-09). Owner console 2026-12-06, typed: "מאשר תוכנית כתיבה מחדש של שבעת תסריטי ה-e2e כבדיקה מקומית, כולל הפעלת דוקר
// וסגירתו בסוף ושער נפרד".
//   node C:\tekango-ops\journey-stack\journey-runner.mjs <checkout> <checkout>\e2e\ai-help-coverage.gate.mjs <out-dir>
// For every signed-in screen x HE / EN (new local accounts) x desktop 1366 / phone 390: reach the screen through the product, open the ONE
// assistant (the header button, or the help inside a window), prove it is shown on top, inside the viewport, focusable and keyboard
// operable, ask a question and read the V4 help context of the outgoing request (screen / workflow / section / blockers, no personal data).
// The server's ANSWER is NOT TESTED here: the local Docker stack does not serve the chat-ai function (it needs the AI provider), so each
// request is read in the browser and then dropped - nothing leaves this machine. Answer checks stay with the LIVE walk.
// Screens: dashboard, quote history, the new-quote client card, the edit of a saved quote, the rows editor (it replaced the add-item wizard
// of September - the wizard opens only for a restored old draft), clients, catalog, finances, business settings, the plans window,
// admin (a local super-admin, Hebrew - as in September), attachments (a 3.5 MB file refused in the browser), sharing (Email for a client
// with no address - refused before anything is sent), the assistant's own failure (the first request dropped), the region choice.
// The region choice opens today only for an older account with no sign-up market and no location answer (Dashboard: signup_market, then
// /api/geo, else the choice); a dedicated local account is put in that state in the local database (no business row, no sign-up market)
// and /api/geo answers "unavailable" - no choice is clicked, so nothing is written.
import { chromium, T, STAMP, sql, lit, newContext, signUp, signIn, openNewQuote, fillClient, addRow, saveQuote, openDetailsPage, makeResults } from './lib/local.mjs';

const VIEWPORTS = { desktop: { width: 1366, height: 900, mobile: false }, mobile: { width: 390, height: 844, mobile: true } };
const nav = (page, action) => page.evaluate((a) => window.dispatchEvent(new CustomEvent('proflow-ai-navigate', { detail: { action: a, meta: null } })), action);
const settle = (page, ms = 900) => page.waitForTimeout(ms);
const rowOf = (page, client) => page.locator('.quote-modern-row:visible, .quote-card:visible').filter({ hasText: client }).first();
async function openRow(page, he, client) {
  const row = rowOf(page, client); await row.waitFor({ timeout: 30000 });
  if (page.viewportSize().width < 769) await row.locator('button').first().click();
  else await row.getByRole('button', { name: he ? /הצגת פרטים נוספים/ : /Show more details/ }).first().click();
}
async function openEdit(page, he, client) {
  await nav(page, 'open_quote_history'); await settle(page);
  await openRow(page, he, client);
  await page.getByRole('button', { name: T(he, /^עריכה$/, /^Edit$/) }).locator('visible=true').first().click();
  await page.locator('[data-testid="qt-editor"]').waitFor({ timeout: 30000 });
}

// surface -> [screen, workflow, section?], the way in, the launcher
const RECIPES = {
  dashboard: { expect: ['dashboard', 'overview'], q: { he: 'מה אפשר לעשות במסך הזה?', en: 'What can I do on this screen?' }, reach: async (page) => { await nav(page, 'open_dashboard'); } },
  // the list counts as "quote history" once it is searched / filtered / a row is chosen (aiHelpContext.resolveHelpScreen) - typed, as in September
  quote_history: { expect: ['quote_history', 'browse_quotes'], q: { he: 'איך אני מוצא הצעה ישנה?', en: 'How do I find an older quote?' }, reach: async (page, { he }) => {
    await nav(page, 'open_quote_history'); await settle(page);
    await page.getByPlaceholder(T(he, 'חיפוש לפי שם לקוח או מספר הצעה…', 'Search client or quote #...')).locator('visible=true').first().fill('A');
  } },
  quote_editor_new: { expect: ['quote_editor_new', 'create_quote'], q: { he: 'האם הטיוטה שלי שמורה?', en: 'Is my draft saved?' }, reach: async (page, { he }) => { await openNewQuote(page, he); } },
  quote_editor_edit: { expect: ['quote_editor_edit', 'edit_quote'], q: { he: 'האם ההצעה הזו שמורה?', en: 'Is this quote saved?' }, reach: async (page, { he, acct }) => openEdit(page, he, acct.client) },
  rows_editor: { expect: ['quote_editor_new', 'create_quote'], q: { he: 'מה עושים בשלב הזה?', en: 'What do I do in this step?' }, reach: async (page, { he }) => {
    await openNewQuote(page, he); await fillClient(page, { name: `Rows ${STAMP}`, type: 'private' });
  } },
  clients: { expect: ['clients', 'manage_clients'], q: { he: 'איך מוסיפים לקוח?', en: 'How do I add a client?' }, reach: async (page) => { await nav(page, 'open_clients'); } },
  catalog: { expect: ['catalog', 'manage_catalog'], q: { he: 'איך מוסיפים שירות לקטלוג?', en: 'How do I add a service to the catalog?' }, reach: async (page) => { await nav(page, 'open_catalog'); } },
  finances: { expect: ['finances', 'view_finances'], q: { he: 'מה מוצג בדוח הזה?', en: 'What does this report show?' }, reach: async (page) => { await nav(page, 'open_finances'); } },
  settings: { expect: ['settings', 'edit_business_profile'], q: { he: 'איזה פרטים חובה למלא כאן?', en: 'Which details are required here?' }, reach: async (page) => { await nav(page, 'open_business_settings'); } },
  plans: { expect: ['plans', 'view_plans'], launcher: 'ai-help-plans', q: { he: 'אפשר לשלם דרך המערכת?', en: 'Can I pay through TEKANGO?' }, reach: async (page) => { await nav(page, 'open_plan_information'); } },
  admin: { expect: ['admin', 'admin_operations'], admin: true, q: { he: 'מה אפשר לעשות באזור הניהול?', en: 'What can I do in the Admin area?' }, reach: async (page) => { await nav(page, 'open_admin'); await settle(page, 1500); } },
  attachments: { expect: ['quote_editor_edit', 'manage_attachments', 'attachments'], launcher: 'ai-help-file-error', blocker: 'ATTACHMENT_FILE_TOO_LARGE', q: { he: 'למה הקובץ לא צורף?', en: 'Why was my file not attached?' },
    reach: async (page, { he, acct }) => {
      await openEdit(page, he, acct.client);
      await openDetailsPage(page, 'files');
      const [ch] = await Promise.all([page.waitForEvent('filechooser', { timeout: 15000 }), page.getByRole('button', { name: T(he, /צירוף קובץ ללקוח/, /Attach file for client/) }).click()]);
      await ch.setFiles({ name: 'synthetic-oversize.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(3.5 * 1024 * 1024, 0x20) }); // refused in the browser, never uploaded
    } },
  sharing: { expect: ['quote_history', 'share_quote', 'share_email'], launcher: 'ai-help-alert', blocker: /^EMAIL_/, q: { he: 'למה המייל לא נשלח?', en: 'Why was the email not sent?' },
    reach: async (page, { he, acct }) => {
      await nav(page, 'open_quote_history'); await settle(page);
      await openRow(page, he, acct.client);
      await page.locator('[data-testid="quote-send-open"]:visible').first().click();
      await page.locator('[data-testid="quote-email"]:visible').first().click();
    } },
  ai_chat: { expect: ['ai_chat', 'ai_chat'], ownFailure: true, blocker: 'AI_PROVIDER_FAILED', q: { he: 'איך אני מתחיל שיחה חדשה?', en: 'How do I start a new chat?' }, reach: async () => {} },
  region_choice: { expect: ['region_choice', 'setup_region'], regionChoice: true, launcher: 'floating', q: { he: 'מה ההבדל בין מקומי לבינלאומי?', en: 'What is the difference between Local and International?' }, reach: async () => {} },
};

async function openAssistant(page, launcher) {
  if (launcher === 'floating') { await page.locator('.ai-support-btn:visible').first().click(); return 'floating'; }
  if (launcher) { const b = page.getByTestId(launcher).first(); await b.waitFor({ state: 'visible', timeout: 15000 }); await page.waitForTimeout(700); await b.focus(); await page.keyboard.press('Enter'); return launcher; }
  await page.locator('.dash-header-ai-btn:visible').first().click(); return 'header';
}

async function runCell(R, page, { surface, lang, vp, acct, out }) {
  const r = RECIPES[surface]; const he = lang === 'he';
  const [expScreen, expWorkflow, expSection] = r.expect;
  const c = R.cell(`${lang.toUpperCase()}/${vp}/${surface}`);
  try {
    await r.reach(page, { he, acct }); await settle(page);
    const popup = page.locator('.ai-chat-popup');
    // every chat request is read here and dropped (the local stack has no chat-ai): nothing leaves the machine
    const requests = [];
    await page.route('**/functions/v1/chat-ai', async (route) => { requests.push(route.request().postData() || '{}'); await route.abort('failed'); });
    if (r.ownFailure) {
      await openAssistant(page, null);
      await popup.waitFor({ state: 'visible', timeout: 15000 });
      const input0 = popup.locator('input[type="text"]').last();
      await input0.click(); await input0.fill(he ? 'שלום' : 'hello'); await input0.press('Enter');
      await popup.getByText(he ? /תקלה זמנית/ : /temporary error/).first().waitFor({ state: 'visible', timeout: 20000 });
    } else {
      await openAssistant(page, r.launcher);
    }
    await popup.waitFor({ state: 'visible', timeout: 15000 });
    const input = popup.locator('input[type="text"]').last();
    await input.click();
    const focusOk = await input.evaluate((el) => document.activeElement === el);
    const box = await popup.boundingBox(); const vpSize = page.viewportSize();
    const topMost = await page.evaluate(() => { const p = document.querySelector('.ai-chat-popup'); if (!p) return false; const b = p.getBoundingClientRect(); const el = document.elementFromPoint(b.x + b.width / 2, b.y + Math.min(40, b.height / 2)); return !!el && p.contains(el); });
    R.check(c, 'the assistant is shown', await popup.isVisible());
    R.check(c, 'its input takes the focus', focusOk);
    R.check(c, 'on top of the screen (nothing covers it)', topMost);
    R.check(c, 'inside the viewport', box && box.x >= -1 && box.y >= -1 && box.x + box.width <= vpSize.width + 1 && box.y + box.height <= vpSize.height + 1, box);
    await page.keyboard.press('Tab');
    R.check(c, 'keyboard: Tab stays inside the assistant', await page.evaluate(() => !!document.activeElement && !!document.activeElement.closest('.ai-chat-popup')));
    await input.click(); await input.fill(r.q[lang]);
    const before = requests.length;
    await input.press('Enter');
    for (let k = 0; k < 40 && requests.length === before; k += 1) await page.waitForTimeout(250);
    const body = JSON.parse(requests[requests.length - 1] || '{}'); const hc = body.helpContext || null;
    R.check(c, 'the request carries the V4 help context', !!hc && body.contractVersion === 4, { contractVersion: body.contractVersion, requests: requests.length });
    R.check(c, `screen = ${expScreen}`, hc?.screen === expScreen, hc?.screen);
    R.check(c, `workflow = ${expWorkflow}`, hc?.workflowId === expWorkflow, hc?.workflowId);
    if (expSection) R.check(c, `section = ${expSection}`, hc?.section === expSection, hc?.section);
    R.check(c, 'no personal data / free text in the context', !/@|\b\d{9}\b/.test(JSON.stringify(hc || {})));
    // the region choice has no market yet - its screen never follows the link language (Dashboard), so it is not judged by it
    if (surface !== 'region_choice') R.check(c, 'the question is asked in the account\'s language', body.isHebrew === he, body.isHebrew);
    if (surface === 'quote_editor_new' || surface === 'rows_editor') R.check(c, 'the draft is described as local, not saved on the server', hc?.object?.provenance === 'UNSAVED_LOCAL_DRAFT', hc?.object?.provenance);
    if (r.blocker) R.check(c, `the structured blocker is published (${r.blocker})`, (hc?.blockers || []).some((b) => (r.blocker instanceof RegExp ? r.blocker.test(b.code) : b.code === r.blocker)), (hc?.blockers || []).map((b) => b.code));
    R.notTested(c, 'the server answer (chat-ai is not served by the local Docker stack)');
    await page.screenshot({ path: `${out}/ai-${surface}-${lang}-${vp}.png` }).catch(() => {});
    R.done(c);
  } catch (e) { R.fail(c.id, e); await page.screenshot({ path: `${out}/ai-fail-${surface}-${lang}-${vp}.png` }).catch(() => {}); }
  await page.unroute('**/functions/v1/chat-ai').catch(() => {});
}

async function reset(page, base, lang) {
  await page.goto(`${base}/dashboard?lang=${lang}`, { waitUntil: 'domcontentloaded' });
  await page.locator('.dash-app-shell').waitFor({ timeout: 60000 });
  await settle(page, 1200);
}

export async function run({ base, out }) {
  const R = makeResults('AI HELP V4 COVERAGE (local)');
  const browser = await chromium.launch();
  const accounts = {};
  try {
    // E2E_VP=desktop | mobile runs one half (a whole run is longer than one 10-minute tool call); unset = both
    for (const vp of (process.env.E2E_VP ? process.env.E2E_VP.split(',') : ['desktop', 'mobile'])) {
      const V = VIEWPORTS[vp];
      for (const lang of ['he', 'en']) {
        const he = lang === 'he';
        // the signed-in screens
        {
          const ctx = await newContext(browser, V);
          await ctx.route('**/functions/v1/send-quote-email', (r) => r.abort('failed')); // nothing is ever sent
          const page = await ctx.newPage();
          try {
            if (!accounts[lang]) {
              accounts[lang] = await signUp(page, { base, lang, tag: 'aicov' });
              accounts[lang].client = `No email ${STAMP} ${lang}`;
              await openNewQuote(page, he);
              await fillClient(page, { name: accounts[lang].client, type: 'private' });
              await addRow(page, { name: T(he, 'עבודה', 'Work'), method: 'fixed', price: '100' });
              await saveQuote(page, he);
              await reset(page, base, lang);
            } else await signIn(page, { base, lang, ...accounts[lang] });
            for (const s of Object.keys(RECIPES).filter((k) => !RECIPES[k].admin && !RECIPES[k].regionChoice)) {
              await runCell(R, page, { surface: s, lang, vp, acct: accounts[lang], out });
              await reset(page, base, lang);
            }
          } catch (e) { const c = R.cell(`${lang.toUpperCase()}/${vp}/flow`); R.check(c, 'flow completed', false, String(e.message).split('\n')[0]); }
          await ctx.close();
        }
        // admin: Hebrew only, as in September (the admin area speaks the account's market)
        if (he) {
          const ctx = await newContext(browser, V); const page = await ctx.newPage();
          try {
            if (!accounts.admin) {
              accounts.admin = await signUp(page, { base, lang, tag: 'aicovadm' });
              sql(`update public.business_settings set role = 'super_admin' where user_id = ${lit(accounts.admin.uid)};`);
              await reset(page, base, lang);
            } else await signIn(page, { base, lang, ...accounts.admin });
            await runCell(R, page, { surface: 'admin', lang, vp, acct: accounts.admin, out });
          } catch (e) { const c = R.cell(`${lang.toUpperCase()}/${vp}/admin-flow`); R.check(c, 'flow completed', false, String(e.message).split('\n')[0]); }
          await ctx.close();
        }
        // the region choice: an older account with no business row and no sign-up market; the location service is unavailable
        {
          const regKey = `region-${lang}`;
          if (!accounts[regKey]) {
            const c0 = await newContext(browser, V); const p0 = await c0.newPage();
            accounts[regKey] = await signUp(p0, { base, lang, tag: 'aicovreg' });
            await c0.close();
            sql(`delete from public.business_settings where user_id = ${lit(accounts[regKey].uid)}; update auth.users set raw_user_meta_data = raw_user_meta_data - 'signup_market' where id = ${lit(accounts[regKey].uid)};`);
          }
          const ctx = await newContext(browser, V); const page = await ctx.newPage();
          try {
            await page.route('**/api/geo**', (route) => route.fulfill({ status: 503, body: '' }));
            // the sign-in screen, then the region choice (outside the app shell): "Israel" / "International"
            await page.goto(`${base}/dashboard?lang=${lang}`, { waitUntil: 'domcontentloaded' });
            await page.locator('input[name="user_email_field"]').waitFor({ timeout: 60000 });
            await page.fill('input[name="user_email_field"]', accounts[regKey].email);
            await page.fill('input[name="user_password_field"]', accounts[regKey].password);
            await page.click('button[type="submit"]');
            await page.getByRole('button', { name: /^(ישראל|Israel)$/ }).waitFor({ state: 'visible', timeout: 60000 }); // no market yet: the link language does not decide
            await settle(page, 1500);
            await runCell(R, page, { surface: 'region_choice', lang, vp, acct: accounts[regKey], out });
          } catch (e) { const c = R.cell(`${lang.toUpperCase()}/${vp}/region-flow`); R.check(c, 'flow completed', false, String(e.message).split('\n')[0]); }
          await ctx.close();
        }
      }
    }
  } finally { await browser.close(); }
  return R.finish(out, { part: process.env.E2E_VP || 'all', notApplicable: ['admin/en/*: the admin area speaks the account market and the local super-admin is Local (as in September)'] });
}
