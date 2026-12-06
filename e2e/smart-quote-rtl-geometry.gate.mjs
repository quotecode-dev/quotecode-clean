// SMART QUOTE RTL GEOMETRY - LOCAL (rewritten 2026-12-06 for today's rows editor; the September Playwright spec, which walked the add-item
// wizard, is e2e/archive-2026-09/smart-quote-rtl-geometry.playwright-spec.js).
// Owner console 2026-12-06, typed: "מאשר תוכנית כתיבה מחדש של שבעת תסריטי ה-e2e כבדיקה מקומית, כולל הפעלת דוקר וסגירתו בסוף ושער נפרד".
//   node C:\tekango-ops\journey-stack\journey-runner.mjs <checkout> <checkout>\e2e\smart-quote-rtl-geometry.gate.mjs <out-dir>
// The same guard as September: a row that reverses its order a second time (row-reverse under an inherited dir) puts Hebrew in English
// order while its borders and text stay Hebrew. Real geometry (getBoundingClientRect in Chromium), never "dir=rtl is present".
// Per HE (Local, RTL) and EN (International, LTR) - a new local account each - x 1280 / 1024 (tablet landscape) / 768 (tablet portrait) /
// 390 (phone), on a quote with a general row and a room holding a row:
//   the page direction; the editor bar (Back, the title, "More"); the column headings; a row (its name at the row's start edge, then its
//   sum, then its actions); the room header (open / close, the name, the room total, its actions); the entry row (the name, the pricing,
//   the price); the totals (the label, then the amount) - each in reading order: right-to-left in Hebrew, left-to-right in English. Where
//   a row wraps at a narrow width, its parts must read top-to-bottom instead. No sideways page overflow.
import { chromium, T, STAMP, newContext, signUp, signIn, openNewQuote, fillClient, addRow, makeResults } from './lib/local.mjs';

const WIDTHS = [1280, 1024, 768, 390];

export async function run({ base, out }) {
  const R = makeResults('SMART QUOTE RTL GEOMETRY (local)');
  const browser = await chromium.launch();
  try {
    for (const lang of ['he', 'en']) {
      const he = lang === 'he';
      let acct = null;
      for (const width of WIDTHS) {
        const mobile = width < 700;
        const ctx = await newContext(browser, { width, height: mobile ? 860 : 1000, mobile });
        const page = await ctx.newPage();
        const c = R.cell(`${lang.toUpperCase()}/${width}/rows-editor-direction`);
        try {
          if (!acct) acct = await signUp(page, { base, lang, tag: 'rtlgeo' });
          else await signIn(page, { base, lang, ...acct });
          await openNewQuote(page, he);
          await fillClient(page, { name: `Geometry ${STAMP} ${width}`, type: 'private' });
          await addRow(page, { name: T(he, 'פריט כללי', 'General item'), method: 'fixed', price: '250' });
          await page.locator('[data-testid="qt-add-first"]').click();
          await page.locator('[data-testid="qt-kind-room"]').click();
          await page.locator('[data-testid="qt-wizard-create"]').click();
          await page.waitForTimeout(600);
          await addRow(page, { name: T(he, 'פריט בחדר', 'Room item'), method: 'fixed', price: '100' });
          await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(500);
          const g = await page.evaluate(() => {
            const vis = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
            const box = (el) => { if (!vis(el)) return null; const r = el.getBoundingClientRect(); return { x: r.left, r: r.right, y: r.top, h: r.height, cx: r.left + r.width / 2 }; };
            const q = (sel, root = document) => [...root.querySelectorAll(sel)].find(vis) || null;
            const bar = q('.qe-ebar');
            const head = q('.qt-ih');
            const row = [...document.querySelectorAll('[data-testid="qt-row"]')].find(vis);
            const hh = q('.qt-hh');
            const form = q('[data-testid="qt-form"]');
            const tot = q('[data-testid="sq-totals"] .qt-ir');
            return {
              dir: document.documentElement.dir,
              bar: bar ? [box(q('.qe-back', bar)), box(q('.qe-ttl', bar)), box(q('.qe-more', bar))] : null,
              head: head ? [...head.children].filter(vis).map(box) : null,
              row: row ? { row: box(row), parts: [box(row.querySelector('.qt-ir-name')), box(row.querySelector('.qt-ir-s')), box(row.querySelector('[data-testid="qt-row-actions"]'))] } : null,
              hh: hh ? [box(hh.querySelector('.qt-tri')), box(hh.querySelector('.qt-hn')), box(hh.querySelector('.qt-hs')), box(hh.querySelector('[data-testid="qt-heading-actions"]'))] : null,
              form: form ? [box(q('input[id$="-name"]', form)), box(q('select', form)), box(q('input[id$="-price"]', form))] : null,
              tot: tot ? [...tot.children].filter((k) => vis(k) && k.textContent.trim()).map(box) : null,
              overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            };
          });
          const rtl = he;
          // reading order of a list of boxes: the same line -> right-to-left (HE) / left-to-right (EN); a wrapped part -> below
          const inOrder = (boxes) => {
            const b = (boxes || []).filter(Boolean);
            if (b.length < 2) return { ok: false, why: 'fewer than 2 parts shown' };
            for (let i = 1; i < b.length; i += 1) {
              const a = b[i - 1]; const n = b[i];
              const sameLine = Math.abs((a.y + a.h / 2) - (n.y + n.h / 2)) < Math.max(10, Math.min(a.h, n.h) / 2);
              const ok = sameLine ? (rtl ? n.cx < a.cx : n.cx > a.cx) : n.y > a.y;
              if (!ok) return { ok: false, at: i, a, n };
            }
            return { ok: true };
          };
          R.check(c, `the page direction is ${rtl ? 'rtl' : 'ltr'}`, g.dir === (rtl ? 'rtl' : 'ltr'), g.dir);
          const o1 = inOrder(g.bar); R.check(c, 'editor bar: Back -> the title -> More, in reading order', o1.ok, o1);
          if (g.head && g.head.length) { const o2 = inOrder(g.head); R.check(c, 'the column headings in reading order', o2.ok, o2); } else if (!mobile) R.check(c, 'the column headings are shown (wide)', false, 'no .qt-ih');
          const o3 = inOrder(g.row?.parts); R.check(c, 'a row: the name -> the sum -> its actions', o3.ok, o3);
          const nm = g.row?.parts?.[0]; const rb = g.row?.row;
          R.check(c, 'a row: the name sits at the row\'s start edge', !!nm && !!rb && (rtl ? rb.r - nm.r <= 24 : nm.x - rb.x <= 24), { name: nm, row: rb });
          const o4 = inOrder(g.hh); R.check(c, 'the room header: open/close -> the name -> the room total -> its actions', o4.ok, o4);
          const o5 = inOrder(g.form); R.check(c, 'the entry row: the name -> the pricing -> the price', o5.ok, o5);
          const o6 = inOrder(g.tot); R.check(c, 'the totals: the label -> the amount', o6.ok, o6);
          R.check(c, 'no sideways page overflow', g.overflow <= 1, g.overflow);
          await page.screenshot({ path: `${out}/rtl-${lang}-${width}.png`, fullPage: true }).catch(() => {});
          R.done(c);
        } catch (e) { R.fail(c.id, e); await page.screenshot({ path: `${out}/rtl-fail-${lang}-${width}.png` }).catch(() => {}); }
        await ctx.close();
      }
    }
  } finally { await browser.close(); }
  return R.finish(out);
}
