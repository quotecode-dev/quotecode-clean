// Owner console 2026-12-04 (night release A, typed): "מאשר שחרור א׳ במשימת הלילה: קטגוריית ההוצאה בשפת החשבון (כולל הוצאות ישנות,
// חלון העריכה והייצוא), הסתרת הסכומים בפס הכהה במסך הפיננסים בטלפון, שיקוף הגרף בפיננסים בעברית, סמל השעון בצד שמאל בעברית,
// הקישורים בדף הבית באנגלית צמודים ללוגו, הצעה במצב "שולם" בלי חלון חתימה - כולל שינוי ב-L-02, L-04, L-06, L-23 ו-L-24 ...".
// (The landing header guard lives in task16OwnerCorrections.regression.test.jsx.)
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expenseCategoryLabel, normalizeExpenseCategory, DEFAULT_EXPENSE_CATEGORY, EXPENSE_CATEGORY_VALUES } from './utils/expenseCategory';
import PublicQuote from './pages/PublicQuote';
import PublicQuoteEn from './pages/PublicQuoteEn';

vi.mock('./shared/supabase', () => ({ supabase: { rpc: vi.fn().mockResolvedValue({ error: null }) } }));

const read = (p) => readFileSync(p, 'utf8');

describe('1. the expense category in the account language', () => {
  it('the four list values read in Hebrew and in English', () => {
    expect(EXPENSE_CATEGORY_VALUES).toEqual(['Hosting / Cloud', 'Marketing', 'Tools / Software', 'Other']);
    expect(EXPENSE_CATEGORY_VALUES.map((v) => expenseCategoryLabel(v, true))).toEqual(['ענן ושרתים', 'שיווק ופרסום', 'כלים ותוכנות', 'אחר']);
    expect(EXPENSE_CATEGORY_VALUES.map((v) => expenseCategoryLabel(v, false))).toEqual(['Hosting / Cloud', 'Marketing', 'Tools / Software', 'Other']);
  });
  it('older rows read as the value they mean; an unknown value is shown as stored', () => {
    expect(expenseCategoryLabel('Cloud / Infrastructure', true)).toBe('ענן ושרתים');
    expect(expenseCategoryLabel('ענן / תשתית', false)).toBe('Hosting / Cloud');
    expect(expenseCategoryLabel('General', true)).toBe('אחר');
    expect(expenseCategoryLabel('other', false)).toBe('Other');
    expect(expenseCategoryLabel('שיווק ופרסום', false)).toBe('Marketing');
    expect(expenseCategoryLabel('Rent', true)).toBe('Rent');
    expect(expenseCategoryLabel(null, true)).toBe('');
    expect(normalizeExpenseCategory('Cloud / Infrastructure')).toBe('Hosting / Cloud');
    expect(normalizeExpenseCategory('Rent')).toBe(null);
  });
  it('the default is the first list value; the table, the edit window and the Excel export use the helper', () => {
    expect(DEFAULT_EXPENSE_CATEGORY).toBe('Hosting / Cloud');
    const dash = read('src/pages/Dashboard.jsx');
    expect(dash).toContain('const [expenseCategory, setExpenseCategory] = useState(DEFAULT_EXPENSE_CATEGORY);');
    expect(dash).not.toContain("'Cloud / Infrastructure'");
    // 2026-12-06 (Owner: "מאשר שחרור ממצא 4 ..."): the expenses go to Excel; the category is written by the same helper in the account's
    // language (the market decides, as in the clients and catalog exports)
    expect(dash).toContain('rows: rows.map((e) => [typeof e.description === \'string\' ? e.description : \'\', expenseCategoryLabel(e.category, local),');
    expect(read('src/components/FinancesTab.jsx')).toContain('{expenseCategoryLabel(exp.category, isHebrew)}</td>');
    expect(read('src/components/EditExpenseModal.jsx')).toContain('setCategory(normalizeExpenseCategory(expense.category) || expense.category || DEFAULT_EXPENSE_CATEGORY);');
  });
});

