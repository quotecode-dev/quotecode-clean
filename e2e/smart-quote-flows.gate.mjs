// SMART QUOTE FLOW GATE - LOCAL (rewritten 2026-12-06 for today's rows editor; the September gate is in e2e/archive-2026-09).
// Owner console 2026-12-06, typed: "מאשר תוכנית כתיבה מחדש של שבעת תסריטי ה-e2e כבדיקה מקומית, כולל הפעלת דוקר וסגירתו בסוף ושער נפרד".
//   node C:\tekango-ops\journey-stack\journey-runner.mjs <checkout> <checkout>\e2e\smart-quote-flows.gate.mjs <out-dir>
// Per market (HE / Local / RTL, EN / International / LTR - each a new local account) and width (390 phone, 1280 desktop):
//   1 unfinished draft (client only): the save action says so, it is listed as "unfinished draft", saved with no items; sending it is
//     stopped with an explanation before any share opens (desktop)
//   2 first simple quote: client -> one lump-sum row (191.16) -> save -> "Draft · ready to send"; HE money .00, EN keeps cents
//   3 (1280) full quote: a general row + a room ("+ Section": room) with a row priced by sizes (1.2 x 1.5 - metres in Israel, feet abroad) + the project name -> save ->
//     DB read-back (project, draft, items, the measurement, the section) -> Edit -> the project name shown -> changed -> update -> read-back
//     -> shared on WhatsApp -> the customer's page (a phone browser, signed out): project shown, signing offered, the market's money
import { chromium, T, STAMP, CUSTOMER_UA, sql, lit, newContext, signUp, signIn, openNewQuote, fillClient, addRow, saveQuote, toQuoteList, openDetailsPage,
  listRow, openRowDetails, answerAppDialogs, stubWindowOpen, shareWhatsApp, makeResults } from './lib/local.mjs';

const quoteOf = (uid, client) => {
  const row = sql(`select q.id, q.status, q.project_name, (select count(*) from public.quote_items i where i.quote_id = q.id),
      (select count(*) from public.quote_item_measurements m where m.quote_id = q.id), (select count(*) from public.quote_sections s where s.quote_id = q.id),
      (select count(*) from public.quote_items i join public.quote_sections s on s.id = i.section_id where i.quote_id = q.id)
    from public.quotes q join public.clients c on c.id = q.client_id where q.user_id = ${lit(uid)} and c.company_name = ${lit(client)} order by q.created_at desc limit 1;`);
  if (!row) return null;
  const [id, status, project, items, measurements, sections, inSection] = row.split('|');
  return { id, status, project, items: +items, measurements: +measurements, sections: +sections, inSection: +inSection };
};

