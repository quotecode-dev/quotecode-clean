// Task 21 - "AI smart quote" draft dialog (opened by the AI choice of the new-quote menu, on top of the blank quote form).
// The user describes the job; the server (ai-quote-draft) proposes quote LINES; the user reviews them, unticks what does not fit and
// explicitly applies the rest to the UNSAVED form, where every line stays editable. Nothing is saved, issued or sent here.
// Prices: only lines matched to the user's own catalog carry that catalog price; every other line arrives without a price and the form
// asks for it. When the function is not available on this server the dialog says so plainly and offers manual entry / the AI chat.
// Task 33 (contract v2): the review shows, per line, the description, quantity, unit, where the quantity comes from (the user's text /
// a shown calculation / an implied single piece), the price source (verified catalog row / unverified price unit / none) and what is
// missing - plus the user's own text, the clarification questions and any written measure no line uses. Every line is editable; a ticked
// line without a positive quantity blocks "add" until the user fills or unticks it. A unit change drops a catalog price (its price unit
// was verified only for the server's unit). Apply runs once per draft.
// Task 34 (contract v3): each line also shows the part of the user's own text it comes from; a quantity the server could not bind to that
// part arrives empty with an explicit "could not verify" note - the user enters it.
// Owner console 2026-10-19 (voice assistant; "שזה ייושם גם בהצעת AI החכמה"): the description can be dictated (a microphone under the
// field adds the spoken text to it), and the draft's clarification questions can be answered by voice - the answer is added to the
// description and the draft is generated again. Shown only when the Dashboard passes `transcribe` and the browser can record.
import { Fragment, useEffect, useRef, useState } from 'react';
import { isolateSizes } from '../utils/sizeIsolate';
import { X, Sparkles, Check, Mic, Square } from 'lucide-react';
import useVoiceRecorder from '../hooks/useVoiceRecorder';
import AiModalHeader from './AiModalHeader';
import { APP as NEON } from '../theme/neonTheme';
import { MAX_DESCRIPTION_CHARS, MIN_DESCRIPTION_CHARS, draftUnitsForMarket } from '../../supabase/functions/_shared/aiQuoteDraft.js';
import { getProfessionalUnitLabel } from '../utils/professionalQuoteItem';
import { groupWord, roomLabel } from '../utils/quoteGroups';
import { draftPlaceRows, draftPlacePath } from '../utils/aiQuoteDraftClient';
import { smartPackUsageText, smartPackUsedUpText } from '../utils/smartPackUsage';

const positiveQuantity = (v) => {
  const n = Number(String(v ?? '').trim().replace(',', '.'));
  return String(v ?? '').trim() !== '' && Number.isFinite(n) && n > 0 && n <= 100000 ? Math.round(n * 100) / 100 : null;
};
// Task 34 extension (Owner AI specification, section ד): for a line whose quantity is missing AND whose unit is unknown, quantity and unit
// are decided TOGETHER - the unit starts unchosen and must be an explicit choice ("no unit" included) before the line can be added.
const toEditable = (line) => ({ ...line, description: isolateSizes(line.description), quantityInput: line.quantity != null ? String(line.quantity) : '', edited: false, original: line,
  unitChosen: line.quantity != null || line.unit != null,
  // Owner 2026-11-22 (the simplify sketch, item 10): the line's own price field - filled when the server sent a price (catalog / the user's text)
  priceInput: line.unitPrice != null ? String(line.unitPrice) : '', priceEdited: false });
// the price field: digits with up to 2 decimals (thousands commas dropped while typing); empty or a lone "." = no price
const priceOf = (v) => { const s = String(v ?? '').trim(); if (!s || s === '.') return null; const n = Number(s); return Number.isFinite(n) ? Math.round(n * 100) / 100 : null; };

