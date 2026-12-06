// Owner console 2026-12-06, typed:
// "מאשר תיקון השם ההפוך ומשפט הייצוא בתנאי השימוש, כולל שינוי ב-L-14, L-17 ו-L-19, שחרור עד הלייב ומראה בטסט"
// 1. A name with English letters and numbers reads exactly as typed in a Hebrew screen: the client "File mxbp0dt7 768" read
//    "768 7File mxbp0dt" in the editor title (each number box jumped to the other side of the English letters).
// 2. The Terms (section 9) say what the export really does: quote history to a CSV file that opens in Excel, expense reports to an Excel file.
import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import EllipsisText from './components/EllipsisText';
import Terms from './pages/Terms';
import { MemoryRouter } from 'react-router-dom';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (rel) => fs.readFileSync(path.join(here, rel), 'utf8');
const box = (text, dir = 'rtl') => { render(<EllipsisText className="bx" dir={dir} text={text} />); return document.querySelector('.bx'); };
const nums = (el) => [...el.querySelectorAll('.pf-ell-num')].map((n) => n.textContent);

describe('a name with English letters and numbers reads as typed (06/12)', () => {
  afterEach(() => cleanup());
  it.each(['rtl', 'ltr'])('"File mxbp0dt7 768" is one left-to-right piece with its number boxes inside (%s screen)', (dir) => {
    const el = box('File mxbp0dt7 768', dir);
    const ltr = el.querySelectorAll('.pf-ell-ltr');
    expect(ltr.length).toBe(1);
    expect(ltr[0].getAttribute('dir')).toBe('ltr');
    expect(ltr[0].textContent).toBe('File mxbp0dt7 768');
    expect(nums(ltr[0])).toEqual(['0', '7', '768']);
    expect(el.textContent).toBe('File mxbp0dt7 768');
    expect(el.getAttribute('data-full-text')).toBe('File mxbp0dt7 768');
  });
  it('a Hebrew name with an English part keeps the Hebrew outside the piece; every number is still one box', () => {
    const el = box('דירה Apt 12 קומה 3');
    expect([...el.querySelectorAll('.pf-ell-ltr')].map((n) => n.textContent)).toEqual(['Apt 12']);
    expect(nums(el)).toEqual(['12', '3']);
    expect(el.textContent).toBe('דירה Apt 12 קומה 3');
  });
  it('a text without both an English letter and a number renders exactly as before', () => {
    let el = box('חברת הניהול ברחוב הרצל 120, דירה 3/4');
    expect(el.querySelector('.pf-ell-ltr')).toBeNull();
    expect(nums(el)).toEqual(['120', '3/4']);
    cleanup();
    el = box('John Smith');
    expect(el.querySelector('.pf-ell-ltr')).toBeNull();
    expect(el.firstChild.innerHTML).toBe('John Smith');
    cleanup();
    el = box('משה כהן');
    expect(el.firstChild.innerHTML).toBe('משה כהן');
  });
  it('an e-mail with numbers stays one piece, the number box stays unbreakable', () => {
    const el = box('dan2024@mail.com');
    expect([...el.querySelectorAll('.pf-ell-ltr')].map((n) => n.textContent)).toEqual(['dan2024@mail.com']);
    expect(read('index.css')).toContain('.pf-ell-num { display: inline-block; }');
  });
});

describe('the Terms say what the export really does (06/12, L-14)', () => {
  afterEach(() => cleanup());
  it.each([
    [true, 'ניתן לייצא כיום את היסטוריית ההצעות לקובץ CSV שנפתח באקסל, ואת דוחות ההוצאות לקובץ אקסל.'],
    [false, 'Today you can export your quote history to a CSV file that opens in Excel, and your expense reports to an Excel file.'],
  ])('isHebrew=%s', (isHebrew, sentence) => {
    const { container } = render(<MemoryRouter><Terms isHebrew={isHebrew} /></MemoryRouter>);
    expect(container.textContent).toContain(sentence);
    expect(container.textContent).not.toMatch(/לקובצי CSV|to CSV files today/);
  });
  it('the legal date did not change', () => {
    const t = read('pages/Terms.jsx');
    expect(t).toContain("lastUpdated: 'עדכון אחרון: 3 בנובמבר 2026'");
    expect(t).toContain("lastUpdated: 'Last updated: November 3, 2026'");
  });
});