export async function run({ base, out }) {
  const R = makeResults('SMART QUOTE FLOW GATE (local)');
  const browser = await chromium.launch();
  try {
    for (const lang of ['he', 'en']) {
      const he = lang === 'he';
      const market = he ? 'HE/Local/RTL' : 'EN/International/LTR';
      let account = null;
      for (const width of [390, 1280]) {
        const mobile = width < 700;
        const ctx = await newContext(browser, { width, height: mobile ? 860 : 1000, mobile });
        await stubWindowOpen(ctx);
        const page = await ctx.newPage();
        const errors = []; page.on('pageerror', (e) => errors.push(String(e.message || e).slice(0, 160)));
        const tag = `${market}/${width}`;
        try {
          if (!account) account = await signUp(page, { base, lang, tag: 'sqflow' });
          else await signIn(page, { base, lang, ...account });

          // 1. unfinished draft
          {
            const c = R.cell(`${tag}/unfinished-draft`);
            const name = `SQ U ${STAMP} ${lang}${width}`;
            await openNewQuote(page, he);
            await fillClient(page, { name, type: 'business' });
            const saveText = (await page.locator('[data-testid="sq-save"]').first().innerText()).trim();
            R.check(c, 'the save action says "unfinished draft"', /טיוטה לא גמורה|unfinished draft/i.test(saveText), saveText);
            await page.locator('[data-testid="sq-save"]').first().click();
            await page.locator('[data-testid="quote-saved-screen"]').waitFor({ timeout: 30000 });
            await toQuoteList(page);
            const lr = await listRow(page, name);
            R.check(c, 'listed as an unfinished draft (status key "unfinished", shown "Draft")', lr.key === 'unfinished' && lr.label === T(he, 'טיוטה', 'Draft'), { key: lr.key, label: lr.label });
            const q = quoteOf(account.uid, name);
            R.check(c, 'DB: a draft with no items', q && q.status === 'draft' && q.items === 0, q);
            if (!mobile) {
              const dialogs = [];
              await openRowDetails(page, he, name);
              const sendBtn = page.locator('[data-testid="quote-send-open"]:visible').first();
              if (await sendBtn.count()) {
                await sendBtn.click();
                const wa = page.locator('[data-testid="quote-whatsapp"]:visible').first();
                if (await wa.count()) await wa.click();
              }
              await answerAppDialogs(page, dialogs, { ms: 3000 });
              const opened = await page.evaluate(() => window.__opened || []);
              const body = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
              R.check(c, 'sending is stopped with an explanation before anything opens', opened.length === 0 && (/לא גמורה|not finished/i.test(dialogs.join(' ')) || /לא גמורה|not finished/i.test(body)), { dialogs, opened });
              R.check(c, 'DB: still a draft', quoteOf(account.uid, name)?.status === 'draft');
            }
            R.done(c);
          }

          // 2. first simple quote
          {
            const c = R.cell(`${tag}/first-simple-quote`);
            const name = `SQ S ${STAMP} ${lang}${width}`;
            await page.goto(`${base}/dashboard?lang=${lang}`, { waitUntil: 'domcontentloaded' }); await page.locator('.dash-app-shell').waitFor({ timeout: 60000 });
            await openNewQuote(page, he);
            await fillClient(page, { name, type: 'business' });
            await addRow(page, { name: T(he, 'התקנה', 'Installation'), method: 'fixed', price: '191.16' });
            const editorMoney = ((await page.locator('[data-testid="qt-editor"]').innerText()).match(he ? /₪[\d,]+(?:\.\d+)?/g : /\$[\d,]+(?:\.\d+)?/g) || []);
            R.check(c, he ? 'editor money: whole shekels .00' : 'editor money: cents kept ($191.16)', he ? editorMoney.length > 0 && editorMoney.every((m) => /\.00$/.test(m)) : editorMoney.includes('$191.16'), editorMoney);
            const saveText = (await page.locator('[data-testid="sq-save"]').first().innerText()).trim();
            R.check(c, 'finished quote: a normal save label', !/לא גמורה|unfinished/i.test(saveText), saveText);
            await saveQuote(page, he);
            await toQuoteList(page);
            const lr = await listRow(page, name);
            const rowText = lr.text;
            R.check(c, 'listed as "Draft · ready to send"', lr.key === 'needs_sending' && lr.label === T(he, 'טיוטה · מוכנה לשליחה', 'Draft · ready to send'), { key: lr.key, label: lr.label });
            R.check(c, he ? 'list amount .00' : 'list amount keeps cents', he ? /₪[\d,]+\.00/.test(rowText) : /\$[\d,]+\.\d\d/.test(rowText), rowText.slice(0, 160));
            const q = quoteOf(account.uid, name);
            R.check(c, 'DB: a draft with one item', q && q.status === 'draft' && q.items === 1, q);
            R.done(c);
          }

          // 3. full quote: general row + a room with a row priced by sizes + project name; edit; customer page
          if (!mobile) {
            const c = R.cell(`${tag}/full-quote-room-sizes-project`);
            const name = `SQ F ${STAMP} ${lang}`;
            const project = `${T(he, 'מגדל לדוגמה', 'Sample Tower')} ${STAMP}`;
            await page.goto(`${base}/dashboard?lang=${lang}`, { waitUntil: 'domcontentloaded' }); await page.locator('.dash-app-shell').waitFor({ timeout: 60000 });
            await openNewQuote(page, he);
            await fillClient(page, { name, type: 'private' });
            await addRow(page, { name: T(he, 'פריט כללי', 'General item'), method: 'fixed', price: 250 });
            await page.locator('[data-testid="qt-add-first"]').click();
            await page.locator('[data-testid="qt-kind-room"]').click();
            await page.locator('[data-testid="qt-wizard-create"]').click();
            await page.waitForTimeout(600);
            const nameBox = page.locator('#qt-f-name'); await nameBox.fill(T(he, 'חלון', 'Window')); await nameBox.press('Tab');
            await page.locator('#qt-f-unit').selectOption('area');
            await page.locator('[data-testid="qt-more"]').click();
            await page.getByRole('button', { name: T(he, 'לפי מידות', 'By sizes') }).click();
            await page.getByLabel(T(he, 'אורך במטרים 1', 'Length in feet 1')).fill('1.2');
            await page.getByLabel(T(he, 'רוחב במטרים 1', 'Width in feet 1')).fill('1.5');
            await page.locator('#qt-f-price').fill('100');
            R.check(c, 'the sizes give the quantity (1.2 x 1.5 = 1.8)', (await page.locator('#qt-f-qty').inputValue()) === '1.8', await page.locator('#qt-f-qty').inputValue());
            await page.locator('[data-testid="qt-add"]:visible, [data-testid="qt-add2"]:visible').first().click();
            await page.waitForTimeout(500);
            await openDetailsPage(page, 'project');
            await page.fill('#sq-project', project);
            await page.locator('[data-testid="sq-details-save"]').click();
            await page.waitForTimeout(500);
            await saveQuote(page, he);
            let q = quoteOf(account.uid, name);
            R.check(c, 'DB: project name saved', q?.project === project, q?.project);
            R.check(c, 'DB: draft', q?.status === 'draft');
            R.check(c, 'DB: 2 items, the measurement, one section holding the sized row', q && q.items === 2 && q.measurements >= 1 && q.sections === 1 && q.inSection === 1, q);
            await toQuoteList(page);
            await openRowDetails(page, he, name);
            await page.getByRole('button', { name: T(he, /^עריכה$/, /^Edit$/) }).first().click();
            await page.locator('[data-testid="qt-editor"]').waitFor({ timeout: 30000 });
            R.check(c, 'edit: the room and its row are back', (await page.locator('[data-testid="qt-editor"]').innerText()).includes(T(he, 'חלון', 'Window')));
            await openDetailsPage(page, 'project');
            const shown = await page.inputValue('#sq-project');
            R.check(c, 'edit: the project name is shown', shown === project, shown);
            await page.fill('#sq-project', `${project} B`);
            await page.locator('[data-testid="sq-details-save"]').click();
            await page.waitForTimeout(500);
            await saveQuote(page, he);
            q = quoteOf(account.uid, name);
            R.check(c, 'update: project name read back', q?.project === `${project} B`, q?.project);
            await toQuoteList(page);
            const link = await shareWhatsApp(page, he, base, name);
            R.check(c, 'shared on WhatsApp: a customer link', !!link, link);
            if (link) {
              const cust = await newContext(browser, { width: 390, height: 844, mobile: true, userAgent: CUSTOMER_UA });
              const cp = await cust.newPage();
              await cp.goto(link, { waitUntil: 'domcontentloaded' });
              await cp.waitForFunction((p) => document.body.innerText.includes(p), `${project} B`, { timeout: 60000 }).catch(() => {});
              await cp.waitForTimeout(1500);
              const text = (await cp.locator('body').innerText()).replace(/\s+/g, ' ');
              await cp.screenshot({ path: `${out}/sqflow-customer-${lang}.png`, fullPage: true }).catch(() => {});
              R.check(c, 'customer page: the project name', text.includes(`${project} B`), text.slice(0, 200));
              R.check(c, 'customer page: signing offered', await cp.getByRole('button', { name: he ? /אישור וחתימה על הצעת המחיר/ : /Approve & Sign/ }).count() > 0);
              R.check(c, 'customer page: no unfinished banner', !/טיוטה לא גמורה|Unfinished draft/.test(text));
              R.check(c, he ? 'customer page: ₪ with .00, no $' : 'customer page: $ with cents, no ₪', he ? /₪\s?[\d,]+\.00|[\d,]+\.00\s?₪/.test(text) && !/\$/.test(text) : /\$[\d,]+\.\d\d/.test(text) && !text.includes('₪'));
              await cust.close();
            }
            R.done(c);
          }
          const ce = R.cell(`${tag}/no-page-errors`); R.check(ce, 'no page errors', errors.length === 0, errors); R.done(ce);
        } catch (e) {
          R.fail(tag, e);
          const c = R.cell(`${tag}/flow-error`); R.check(c, 'flow completed', false, String(e.message).split('\n')[0]);
          await page.screenshot({ path: `${out}/sqflow-fail-${lang}-${width}.png` }).catch(() => {});
        }
        await ctx.close();
      }
    }
  } finally { await browser.close(); }
  return R.finish(out);
}
