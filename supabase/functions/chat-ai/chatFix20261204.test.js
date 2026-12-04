// Owner console 2026-12-04 (night release B, typed): "מאשר שחרור ב׳ במשימת הלילה: תיקון שלוש התשובות החלקיות בצ׳אט, כולל שינוי ב-L-14
// ו-L-17, העלאת פונקציית הצ׳אט לייצור, שחרור עד הלייב, מראה בטסט ובדיקה חוזרת של 60 השאלות באתר".
// The 60-question audit (C:/tekango-ops/chat-audit-1124) left three partial answers: he-20 (marking paid, without "only approved /
// signed"), en-25 (a follow-up for a hot quote, the Statistics description only), en-26 (holidays, "Yes - Calendar exists ...").
// Review (test-qa agent a3748238e81f5d71d, read-only) cases are included: a follow-up TASK, plain task questions, the payment gate,
// more Hebrew verb forms, Shabbat wordings, and the Shabbat tint that cannot be hidden.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { classifyCapabilityIntent, CALENDAR_HOLIDAY_QUESTION, calendarHolidayAnswer, HOW_QUESTION } from './capabilityTruth.ts';
import { classifyPaymentIntent } from './paymentTruth.ts';
import { howToStepsForCapability, howToStepsById } from './howToTruth.ts';
import { AI_FACTS } from './aiFacts.generated.ts';

const index = () => readFileSync('supabase/functions/chat-ai/index.ts', 'utf8');

