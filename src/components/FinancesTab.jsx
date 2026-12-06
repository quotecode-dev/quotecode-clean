// ==============================================================================
// 🚨 PROFLOW HARD RULE: Strict dynamic routing, language enforcement & subscription limits (FinancesTab.jsx). Absolute ban on bypassing plan restrictions via URL manipulation.
// ==============================================================================

import { useState, useEffect } from 'react';
import { MoneyValue, NumericValue, CurrencyTotals } from './NumericValue';
import SketchChartIcon from './SketchChartIcon';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { ReceiptText, Download, Pencil, Trash2, Repeat, FileText, Wallet, TrendingDown, TrendingUp, BarChart2 } from 'lucide-react';
import { APP as NEON, appHeadingTextStyle as neonGlowTextStyle, APP_STATUS, RADIUS, SHADOW } from '../theme/neonTheme';
import { formatShortDate } from '../utils/shortDate';
import { QUOTE_CURRENCY_SYMBOLS } from '../utils/money';
import { expenseCategoryLabel } from '../utils/expenseCategory';

// PRODUCT_TRUTH_CAPABILITY: finance_views
export default function FinancesTab({
  financeReportType,
  setFinanceReportType,
  startDate,
  setStartDate,
  endDate,
  setEndDate,
  adminTotalQuotesCount,
  adminRevenueTotals,
  adminTotalExpenses,
  adminNetProfit,
  chartData,
  chartIncomeCurrencies = [],
  accountCurrency,
  filteredExpensesForReport,
  expenseDesc,
  setExpenseDesc,
  expenseAmount,
  setExpenseAmount,
  expenseCategory,
  setExpenseCategory,
  isRecurring,
  setIsRecurring,
  handleAddExpense,
  handleExportExpenses,
  setEditingExpense,
  handleDeleteExpense,
  isHebrew,
  sym,
  formatMoneyDisplay,
  t
}) {
  // חוק ברזל (Consolidated Open UI Corrections task, §I5): שדות-יצירת-
  // הוצאה לא נשארים מוצגים-לצמיתות בתוך שורת-הכלים של הרשימה - עוברים
  // ל-drawer שנפתח ע"י "הוסף הוצאה"/"Add Expense" ראשי אחד (סגול).
  // handleAddExpense (הקיים) עדיין מבצע את היצירה בפועל.
  const [showAddExpenseForm, setShowAddExpenseForm] = useState(false);
  // Owner console 2026-11-22 (law 49): on a phone the chart names every second month, ending at the last one, in both languages (the
  // automatic spacing picked 8 uneven Hebrew names against 6 English ones)
  const PHONE_Q = '(max-width: 560px)';
  const [isPhone, setIsPhone] = useState(() => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(PHONE_Q).matches);
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia(PHONE_Q); const on = () => setIsPhone(mq.matches); on();
    mq.addEventListener?.('change', on); return () => mq.removeEventListener?.('change', on);
  }, []);
  const kpiStart = isHebrew ? 'right' : 'left';
  const phoneMonthTicks = isPhone && Array.isArray(chartData) ? chartData.filter((_, i) => (chartData.length - 1 - i) % 2 === 0).map((d) => d.name) : undefined;

  // QA 2026-10-25 (C1): the drawer closes only after the expense was saved - a failed save keeps it open with the typed values
  const handleAddExpenseSubmit = (e) => {
    e.preventDefault();
    Promise.resolve(handleAddExpense(e)).then((saved) => { if (saved !== false) setShowAddExpenseForm(false); });
  };

  // חוק ברזל (§I3 - real defect found and fixed): chartData (Dashboard.jsx)
  // בונה כל נקודת-נתון עם מפתחות אנגליים קבועים בלבד ({ name, Income,
  // Expenses }) - ללא שום ענף isHebrew. ה-<Bar dataKey> הקודם כאן החליף
  // לעומת זאת למפתחות עבריים ('הכנסות'/'הוצאות') כש-isHebrew===true -
  // מפתחות שלא קיימים בכלל על אובייקטי-הנתון, כך שב-Hebrew כל עמודות-
  // התרשים היו מגיעות ל-undefined/0 תמיד, גם כשקיימים נתונים אמיתיים.
  // תוקן: dataKey נשאר קבוע ותואם את הנתון האמיתי (Income/Expenses),
  // ואילו name (prop נפרד שכבר תומך בו Recharts, לתצוגת legend/tooltip
  // בלבד) הוא שנושא את התרגום - כך שהערך המוצג תמיד אמיתי בשתי השפות.
  // IRON-MARKET-004: income is one series per persisted quote currency (Income_ILS, Income_USD, ...) - never one mixed series.
  const hasChartData = Array.isArray(chartData) && chartData.some((d) => Number(d.Expenses || 0) > 0
    || Object.keys(d).some((k) => k.startsWith('Income_') && Number(d[k] || 0) > 0));
  // Owner 2026-10-18 ("להחזיר את כל מה ששונה ללא אישור שלי") #16: four clearly different income colours again (the 2nd and 3rd were two near-identical teals)
  const INCOME_FILLS = ['#22c55e', '#0ea5e9', '#8b5cf6', '#f59e0b'];
  const revenueMulti = (adminRevenueTotals?.groups?.length || 0) > 1 || (adminRevenueTotals?.unknownCount || 0) > 0;
  const netProfitComputable = adminNetProfit !== null && adminNetProfit !== undefined;
  const netProfitTone = !netProfitComputable ? NEON.textMuted : (adminNetProfit >= 0 ? NEON.emerald : NEON.red);

  // חוק ברזל (Task F item 5): מגדיר מפורשות שכרטיסי-ה-KPI (adminTotalRevenue
  // וכו', הבנויים מ-filteredQuotesForReport/filteredExpensesForReport)
  // מתייחסים אך ורק לתקופה הנבחרת בבורר שמעליהם - בשונה מהתרשים
  // ("סקירה שנתית", שכבר מתויג-נכון ובלתי-תלוי בבורר). לא תרגום חדש: כל
  // תווית כאן היא בדיוק אותו טקסט הקיים כבר בכל <option> של הבורר למעלה.
  const periodLabelByType = {
    monthly: isHebrew ? 'חודשי' : 'Monthly',
    quarterly: isHebrew ? 'רבעוני' : 'Quarterly',
    'half-yearly': isHebrew ? 'חצי שנתי' : 'Half-Yearly',
    yearly: isHebrew ? 'שנתי' : 'Yearly',
    custom: isHebrew ? 'טווח מותאם' : 'Custom Range'
  };
  const currentPeriodLabel = periodLabelByType[financeReportType] || periodLabelByType.monthly;

  return (
    <div className="pf-screen pf-work-screen" style={{ background: NEON.bgCard, padding: '18px', borderRadius: RADIUS.lg, border: 'none', boxShadow: SHADOW.sm }}>
      {/* חוק ברזל (§I1): כותרת פיננסים/Finances + טקסט-תומך על הכנסות/
          הוצאות/רווחיות, עם בורר-תקופה קומפקטי מיושר לצד הכותרת (לא שורה
          נפרדת). */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '4px', flexWrap: 'wrap', gap: '10px' }}>
        <h2 style={{ fontSize: '1.1rem', fontWeight: '800', margin: 0, display: 'flex', alignItems: 'center', gap: '8px', ...neonGlowTextStyle }}>
          {/* Owner console 2026-10-18, typed: "שהסמל יהיה כמו הכותרת בסיידבר": the title carries the sidebar's own Finances icon */}
          <SketchChartIcon size={18} style={{ color: NEON.textSecondary }} />
          {isHebrew ? 'פיננסים' : 'Finances'}
        </h2>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <select
            value={financeReportType}
            onChange={(e) => setFinanceReportType(e.target.value)}
            style={{ padding: '6px 10px', borderRadius: RADIUS.sm, border: `1px solid ${NEON.borderStrong}`, background: NEON.bgInput, fontSize: '0.78rem', fontWeight: '700', color: NEON.textPrimary }}
          >
            <option value="monthly">{isHebrew ? 'חודשי' : 'Monthly'}</option>
            <option value="quarterly">{isHebrew ? 'רבעוני' : 'Quarterly'}</option>
            <option value="half-yearly">{isHebrew ? 'חצי שנתי' : 'Half-Yearly'}</option>
            <option value="yearly">{isHebrew ? 'שנתי' : 'Yearly'}</option>
            <option value="custom">{isHebrew ? 'טווח מותאם' : 'Custom Range'}</option>
          </select>
        </div>
      </div>
      <p style={{ margin: '0 0 16px', fontSize: '0.8rem', color: NEON.textSecondary }}>
        {isHebrew ? 'מעקב אחר הכנסות, הוצאות ורווחיות העסק' : 'Track your business income, expenses, and profitability'}
      </p>

      {financeReportType === 'custom' && (
        <div className="pf-m-surface" style={{ background: NEON.bgCard, padding: '10px', borderRadius: '10px', marginBottom: '16px', display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap', border: `1px solid ${NEON.border}` }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '600', color: NEON.textSecondary, marginBottom: '3px' }}>{isHebrew ? 'מתאריך:' : 'Start Date:'}</label>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} style={{ padding: '5px 8px', border: `1px solid ${NEON.borderStrong}`, borderRadius: '6px', background: NEON.bgInput, color: NEON.textPrimary, fontSize: '0.8rem' }} />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '600', color: NEON.textSecondary, marginBottom: '3px' }}>{isHebrew ? 'עד תאריך:' : 'End Date:'}</label>
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} style={{ padding: '5px 8px', border: `1px solid ${NEON.borderStrong}`, borderRadius: '6px', background: NEON.bgInput, color: NEON.textPrimary, fontSize: '0.8rem' }} />
          </div>
        </div>
      )}

      {/* Owner console 2026-11-22 (law 49): a KPI amount (an LTR-isolated atom) sits at the card's start, under its label, as the count -
          right in Hebrew, left in English; the figures and the symbol side stay as IRON-NUMERIC-001 */}
      <div className="pf-screen-body">
      {/* חוק ברזל (§I2): ארבעה כרטיסי-מדד עקביים, מבנה-כרטיס משותף אחד,
          צבע סמנטי בלבד (סגול=נייטרלי/מותג, ירוק=חיובי, אדום=שלילי). */}
      <div className="pf-m-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px', marginBottom: '20px' }}>
        <div className="pf-m-surface pf-m-surface--accent pf-kpi-card" style={{ background: NEON.bgCard, padding: '14px', borderRadius: '10px', border: `1px solid ${NEON.border}`, borderRight: isHebrew ? `3px solid ${NEON.violet}` : 'none', borderLeft: isHebrew ? 'none' : `3px solid ${NEON.violet}` }}>
          <div style={{ fontSize: '0.75rem', color: NEON.textSecondary, fontWeight: '600', marginBottom: '3px', display: 'flex', alignItems: 'center', gap: '5px' }}><FileText size={12} color={NEON.violetLight} />{t.totalQuotes}</div>
          <div style={{ fontSize: '1.25rem', fontWeight: '800', color: NEON.textPrimary }}>{adminTotalQuotesCount}</div>
        </div>
        <div className="pf-m-surface pf-m-surface--accent pf-kpi-card" style={{ background: NEON.bgCard, padding: '14px', borderRadius: '10px', border: `1px solid ${NEON.border}`, borderRight: isHebrew ? `3px solid ${NEON.emerald}` : 'none', borderLeft: isHebrew ? 'none' : `3px solid ${NEON.emerald}` }}>
          <div style={{ fontSize: '0.75rem', color: NEON.textSecondary, fontWeight: '600', marginBottom: '3px', display: 'flex', alignItems: 'center', gap: '5px' }}><Wallet size={12} color={NEON.emerald} />{t.totalRevenue}</div>
          <div className="pf-money pf-kpi-money" style={{ fontSize: '1.25rem', fontWeight: '800', textAlign: kpiStart, color: NEON.emerald }}>
            <CurrencyTotals className={revenueMulti ? 'pf-kpi-currencies' : ''} totals={adminRevenueTotals} formatMoneyDisplay={formatMoneyDisplay} emptyCurrency={accountCurrency} isHebrew={isHebrew} />
          </div>
        </div>
        <div className="pf-m-surface pf-m-surface--accent pf-kpi-card" style={{ background: NEON.bgCard, padding: '14px', borderRadius: '10px', border: `1px solid ${NEON.border}`, borderRight: isHebrew ? `3px solid ${NEON.red}` : 'none', borderLeft: isHebrew ? 'none' : `3px solid ${NEON.red}` }}>
          <div style={{ fontSize: '0.75rem', color: NEON.textSecondary, fontWeight: '600', marginBottom: '3px', display: 'flex', alignItems: 'center', gap: '5px' }}><TrendingDown size={12} color={NEON.red} />{t.totalExpenses}</div>
          <div className="pf-money pf-kpi-money" style={{ fontSize: '1.25rem', fontWeight: '800', textAlign: kpiStart, color: NEON.red }}>{sym}{formatMoneyDisplay(adminTotalExpenses)}</div>
        </div>
        <div className="pf-m-surface pf-m-surface--accent pf-kpi-card" style={{ background: NEON.bgCard, padding: '14px', borderRadius: '10px', border: `1px solid ${NEON.border}`, borderRight: isHebrew ? `3px solid ${netProfitTone}` : 'none', borderLeft: isHebrew ? 'none' : `3px solid ${netProfitTone}` }}>
          <div style={{ fontSize: '0.75rem', color: NEON.textSecondary, fontWeight: '600', marginBottom: '3px', display: 'flex', alignItems: 'center', gap: '5px' }}><TrendingUp size={12} color={netProfitTone} />{t.netProfit}</div>
          {netProfitComputable ? (
            <div className="pf-money pf-kpi-money" style={{ fontSize: '1.25rem', fontWeight: '800', textAlign: kpiStart, color: netProfitTone }}>{sym}{formatMoneyDisplay(adminNetProfit)}</div>
          ) : (
            // IRON-MARKET-004: revenue spans several currencies (or a quote has no valid currency) - no conversion, so no number
            <div className="pf-kpi-money pf-kpi-money--na" data-net-profit="not-computable" style={{ fontSize: '0.8rem', fontWeight: '600', color: NEON.textSecondary }}>
              {isHebrew ? 'לא ניתן לחשב: ההכנסות בכמה מטבעות' : 'Not computable: revenue is in several currencies'}
            </div>
          )}
        </div>
      </div>

      {/* חוק ברזל (Task F item 5): כיתוב זעיר ולא-פולשני מתחת לכרטיסי ה-KPI
          שמבהיר את התקופה שהם משקפים - ללא שינוי בשום חישוב. */}
      <p style={{ margin: '-12px 0 16px', fontSize: '0.75rem', color: NEON.textMuted, textAlign: isHebrew ? 'right' : 'left' }}>
        {isHebrew ? `נתונים לתקופה: ${currentPeriodLabel}` : `Figures for: ${currentPeriodLabel}`}
      </p>

      {/* חוק ברזל (§I3): תרשים אמיתי כשיש נתונים; מצב-ריק קומפקטי ומכוון
          כשאין (לא צירי-תרשים ריקים וגדולים). */}
      <div className="pf-m-surface" style={{ background: NEON.bgCard, padding: '12px', borderRadius: '10px', border: `1px solid ${NEON.border}`, marginBottom: '20px', height: hasChartData ? '260px' : 'auto' }} dir="ltr" data-chart-lang={isHebrew ? 'he' : 'en'}>
         <h2 style={{ fontSize: '0.9rem', fontWeight: '800', margin: 0, marginBottom: '12px', textAlign: isHebrew ? 'right' : 'left', ...neonGlowTextStyle }}>{isHebrew ? 'סקירה שנתית - הכנסות מול הוצאות' : 'Yearly Overview - Income vs Expenses'}</h2>
         {hasChartData ? (
           <ResponsiveContainer width="100%" height="100%">
             {/* Owner console 2026-12-04 (night release A, typed "שיקוף הגרף בפיננסים בעברית"): in Hebrew the months run right to
                 left (January on the right) and the amounts axis sits on the right; English unchanged */}
             <BarChart data={chartData} margin={isHebrew ? { top: 5, right: 0, left: 15, bottom: 20 } : { top: 5, right: 15, left: 0, bottom: 20 }}>
               <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={NEON.divider} />
               <XAxis dataKey="name" reversed={isHebrew} stroke={NEON.textMuted} tick={{ fill: NEON.textMuted, fontSize: 12 }} {...(phoneMonthTicks ? { ticks: phoneMonthTicks, interval: 0 } : {})} />
               <YAxis width={78} orientation={isHebrew ? 'right' : 'left'} stroke={NEON.textMuted} tick={{ fill: NEON.textMuted, fontSize: 12 }} />
               <Tooltip
                 formatter={(value, _name, item) => {
                   const cur = String(item?.dataKey || '').startsWith('Income_') ? String(item.dataKey).slice(7) : null;
                   return cur ? `${QUOTE_CURRENCY_SYMBOLS[cur]}${formatMoneyDisplay(value, cur)}` : `${sym}${formatMoneyDisplay(value)}`;
                 }}
                 reverseDirection={{ x: isHebrew, y: false }}
                 contentStyle={{ background: NEON.bgElevated, border: `1px solid ${NEON.borderStrong}`, borderRadius: '8px', color: NEON.textPrimary, direction: isHebrew ? 'rtl' : 'ltr', textAlign: isHebrew ? 'right' : 'left' }}
                 labelStyle={{ color: NEON.textPrimary }}
               />
               <Legend wrapperStyle={{ paddingTop: '8px', fontSize: '0.75rem', color: NEON.textSecondary, direction: isHebrew ? 'rtl' : 'ltr' }} />
               {/* the legend and the bars inside each month are mirrored too: in Hebrew the expenses bar is drawn first (left of the
                   income bars), the legend runs right to left; the legend and tooltip sort their items themselves, unchanged */}
               {isHebrew && <Bar key="expenses" dataKey="Expenses" name="הוצאות" fill={NEON.red} radius={[3, 3, 0, 0]} />}
               {chartIncomeCurrencies.map((cur, i) => (
                 <Bar key={cur} dataKey={`Income_${cur}`} name={`${isHebrew ? 'הכנסות' : 'Income'} ${QUOTE_CURRENCY_SYMBOLS[cur]}`} fill={INCOME_FILLS[i % INCOME_FILLS.length]} radius={[3, 3, 0, 0]} />
               ))}
               {!isHebrew && <Bar key="expenses" dataKey="Expenses" name="Expenses" fill={NEON.red} radius={[3, 3, 0, 0]} />}
             </BarChart>
           </ResponsiveContainer>
         ) : (
           <div dir={isHebrew ? 'rtl' : 'ltr'} style={{ textAlign: isHebrew ? 'right' : 'left', padding: '18px 4px 6px', color: NEON.textMuted, fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
             <BarChart2 size={18} color={NEON.textMuted} strokeWidth={1.5} style={{ flexShrink: 0, opacity: 0.6 }} />
             {isHebrew ? 'אין עדיין נתונים לתקופה שנבחרה' : 'No data for the selected period yet'}
           </div>
         )}
      </div>

      <div className="pf-m-surface" style={{ background: NEON.bgCard, padding: '16px', borderRadius: '10px', border: `1px solid ${NEON.border}`, marginBottom: '16px' }}>
          {/* חוק ברזל (§I4): "הוסף הוצאה"/"Add Expense" סגול-ראשי; הייצוא (לאקסל מ-05/12)
              נשאר משני-ניטרלי ולא שולט בשורה. */}
          <div className="fin-exp-titlebar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
            <h2 style={{ fontSize: '1rem', fontWeight: '800', margin: 0, ...neonGlowTextStyle }}>{t.expensesManagement}</h2>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {/* PRODUCT_TRUTH_CAPABILITY: expense_csv */}
              <button
                onClick={handleExportExpenses}
                style={{ background: NEON.bgCardAlt, color: NEON.textSecondary, border: `1px solid ${NEON.borderStrong}`, padding: '7px 12px', borderRadius: RADIUS.sm, cursor: 'pointer', fontWeight: '600', fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
              >
                <Download size={13} strokeWidth={2.5} />
                {isHebrew ? 'ייצוא לאקסל' : 'Export to Excel'}
              </button>
              {/* PRODUCT_TRUTH_CAPABILITY: expenses */}
              <button
                type="button"
                onClick={() => setShowAddExpenseForm((prev) => !prev)}
                aria-expanded={showAddExpenseForm}
                style={{ background: NEON.gradient, color: 'white', border: 'none', padding: '7px 14px', borderRadius: RADIUS.sm, cursor: 'pointer', fontWeight: '700', fontSize: '0.78rem', boxShadow: NEON.glowSoft, display: 'inline-flex', alignItems: 'center', gap: '5px' }}
              >
                <ReceiptText size={14} strokeWidth={2.4} />
                {t.addExpenseBtn}
              </button>
            </div>
          </div>

          {/* חוק ברזל (§I5): drawer מכוון (לא מוצג-לצמיתות) - description/
              category/amount/recurring/Save/Cancel יחד, ללא כפתור-שליחה
              תלוש בשורה נפרדת. אדום עדיין מייצג הוצאה (הערך עצמו/הכפתור-
              הישן) - הכפתור-הראשי-ליצירה עצמו הפך לסגול (§I6). */}
          {showAddExpenseForm && (
            <form onSubmit={handleAddExpenseSubmit} style={{ display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap', alignItems: 'flex-end', background: NEON.bgCardAlt, border: `1px solid ${NEON.border}`, borderRadius: RADIUS.sm, padding: '12px' }}>
              <div style={{ flex: '2 1 160px' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: NEON.textSecondary, marginBottom: '4px' }}>{isHebrew ? 'תיאור' : 'Description'}</label>
                <input
                  type="text"
                  placeholder={isHebrew ? 'לדוגמה: אירוח שרת' : 'e.g. Server hosting'}
                  value={expenseDesc}
                  onChange={(e) => setExpenseDesc(e.target.value)}
                  required
                  autoFocus
                  style={{ width: '100%', padding: '7px 10px', border: `1px solid ${NEON.borderStrong}`, borderRadius: RADIUS.sm, boxSizing: 'border-box', textAlign: isHebrew ? 'right' : 'left', fontSize: '0.8rem', background: NEON.bgInput, color: NEON.textPrimary }}
                />
              </div>
              <div style={{ flex: '1 1 110px' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: NEON.textSecondary, marginBottom: '4px' }}>{isHebrew ? 'קטגוריה' : 'Category'}</label>
                <select
                  value={expenseCategory}
                  onChange={(e) => setExpenseCategory(e.target.value)}
                  style={{ width: '100%', padding: '7px 10px', border: `1px solid ${NEON.borderStrong}`, borderRadius: RADIUS.sm, background: NEON.bgInput, color: NEON.textPrimary, boxSizing: 'border-box', fontSize: '0.8rem' }}
                >
                  <option value="Hosting / Cloud">{isHebrew ? 'ענן ושרתים' : 'Hosting / Cloud'}</option>
                  <option value="Marketing">{isHebrew ? 'שיווק ופרסום' : 'Marketing'}</option>
                  <option value="Tools / Software">{isHebrew ? 'כלים ותוכנות' : 'Tools / Software'}</option>
                  <option value="Other">{isHebrew ? 'אחר' : 'Other'}</option>
                </select>
              </div>
              <div style={{ flex: '1 1 90px' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: NEON.textSecondary, marginBottom: '4px' }}>{isHebrew ? 'סכום' : 'Amount'}</label>
                <input
                  type="number"
                  step="0.01"
                  placeholder={isHebrew ? 'סכום' : 'Amount'}
                  value={expenseAmount}
                  onChange={(e) => setExpenseAmount(e.target.value)}
                  required
                  style={{ width: '100%', padding: '7px 10px', border: `1px solid ${NEON.borderStrong}`, borderRadius: RADIUS.sm, boxSizing: 'border-box', fontSize: '0.8rem', background: NEON.bgInput, color: NEON.textPrimary }}
                />
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', cursor: 'pointer', fontWeight: '600', color: NEON.textSecondary, flexShrink: 0, padding: '7px 0' }}>
                <input type="checkbox" checked={isRecurring} onChange={(e) => setIsRecurring(e.target.checked)} />
                {isHebrew ? 'הוצאה חודשית קבועה' : 'Recurring monthly'}
              </label>
              <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                {/* PRODUCT_TRUTH_CAPABILITY: expenses */}
                <button type="submit" style={{ background: NEON.gradient, color: 'white', border: 'none', padding: '8px 16px', borderRadius: RADIUS.sm, fontWeight: '700', fontSize: '0.8rem', cursor: 'pointer', boxShadow: NEON.glowSoft }}>
                  {isHebrew ? 'שמירה' : 'Save'}
                </button>
                {/* PRODUCT_TRUTH_DECORATIVE: cancels/closes the inline 'Add Expense' form without saving */}
                <button type="button" onClick={() => setShowAddExpenseForm(false)} style={{ background: NEON.bgCardAlt, color: NEON.textSecondary, border: `1px solid ${NEON.borderStrong}`, padding: '8px 16px', borderRadius: RADIUS.sm, fontWeight: '700', fontSize: '0.8rem', cursor: 'pointer' }}>
                  {isHebrew ? 'ביטול' : 'Cancel'}
                </button>
              </div>
            </form>
          )}

          {/* חוק ברזל (§I7, מורחב ב-Task F item 4): מצב-ריק מכוון כשאין
              הוצאות בתקופה - קומפקטי כבר מקודם, כעת מוסיף גם רמז-פעולה
              קצר (ללא ריפוד/גובה נוסף משמעותי) המפנה ל"הוסף הוצאה"
              הקיים ממש מעל, לא כפתור/action חדש. */}
          {filteredExpensesForReport.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '28px 16px', color: NEON.textMuted, fontSize: '0.85rem', border: `1px dashed ${NEON.border}`, borderRadius: RADIUS.sm }}>
              {isHebrew ? 'אין הוצאות בתקופה הנבחרת.' : 'No expenses in this period.'}
              <div style={{ fontSize: '0.75rem', marginTop: '4px', color: NEON.textMuted, opacity: 0.8 }}>
                {isHebrew ? `לחצו על "${t.addExpenseBtn}" כדי להוסיף אחת.` : `Click "${t.addExpenseBtn}" to add one.`}
              </div>
            </div>
          ) : (
            <div className="fin-exp-wrap" style={{ overflowX: 'auto' }}>
              {/* Owner console 2026-11-22: on a phone every expense is a card that fits the width (no sideways scroll, no cut column); the total
                column is as wide as its amount (IRON-NUMERIC-001 keeps the amount on the physical right-edge axis) - fin-exp-* in index.css */}
              <table className="fin-exp-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: isHebrew ? 'right' : 'left', minWidth: '380px' }}>
                <thead className="fin-exp-head">
                  <tr style={{ borderBottom: `2px solid ${NEON.border}`, color: NEON.textSecondary, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    <th style={{ padding: '6px' }}>{t.description}</th>
                    <th style={{ padding: '6px' }}>{isHebrew ? 'קטגוריה' : 'Category'}</th>
                    <th style={{ padding: '6px' }}>{isHebrew ? 'סוג' : 'Type'}</th>
                    <th style={{ padding: '6px' }}>{isHebrew ? 'תאריך' : 'Date'}</th>
                    <th style={{ padding: '6px', textAlign: 'right', width: '1%', whiteSpace: 'nowrap' }}>{t.total}</th>
                    <th style={{ padding: '6px' }}>{t.actions}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredExpensesForReport.map((exp) => (
                    <tr key={exp.id} className="fin-exp-row" style={{ borderBottom: `1px solid ${NEON.divider}`, fontSize: '0.8rem' }}>
                      <td className="fin-exp-desc" style={{ padding: '8px 6px', fontWeight: '400', color: NEON.textPrimary }}>{exp.description}</td>
                      <td className="fin-exp-cat" style={{ padding: '8px 6px', color: NEON.textSecondary }}>{expenseCategoryLabel(exp.category, isHebrew)}</td>
                      <td className="fin-exp-type" style={{ padding: '8px 6px', color: NEON.textSecondary }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          {exp.is_recurring && <Repeat size={11} color={NEON.violetLight} />}
                          {exp.is_recurring ? (isHebrew ? 'קבועה' : 'Recurring') : (isHebrew ? 'חד פעמית' : 'One-time')}
                        </span>
                      </td>
                      <td className="fin-exp-date" style={{ padding: '8px 6px', color: NEON.textSecondary }}><NumericValue data-date="expense">{formatShortDate(exp.expense_date, isHebrew ? 'Local' : 'International')}</NumericValue></td>
                      <td className="fin-exp-amt" style={{ padding: '8px 6px', textAlign: 'right', width: '1%', whiteSpace: 'nowrap' }}><MoneyValue slot symbol={sym} text={formatMoneyDisplay(exp.amount)} data-testid="expense-row-amount" style={{ color: NEON.red, fontWeight: '400' }} /></td>
                      <td className="fin-exp-act" style={{ padding: '8px 6px', display: 'flex', gap: '4px', alignItems: 'center' }}>
                        {/* PRODUCT_TRUTH_CAPABILITY: expenses */}
                        <button
                          onClick={() => setEditingExpense(exp)}
                          style={{ background: NEON.buttonTint, color: NEON.button, border: 'none', padding: '3px 6px', borderRadius: '4px', cursor: 'pointer', fontWeight: '600', fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '3px' }}
                        >
                          <Pencil size={12} color={NEON.button} strokeWidth={2.5} />
                          {isHebrew ? 'עריכה' : 'Edit'}
                        </button>
                        {/* חוק ברזל (§K, real defect found+fixed): {t.delete}
                            הוחלף בתווית נקודתית - אותה תקלה שכבר תוקנה
                            ב-ClientsTab.jsx/ServicesCatalog.jsx. */}
                        {/* PRODUCT_TRUTH_CAPABILITY: expenses */}
                        <button
                          onClick={() => handleDeleteExpense(exp.id, exp.description)}
                          style={{ background: APP_STATUS.error.bg, color: NEON.red, border: 'none', padding: '3px 6px', borderRadius: '4px', cursor: 'pointer', fontWeight: '400', fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '3px' }}
                        >
                          <Trash2 size={12} color={NEON.red} strokeWidth={2.5} />
                          {isHebrew ? 'מחיקה' : 'Delete'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </div>
      </div>
    </div>
  );
}
