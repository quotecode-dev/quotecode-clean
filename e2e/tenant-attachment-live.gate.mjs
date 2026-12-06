// TENANT NEGATIVES + OWNER VIEW + ATTACHMENT LIFECYCLE + CATALOG MONEY - LOCAL (rewritten 2026-12-06 for today's screens; the September
// gate, which ran against the hosted TEST backend, is in e2e/archive-2026-09). The name is kept so every reference still finds it.
// Owner console 2026-12-06, typed: "מאשר תוכנית כתיבה מחדש של שבעת תסריטי ה-e2e כבדיקה מקומית, כולל הפעלת דוקר וסגירתו בסוף ושער נפרד".
//   node C:\tekango-ops\journey-stack\journey-runner.mjs <checkout> <checkout>\e2e\tenant-attachment-live.gate.mjs <out-dir>
// Two new local accounts: HE (Local / ILS) and EN (International / USD). Each part runs for both, in both directions:
//   1 tenant negatives (the API with the OTHER account's own session, through the local stack's real access rules): reading, updating,
//     deleting the other's quote, reading its client, adding a row to its quote, running the structured save on it - all refused, the
//     owner's quote unchanged - IRON-TENANT-001
//   2 the public quote page: the owner (signed in) sees the owner view and no signing; a visitor with no account sees signing; a signed-in
//     user of the OTHER account sees signing, not the owner view - IRON-PUBLIC-001 / OD-9
//   3 attachments in the rows editor ("More quote details" -> "Files and images"): attach a small PDF -> save -> the database row (the
//     storage path, never a permanent public link) and the stored object; Edit -> open the file -> a short-lived signed link for exactly
//     this file; remove it -> update -> the row and the stored object are gone - IRON-QUOTE-005 / OD-2
//   4 the catalog screen money: HE whole shekels .00, EN cents - IRON-ILS-001
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { chromium, T, STAMP, CUSTOMER_UA, sql, lit, newContext, signUp, signIn, openNewQuote, fillClient, addRow, saveQuote, toQuoteList, openDetailsPage,
  openRowDetails, stubWindowOpen, shareWhatsApp, makeResults } from './lib/local.mjs';

async function apiSession(api, anon, acct) {
  const sb = createClient(api, anon, { auth: { persistSession: false } });
  const { data, error } = await sb.auth.signInWithPassword({ email: acct.email, password: acct.password });
  if (error) throw error;
  return { sb, uid: data.user.id };
}
const quoteIdOf = (uid, client) => sql(`select q.id from public.quotes q join public.clients c on c.id = q.client_id where q.user_id = ${lit(uid)} and c.company_name = ${lit(client)} order by q.created_at desc limit 1;`);