const COPY = {
  he: {
    title: 'הצעת מחיר חכמה עם AI',
    intro: 'תארו את העבודה במילים שלכם. ה-AI יציע פריטים להצעה, ואתם תבדקו ותחליטו מה להוסיף.',
    label: 'מה העבודה?',
    placeholder: 'לדוגמה: החלפת 3 חלונות אלומיניום בסלון, כולל פירוק החלונות הישנים והתקנת רשתות',
    generate: 'יצירת טיוטה עם AI',
    generating: 'ה-AI מכין טיוטה…',
    manual: 'מילוי ידני',
    // Owner console 2026-11-05 (typed, L-07 / L-09 / L-29): opened as "עריכה חכמה" from the quote row - the copy makes clear it edits THIS quote
    editTitle: (q) => (q ? `עריכה חכמה — הצעה ${q}` : 'עריכה חכמה של ההצעה'),
    editIntro: 'תארו מה להוסיף, לשנות או למחוק בהצעה הזו - שורות, כמויות, מחירים, הערות או הנחה. הבינה תציע את השינויים, ושום דבר לא משתנה עד שתאשרו.',
    editLabel: 'מה להוסיף או לשנות בהצעה הזו?',
    editPlaceholder: 'לדוגמה: הוסיפו פירוק והרכבה של ארון מטבח, או שורת הנחה של 10%',
    editGenerate: 'הצעת פריטים עם AI',
    tooShort: `כתבו לפחות ${MIN_DESCRIPTION_CHARS} תווים על העבודה.`,
    reviewTitle: 'טיוטה מוצעת — בדקו לפני שמוסיפים',
    reviewHint: 'סמנו את הפריטים שמתאימים ותקנו תיאור, כמות או יחידה לפי הצורך. אחרי ההוספה אפשר לערוך כל פריט בטופס. שום דבר לא נשמר עד שתשמרו את ההצעה.',
    yourText: 'התיאור שלכם',
    subject: 'נושא מוצע',
    itemText: 'תיאור הפריט',
    qty: 'כמות',
    unit: 'יחידה',
    noUnit: 'ללא יחידה',
    chooseUnit: 'בחרו יחידה',
    blockedLines: (names) => `כדי להוסיף את הפריטים הבאים, השלימו בהם כמות ויחידה: ${names}. אפשר גם לבטל את הסימון שלהם.`,
    goToField: 'מעבר לשדה',
    againLoses: 'תיקנתם פריטים בטיוטה הזו. תיאור חדש יבטל את התיקונים. להמשיך?',
    againConfirm: 'כן, לתיאור חדש',
    againKeep: 'להישאר בטיוטה',
    // Owner 2026-11-22 (the simplify sketch, item 10): every line has the user's own price, as in the quote from a file
    ownPrice: 'המחיר שלכם',
    unitPricePh: 'מחיר ליחידה',
    addToCatalog: 'להוסיף לקטלוג?',
    // Owner console 2026-11-16 (typed: "מאשר שאלת כן/לא בהצעה החכמה כשההתאמה לקטלוג לא בטוחה: "האם זה המוצר X?" ...")
    isThisProduct: (name) => `האם זה המוצר „${name}”?`,
    yes: 'כן',
    no: 'לא',
    unitUnverified: (name) => `הפריט ״${name}״ נמצא בקטלוג, אבל לא ברור אם יחידת התמחור שלו תואמת ליחידה הזו. יש להזין מחיר.`,
    basis: { stated: 'הכמות מהתיאור', derived: (d) => `הכמות חושבה מהתיאור: ${d}`, implied_single: 'כמות 1 משתמעת מהתיאור - בדקו', edited: 'הכמות עודכנה ידנית' },
    missingLabel: 'חסר',
    missingQuantity: 'כמות',
    unverified: 'לא הצלחנו לאמת מול התיאור לאיזו עבודה שייכת הכמות — בדקו והזינו אותה',
    ambiguous: 'בתיאור מופיעות כמה כמויות שיכולות להתאים לשורה זו — בחרו והזינו את הכמות הנכונה',
    evidence: 'מהתיאור',
    questions: 'כדי להשלים את ההצעה',
    unassigned: (list) => `מידות מהתיאור שלא שויכו לאף פריט: ${list}. בדקו שלא חסר פריט.`,
    needQuantity: 'השלימו כמות בכל פריט מסומן (או בטלו את הסימון שלו) לפני ההוספה.',
    apply: (n) => `הוספה להצעה (פריטים מסומנים: ${n})`,
    // Owner console 2026-11-06 (release B): changes to the open quote
    applyChanges: 'החלת השינויים בהצעה',
    changesTitle: 'שינויים בהצעה הקיימת',
    structureTitle: 'המבנה המוצע',
    identicalNo: 'נפרדות',
    identicalUnclear: 'נפרדות, עד שתענו על השאלה',
    placeOf: 'מקום',
    changeQty: 'כמות', changeUnit: 'יחידה', changePrice: 'מחיר', changeDesc: 'תיאור', instead: 'במקום',
    changeDelete: 'מחיקת השורה', notesAppend: 'הוספה להערות', notesReplace: 'ההערות יוחלפו ב', notesClear: 'מחיקת ההערות',
    discount: 'הנחה',
    again: 'תיאור אחר',
    cancel: 'ביטול',
    openChat: 'שאלו את צ׳אט ה-AI',
    dictate: 'הכתבה בקול',
    stopDictate: (s) => `עצירה ושימוש בהקלטה (0:${String(s).padStart(2, '0')})`,
    transcribing: 'ממיר את הדיבור לטקסט…',
    answerByVoice: 'מענה בקול לשאלות',
    voiceCut: `הטקסט ארוך מדי, ולכן נכנסו רק ${MAX_DESCRIPTION_CHARS.toLocaleString('en-US')} התווים הראשונים. הסוף לא נכנס - אפשר לקצר ולהכתיב שוב.`,
    voiceErrors: { mic_denied: 'אין גישה למיקרופון. אפשר לאשר גישה בהגדרות הדפדפן, או להקליד.', failed: 'לא הצלחתי להבין את ההקלטה. אפשר לנסות שוב או להקליד.', limit: 'היתרה בחכם פלוס לחודש הזה לא מספיקה לקול. היא מתחדשת בתחילת החודש הבא. אפשר להמשיך בהקלדה.', smart_pack: 'הצ׳אט הקולי וההכתבה הם חלק מחכם פלוס. אפשר להוסיף אותו בחלון המסלולים.' },
    errors: {
      not_deployed: 'שירות טיוטות ה-AI עדיין לא מותקן בשרת הזה. אפשר למלא את ההצעה ידנית או לשאול את העוזר החכם בצ׳אט.',
      // Owner 2026-10-23 (morning report item 10): a busy server answers without the browser headers too - never called "not installed"
      service_unreachable: 'שירות טיוטות ה-AI לא ענה הפעם, אף שהשרת זמין. ייתכן שהוא עמוס. נסו שוב בעוד רגע, או מלאו את ההצעה ידנית.',
      too_long: 'לא התקבלה טיוטה שלמה, כנראה כי התיאור ארוך מדי לטיוטה אחת. נסו לקצר אותו או לחלק את העבודה לכמה הצעות.',
      unavailable: 'לא הצלחנו להתחבר לשרת. בדקו את החיבור לאינטרנט ונסו שוב, או מלאו את ההצעה ידנית.',
      offline: 'אין חיבור לאינטרנט. התחברו ונסו שוב, או מלאו את ההצעה ידנית.',
      server_error: 'שירות טיוטות ה-AI נתקל בשגיאה בשרת. נסו שוב מאוחר יותר, או מלאו את ההצעה ידנית.',
      provider: 'שירות ה-AI עמוס או אינו זמין זמנית. נסו שוב בעוד רגע, או מלאו את ההצעה ידנית.',
      no_items: 'לא נמצאו פריטים בתיאור. נסו לפרט יותר מה העבודה כוללת.',
      market_unresolved: 'כדי ליצור טיוטה צריך קודם להשלים את אזור העסק בהגדרות העסק.',
      // Owner 2026-10-20 (typed L-17 approval): the AI smart quote is SMART PACK once the plan system is enforced
      smart_pack_required: 'ההצעה החכמה עם AI היא חלק מחכם פלוס. אפשר להוסיף אותו בחלון המסלולים, או למלא את ההצעה ידנית.',
      // Owner console 2026-11-06 (typed night-task approval): the month's SMART PACK usage is used up (the usage meter)
      budget_exhausted: smartPackUsedUpText(true),
      unauthenticated: 'החיבור לחשבון פג. התחברו מחדש ונסו שוב.',
      invalid: `התיאור צריך להיות באורך ${MIN_DESCRIPTION_CHARS}–${MAX_DESCRIPTION_CHARS} תווים.`,
      failed: 'משהו השתבש ביצירת הטיוטה. נסו שוב, או מלאו את ההצעה ידנית.',
    },
  },
  en: {
    title: 'AI smart quote',
    intro: 'Describe the job in your own words. The AI suggests quote items, and you check and decide what to add.',
    label: 'What is the job?',
    placeholder: 'e.g. Replace 3 aluminium windows in the living room, including removing the old windows and fitting screens',
    generate: 'Create a draft with AI',
    generating: 'The AI is preparing a draft…',
    manual: 'Manual entry',
    editTitle: (q) => (q ? `Smart edit — quote ${q}` : 'Smart edit of this quote'),
    editIntro: 'Describe what to add, change or remove in this quote - lines, quantities, prices, notes or a discount. The AI suggests the changes, and nothing changes until you approve.',
    editLabel: 'What to add or change in this quote?',
    editPlaceholder: 'e.g. Add removing and refitting a kitchen cabinet, or a 10% discount line',
    editGenerate: 'Suggest items with AI',
    tooShort: `Write at least ${MIN_DESCRIPTION_CHARS} characters about the job.`,
    reviewTitle: 'Suggested draft — check before adding',
    reviewHint: 'Tick the items that fit and correct the description, quantity or unit where needed. After adding, every item stays editable in the form. Nothing is saved until you save the quote.',
    yourText: 'Your description',
    subject: 'Suggested subject',
    itemText: 'Item description',
    qty: 'Qty',
    unit: 'Unit',
    noUnit: 'No unit',
    chooseUnit: 'Choose a unit',
    blockedLines: (names) => `To add, complete the quantity and unit of: ${names} — or untick them.`,
    goToField: 'Go to the field',
    againLoses: 'You changed items in this draft. A new description discards those changes. Continue?',
    againConfirm: 'Yes, new description',
    againKeep: 'Stay in this draft',
    ownPrice: 'Your price',
    unitPricePh: 'Unit price',
    addToCatalog: 'Add to the catalog?',
    isThisProduct: (name) => `Is this the product “${name}”?`,
    yes: 'Yes',
    no: 'No',
    unitUnverified: (name) => `Found “${name}” in your catalog, but its price unit is not confirmed for this unit — enter a price`,
    basis: { stated: 'Quantity from your description', derived: (d) => `Calculated from your description: ${d}`, implied_single: 'Quantity 1 is implied by the description - check it', edited: 'Changed by you' },
    missingLabel: 'Missing',
    missingQuantity: 'quantity',
    unverified: 'We could not verify against your description which job this quantity belongs to — check it and enter it',
    ambiguous: 'Your description has several quantities that could fit this line — pick and enter the right one',
    evidence: 'From your description',
    questions: 'To complete the quote',
    unassigned: (list) => `Measurements in your description not assigned to any item: ${list}. Check that no item is missing.`,
    needQuantity: 'Fill in the quantity of every ticked item (or untick it) before adding.',
    apply: (n) => `Add to the quote (ticked items: ${n})`,
    applyChanges: 'Apply the changes to the quote',
    changesTitle: 'Changes to the current quote',
    structureTitle: 'Suggested structure',
    identicalNo: 'separate',
    identicalUnclear: 'separate until you answer the question',
    placeOf: 'Place',
    changeQty: 'Quantity', changeUnit: 'Unit', changePrice: 'Price', changeDesc: 'Description', instead: 'instead of',
    changeDelete: 'Remove the line', notesAppend: 'Add to the notes', notesReplace: 'Replace the notes with', notesClear: 'Remove the notes',
    discount: 'Discount',
    again: 'Different description',
    cancel: 'Cancel',
    openChat: 'Ask the AI chat',
    dictate: 'Dictate',
    stopDictate: (s) => `Stop and use the recording (0:${String(s).padStart(2, '0')})`,
    transcribing: 'Turning your speech into text…',
    answerByVoice: 'Answer the questions by voice',
    voiceCut: `The text is too long, so only the first ${MAX_DESCRIPTION_CHARS.toLocaleString('en-US')} characters went in. The end did not fit - you can shorten it and dictate again.`,
    voiceErrors: { mic_denied: 'No microphone access. You can allow it in your browser settings, or type.', failed: "I couldn't understand the recording. Try again or type.", limit: "Your SMART PACK usage left this month is not enough for voice. It renews at the start of next month. You can keep typing.", smart_pack: 'Voice chat and dictation are part of SMART PACK. You can add it in the plans window.' },
    errors: {
      not_deployed: 'The AI draft service is not installed on this server yet. You can fill in the quote manually or ask the AI chat.',
      service_unreachable: 'The AI draft service did not respond this time, although the server is up. It may be busy. Try again in a moment, or fill in the quote manually.',
      too_long: 'No complete draft came back, most likely because the description is too long for one draft. Try shortening it or splitting the job into several quotes.',
      unavailable: 'We could not reach the server. Check your internet connection and try again, or fill in the quote manually.',
      offline: 'You are offline. Reconnect and try again, or fill in the quote manually.',
      server_error: 'The AI draft service hit a server error. Try again later, or fill in the quote manually.',
      provider: 'The AI service is busy or temporarily unavailable. Try again shortly, or fill in the quote manually.',
      no_items: 'No items were found in the description. Try describing what the job includes in more detail.',
      market_unresolved: 'To create a draft, first complete your business region in Business settings.',
      smart_pack_required: 'The AI smart quote is part of SMART PACK. You can add it in the plans window, or fill in the quote manually.',
      budget_exhausted: smartPackUsedUpText(false),
      unauthenticated: 'Your session expired. Sign in again and retry.',
      invalid: `The description must be ${MIN_DESCRIPTION_CHARS}–${MAX_DESCRIPTION_CHARS} characters long.`,
      failed: 'Something went wrong while creating the draft. Try again, or fill in the quote manually.',
    },
  },
};

