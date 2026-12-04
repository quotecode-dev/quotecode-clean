// Owner console 2026-12-04 (night release A, typed): "קטגוריית ההוצאה בשפת החשבון (כולל הוצאות ישנות, חלון העריכה והייצוא)".
// One place for the expense category: the four stored values (the add form's option values) and their words in each language.
// Older rows hold other spellings (the old default 'Cloud / Infrastructure' / 'ענן / תשתית', the database default 'General',
// lowercase 'other') - they are read as the matching value; an unknown value is shown as it was stored.
export const EXPENSE_CATEGORY_VALUES = Object.freeze(['Hosting / Cloud', 'Marketing', 'Tools / Software', 'Other']);
export const DEFAULT_EXPENSE_CATEGORY = 'Hosting / Cloud';

const LABELS = Object.freeze({
  'Hosting / Cloud': { he: 'ענן ושרתים', en: 'Hosting / Cloud' },
  Marketing: { he: 'שיווק ופרסום', en: 'Marketing' },
  'Tools / Software': { he: 'כלים ותוכנות', en: 'Tools / Software' },
  Other: { he: 'אחר', en: 'Other' },
});

const OLDER = Object.freeze({
  'hosting / cloud': 'Hosting / Cloud',
  'cloud / infrastructure': 'Hosting / Cloud',
  'ענן / תשתית': 'Hosting / Cloud',
  'ענן ושרתים': 'Hosting / Cloud',
  marketing: 'Marketing',
  'שיווק ופרסום': 'Marketing',
  'tools / software': 'Tools / Software',
  'כלים ותוכנות': 'Tools / Software',
  other: 'Other',
  general: 'Other',
  'אחר': 'Other',
});

/** the stored value this category means, or null when it is not one we know */
export function normalizeExpenseCategory(value) {
  const s = String(value ?? '').trim();
  if (Object.prototype.hasOwnProperty.call(LABELS, s)) return s;
  return OLDER[s.toLowerCase()] || null;
}

/** the category in the account language; an unknown stored value is shown as it is */
export function expenseCategoryLabel(value, isHebrew) {
  const key = normalizeExpenseCategory(value);
  return key ? LABELS[key][isHebrew ? 'he' : 'en'] : String(value ?? '');
}