describe('he-20: marking that the client paid', () => {
  it.each([
    ['איך מסמנים שהלקוח שילם?'],
    ['איך לסמן שהלקוח שילם'],
    ['איך אני מסמנת שהלקוחה שילמה?'],
    ['How do I mark that the client paid?'],
    ['איך מסמנים הצעה כשולמה?'],
  ])('%s -> quote_status, not the payment answer', (q) => {
    expect(classifyCapabilityIntent(q)).toBe('quote_status');
    expect(classifyPaymentIntent(q)).toBe(false);
  });

  it('the payment gate leaves "the client paid the payment" to the quote status', () => {
    expect(classifyPaymentIntent('איך מסמנים שהלקוח שילם את התשלום?')).toBe(false);
  });

  it('the steps are the paid marking: the ⋯ menu for an approved / signed quote, the edit route otherwise, manual, no receipt (HE + EN)', () => {
    const he = howToStepsForCapability('quote_status', 'איך מסמנים שהלקוח שילם?', true, AI_FACTS.howTo, true);
    expect(he.startsWith('כשהלקוח שילם: סימון התשלום:')).toBe(true);
    expect(he).toContain('"סימון כשולמה" רק בהצעה שאושרה או שהלקוח חתם עליה');
    expect(he).toContain('ב"מצב ההצעה" בוחרים "שולמה"');
    expect(he).toContain('לא גובה את התשלום ולא מפיקה קבלה');
    const en = howToStepsForCapability('quote_status', 'How do I mark that the client paid?', false, AI_FACTS.howTo, false);
    expect(en.startsWith('When the client has paid: marking the payment:')).toBe(true);
    expect(en).toContain('"Mark as paid" only for a quote that is approved or signed by the client');
    expect(en).toContain('in "Quote status" choose "Paid"');
  });

  it('a general status question keeps the status steps (which carry the lock truth)', () => {
    expect(howToStepsForCapability('quote_status', 'How do I change the quote status?', false, AI_FACTS.howTo, false))
      .toMatch(/^Marking a quote's status \(Sent, Approved, Paid\):/);
    expect(howToStepsForCapability('quote_status', 'How do I mark the quote as paid?', false, AI_FACTS.howTo, false))
      .toMatch(/^Marking a quote's status \(Sent, Approved, Paid\):/);
    expect(howToStepsForCapability('quote_status', 'איך משנים את מצב ההצעה לנשלחה?', true, AI_FACTS.howTo, true))
      .toMatch(/^סימון מצב הצעה \(נשלחה, אושרה, שולמה\):/);
  });
});

describe('en-25: a follow-up task for a hot quote', () => {
  it.each([
    ['How do I create a follow-up for a hot quote?', 'quote_statistics'],
    ['איך יוצרים משימת מעקב להצעה חמה?', 'quote_statistics'],
    ['How do I create a follow-up task for a hot quote?', 'manual_tasks'],
    ['איך יוצרים משימה למעקב אחרי הצעה חמה?', 'manual_tasks'],
  ])('%s -> %s, a how question the follow-up steps cover', (q, id) => {
    expect(classifyCapabilityIntent(q)).toBe(id);
    expect(HOW_QUESTION.test(q)).toBe(true);
    expect(/follow[\s-]?up|מעקב/i.test(q)).toBe(true);
    if (id === 'manual_tasks') expect(/\bhot quotes?\b|הצע(ה|ות) חמ(ה|ות)/i.test(q)).toBe(true);
  });

  it('the follow-up steps in Hebrew and English', () => {
    const he = howToStepsById('hot_quote_follow_up', true, AI_FACTS.howTo, true);
    expect(he.startsWith('משימת מעקב להצעה חמה:')).toBe(true);
    expect(he).toContain('"הצעות חמות"');
    expect(he).toContain('"יצירת משימת מעקב"');
    const en = howToStepsById('hot_quote_follow_up', false, AI_FACTS.howTo, false);
    expect(en.startsWith('A follow-up task for a hot quote:')).toBe(true);
    expect(en).toContain('"Statistics"');
    expect(en).toContain('"Hot quotes"');
    expect(en).toContain('"Create follow-up task"');
    expect(en).toContain('nothing is created before you save');
  });

  it('the entry is picked only by its id - plain task questions keep the task steps', () => {
    expect(AI_FACTS.howTo.find((e) => e.id === 'hot_quote_follow_up').capabilityIds).toEqual([]);
    expect(howToStepsForCapability('dashboard_overview', 'How do I create a new task?', false, AI_FACTS.howTo, false)).toMatch(/^Tasks:/);
    expect(howToStepsForCapability('dashboard_overview', 'How do I create tasks on the dashboard?', false, AI_FACTS.howTo, false)).not.toMatch(/hot quote/i);
    expect(howToStepsForCapability('dashboard_overview', 'איך יוצרים משימה חדשה?', true, AI_FACTS.howTo, true)).toMatch(/^משימות:/);
  });

  it('the chat uses the follow-up steps for Statistics, and for a task question that names a hot quote', () => {
    const src = index();
    expect(src).toContain("const followUpAnswer = truthStatus === 'AVAILABLE' && HOW_QUESTION.test(lastUserMessage) && /follow[\\s-]?up|מעקב/i.test(lastUserMessage)");
    expect(src).toContain("&& (capabilityId === 'quote_statistics' || (capabilityId === 'manual_tasks' && /\\bhot quotes?\\b|הצע(ה|ות) חמ(ה|ות)/i.test(lastUserMessage)))");
    expect(src).toContain("? howToStepsById('hot_quote_follow_up', isHebrew, AI_FACTS.howTo, marketIL) : '';");
    expect(src).toContain('const stepsAnswer = holidayAnswer || followUpAnswer || (!steps ?');
  });
});

describe('en-26: does the calendar show holidays', () => {
  it.each([
    ['Does the calendar show holidays?'],
    ['Does the calendar show public holidays?'],
    ['Does the calendar show Shabbat?'],
    ['האם היומן מציג חגים?'],
    ['רואים שבתות ביומן?'],
    ['רואים את החג ביומן?'],
  ])('%s -> calendar, a holiday question', (q) => {
    expect(classifyCapabilityIntent(q)).toBe('calendar');
    expect(CALENDAR_HOLIDAY_QUESTION.test(q)).toBe(true);
  });

  it('a calendar question without holidays is not a holiday question', () => {
    for (const q of ['Is there a calendar?', 'איפה היומן?', 'How do I open the calendar?', 'מה רואים ביומן?']) expect(CALENDAR_HOLIDAY_QUESTION.test(q)).toBe(false);
  });

  it('HE / EN matrix: international "No" first; Israeli "Yes" with the hide button (Shabbat stays)', () => {
    const intlHe = calendarHolidayAnswer(true, false); const intlEn = calendarHolidayAnswer(false, false);
    expect(intlHe.startsWith('לא — בחשבון בינלאומי היומן לא מציג חגים.')).toBe(true);
    expect(intlEn.startsWith('No - the calendar does not show public holidays in an international account.')).toBe(true);
    for (const a of [intlHe, intlEn]) expect(a).not.toMatch(/^(Yes|כן)/);
    const ilHe = calendarHolidayAnswer(true, true); const ilEn = calendarHolidayAnswer(false, true);
    expect(ilHe.startsWith('כן — בחשבון ישראלי היומן מציג שבתות, חגים וימי מנוחה רשמיים בישראל')).toBe(true);
    expect(ilHe).toContain('את החגים וימי המנוחה אפשר להסתיר בכפתור „חגים וימי מנוחה בישראל”');
    expect(ilEn.startsWith('Yes - in an Israeli account the calendar shows Shabbat, holidays and official rest days in Israel')).toBe(true);
    expect(ilEn).toContain('The holidays and rest days can be hidden with the “Israeli holidays and rest days” button');
    for (const a of [intlHe, ilHe]) expect(a).toContain('„יומן”');
    for (const a of [intlEn, ilEn]) expect(a).toContain('“Calendar”');
    // the button label is the real one
    expect(readFileSync('src/components/CalendarTab.jsx', 'utf8')).toContain("L(['חגים וימי מנוחה בישראל', 'Israeli holidays and rest days'])");
  });

  it('the chat answers a holiday question about the available calendar with the market answer first', () => {
    const src = index();
    expect(src).toContain("capabilityId === 'calendar' && truthStatus === 'AVAILABLE' && CALENDAR_HOLIDAY_QUESTION.test(lastUserMessage)");
    expect(src).toContain('? calendarHolidayAnswer(isHebrew, marketIL)');
  });
});