export async function run({ base, api, anon, out }) {
  const R = makeResults('TENANT / OWNER VIEW / ATTACHMENT / CATALOG GATE (local)');
  const browser = await chromium.launch();
  const pdf = path.join(os.tmpdir(), `synthetic-plan-${STAMP}.pdf`);
  fs.writeFileSync(pdf, '%PDF-1.4\n% synthetic attachment for the TEKANGO lifecycle gate\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');
  const acc = { he: { lang: 'he' }, en: { lang: 'en' } };
  try {
    // ---- the accounts: each saves one quote, shares it (the customer link) and adds one catalog service
    for (const a of Object.values(acc)) {
      const he = a.lang === 'he';
      const ctx = await newContext(browser, { width: 1280, height: 1000 }); await stubWindowOpen(ctx);
      const page = await ctx.newPage();
      Object.assign(a, await signUp(page, { base, lang: a.lang, tag: 'tenant' }));
      a.client = `Tenant ${STAMP} ${a.lang}`;
      await openNewQuote(page, he);
      await fillClient(page, { name: a.client, type: 'business' });
      await addRow(page, { name: T(he, 'עבודה', 'Work'), method: 'fixed', price: '100' });
      await saveQuote(page, he);
      await toQuoteList(page);
      a.link = await shareWhatsApp(page, he, base, a.client);
      a.qid = quoteIdOf(a.uid, a.client);
      a.clientId = sql(`select id from public.clients where user_id = ${lit(a.uid)} and company_name = ${lit(a.client)};`);
      const r = await page.evaluate(async ({ uid, he }) => {
        const { supabase } = await import('/src/shared/supabase.js');
        const { error } = await supabase.from('services').insert([{ user_id: uid, name: he ? 'שירות לדוגמה' : 'Sample service', price: 191.16 }]);
        return error ? error.message : 'ok';
      }, { uid: a.uid, he });
      if (r !== 'ok') throw new Error(`catalog seed: ${r}`);
      a.api = await apiSession(api, anon, a);
      await ctx.close();
    }

    // ---- 1 tenant negatives, both directions
    for (const [actorKey, ownerKey] of [['en', 'he'], ['he', 'en']]) {
      const X = acc[actorKey]; const Y = acc[ownerKey];
      const c = R.cell(`tenant/${actorKey}-on-${ownerKey}-data`);
      try {
        const r1 = await X.api.sb.from('quotes').select('id').eq('id', Y.qid);
        R.check(c, 'cannot read the other account\'s quote', !r1.error && (r1.data || []).length === 0, r1.error || r1.data);
        const r2 = await X.api.sb.from('clients').select('id').eq('id', Y.clientId);
        R.check(c, 'cannot read the other account\'s client', !r2.error && (r2.data || []).length === 0, r2.error || r2.data);
        const r3 = await X.api.sb.from('quotes').update({ notes: 'hijack' }).eq('id', Y.qid).select();
        R.check(c, 'cannot update the other account\'s quote', (r3.data || []).length === 0, r3.error || r3.data);
        const r4 = await X.api.sb.from('quotes').delete().eq('id', Y.qid).select();
        R.check(c, 'cannot delete the other account\'s quote', (r4.data || []).length === 0, r4.error || r4.data);
        const r5 = await X.api.sb.from('quote_items').insert([{ quote_id: Y.qid, description: 'x', quantity: 1, unit_price: 1, total_price: 1 }]);
        R.check(c, 'cannot add a row to the other account\'s quote', !!r5.error, r5.error?.message || 'no error');
        const r6 = await X.api.sb.rpc('save_quote_structured', { p_quote_id: Y.qid, p_financial: null, p_sections: [], p_items: [], p_removed_section_ids: [], p_removed_item_ids: [] });
        R.check(c, 'cannot run the structured save on the other account\'s quote', !!r6.error, r6.error?.message || 'no error');
        const still = sql(`select coalesce(notes, '') || '|' || (select count(*) from public.quote_items where quote_id = ${lit(Y.qid)}) from public.quotes where id = ${lit(Y.qid)};`);
        R.check(c, 'the owner\'s quote is unchanged (still there, not "hijack", one row)', still === '|1', still);
        R.done(c);
      } catch (e) { R.fail(c.id, e); }
    }

    // ---- 2 the public page: owner / visitor / the other account
    for (const a of Object.values(acc)) {
      const he = a.lang === 'he'; const other = acc[he ? 'en' : 'he'];
      const c = R.cell(`public/${a.lang}-owner-view-and-signing`);
      const signRe = he ? /חתימת לקוח לאישור ההצעה/ : /Client Signature to Approve This Quote/;
      const ownerRe = he ? /תצוגת מנהל/ : /Admin View/;
      const pageText = async (p) => { await p.goto(a.link, { waitUntil: 'domcontentloaded' }); await p.locator('.pq-card').first().waitFor({ timeout: 45000 }); await p.waitForTimeout(1500); return p.locator('body').innerText(); };
      try {
        R.check(c, 'the customer link exists', !!a.link, a.link);
        let ctx = await newContext(browser, { width: 1280, height: 1000, userAgent: CUSTOMER_UA }); let p = await ctx.newPage();
        await signIn(p, { base, lang: a.lang, ...a });
        let t = await pageText(p);
        R.check(c, 'the owner (signed in) sees the owner view and no signing', ownerRe.test(t) && !signRe.test(t), t.slice(0, 160));
        await p.screenshot({ path: `${out}/public-owner-${a.lang}.png` }).catch(() => {});
        await ctx.close();
        ctx = await newContext(browser, { width: 1280, height: 1000, userAgent: CUSTOMER_UA }); p = await ctx.newPage();
        t = await pageText(p);
        R.check(c, 'a visitor with no account sees signing', signRe.test(t) && !ownerRe.test(t));
        await ctx.close();
        ctx = await newContext(browser, { width: 1280, height: 1000, userAgent: CUSTOMER_UA }); p = await ctx.newPage();
        await signIn(p, { base, lang: other.lang, ...other });
        t = await pageText(p);
        R.check(c, 'OD-9: a signed-in user of the OTHER account sees signing, not the owner view', signRe.test(t) && !ownerRe.test(t));
        await ctx.close();
        R.done(c);
      } catch (e) { R.fail(c.id, e); }
    }

    // ---- 3 attachments: attach -> save -> open -> remove -> update
    for (const a of Object.values(acc)) {
      const he = a.lang === 'he';
      const c = R.cell(`attachment/${a.lang}-lifecycle`);
      const ctx = await newContext(browser, { width: 1280, height: 1000 });
      const page = await ctx.newPage();
      try {
        await signIn(page, { base, lang: a.lang, ...a });
        const name = `Attach ${STAMP} ${a.lang}`;
        await openNewQuote(page, he);
        await fillClient(page, { name, type: 'private' });
        await addRow(page, { name: T(he, 'עבודה עם קובץ', 'Work with a file'), method: 'fixed', price: '100' });
        await openDetailsPage(page, 'files');
        const [chooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: 15000 }), page.getByRole('button', { name: T(he, /צירוף קובץ ללקוח/, /Attach file for client/) }).click()]);
        await chooser.setFiles(pdf);
        await page.locator('[data-testid="sq-details-save"]').click();
        await page.waitForTimeout(500);
        await saveQuote(page, he);
        const qid = quoteIdOf(a.uid, name);
        const att = (sql(`select storage_path || '|' || coalesce(file_url, '') from public.quote_attachments where quote_id = ${lit(qid)};`) || '').split('\n').filter(Boolean);
        const [path0, url0] = (att[0] || '|').split('|');
        R.check(c, 'save uploaded the file and wrote its row', att.length === 1 && /^[0-9a-f-]{36}\/[0-9a-f-]{36}_\d+\.pdf$/.test(path0), att);
        R.check(c, 'the row keeps the storage path, never a permanent public link (OD-2)', att.length === 1 && !/^https?:/.test(url0), url0);
        const obj = () => sql(`select count(*) from storage.objects where bucket_id = 'quote-files' and name = ${lit(path0)};`);
        R.check(c, 'the stored object exists', obj() === '1', obj());
        // Edit -> open the file -> a signed link for exactly this file
        await toQuoteList(page);
        await openRowDetails(page, he, name);
        await page.getByRole('button', { name: T(he, /^עריכה$/, /^Edit$/) }).first().click();
        await page.locator('[data-testid="qt-editor"]').waitFor({ timeout: 30000 });
        await openDetailsPage(page, 'files');
        const signed = [];
        ctx.on('request', (r) => { if (/\/storage\/v1\/object\/sign\/quote-files\/.+token=/.test(r.url())) signed.push(r.url()); });
        const fileName = path.basename(pdf);
        const [popup] = await Promise.all([page.waitForEvent('popup', { timeout: 15000 }), page.getByRole('button', { name: fileName }).first().click()]);
        for (let k = 0; k < 60 && !signed.length && !/\/object\/sign\//.test(popup.url()); k += 1) await page.waitForTimeout(250);
        const opened = signed[0] || popup.url();
        R.check(c, 'open goes to a short-lived signed link (token)', /\/object\/sign\/quote-files\/.+token=/.test(opened), opened.slice(0, 140));
        R.check(c, 'the signed link is for exactly this file', !!path0 && opened.includes(path0.split('/')[1]), path0);
        await popup.close().catch(() => {});
        await page.getByRole('button', { name: T(he, `הסרת הקובץ ${fileName}`, `Remove attachment ${fileName}`) }).click();
        await page.locator('[data-testid="sq-details-save"]').click();
        await page.waitForTimeout(500);
        await saveQuote(page, he);
        await page.waitForTimeout(1500);
        const left = sql(`select count(*) from public.quote_attachments where quote_id = ${lit(qid)};`);
        R.check(c, 'after remove + update: the row is gone', left === '0', left);
        R.check(c, 'after remove + update: the stored object is gone', obj() === '0', obj());
        R.done(c);
      } catch (e) { R.fail(c.id, e); await page.screenshot({ path: `${out}/attach-fail-${a.lang}.png` }).catch(() => {}); }
      await ctx.close();
    }

    // ---- 4 the catalog screen money
    for (const a of Object.values(acc)) {
      const he = a.lang === 'he';
      const c = R.cell(`catalog-money/${a.lang}`);
      const ctx = await newContext(browser, { width: 1280, height: 1000 });
      const page = await ctx.newPage();
      try {
        await signIn(page, { base, lang: a.lang, ...a });
        await page.getByText(T(he, 'קטלוג', 'Catalog'), { exact: true }).locator('visible=true').first().click();
        await page.waitForTimeout(2000);
        const text = (await page.locator('.dash-main-content').innerText()).replace(/\s+/g, ' ');
        const amounts = text.match(he ? /₪[\d,]+\.\d\d/g : /\$[\d,]+\.\d\d/g) || [];
        R.check(c, he ? 'catalog prices in whole shekels .00' : 'catalog prices keep cents ($191.16)', he ? amounts.length > 0 && amounts.every((x) => x.endsWith('.00')) : amounts.includes('$191.16'), amounts.slice(0, 8));
        await page.screenshot({ path: `${out}/catalog-${a.lang}.png` }).catch(() => {});
        R.done(c);
      } catch (e) { R.fail(c.id, e); }
      await ctx.close();
    }
  } catch (e) {
    const c = R.cell('flow'); R.check(c, 'gate completed', false, String(e.message).split('\n')[0]);
  } finally { await browser.close(); fs.rmSync(pdf, { force: true }); }
  return R.finish(out);
}
