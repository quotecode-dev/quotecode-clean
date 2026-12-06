// DURABLE DRAFT RESTORE SMOKE - LOCAL (rewritten 2026-12-06 for today's rows editor; the September gate is in e2e/archive-2026-09).
// Owner console 2026-12-06, typed: "מאשר תוכנית כתיבה מחדש של שבעת תסריטי ה-e2e כבדיקה מקומית, כולל הפעלת דוקר וסגירתו בסוף ושער נפרד".
//   node C:\tekango-ops\journey-stack\journey-runner.mjs <checkout> <checkout>\e2e\draft-restore-smoke.gate.mjs <out-dir>
// The same three steps as the September smoke, on today's screens. Since 11/11 (Owner, finding 9 option ב) a recovered draft no longer
// opens the editor by itself: after a reload the quote list shows ONE row "There is an unsaved draft - Continue editing / Delete" and the
// editor opens on the click. Per market (HE / Local / RTL, EN / International / LTR - each a new local account) and width (390, 1280):
//   R1 an unsaved NEW quote (client + one row + project name) survives a hard reload: the waiting row, then the client, the row and the
//      project are back with the "recovered" notice; nothing was written to the database
//   R2 a successful save discards the draft: after a reload there is no waiting row and "New" opens an empty client card
//   R3 (1280) an unsaved EDIT of the saved quote survives a hard reload; the database still holds the saved project name
import { chromium, T, STAMP, sql, lit, newContext, signUp, signIn, openNewQuote, fillClient, addRow, saveQuote, toQuoteList, openDetailsPage,
  openRowDetails, makeResults } from './lib/local.mjs';

const quoteOf = (uid, client) => {
  const row = sql(`select q.status, coalesce(q.project_name, ''), (select count(*) from public.quote_items i where i.quote_id = q.id)
    from public.quotes q join public.clients c on c.id = q.client_id where q.user_id = ${lit(uid)} and c.company_name = ${lit(client)} order by q.created_at desc limit 1;`);
  if (!row) return null;
  const [status, project, items] = row.split('|');
  return { status, project, items: +items };
};
const dashboard = async (page, base, lang) => {
  await page.goto(`${base}/dashboard?lang=${lang}`, { waitUntil: 'domcontentloaded' });
  await page.locator('.dash-app-shell').waitFor({ timeout: 60000 });
};
// the restore is decided once the quotes are loaded - give it time, then read the waiting row
const waitingRow = async (page) => {
  const row = page.locator('[data-testid="pending-draft-row"]');
  return row.waitFor({ timeout: 15000 }).then(() => true).catch(() => false);
};
const setProject = async (page, value) => {
  await openDetailsPage(page, 'project');
  await page.fill('#sq-project', value);
  await page.locator('[data-testid="sq-details-save"]').click();
  await page.locator('[data-testid="sq-details-page"]').waitFor({ state: 'detached', timeout: 10000 }).catch(() => {});
};
const readProject = async (page) => {
  await openDetailsPage(page, 'project');
  const v = await page.inputValue('#sq-project');
  await page.locator('[data-testid="sq-details-close"]').click().catch(() => {});
  return v;
};

