// Owner console 2026-12-05 (night task, typed): "מאשר משימת לילה: תיקון ממצאים 1-4 מסבב 5/12 כולל שינוי ב-L-02, L-24 ו-L-27, כפתור "ייצוא
// לאקסל" בהוצאות, ושחרור עד הלייב ומראה בטסט" - the guards of findings 1-3 (finding 4, the expense export, is held: its button text is also
// in the chat's fact file, which ships inside the server functions - outside tonight's line).
import { describe, it, expect, vi, afterEach } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PublicQuote from './pages/PublicQuote';
import PublicQuoteEn from './pages/PublicQuoteEn';
import { syncMoneyBox } from './quoteDocument/useAmountAxis';
import { HERO_FILM } from './components/landing/heroFilm';

vi.mock('./shared/supabase', () => ({ supabase: { rpc: vi.fn().mockResolvedValue({ error: null }) } }));

const read = (p) => readFileSync(p, 'utf8');
afterEach(() => { cleanup(); vi.restoreAllMocks(); document.body.innerHTML = ''; document.head.innerHTML = ''; });

function quoteData(quote) {
  return {
    quote: { id: 'a29b1fbb-f2ca-427d-88b2-6198d138eb89', quote_number: 100801, status: 'sent', signature: null, tax_rate: 0.18, client_type: 'private', is_owner_viewing: false, subtotal: 1000, total: 1180, ...quote },
    business: { business_name: 'Test Business' }, client: { full_name: 'Test Client' },
    items: [{ id: 'i1', description: 'Synthetic item', quantity: 1, unit_price: 1000, total_price: 1000 }], attachments: [],
  };
}
const SIG = 'data:image/png;base64,iVBORw0KGgo=';

describe('1. a quote set to "approved" without a signature (L-24)', () => {
  it('HE: approved only - no signature claim, no "signed" chip, no signing panel', () => {
    const { container } = render(<MemoryRouter><PublicQuote quoteData={quoteData({ status: 'approved' })} /></MemoryRouter>);
    expect(screen.getByTestId('pq-approval-paid-unsigned').textContent).toBe('✓ הצעת המחיר אושרה.');
    expect(screen.queryByText(/ונחתמה/)).not.toBeInTheDocument();
    expect(screen.queryByText('חתימת לקוח לאישור ההצעה:')).not.toBeInTheDocument();
    expect(container.querySelector('[data-testid="pq-header-signed"]')).toBeNull();
  });
  it('EN: the same', () => {
    const { container } = render(<MemoryRouter><PublicQuoteEn quoteData={quoteData({ status: 'approved' })} /></MemoryRouter>);
    expect(screen.getByTestId('pq-approval-paid-unsigned').textContent).toBe('✓ This quote has been approved.');
    expect(screen.queryByText(/approved and signed/)).not.toBeInTheDocument();
    expect(screen.queryByText('Client Signature to Approve This Quote:')).not.toBeInTheDocument();
    expect(container.querySelector('[data-testid="pq-header-signed"]')).toBeNull();
  });
  it('a signed quote is unchanged - "approved and signed" in both languages', () => {
    render(<MemoryRouter><PublicQuote quoteData={quoteData({ status: 'approved', signature: SIG })} /></MemoryRouter>);
    expect(screen.getByText('✓ הצעת המחיר אושרה ונחתמה.')).toBeInTheDocument();
    expect(screen.queryByTestId('pq-approval-paid-unsigned')).toBeNull();
    cleanup();
    render(<MemoryRouter><PublicQuoteEn quoteData={quoteData({ status: 'approved', signature: SIG })} /></MemoryRouter>);
    expect(screen.getByText('✓ This quote has been approved and signed.')).toBeInTheDocument();
    expect(screen.queryByTestId('pq-approval-paid-unsigned')).toBeNull();
  });
  it('both pages share the one rule (paid or approved, no signature)', () => {
    for (const f of ['src/pages/PublicQuote.jsx', 'src/pages/PublicQuoteEn.jsx']) {
      expect(read(f)).toContain("const paidUnsigned = (quote.status === 'paid' || quote.status === 'approved') && !quote.signature;");
    }
  });
});

