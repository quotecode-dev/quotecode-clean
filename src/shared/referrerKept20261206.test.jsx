// Owner console 2026-12-06, typed: "מאשר תיקון שמירת מקור הביקור עד אישור המדידה, כולל שינוי ב-L-12, שחרור עד הלייב ומראה בטסט".
// Analytics 8/11-5/12 showed every visit as Direct: while the consent notice waited (or the country was not known yet) the measurement
// emptied the visit's referrer, so the first page view after "אישור מדידה" / Accept had none. The source is now kept until that page view;
// a private page (the app, a quote link) still empties it, and another site is still sent as its origin only.
import { describe, it, expect } from 'vitest';
import { syncMeasurement } from './siteAnalytics';

const win = (href) => { const u = new URL(href); return { location: { pathname: u.pathname, search: u.search, hash: u.hash, hostname: u.hostname, origin: u.origin } }; };
const doc = (referrer) => ({ title: 'T', referrer, createElement: () => ({}), head: { appendChild: () => {} } });
const lastView = (w) => w.dataLayer.map((a) => [...a]).filter((c) => c[0] === 'event' && c[1] === 'page_view').pop()[2];

describe('the visit keeps its source until the visitor accepts measurement (06/12)', () => {
  it('Hebrew site, Israel: the country first unknown, then the notice, then "אישור מדידה" - the page view says Google', () => {
    const w = win('https://www.tekango.com/he'); const d = doc('https://www.google.com/search?q=%D7%94%D7%A6%D7%A2%D7%AA');
    expect(syncMeasurement({ isHebrew: true, consent: null, region: null, win: w, doc: d, authContext: false })).toBe(false); // country not known yet
    expect(syncMeasurement({ isHebrew: true, consent: null, region: true, win: w, doc: d, authContext: false })).toBe(false); // the notice asks
    expect(syncMeasurement({ isHebrew: true, consent: 'granted', region: true, win: w, doc: d, authContext: false })).toBe(true);
    expect(lastView(w).page_referrer).toBe('https://www.google.com/');
    expect(JSON.stringify(w.dataLayer.map((a) => [...a]))).not.toMatch(/search\?q=/);
  });
  it('English site: the notice, a second public page, then Accept - the page view says Facebook (origin only)', () => {
    const w = win('https://www.tekango.com/en'); const d = doc('https://l.facebook.com/l.php?u=https%3A%2F%2Fwww.tekango.com&h=abc');
    expect(syncMeasurement({ isHebrew: false, consent: null, win: w, doc: d, authContext: false })).toBe(false);
    w.location.pathname = '/en/tools';
    expect(syncMeasurement({ isHebrew: false, consent: null, win: w, doc: d, authContext: false })).toBe(false);
    expect(syncMeasurement({ isHebrew: false, consent: 'granted', win: w, doc: d, authContext: false })).toBe(true);
    expect(lastView(w).page_referrer).toBe('https://l.facebook.com/');
    // the next public page of the same visit: the previous measured page, as before
    w.location.pathname = '/en/terms'; syncMeasurement({ isHebrew: false, consent: 'granted', win: w, doc: d, authContext: false });
    expect(lastView(w).page_referrer).toBe('https://www.tekango.com/en/tools');
  });
  it('a private page in between still empties it (the app, a quote link) - never the app address, never the old source', () => {
    const w = win('https://www.tekango.com/he'); const d = doc('https://www.youtube.com/');
    syncMeasurement({ isHebrew: true, consent: null, region: true, win: w, doc: d, authContext: false });
    w.location.pathname = '/dashboard';
    expect(syncMeasurement({ isHebrew: true, consent: null, region: true, win: w, doc: d, authContext: false })).toBe(false);
    w.location.pathname = '/he';
    expect(syncMeasurement({ isHebrew: true, consent: 'granted', region: true, win: w, doc: d, authContext: false })).toBe(true);
    expect(lastView(w).page_referrer).toBe('');
  });
  it('a declined choice sends nothing, whatever the source', () => {
    const w = win('https://www.tekango.com/he'); const d = doc('https://www.google.com/');
    expect(syncMeasurement({ isHebrew: true, consent: 'denied', region: true, win: w, doc: d, authContext: false })).toBe(false);
    expect(w.dataLayer).toBeUndefined();
  });
});