export async function run({ base, out }) {
  const R = makeResults('DURABLE DRAFT RESTORE SMOKE (local)');
  const browser = await chromium.launch();
  try {
    for (const lang of ['he', 'en']) {
      const he = lang === 'he';
      const market = he ? 'HE/Local/RTL' : 'EN/International/LTR';
      let account = null;
      for (const width of [390, 1280]) {
        const mobile = width < 700;
        const ctx = await newContext(browser, { width, height: mobile ? 860 : 1000, mobile });
        const page = await ctx.newPage();
        const errors = []; page.on('pageerror', (e) => errors.push(String(e.message || e).slice(0, 160)));
        const tag = `${market}/${width}`;
        const client = `Draft ${STAMP} ${lang}${width}`;
        const project = `${T(he, 'פרויקט טיוטה', 'Draft project')} ${STAMP}`;
        const rowName = T(he, 'פריט טיוטה', 'Draft item');
        try {
          if (!account) account = await signUp(page, { base, lang, tag: 'draft' });
          else await signIn(page, { base, lang, ...account });

          // R1 an unsaved new quote survives a hard reload
          {
            const c = R.cell(`${tag}/R1-reload-restores-unsaved-new-quote`);
            await openNewQuote(page, he);
            await fillClient(page, { name: client, type: 'private' });
            await addRow(page, { name: rowName, method: 'fixed', price: '191.16' });
            await setProject(page, project);
            await page.waitForTimeout(1500); // the draft is written after a short pause (350 ms)
            await page.reload({ waitUntil: 'domcontentloaded' });
            await page.locator('.dash-app-shell').waitFor({ timeout: 60000 });
            R.check(c, 'the list shows the waiting row "There is an unsaved draft"', await waitingRow(page));
            R.check(c, 'DB: nothing was saved', quoteOf(account.uid, client) === null);
            await page.locator('[data-testid="pending-draft-continue"]').click();
            await page.locator('[data-testid="qt-editor"]').waitFor({ timeout: 30000 });
            R.check(c, 'the "recovered an unsaved draft" notice', await page.locator('[data-testid="draft-recovered-banner"]').isVisible().catch(() => false));
            const main = (await page.locator('.dash-main-content').innerText()).replace(/\s+/g, ' ');
            R.check(c, 'the client is back', main.includes(client), main.slice(0, 160));
            R.check(c, 'the row is back', (await page.locator('[data-testid="qt-editor"]').innerText()).includes(rowName));
            const p = await readProject(page);
            R.check(c, 'the project name is back', p === project, p);
            R.done(c);
          }

          // R2 a successful save discards the draft
          {
            const c = R.cell(`${tag}/R2-save-discards-the-draft`);
            await saveQuote(page, he);
            const q = quoteOf(account.uid, client);
            R.check(c, 'DB: saved with the row and the project', q && q.items === 1 && q.project === project, q);
            await page.reload({ waitUntil: 'domcontentloaded' });
            await page.locator('.dash-app-shell').waitFor({ timeout: 60000 });
            await page.locator('[data-status-key]:visible').first().waitFor({ timeout: 30000 });
            await page.waitForTimeout(2500);
            R.check(c, 'no waiting row after the reload', (await page.locator('[data-testid="pending-draft-row"]').count()) === 0);
            R.check(c, 'the editor did not open by itself', (await page.locator('[data-testid="qt-editor"]:visible, #sq-client-name:visible').count()) === 0);
            await openNewQuote(page, he);
            const fresh = await page.inputValue('#sq-client-name');
            R.check(c, '"New" opens an empty client card', fresh === '', fresh);
            R.done(c);
          }

          // R3 an unsaved edit of the saved quote survives a hard reload
          if (!mobile) {
            const c = R.cell(`${tag}/R3-reload-restores-unsaved-edit`);
            await dashboard(page, base, lang);
            await page.locator('[data-status-key]:visible').first().waitFor({ timeout: 30000 });
            await openRowDetails(page, he, client);
            await page.getByRole('button', { name: T(he, /^עריכה$/, /^Edit$/) }).first().click();
            await page.locator('[data-testid="qt-editor"]').waitFor({ timeout: 30000 });
            await setProject(page, `${project} EDIT`);
            await page.waitForTimeout(1500);
            await page.reload({ waitUntil: 'domcontentloaded' });
            await page.locator('.dash-app-shell').waitFor({ timeout: 60000 });
            R.check(c, 'the list shows the waiting row', await waitingRow(page));
            const q = quoteOf(account.uid, client);
            R.check(c, 'DB: the unsaved edit was not written', q?.project === project, q?.project);
            await page.locator('[data-testid="pending-draft-continue"]').click();
            await page.locator('[data-testid="qt-editor"]').waitFor({ timeout: 30000 });
            R.check(c, 'the "recovered" notice', await page.locator('[data-testid="draft-recovered-banner"]').isVisible().catch(() => false));
            const p = await readProject(page);
            R.check(c, 'the edited project name is back', p === `${project} EDIT`, p);
            R.check(c, 'the row is still there', (await page.locator('[data-testid="qt-editor"]').innerText()).includes(rowName));
            R.done(c);
          }
          const ce = R.cell(`${tag}/no-page-errors`); R.check(ce, 'no page errors', errors.length === 0, errors); R.done(ce);
        } catch (e) {
          R.fail(tag, e);
          const c = R.cell(`${tag}/flow-error`); R.check(c, 'flow completed', false, String(e.message).split('\n')[0]);
          await page.screenshot({ path: `${out}/draft-fail-${lang}-${width}.png` }).catch(() => {});
        }
        await ctx.close();
      }
    }
  } finally { await browser.close(); }
  return R.finish(out);
}