describe('2. the Hebrew "סה״כ" header starts on its amounts\' right line (L-27)', () => {
  const table = (dir) => {
    document.head.innerHTML = '<style>th.pq-th-total { padding-left: 12px; padding-right: 0; font-size: 12px; }</style>';
    document.body.innerHTML = `<div class="pq-page" dir="${dir}"><div class="pq-card"><table class="pq-commercial-table"><thead><tr><th class="pq-th-total" style="direction: ${dir}">סה״כ</th></tr></thead><tbody><tr><td class="pq-td-total"><span class="pf-money">₪1,000.00</span></td></tr></tbody></table></div></div>`;
    const th = document.querySelector('th.pq-th-total'); const money = document.querySelector('.pf-money');
    th.getBoundingClientRect = () => ({ left: 0, right: 200, width: 200 }); Object.defineProperty(th, 'clientWidth', { value: 200, configurable: true });
    money.getBoundingClientRect = () => ({ left: 12, right: 110, width: 98 });
    vi.spyOn(document, 'createRange').mockImplementation(() => ({ selectNodeContents() {}, getBoundingClientRect: () => ({ width: 38 }) }));
    return { card: document.querySelector('.pq-card'), th };
  };
  it('Hebrew: the shift = the amount box minus the header text, in em of the header (each medium adds its own cell edge in the CSS)', () => {
    const { card, th } = table('rtl');
    syncMoneyBox(card);
    expect(th.style.getPropertyValue('--pq-th-total-shift')).toBe(`${((98 - 38) / 12).toFixed(4)}em`); // the box (98) minus the text (38)
    expect(th.style.paddingLeft).toBe('');
  });
  it('English: unchanged (no shift, no inline padding)', () => {
    const { card, th } = table('ltr');
    syncMoneyBox(card);
    expect(th.style.getPropertyValue('--pq-th-total-shift')).toBe('');
    expect(th.style.paddingLeft).toBe('');
  });
  it('a header wider than the amount box gets no shift (the amounts never move for it)', () => {
    const { card, th } = table('rtl');
    document.querySelector('.pf-money').getBoundingClientRect = () => ({ left: 12, right: 42, width: 30 });
    syncMoneyBox(card);
    expect(th.style.getPropertyValue('--pq-th-total-shift')).toBe('');
  });
  it('never more than the room left in the header cell (no second line)', () => {
    const { card, th } = table('rtl');
    Object.defineProperty(th, 'clientWidth', { value: 80 }); // 80 - 12 padding - 38 text - 1 = 29px of room, the box would want 60
    syncMoneyBox(card);
    expect(th.style.getPropertyValue('--pq-th-total-shift')).toBe(`${(29 / 12).toFixed(4)}em`);
    expect(th.style.getPropertyValue('--pq-th-total-text')).toBe(`${(38 / 12).toFixed(4)}em`);
  });
  it('the CSS: screen (and the Direct PDF) = 12px + the shift; native Print = the shared cell padding + a spacer of the shift; Hebrew only', () => {
    const css = read('src/quoteDocument/quoteDocument.css');
    expect(css).toContain("@media screen {\n  .pq-page.pq-page[dir='rtl'] .pq-card.pq-card table.pq-commercial-table.pq-commercial-table th.pq-th-total { padding-left: calc(12px + var(--pq-th-total-shift, 0px)) !important; }\n}");
    expect(css).toContain("@media print {\n  .pq-page[dir='rtl'] .pq-card .pq-commercial-table th.pq-th-total::after { content: ''; display: inline-block; width: max(0px, min(var(--pq-th-total-shift, 0px), 100% - var(--pq-th-total-text, 0px) - 1px)); }\n}");
  });
  it('the amounts keep their one box (IRON-NUMERIC-001): the box rule is untouched', () => {
    expect(read('src/quoteDocument/quoteDocument.css')).toContain(".pq-page[dir='rtl'] .pq-card .pq-commercial-table td.pq-td-total .pf-money {\n  display: inline-block !important;\n  box-sizing: border-box;\n  text-align: right !important;\n  min-width: calc(var(--pq-money-box-n, 0) * 1em) !important;\n}");
  });
});

describe('3. the English hero card is the mirror of the Hebrew one (L-02)', () => {
  const css = read('src/components/landing/landing.css');
  it('the photo flipped, the copy frame and the phone on the page-centre side, the entrance mirrored - English only', () => {
    expect(css).toContain(".tl-landing[dir='ltr'] .tl-hero-scene-photo img { left: auto; right: 6%; transform: scaleX(-1); }");
    expect(css).toContain(".tl-landing[dir='ltr'] .tl-hero-sequence-copy,\n.tl-landing[dir='ltr'] .tl-hero-sequence-phone { left: auto; right: 2.5%; }");
    expect(css).toContain(".tl-landing[dir='ltr'] .tl-hero-sequence-phone { transform-origin: 45% 54%; animation-name: tl-hero-phone-phase-ltr; }");
    expect(css).toContain("  .tl-landing[dir='ltr'] .tl-hero-sequence-copy { right: 3%; }\n  .tl-landing[dir='ltr'] .tl-hero-sequence-phone { right: 1%; }");
    expect(css).toContain("  .tl-landing[dir='ltr'] .tl-hero-sequence-phone { animation: none; }");
    // the Hebrew card keeps its rules
    expect(css).toContain('.tl-hero-sequence-copy,\n.tl-hero-sequence-phone {\n  position: absolute;\n  z-index: 2;\n  left: 2.5%;\n  width: 56%;\n}');
  });
  it('the English phone picture is the new one (turned toward the page centre); the film geometry was measured on it; Hebrew unchanged', () => {
    expect(HERO_FILM.en.size).toEqual([920, 1296]);
    expect(HERO_FILM.en.matrix3d).toBe('matrix3d(0.94510008,-0.04541348,0,0.0000706862,0.14348202,0.90117857,0,-0.0000114356,0,0,1,0,39.0000,56.9000,0,1)');
    expect(HERO_FILM.en.islandBox).toEqual({ x: 236, y: 46, w: 174, h: 60 });
    expect(HERO_FILM.he.matrix3d).toBe('matrix3d(0.82561809,0.01205320,0,-0.0000774909,-0.17119555,0.81285920,0,-0.0000442154,0,0,1,0,234.7000,172.1000,0,1)');
    expect(existsSync('public/assets/landing/hero-phone-en.webp')).toBe(true);
    expect(existsSync('public/assets/landing/hero-film-island-en.png')).toBe(true);
  });
});