const inputStyle = (isHebrew) => ({ width: '100%', padding: '11px 12px', border: `1px solid ${NEON.borderStrong}`, borderRadius: '8px', background: NEON.bgInput, color: NEON.textPrimary, fontSize: '16px', boxSizing: 'border-box', textAlign: isHebrew ? 'right' : 'left', minHeight: '120px', resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.45 });
const primaryBtn = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', background: NEON.gradient, color: '#ffffff', border: 'none', padding: '12px 18px', borderRadius: '8px', fontWeight: '700', fontSize: '0.85rem', cursor: 'pointer', minHeight: '44px' };
const secondaryBtn = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', background: 'none', border: `1px solid ${NEON.borderStrong}`, color: NEON.textSecondary, padding: '12px 18px', borderRadius: '8px', fontWeight: '600', fontSize: '0.85rem', cursor: 'pointer', minHeight: '44px' };

// Owner console 2026-11-06 (release B): the server's changes as one list the user ticks - line updates, removed lines, the notes, a discount
// (a line change is shown only for a line of the open quote the request was sent with - never for a ref this browser does not know)
function changeEntries(changes, quote) {
  if (!changes) return [];
  const known = new Set((quote?.items || []).map((it) => it.ref));
  return [
    ...(changes.updates || []).filter((u) => known.has(u.ref)).map((u) => ({ kind: 'update', ...u })),
    ...(changes.deletes || []).filter((ref) => known.has(ref)).map((ref) => ({ kind: 'delete', ref })),
    ...(changes.notes ? [{ kind: 'notes', ...changes.notes }] : []),
    ...(changes.discountPercent != null ? [{ kind: 'discount', percent: changes.discountPercent }] : []),
  ];
}
// what one change does, in words, with the line's current value beside the new one (numbers isolated; money in the form's own format)
function describeChange(e, quote, t, isHebrew, sym, money) {
  const line = e.ref ? (quote?.items || []).find((it) => it.ref === e.ref) : null;
  const name = line ? (isHebrew ? `„${line.description}”` : `“${line.description}”`) : '';
  const N = (v) => <bdi className="pf-num" dir="ltr">{v}</bdi>;
  const M = (v) => <bdi className="pf-money" dir="ltr">{`${sym}${money(v)}`}</bdi>;
  if (e.kind === 'delete') return <>{t.changeDelete} {name}</>;
  if (e.kind === 'notes') return e.action === 'clear' ? <>{t.notesClear}</> : <>{e.action === 'append' ? t.notesAppend : t.notesReplace}: <bdi>{e.text}</bdi></>;
  if (e.kind === 'discount') return <>{t.discount}: {N(`${e.percent}%`)}{quote && quote.discountPercent ? <> ({t.instead} {N(`${quote.discountPercent}%`)})</> : null}</>;
  const parts = [];
  if (e.quantity != null) parts.push(<span key="q">{t.changeQty}: {N(e.quantity)}{line?.quantity != null ? <> ({t.instead} {N(line.quantity)})</> : null}</span>);
  // Owner console 2026-11-07 (F03): a unit-only change, in words, beside the line's current unit
  if (e.quantity == null && e.unit) parts.push(<span key="u">{t.changeUnit}: {getProfessionalUnitLabel(e.unit, isHebrew)}{line?.unit ? <> ({t.instead} {getProfessionalUnitLabel(line.unit, isHebrew)})</> : null}</span>);
  if (e.unitPrice != null) parts.push(<span key="p">{t.changePrice}: {M(e.unitPrice)}{line?.unitPrice != null ? <> ({t.instead} {M(line.unitPrice)})</> : null}</span>);
  if (e.description) parts.push(<span key="d">{t.changeDesc}: <bdi>{e.description}</bdi></span>);
  return <>{name}: {parts.map((p, i) => (i ? [<span key={`s${i}`}>; </span>, p] : p))}</>;
}