describe('2-4. finances header, chart, time field', () => {
  const css = read('src/index.css');
  it('2. the phone header of the finances screen hides the all-time totals', () => {
    expect(css).toContain('@media (max-width: 768px) { body:has(.fin-exp-titlebar) .dash-header-stats { display: none !important; } }');
    expect(read('src/components/FinancesTab.jsx')).toContain('className="fin-exp-titlebar"');
  });
  it('3. the yearly chart is mirrored in Hebrew only', () => {
    const fin = read('src/components/FinancesTab.jsx');
    expect(fin).toContain('<XAxis dataKey="name" reversed={isHebrew}');
    expect(fin).toContain("<YAxis width={78} orientation={isHebrew ? 'right' : 'left'}");
    expect(fin).toContain('margin={isHebrew ? { top: 5, right: 0, left: 15, bottom: 20 } : { top: 5, right: 15, left: 0, bottom: 20 }}');
    expect(fin).toContain("direction: isHebrew ? 'rtl' : 'ltr' }} />");
    expect(fin).toContain("dir=\"ltr\" data-chart-lang={isHebrew ? 'he' : 'en'}>");
    expect(fin).toContain('reverseDirection={{ x: isHebrew, y: false }}');
    expect(fin).toContain("color: NEON.textPrimary, direction: isHebrew ? 'rtl' : 'ltr', textAlign: isHebrew ? 'right' : 'left' }}");
    expect(css).toContain('[data-chart-lang="he"] .recharts-legend-item { margin-right: 0 !important; margin-left: 10px !important; }');
    expect(css).toContain('[data-chart-lang="he"] .recharts-legend-item .recharts-surface { margin-right: 0 !important; margin-left: 4px !important; }');
    expect(fin.indexOf('{isHebrew && <Bar key="expenses" dataKey="Expenses" name="הוצאות"')).toBeLessThan(fin.indexOf('{chartIncomeCurrencies.map((cur, i) => ('));
    expect(fin.indexOf('{!isHebrew && <Bar key="expenses" dataKey="Expenses" name="Expenses"')).toBeGreaterThan(fin.indexOf('{chartIncomeCurrencies.map((cur, i) => ('));
  });
  it('4. the Hebrew arrival-time clock sits at the end (left); a disabled field still hides it', () => {
    expect(css).toContain('#sq-service-time[data-lang="he"] { position: relative; }');
    expect(css).toContain('#sq-service-time[data-lang="he"]::-webkit-calendar-picker-indicator { position: absolute; left: 10px; top: 50%; transform: translateY(-50%); margin: 0; }');
    expect(css).toContain('#sq-service-time:disabled::-webkit-calendar-picker-indicator { display: none; }');
    expect(read('src/components/ServiceScheduleFields.jsx')).toContain("data-lang={isHebrew ? 'he' : 'en'} disabled={disabled || !v.date} style={timeAtom} />");
  });
});

function quoteData(quote) {
  return {
    quote: { id: 'a29b1fbb-f2ca-427d-88b2-6198d138eb89', quote_number: 100801, status: 'sent', signature: null, tax_rate: 0.18, client_type: 'private', is_owner_viewing: false, subtotal: 1000, total: 1180, ...quote },
    business: { business_name: 'Test Business' }, client: { full_name: 'Test Client' },
    items: [{ id: 'i1', description: 'Synthetic item', quantity: 1, unit_price: 1000, total_price: 1000 }], attachments: [],
  };
}

describe('6. a quote marked paid shows no signing panel (L-24)', () => {
  it('HE: paid without a signature - done, approved only, no signature claim, no "signed" chip', () => {
    const { container } = render(<MemoryRouter><PublicQuote quoteData={quoteData({ status: 'paid' })} /></MemoryRouter>);
    expect(screen.queryByText('חתימת לקוח לאישור ההצעה:')).not.toBeInTheDocument();
    expect(screen.getByTestId('pq-approval-paid-unsigned').textContent).toBe('✓ הצעת המחיר אושרה.');
    expect(screen.queryByText(/ונחתמה/)).not.toBeInTheDocument();
    expect(screen.queryByText('החתימה הדיגיטלית התקבלה')).not.toBeInTheDocument();
    expect(container.querySelector('[data-testid="pq-header-signed"]')).toBeNull();
  });
  it('EN: paid without a signature - the same', () => {
    const { container } = render(<MemoryRouter><PublicQuoteEn quoteData={quoteData({ status: 'paid' })} /></MemoryRouter>);
    expect(screen.queryByText('Client Signature to Approve This Quote:')).not.toBeInTheDocument();
    expect(screen.getByTestId('pq-approval-paid-unsigned').textContent).toBe('✓ This quote has been approved.');
    expect(screen.queryByText(/approved and signed/)).not.toBeInTheDocument();
    expect(screen.queryByText('The digital signature was received')).not.toBeInTheDocument();
    expect(container.querySelector('[data-testid="pq-header-signed"]')).toBeNull();
  });
  it('a sent quote still shows the signing panel (HE + EN)', () => {
    render(<MemoryRouter><PublicQuote quoteData={quoteData({})} /></MemoryRouter>);
    expect(screen.getByText('חתימת לקוח לאישור ההצעה:')).toBeInTheDocument();
    render(<MemoryRouter><PublicQuoteEn quoteData={quoteData({})} /></MemoryRouter>);
    expect(screen.getByText('Client Signature to Approve This Quote:')).toBeInTheDocument();
  });
  it('the smart page does not keep polling a paid quote', () => {
    expect(read('src/components/SmartPublicQuote.jsx')).toContain("&& state.dto?.quote?.status !== 'paid'");
  });
});