export default function AiQuoteDraftDialog({ isOpen, isHebrew, onClose, onApply, onOpenChat, requestDraft, formatMoneyDisplay, sym, transcribe = null, international = false, editMode = false, quoteLabel = '', readUsage = null, currentQuote = null, saveToCatalog = null }) {
  // Owner 2026-11-05 (L-17): the units the market offers; a line keeps its own unit even when the market does not offer it
  const unitChoices = (own) => { const list = draftUnitsForMarket(international); return own && !list.includes(own) ? [...list, own] : list; };
  const t = COPY[isHebrew ? 'he' : 'en'];
  // Owner console 2026-11-05 (typed, L-07 / L-09 / L-29): opened as "עריכה חכמה" from the quote row - name the quote and make clear it edits it
  const headTitle = editMode ? t.editTitle(quoteLabel) : t.title;
  const introText = editMode ? t.editIntro : t.intro;
  const fieldLabel = editMode ? t.editLabel : t.label;
  const fieldPlaceholder = editMode ? t.editPlaceholder : t.placeholder;
  const generateText = editMode ? t.editGenerate : t.generate;
  const [description, setDescription] = useState('');
  const [voiceCut, setVoiceCut] = useState(false);
  const [phase, setPhase] = useState('describe'); // describe | loading | review
  const [errorCode, setErrorCode] = useState(null);
  const [draft, setDraft] = useState(null);
  const [lines, setLines] = useState([]);
  const [selected, setSelected] = useState([]);
  // the changes the user UNticked (by kind + line ref); everything else is applied - a fresh draft starts with all ticked
  const [unticked, setUnticked] = useState(() => new Set());
  // the lines (by index) the user asked to add to the catalog - a new draft starts with none
  const [toCatalog, setToCatalog] = useState(() => new Set());
  // Owner console 2026-11-16 (typed: "מאשר שאלת כן/לא ... כן מקשר לקטלוג, לא משאיר מוצר חדש עם הצעה להוסיף לקטלוג, בלי תשובה נכנס כמוצר חדש"):
  // the answers (by line index) to "האם זה המוצר X?" - a new draft starts with none
  const [catAnswer, setCatAnswer] = useState(() => new Map());
  const fieldRef = useRef(null);
  const dialogRef = useRef(null);
  const requestSeq = useRef(0);
  const appliedRef = useRef(false);
  const [confirmAgain, setConfirmAgain] = useState(false);
  const voiceTargetRef = useRef('describe'); // 'describe' = add to the description; 'answer' = add, then generate again
  const voice = useVoiceRecorder({ transcribe, onText: (text) => handleVoiceText(text) });
  // Owner console 2026-11-06 (typed night-task approval): the SMART PACK usage line ("נשארו לכם 63% משימוש חכם פלוס החודש")
  const [usage, setUsage] = useState(null);
  const refreshUsage = () => { if (typeof readUsage === 'function') Promise.resolve(readUsage()).then((u) => setUsage(u || null)).catch(() => setUsage(null)); };

  useEffect(() => {
    if (!isOpen) return;
    setDescription(''); setPhase('describe'); setErrorCode(null); setDraft(null); setLines([]); setSelected([]); setToCatalog(new Set()); setCatAnswer(new Map());
    setTimeout(() => fieldRef.current?.focus(), 0);
    refreshUsage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const close = () => { requestSeq.current += 1; onClose(); };
  const generate = async (override) => {
    const text = (typeof override === 'string' ? override : description).trim();
    if (text.length < MIN_DESCRIPTION_CHARS) { setErrorCode('too_short'); return; }
    const seq = ++requestSeq.current;
    setErrorCode(null); setPhase('loading');
    const result = await requestDraft(text);
    if (seq !== requestSeq.current) return; // dialog closed or a newer request started
    refreshUsage();
    if (result?.status === 'ok') {
      appliedRef.current = false;
      setDraft({ ...result, sourceText: text }); setLines(result.items.map(toEditable)); setSelected(result.items.map(() => true)); setToCatalog(new Set()); setCatAnswer(new Map());
      setUnticked(new Set()); setPhase('review');
    } else {
      setErrorCode(result?.status || 'failed'); setPhase('describe');
    }
  };
  const editLine = (i, patch) => setLines((all) => all.map((l, j) => {
    if (j !== i) return l;
    const next = { ...l, ...patch, edited: l.edited || 'quantityInput' in patch || 'unit' in patch || 'description' in patch, unitChosen: l.unitChosen || 'unit' in patch };
    // the catalog price was verified for the server's unit only - another unit drops it (the user enters the price in the form)
    // a price the user typed is theirs - a unit change never drops it (only the catalog price, verified for the server's unit, is dropped / restored)
    if ('unit' in patch && !l.priceEdited && patch.unit !== l.original.unit) { next.unitPrice = null; next.priceInput = ''; next.priceSource = l.original.catalogName ? 'catalog_unit_unverified' : 'none'; }
    if ('unit' in patch && !l.priceEdited && patch.unit === l.original.unit) { next.unitPrice = l.original.unitPrice; next.priceInput = l.original.unitPrice != null ? String(l.original.unitPrice) : ''; next.priceSource = l.original.priceSource; }
    if ('priceInput' in patch) { next.unitPrice = priceOf(patch.priceInput); next.priceEdited = true; next.priceSource = next.unitPrice != null ? 'own' : (l.original.priceSource === 'catalog_unit_unverified' ? 'catalog_unit_unverified' : 'none'); }
    return next;
  }));
  // "כן": the line is that catalog product (its id; its price only when no price was written and the unit fits - the server sends it so);
  // "לא": a new product again (a "כן" is undone), and "להוסיף לקטלוג?" is offered
  const answerCatalog = (i, yes) => {
    setCatAnswer((m) => { const n = new Map(m); n.set(i, yes ? 'yes' : 'no'); return n; });
    setLines((all) => all.map((l, j) => {
      const s = j === i ? l.original.catalogSuggestion : null; if (!s) return l;
      if (yes) return { ...l, catalogId: s.id, linkedName: s.name, ...(l.unitPrice == null && s.unitPrice != null && l.unit === l.original.unit ? { unitPrice: s.unitPrice, priceInput: String(s.unitPrice), priceSource: 'catalog' } : {}) };
      return { ...l, catalogId: null, linkedName: null, ...(l.priceSource === 'catalog' && l.original.priceSource !== 'catalog' ? { unitPrice: l.original.unitPrice, priceInput: l.original.unitPrice != null ? String(l.original.unitPrice) : '', priceSource: l.original.priceSource } : {}) };
    }));
    if (yes) setToCatalog((all) => { const n = new Set(all); n.delete(i); return n; });
  };
  const chosenIdx = lines.map((_, i) => i).filter((i) => selected[i]);
  // Owner console 2026-11-06 (release B): the changes to the open quote, each one ticked by default and applied only when ticked
  const entries = draft ? changeEntries(draft.changes, currentQuote) : [];
  const changeKey = (e) => `${e.kind}-${e.ref ?? ''}`;
  const chosenChanges = entries.filter((e) => !unticked.has(changeKey(e)));
  // Owner console 2026-11-02 (typed: "מאשר את התוכנית לתיקון 4 התקלות בהצעה החכמה, שחרור עד הלייב"): a written measure stops being "not assigned" once a ticked line was given that quantity
  const openMeasures = (draft?.unassignedMeasures || []).filter((text) => {
    const n = positiveQuantity((String(text).match(/\d+(?:[.,]\d+)?/) || [''])[0]);
    return n == null || !chosenIdx.some((i) => positiveQuantity(lines[i].quantityInput) === n);
  });
  const lineIncomplete = (l) => positiveQuantity(l.quantityInput) == null || !l.unitChosen || !String(l.description || '').trim();
  const incompleteIdx = chosenIdx.filter((i) => lineIncomplete(lines[i]));
  const incomplete = incompleteIdx.length > 0;
  const focusFirstIncomplete = () => {
    const i = incompleteIdx[0]; if (i == null) return;
    const root = dialogRef.current?.querySelector(`[data-line-index="${i}"]`);
    const l = lines[i];
    const target = positiveQuantity(l.quantityInput) == null ? root?.querySelector('input[inputmode="decimal"]') : !l.unitChosen ? root?.querySelector('select') : root?.querySelector('input[type="text"]');
    target?.focus();
  };
  const edits = lines.some((l) => l.edited || l.priceEdited) || selected.some((v) => !v);
  const goAgain = () => { setConfirmAgain(false); setPhase('describe'); setDraft(null); setLines([]); };
  const chosen = chosenIdx.map((i) => {
    const l = lines[i];
    return { description: String(l.description).trim(), quantity: positiveQuantity(l.quantityInput), unit: l.unit || null, unitPrice: l.unitPrice, ...(l.place ? { place: l.place } : {}), ...(l.room ? { room: l.room } : {}), catalogId: l.unitPrice != null ? l.catalogId : null };
  });
  const canApply = (chosen.length > 0 || chosenChanges.length > 0) && !incomplete;
  const apply = () => {
    if (!canApply || appliedRef.current) return;
    appliedRef.current = true; // one apply per draft (a double click never adds the lines twice)
    // the lines the user asked to add to the catalog (ticked lines only), one row per product name, after the quote lines are applied
    if (typeof saveToCatalog === 'function') {
      const methodOf = (u) => (u === 'm2' || u === 'sq_ft' ? 'area' : u === 'linear_meter' || u === 'linear_ft' ? 'linear' : ['hour', 'day', 'kg'].includes(u) ? u : 'units');
      const names = new Set();
      const rows = chosenIdx.filter((i) => toCatalog.has(i) && !lines[i].original.catalogName && !lines[i].linkedName && lines[i].unitPrice != null).map((i) => lines[i]).filter((l) => { const n = String(l.description).trim().toLowerCase(); if (!n || names.has(n)) return false; names.add(n); return true; });
      Promise.resolve().then(async () => { for (const l of rows) { try { await saveToCatalog({ name: String(l.description).trim(), price: l.unitPrice, method: methodOf(l.unit), international }); } catch { /* the quote lines are applied either way */ } } });
    }
    onApply(chosen, draft.subject || '', chosenChanges, Array.isArray(draft.places) ? draft.places : []);
  };
  function handleVoiceText(text) {
    refreshUsage(); // Owner console 2026-11-07 (F01): a dictation is metered too - the line shows what is left after it
    const full = description.trim() ? `${description.trim()}${voiceTargetRef.current === 'answer' ? '\n' : ' '}${text}` : text;
    const joined = full.slice(0, MAX_DESCRIPTION_CHARS);
    // 2026-11-13 (Owner, the 13/11 spec: no silent cut): a dictation longer than the field keeps its start and SAYS the end did not fit
    setVoiceCut(full.length > MAX_DESCRIPTION_CHARS);
    setDescription(joined);
    if (voiceTargetRef.current === 'answer') generate(joined);
  }
  const startVoice = (target) => { voiceTargetRef.current = target; voice.toggle(); };
  const voiceBtnStyle = { ...secondaryBtn, alignSelf: 'flex-start', color: voice.recording ? '#ffffff' : NEON.textPrimary, background: voice.recording ? '#dc2626' : 'none', borderColor: voice.recording ? '#dc2626' : NEON.borderStrong };
  const voiceLabel = (idle) => (voice.recording ? t.stopDictate(voice.seconds) : voice.busy ? t.transcribing : idle);
  const errorText = errorCode === 'too_short' ? t.tooShort : errorCode ? (t.errors[errorCode] || t.errors.failed) : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={headTitle}
      dir={isHebrew ? 'rtl' : 'ltr'}
      ref={dialogRef}
      tabIndex={-1}
      className="pf-ai-quote-draft"
      style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000, padding: '16px', boxSizing: 'border-box', outline: 'none' }}
      onKeyDown={(e) => { if (e.key === 'Escape') close(); }}
    >
      <div style={{ background: NEON.bgCard, borderRadius: '16px', width: '100%', maxWidth: '560px', maxHeight: '92vh', overflowY: 'auto', boxShadow: '0 20px 60px -15px rgba(0,0,0,0.4)', boxSizing: 'border-box', display: 'flex', flexDirection: 'column' }}>
        <AiModalHeader className="pf-modal-head--bar pf-modal-head--fit pf-modal-head--ai" title={headTitle} onClose={close} closeLabel={t.cancel} closeContent={<X size={20} />} isHebrew={isHebrew} testId="ai-quote-draft" aiHelp="link" demo="ai" />
        <div style={{ padding: '16px 18px 18px', display: 'flex', flexDirection: 'column', gap: '12px', textAlign: isHebrew ? 'right' : 'left' }}>
          {phase !== 'review' ? (
            <>
              <p style={{ margin: 0, fontSize: '0.84rem', color: NEON.textSecondary, lineHeight: 1.45 }}>{introText}</p>
              {smartPackUsageText(usage, isHebrew) && <div data-testid="ai-quote-draft-usage" style={{ fontSize: '0.78rem', color: NEON.textSecondary }}>{smartPackUsageText(usage, isHebrew)}</div>}
              <label htmlFor="ai-quote-draft-description" style={{ fontSize: '0.86rem', fontWeight: 700, color: NEON.textPrimary }}>{fieldLabel}</label>
              {/* Owner 2026-10-19: the microphone sits INSIDE the field's bottom corner - the action row keeps its two uniform buttons on one line */}
              {/* 2026-11-14 (Owner: "תסדר גם את המיקרופון"): with the microphone the BOX is the wrapper and the text scrolls only above the
                  microphone's strip - a long or dictated text never runs under the button (before: the field's own bottom padding scrolled
                  with the text, so a line sat under the microphone). The look is the same box with the microphone in its bottom corner. */}
              <div data-testid="ai-quote-draft-field-box" style={voice.supported
                ? { position: 'relative', border: `1px solid ${NEON.borderStrong}`, borderRadius: '8px', background: NEON.bgInput, paddingBottom: '52px', boxSizing: 'border-box' }
                : { position: 'relative' }}>
                <textarea
                  id="ai-quote-draft-description"
                  ref={fieldRef}
                  value={description}
                  maxLength={MAX_DESCRIPTION_CHARS}
                  onChange={(e) => { setDescription(e.target.value); setVoiceCut(false); }}
                  placeholder={fieldPlaceholder}
                  disabled={phase === 'loading'}
                  aria-invalid={!!errorText}
                  aria-describedby={errorText ? 'ai-quote-draft-error' : undefined}
                  style={{ ...inputStyle(isHebrew), ...(voice.supported ? { display: 'block', border: 'none', borderRadius: '8px 8px 0 0', background: 'transparent', paddingBottom: '4px', minHeight: '85px' /* 3 whole lines (16px × 1.45) + its padding: no half line at rest */ } : {}) }}
                />
                {voice.supported && (
                  /* PRODUCT_TRUTH_DECORATIVE: dictates the job description (the spoken text is added to the field; nothing is sent until "create") */
                  <button type="button" data-testid="ai-quote-draft-dictate" onClick={() => startVoice('describe')} disabled={phase === 'loading' || voice.busy}
                    aria-pressed={voice.recording} aria-label={voice.recording ? t.stopDictate(voice.seconds) : t.dictate} title={voice.recording ? t.stopDictate(voice.seconds) : t.dictate}
                    style={{ position: 'absolute', bottom: '8px', insetInlineStart: '8px', minWidth: '40px', height: '40px', padding: voice.recording ? '0 12px' : 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', borderRadius: '999px', border: `1px solid ${voice.recording ? '#dc2626' : NEON.borderStrong}`, background: voice.recording ? '#dc2626' : NEON.bgCard, color: voice.recording ? '#ffffff' : NEON.textPrimary, cursor: 'pointer', fontWeight: 700, fontSize: '0.8rem', opacity: voice.busy ? 0.6 : 1 }}>
                    {voice.recording ? <><Square size={13} fill="currentColor" aria-hidden="true" /><bdi>{`0:${String(voice.seconds).padStart(2, '0')}`}</bdi></> : <Mic size={18} aria-hidden="true" />}
                  </button>
                )}
              </div>
              {voice.busy && <div role="status" aria-live="polite" style={{ fontSize: '0.8rem', color: NEON.textSecondary }}>{t.transcribing}</div>}
              {voice.error && <div role="alert" data-testid="ai-quote-draft-voice-error" style={{ color: NEON.red, fontSize: '0.8rem', lineHeight: 1.4 }}>{t.voiceErrors[voice.error]}</div>}
              {voiceCut && <div role="alert" data-testid="ai-quote-draft-voice-cut" style={{ color: NEON.red, fontSize: '0.8rem', lineHeight: 1.4 }}>{t.voiceCut}</div>}
              {errorText && <div id="ai-quote-draft-error" role="alert" style={{ color: NEON.red, fontSize: '0.8rem', lineHeight: 1.4 }}>{errorText}</div>}
              {phase === 'loading' && <div role="status" aria-live="polite" style={{ fontSize: '0.82rem', color: NEON.textSecondary }}>{t.generating}</div>}
              {/* 2026-11-14 (Owner): on a phone the two buttons stay in ONE row in Hebrew and English alike (index.css .pf-aiq-actions) */}
              <div className="pf-aiq-actions" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'flex-end' }}>
                {/* PRODUCT_TRUTH_DECORATIVE: closes the AI draft dialog and leaves the blank quote form for manual entry */}
                <button type="button" onClick={close} style={secondaryBtn}>{t.manual}</button>
                {['not_deployed', 'service_unreachable', 'unavailable', 'server_error', 'provider'].includes(errorCode) && onOpenChat && (
                  // PRODUCT_TRUTH_DECORATIVE: hands off to the ONE existing AI chat (same open-proflow-ai-chat entry) when drafting is unavailable
                  <button type="button" onClick={() => { close(); onOpenChat(); }} style={secondaryBtn}>{t.openChat}</button>
                )}
                {/* PRODUCT_TRUTH_CAPABILITY: smart_quote */}
                <button type="button" onClick={generate} disabled={phase === 'loading'} style={{ ...primaryBtn, opacity: phase === 'loading' ? 0.7 : 1 }}>
                  <Sparkles size={16} aria-hidden="true" />{phase === 'loading' ? t.generating : generateText}
                </button>
              </div>
            </>
          ) : (
            <>
              <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: NEON.textPrimary }}>{t.reviewTitle}</h3>
              <p style={{ margin: 0, fontSize: '0.8rem', color: NEON.textSecondary, lineHeight: 1.45 }}>{t.reviewHint}</p>
              {/* Owner console 2026-11-07 (F01): the usage line stays visible while the result is reviewed (what is left after this action) */}
              {smartPackUsageText(usage, isHebrew) && <div data-testid="ai-quote-draft-usage" style={{ fontSize: '0.78rem', color: NEON.textSecondary }}>{smartPackUsageText(usage, isHebrew)}</div>}
              <div data-testid="ai-quote-draft-source" style={{ fontSize: '0.78rem', color: NEON.textSecondary, background: NEON.bgCardAlt, border: `1px solid ${NEON.border}`, borderRadius: '8px', padding: '8px 10px', lineHeight: 1.45, overflowWrap: 'anywhere' }}>
                <strong style={{ color: NEON.textPrimary }}>{t.yourText}:</strong> <bdi>{draft.sourceText}</bdi>
              </div>
              {draft.subject && <div style={{ fontSize: '0.82rem', color: NEON.textSecondary }}><strong style={{ color: NEON.textPrimary }}>{t.subject}:</strong> {draft.subject}</div>}
              {Array.isArray(draft.places) && draft.places.length > 0 && (
                // 2026-11-12 (unified quote, spec 5): the suggested places - "דירה × 2" when the text says the work is identical
                <div data-testid="ai-quote-draft-structure" style={{ fontSize: '0.82rem', color: NEON.textPrimary, background: NEON.bgCardAlt, border: `1px solid ${NEON.border}`, borderRadius: '8px', padding: '8px 10px', lineHeight: 1.5 }}>
                  <strong>{t.structureTitle}:</strong>{' '}
                  {draft.tree ? (
                    // 2026-11-13 (Owner: the headings are a TREE): the suggested headings, nested, each copy its own heading (no × N)
                    <span style={{ display: 'block', marginTop: '2px' }}>
                      {draftPlaceRows(draft.places).map(({ place, depth }) => (
                        <span key={place.key} data-testid="ai-quote-draft-place" data-depth={depth} style={{ display: 'block', paddingInlineStart: `${depth * 14}px` }}><bdi>{place.name || groupWord(place.kind, isHebrew)}</bdi></span>
                      ))}
                    </span>
                  ) : draft.places.map((p, i) => (
                    <span key={p.key} data-testid="ai-quote-draft-place">{i > 0 ? ' · ' : ''}<bdi>{p.name || groupWord(p.kind, isHebrew)}</bdi>{p.count > 1 ? (p.identical === 'yes' ? <> × <bdi dir="ltr" className="pf-num">{p.count}</bdi></> : <> - <bdi dir="ltr" className="pf-num">{p.count}</bdi> {groupWord(p.kind, isHebrew, { plural: true })} ({p.identical === 'no' ? t.identicalNo : t.identicalUnclear})</>) : null}</span>
                  ))}
                </div>
              )}
              {entries.length > 0 && (
                <div data-testid="ai-quote-draft-changes" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <strong style={{ fontSize: '0.84rem', color: NEON.textPrimary }}>{t.changesTitle}</strong>
                  {entries.map((e) => (
                    <label key={changeKey(e)} data-testid="ai-quote-draft-change" data-kind={e.kind} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', padding: '8px 12px', border: `1px solid ${!unticked.has(changeKey(e)) ? NEON.button : NEON.border}`, borderRadius: '10px', background: !unticked.has(changeKey(e)) ? NEON.buttonTint : NEON.bgCardAlt, minHeight: '44px', boxSizing: 'border-box', fontSize: '0.8rem', color: NEON.textPrimary, cursor: 'pointer' }}>
                      <input type="checkbox" checked={!unticked.has(changeKey(e))} onChange={() => setUnticked((all) => { const next = new Set(all); if (next.has(changeKey(e))) next.delete(changeKey(e)); else next.add(changeKey(e)); return next; })} style={{ width: '18px', height: '18px', marginTop: '2px', flexShrink: 0 }} />
                      <span style={{ lineHeight: 1.45, overflowWrap: 'anywhere' }}>{describeChange(e, currentQuote, t, isHebrew, sym, formatMoneyDisplay)}</span>
                    </label>
                  ))}
                </div>
              )}
              {lines.length > 0 && (
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '8px' }} data-testid="ai-quote-draft-lines">
                {lines.map((line, i) => {
                  const qty = positiveQuantity(line.quantityInput);
                  const missingQty = qty == null;
                  // Owner 2026-11-22 (the simplify sketch, item 10): an explanation only when something needs checking - an implied single piece,
                  // a missing / unverified / ambiguous quantity, a catalog item whose price unit is not confirmed
                  const basisText = !line.edited && line.quantityBasis === 'implied_single' ? t.basis.implied_single : null;
                  const missingText = line.missing === 'unverified' && missingQty ? t.unverified : line.missing === 'ambiguous' && missingQty ? t.ambiguous
                    : line.missing && line.missing !== 'quantity' && line.missing !== 'unverified' && line.missing !== 'ambiguous' ? line.missing : (missingQty ? t.missingQuantity : null);
                  const unitUnverified = line.unitPrice == null && line.priceSource === 'catalog_unit_unverified' && !!line.original.catalogName;
                  return (
                    <li key={i} data-testid="ai-quote-draft-line" data-line-index={i} data-missing={missingQty ? 'quantity' : (!line.unitChosen ? 'unit' : undefined)} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', padding: '10px 12px', border: `1px solid ${selected[i] ? NEON.button : NEON.border}`, borderRadius: '10px', background: selected[i] ? NEON.buttonTint : NEON.bgCardAlt, minHeight: '44px', boxSizing: 'border-box' }}>
                      {/* PRODUCT_TRUTH_DECORATIVE: ticks / unticks one suggested draft line before it is applied to the unsaved form */}
                      <input type="checkbox" aria-label={`${line.description}`} checked={!!selected[i]} onChange={() => setSelected((s) => s.map((v, j) => (j === i ? !v : v)))} style={{ marginTop: '10px', width: '18px', height: '18px', flexShrink: 0 }} />
                      <span style={{ display: 'flex', flexDirection: 'column', gap: '6px', minWidth: 0, flex: '1 1 auto' }}>
                        <input type="text" aria-label={t.itemText} value={line.description} title={line.description || undefined} className="pf-ell-field" maxLength={200} onChange={(e) => editLine(i, { description: e.target.value })} style={{ width: '100%', boxSizing: 'border-box', padding: '7px 9px', border: `1px solid ${NEON.borderStrong}`, borderRadius: '7px', background: NEON.bgInput, color: NEON.textPrimary, fontSize: '16px', fontWeight: 700, fontFamily: 'inherit', textAlign: isHebrew ? 'right' : 'left' }} />
                        <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 10px', fontSize: '0.76rem', color: NEON.textSecondary }}>
                          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>{t.qty}:
                            <input type="text" inputMode="decimal" dir="ltr" className="pf-num" aria-label={t.qty} aria-invalid={missingQty} value={line.quantityInput} onChange={(e) => editLine(i, { quantityInput: e.target.value })} style={{ width: '76px', boxSizing: 'border-box', padding: '6px 8px', border: `1px solid ${missingQty ? (NEON.amber || NEON.red) : NEON.borderStrong}`, borderRadius: '7px', background: NEON.bgInput, color: NEON.textPrimary, fontSize: '16px', textAlign: 'left' }} />
                          </label>
                          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>{t.unit}:
                            <select aria-label={t.unit} aria-invalid={!line.unitChosen} value={line.unitChosen ? (line.unit || '') : '__choose'} onChange={(e) => { if (e.target.value !== '__choose') editLine(i, { unit: e.target.value || null }); }} style={{ maxWidth: '120px', padding: '6px 8px', border: `1px solid ${line.unitChosen ? NEON.borderStrong : (NEON.amber || NEON.red)}`, borderRadius: '7px', background: NEON.bgInput, color: NEON.textPrimary, fontSize: '16px', fontFamily: 'inherit' }}>
                              {!line.unitChosen && <option value="__choose" disabled>{t.chooseUnit}</option>}
                              <option value="">{t.noUnit}</option>
                              {unitChoices(line.unit).map((u) => <option key={u} value={u}>{getProfessionalUnitLabel(u, isHebrew)}</option>)}
                            </select>
                          </label>
                          {/* Owner 2026-11-22 (the simplify sketch, item 10): the user's own price on every line, as in the quote from a file */}
                          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>{t.ownPrice}:
                            <input type="text" inputMode="decimal" dir="ltr" className="pf-num" data-field="price" aria-label={t.ownPrice} placeholder={t.unitPricePh} maxLength={12} value={line.priceInput ?? ''}
                              onChange={(e) => { const v = e.target.value.replace(/,/g, ''); if (/^\d*(?:\.\d{0,2})?$/.test(v)) editLine(i, { priceInput: v }); }}
                              style={{ width: '110px', boxSizing: 'border-box', padding: '6px 8px', border: `1px solid ${NEON.borderStrong}`, borderRadius: '7px', background: NEON.bgInput, color: NEON.textPrimary, fontSize: '16px', textAlign: 'left' }} />
                          </label>
                        </span>
                        {draft.tree ? (() => {
                          // 2026-11-13 (tree): the full path of the line's heading ("דירה 32 ← מטבח"); a line of no heading names nothing
                          // (never a made-up "Section")
                          const names = draftPlacePath(draft.places, line.place).map((p) => p.name || groupWord(p.kind, isHebrew));
                          return names.length ? <span data-testid="ai-quote-draft-where" style={{ fontSize: '0.74rem', color: NEON.textSecondary }}>{t.placeOf}: <span dir={isHebrew ? 'rtl' : 'ltr'}>{names.map((n, j) => <Fragment key={j}>{j ? (isHebrew ? ' ← ' : ' → ') : ''}<bdi>{n}</bdi></Fragment>)}</span></span> : null;
                        })() : (line.place || line.room) && (
                          <span data-testid="ai-quote-draft-where" style={{ fontSize: '0.74rem', color: NEON.textSecondary }}>{t.placeOf}: <bdi>{[(draft.places || []).find((p) => p.key === line.place)?.name || groupWord((draft.places || []).find((p) => p.key === line.place)?.kind || null, isHebrew), line.room ? roomLabel(line.room, isHebrew, (draft.places || []).find((p) => p.key === line.place)?.kind || 'section') : ''].filter(Boolean).join(' · ')}</bdi></span>
                        )}
                        {line.evidence && missingText && <span data-testid="ai-quote-draft-evidence" style={{ fontSize: '0.74rem', color: NEON.textSecondary, overflowWrap: 'anywhere' }}>{t.evidence}: {isHebrew ? '„' : '“'}<bdi>{line.evidence}</bdi>”</span>}
                        {basisText && <span data-testid="ai-quote-draft-basis" style={{ fontSize: '0.74rem', color: NEON.textSecondary }}>{basisText}</span>}
                        {missingText && <span data-testid="ai-quote-draft-missing" style={{ fontSize: '0.76rem', color: NEON.amber || NEON.textSecondary, fontWeight: 600 }}>{t.missingLabel}: {missingText}</span>}
                        {unitUnverified && <span data-testid="ai-quote-draft-price" data-price-source={line.priceSource} style={{ fontSize: '0.76rem', color: NEON.amber || NEON.textSecondary, fontWeight: 600 }}>{t.unitUnverified(line.original.catalogName)}</span>}
                        {/* PRODUCT_TRUTH_DECORATIVE: a product with a price that is not in the catalog - asks whether to add it to the catalog (unticked; saved on "Add to the quote"; a product without a price is never saved to the catalog, as in the add form) */}
                        {/* Owner console 2026-11-16: the server is not sure the line is a catalog product - one yes / no question; without an answer the line is a new product */}
                        {line.original.catalogSuggestion && !line.original.catalogName && (
                          <span role="group" aria-label={t.isThisProduct(line.original.catalogSuggestion.name)} data-testid="ai-quote-draft-catalog-question" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '6px', fontSize: '0.8rem', fontWeight: 600, color: NEON.textPrimary }}>
                            {/* the question on its own line, the two answers always together under it (both languages, every width) */}
                            <span>{isHebrew ? <>האם זה המוצר „<bdi>{line.original.catalogSuggestion.name}</bdi>”?</> : <>Is this the product “<bdi>{line.original.catalogSuggestion.name}</bdi>”?</>}</span>
                            <span style={{ display: 'inline-flex', flexWrap: 'nowrap', gap: '8px' }}>
                              {[[true, t.yes, 'yes'], [false, t.no, 'no']].map(([yes, label, key]) => (
                                // PRODUCT_TRUTH_DECORATIVE: answers "is this the catalog product?" - yes links the line to it, no keeps it a new product
                                <button key={key} type="button" data-testid={`ai-quote-draft-catalog-${key}`} aria-pressed={catAnswer.get(i) === key} onClick={() => answerCatalog(i, yes)}
                                  style={{ minHeight: '44px', minWidth: '64px', padding: '4px 16px', borderRadius: '8px', border: `1px solid ${catAnswer.get(i) === key ? NEON.button : NEON.borderStrong}`, background: catAnswer.get(i) === key ? NEON.buttonTint : 'transparent', color: NEON.textPrimary, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>{label}</button>
                              ))}
                            </span>
                          </span>
                        )}
                        {typeof saveToCatalog === 'function' && !line.original.catalogName && !line.linkedName && line.unitPrice != null && (!line.original.catalogSuggestion || catAnswer.get(i) === 'no') && (
                          <label data-testid="ai-quote-draft-to-catalog" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', fontWeight: 600, color: NEON.textPrimary, minHeight: '32px', cursor: 'pointer' }}>
                            <input type="checkbox" checked={toCatalog.has(i)} onChange={() => setToCatalog((all) => { const next = new Set(all); if (next.has(i)) next.delete(i); else next.add(i); return next; })} style={{ width: '18px', height: '18px' }} />
                            {t.addToCatalog}
                          </label>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
              )}
              {openMeasures.length > 0 && <div role="note" data-testid="ai-quote-draft-unassigned" style={{ fontSize: '0.78rem', color: NEON.amber || NEON.textSecondary, fontWeight: 600, lineHeight: 1.45 }}>{t.unassigned(openMeasures.join(', '))}</div>}
              {draft.questions?.length > 0 && (
                <div data-testid="ai-quote-draft-questions" style={{ fontSize: '0.8rem', color: NEON.textPrimary, lineHeight: 1.45 }}>
                  <strong>{t.questions}:</strong>
                  <ul style={{ margin: '4px 0 0', paddingInlineStart: '18px' }}>{draft.questions.map((q) => <li key={q}>{q}</li>)}</ul>
                  {voice.supported && !edits && (
                    /* PRODUCT_TRUTH_DECORATIVE: answers the draft's questions by voice - the answer is added to the description and the draft is created again */
                    <button type="button" data-testid="ai-quote-draft-answer-voice" onClick={() => startVoice('answer')} disabled={voice.busy} aria-pressed={voice.recording} style={{ ...voiceBtnStyle, marginTop: '8px' }}>
                      {voice.recording ? <Square size={14} fill="currentColor" aria-hidden="true" /> : <Mic size={16} aria-hidden="true" />}<bdi>{voiceLabel(t.answerByVoice)}</bdi>
                    </button>
                  )}
                  {voice.error && <div role="alert" style={{ color: NEON.red, fontSize: '0.8rem', lineHeight: 1.4, marginTop: '4px' }}>{t.voiceErrors[voice.error]}</div>}
                </div>
              )}
              {incomplete && (
                <div role="status" data-testid="ai-quote-draft-need-quantity" style={{ fontSize: '0.78rem', color: NEON.amber || NEON.textSecondary, fontWeight: 600, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}>
                  <span>{t.blockedLines(incompleteIdx.map((i) => (isHebrew ? `„${String(lines[i].description || '').trim() || '—'}”` : `“${String(lines[i].description || '').trim() || '—'}”`)).join(', '))}</span>
                  {/* PRODUCT_TRUTH_DECORATIVE: moves the focus to the first field that still blocks adding the draft lines */}
                  <button type="button" data-testid="ai-quote-draft-goto-field" onClick={focusFirstIncomplete} style={{ background: 'none', border: 'none', padding: '4px 2px', minHeight: '32px', cursor: 'pointer', color: NEON.button, fontWeight: 700, textDecoration: 'underline', fontSize: '0.78rem' }}>{t.goToField}</button>
                </div>
              )}
              {confirmAgain && (
                <div role="alertdialog" aria-label={t.again} data-testid="ai-quote-draft-again-confirm" style={{ fontSize: '0.8rem', color: NEON.textPrimary, border: `1px solid ${NEON.amber || NEON.border}`, borderRadius: '8px', padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <span>{t.againLoses}</span>
                  <span style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    {/* PRODUCT_TRUTH_DECORATIVE: keeps the edited draft (cancels "different description") */}
                    <button type="button" onClick={() => setConfirmAgain(false)} style={secondaryBtn}>{t.againKeep}</button>
                    {/* PRODUCT_TRUTH_DECORATIVE: confirms discarding the draft edits and returns to the description */}
                    <button type="button" onClick={goAgain} style={secondaryBtn}>{t.againConfirm}</button>
                  </span>
                </div>
              )}
              {/* 2026-11-15 (law 49): the action row stays at the bottom of the window in both languages */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'flex-end', position: 'sticky', bottom: 0, zIndex: 1, background: NEON.bgCard, paddingBlock: '8px' }}>
                {/* PRODUCT_TRUTH_DECORATIVE: returns to the description step of the AI draft dialog (the description text is kept) */}
                <button type="button" onClick={() => (edits ? setConfirmAgain(true) : goAgain())} style={secondaryBtn}>{t.again}</button>
                {/* PRODUCT_TRUTH_CAPABILITY: smart_quote */}
                <button type="button" onClick={apply} disabled={!canApply} style={{ ...primaryBtn, opacity: canApply ? 1 : 0.6 }}>
                  <Check size={16} aria-hidden="true" />{chosenChanges.length ? t.applyChanges : t.apply(chosen.length)}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
