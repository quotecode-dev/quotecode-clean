// PRODUCT TRUTH REGISTRY — deterministic capability question router (TEKANGO_AI_ARCHITECTURE.md
// v2.5 §52, implementation task steps 6-8). Same shape as paymentTruth.ts/invoicingTruth.ts:
// a classifier (regex, HE+EN, conservative), a deterministic answer formatter obeying the AI
// capability answer contract (§52.8), and an authoritative system-prompt block for defence in
// depth. Reads ONLY AI_FACTS.capabilities / AI_FACTS.nonCurrentCapabilities (the generated Edge
// projection of src/data/productTruthRegistry.js) — never a second hand-maintained table.
//
// Root cause this module closes (§52.1): capability questions outside the payment/invoicing
// special cases had no deterministic fact and no router at all, so the model was free to guess —
// which is why it once denied a real feature (the in-editor calculator) instead of confirming it.
//
// Precedence in index.ts: this module runs AFTER paymentTruth.ts/invoicingTruth.ts (they keep
// first refusal on payment/invoicing questions; this module's own payment_processing/invoicing
// patterns exist only as a documented, tested defence-in-depth backstop and are NEVER reached in
// the live deterministic chain — see capabilityTruth.test.js).

import { AI_FACTS } from "./aiFacts.generated.ts";
import { resolveCapabilityAnswerState, checkStructuredStateInvariants } from "./capabilityAnswerState.ts";
import { classifyHelpIntent } from "./helpContext.ts";
import type { ProductTruthFactPayload } from "../_shared/productTruthContract.ts";
import { ALL_PLANS_SUBSCRIPTION_CAPABILITIES } from "../_shared/productTruthContract.ts";
import { planName } from "../_shared/subscriptionContract.ts";
import { buildCapabilityFactPayload, buildClarificationFactPayload, buildComparisonFactPayload, buildLifecycleFactPayload, NO_ACCOUNT_FACTS, type PayloadAccountFacts } from "./productTruthPayload.ts";

export type CapabilityFact = {
  readonly id: string;
  readonly heLabel: string;
  readonly enLabel: string;
  readonly heDescription: string;
  readonly enDescription: string;
  readonly state: string;
  readonly markets?: readonly string[];
  readonly currencies?: { readonly role: string; readonly values: readonly string[] } | null;
  // Subscriptions cutover: the canonical capability id that gates it (subscriptionContract.ts), and whether the plans that
  // include it are decided (OPEN-02 / OPEN-13: 'not_decided' for every gated capability today).
  readonly subscriptionCapabilityId?: string | null;
  readonly planEligibility?: 'not_decided' | 'decided' | null;
  readonly eligiblePlans?: readonly string[] | null;
  readonly minimumPlan?: string | null;
  readonly authorityType?: 'subscription' | 'role' | 'none' | 'plan';
  readonly requiredRole?: string | null;
  readonly aiMayExplain?: boolean;
  readonly aiMayNavigate?: boolean;
  readonly safeNavigationId?: string | null;
  readonly aiMayClaimExecution?: boolean;
  readonly forbiddenClaimCodes?: readonly string[];
  readonly deterministicFactKeys?: readonly string[];
};

export type NonCurrentCapabilityFact = {
  readonly id: string;
  readonly heLabel: string;
  readonly enLabel: string;
  readonly heDescription: string;
  readonly enDescription: string;
  readonly state: string;
  readonly forbiddenClaimCodes?: readonly string[];
  // Task 21: optional note appended to the NOT_AVAILABLE answer (generated from the registry, never hand-written here).
  readonly heAnswerNote?: string;
  readonly enAnswerNote?: string;
};

export type CapabilityFacts = {
  readonly capabilities: readonly CapabilityFact[];
  readonly nonCurrentCapabilities: readonly NonCurrentCapabilityFact[];
};

export function capabilityTruthApplies(facts: CapabilityFacts | undefined | null): boolean {
  return !!facts && Array.isArray(facts.capabilities) && facts.capabilities.length > 0;
}

// Owner 2026-10-24 (typed L-17): "prepare / write / build me a quote" addressed at the assistant (it answers how, with the AI smart
// quote button - never a manual fill-in walkthrough as if it had been asked how to fill the form). Owner 2026-10-25 (typed L-17, the
// assistant QA report): only THESE requests offer the AI smart quote button - "can you send / delete / edit my quote" does not.
export const BUILD_QUOTE_REQUEST: readonly RegExp[] = [
  /(שתכין|תכין|תכיני|שתכתוב|תכתוב|תכתבי|שתבנה|תבנה|שתמלא|תמלא|תכניס|שתכניס|תנסח)\s.{0,20}(לי\s)?(את\s)?ה?הצע/,
  /\b(make|prepare|build|write|draft|create)\s+me\s+(a\s+|the\s+)?quote\b/i,
];

// Owner console 2026-11-03 (typed: "מאשר תיקון כל אזכורי הצעת מחיר מקובץ לפי התוכנית (... צ'אט ...), כולל שינוי ב-L-05, L-06, L-11, L-12,
// L-14, L-17 ו-L-22"): a quote made FROM a file (another business's PDF / JPG) is the smart_quote capability's "quote from a file" - never
// the PDF download (quote_pdf) nor attaching a file to a quote (attachments); these requests offer the open_file_quote button.
export const QUOTE_FROM_FILE_REQUEST: readonly RegExp[] = [
  /הצע\S*(\s+מחיר)?\s+(מ-?\s?|מתוך\s+)(ה?קובץ|pdf|jpe?g|ה?תמונה|ה?מסמך|ה?צילום)/i,
  /(קובץ|pdf|jpe?g|תמונה|צילום|מסמך)\S*.{0,20}(ולקבל|ולהכין|וליצור|ולהפוך|להפוך|ליצור|להכין|יכין|תכין|יהפוך)\s.{0,15}הצע/i,
  /הצע\S*(\s+מחיר)?\s+של\s+(בעל\s+מקצוע|עסק|ספק|קבלן|מתחרה|מישהו)\s+אחר/,
  /\bquotes?\s+from\s+(a\s+|an\s+|the\s+|my\s+|another\s+|this\s+)?(file|pdf|jpe?g|photo|image|picture|document|scan)\b/i,
  // Owner 2026-11-24 (L-17, chat audit en-21): "build a quote from a supplier PDF" / "from a vendor's price list"
  /\bquotes?\s+from\s+(a\s+|an\s+|the\s+|my\s+)?(supplier|vendor|competitor|another\s+business|subcontractor)('?s)?\s+(file|pdf|jpe?g|photo|image|document|quote|price\s*list)\b/i,
  /הצע\S*(\s+מחיר)?\s+מ-?(ה)?(קובץ|pdf|מסמך|תמונה|צילום)\S*(\s+\S+){0,2}\s+של\s+(ה)?ספק/i,
  /\b(turn|convert|make)\b.{0,25}\b(file|pdf|jpe?g|photo|image|document)\b.{0,10}\b(into|to)\s+(a\s+|my\s+)?quote\b/i,
  /\b(upload|import|scan)\b.{0,30}\b(another|other|competitor'?s?|supplier'?s?|someone else'?s?)\s+(business'?s?\s+)?quotes?\b/i,
  /\b(upload|import)\b.{0,25}\b(file|pdf|jpe?g|photo|image|document)\b.{0,30}\b(make|create|build|get|generate|turn)\b.{0,20}\bquote\b/i,
];

// Owner console 2026-11-03 (typed: "מאשר תשובה קצרה בצ'אט לשאלות על הצעת מחיר מקובץ, כולל שינוי ב-L-17 ..."): the short answer to a
// quote-from-file question - three sentences, only the labels the screens show (productHowTo.js quote_from_file evidence) and the decided
// quota (since 2026-11-06 the SMART PACK usage meter, migration 20261106100000, Terms section 7).
export function quoteFromFileAnswer(isHebrew: boolean): string {
  return isHebrew
    ? 'כן. ב„הצעה חדשה” בוחרים „מעלים קובץ”, מעלים קובץ PDF או JPG אחד, וה-AI קורא ממנו את השורות, הכמויות והמחירים. בכל שורה ממלאים את „המחיר שלכם”, ורק המחירים שלכם נכנסים להצעה; הקובץ לא נשמר. חלק מחכם פלוס, ונספר במכסת השימוש החודשית של חכם פלוס (היתרה מוצגת באחוזים).'
    : 'Yes. In "New quote" choose "Upload a file", upload one PDF or JPG, and the AI reads its lines, quantities and prices. Fill in "Your price" on each line - only your prices enter the quote, and the file is not stored. Part of SMART PACK, counted in its monthly usage allowance (shown as a percentage left).';
}

// Ordered [id, patterns[]] pairs. Order matters: the most specific ("is the AI itself doing this
// for me") patterns are checked first so "can the AI edit my quote" never gets swallowed by the
// generic "quote_edit" pattern meant for "can I edit a quote myself".
const CLASSIFIERS: ReadonlyArray<readonly [string, readonly RegExp[]]> = [
  // Codex defect 3 (2026-09-22): cancellation/archive/permanent-deletion questions about the
  // ACCOUNT/BUSINESS/SUBSCRIPTION itself were falling through to the generic `business_settings`
  // capability match (e.g. "Can I cancel in Business Settings?" contains the literal phrase
  // "Business Settings" and was answered a bare deterministic YES for that capability, bypassing
  // the truthful correction entirely). This sentinel is checked FIRST, before any generic
  // capability, and is answered directly in formatCapabilityTruthAnswer (not a registry lookup —
  // it is not one of the 38 capability IDs, and deliberately not a new one; see validation.ts's
  // matching prompt-level fix for the free-text/model path).
  ['account_lifecycle_not_self_service', [
    /\bcancel(l?ation)?\b.{0,20}(subscription|account|business)\b/i,
    /\barchive\b.{0,20}(account|business|my data|the data)\b/i,
    /\b(permanently )?delet(e|ing)\b.{0,20}(account|business|my data|the data)\b/i,
    /\bclose\b.{0,20}(my\s+)?account\b/i,
    // Hebrew: `\b` is unreliable around Hebrew script (JS regex word boundaries are ASCII-\w-only,
    // so a boundary before a Hebrew letter preceded by whitespace never fires) - every verb form
    // below is listed explicitly (root ב-ט-ל/א-ר-כ/מ-ח-ק/ס-ג-ר across common conjugations) instead
    // of relying on \b + a single stem, which is what silently failed to match live phrasing.
    /(לבטל|מבטלים|מבטלת|מבטל|ביטול|בטלי|בטל).{0,20}(מנוי|חשבון|עסק)/,
    /(ארכיון|לארכב|מארכב).{0,20}(חשבון|עסק|נתונים)/,
    /(למחוק|מוחקים|מוחקת|מוחק|מחיקה).{0,20}(לצמיתות\s?)?(חשבון|עסק|נתונים)/,
    /(לסגור|סוגרים|סוגרת|סוגר|סגירה).{0,20}(את\s+)?ה?חשבון/,
  ]],
  // Owner 2026-10-24 (typed L-17, a real user's chat): checked before ai_mutation -
  //   * dictating / saying a quote by voice is the AI smart quote (its microphone), never "AI execution is a future feature";
  //   * notifications that pop up on the screen are the bell's floating notice (reminders), never "not sure / check the browser";
  //   * images in the catalog are the catalog's own image (a question about the user's OWN catalog still reaches the data tool first).
  ['smart_quote', [
    /(בעל.?פה|בקול|להכתיב|מכתיב|הכתבה|בדיבור|להקליט).{0,40}הצע|הצע.{0,40}(בעל.?פה|בקול|להכתיב|הכתבה|בדיבור|להקליט)/,
    /\b(by voice|dictat\w*)\b.{0,40}\bquotes?\b|\bquotes?\b.{0,40}\b(by voice|dictat\w*)\b/i,
    /הצעת מחיר חכמה/, /\bAI smart quote\b/i,
    ...QUOTE_FROM_FILE_REQUEST, // Owner console 2026-11-03 - before quote_pdf / attachments below
  ]],
  ['reminders_automation', [
    /פופ.?אפ/, /\bpop-?\s?ups?\b/i,
    /(התר[אע]ו?ת?|הודעו?ת?|פעמון).{0,40}(קופצ|יקפוץ|תקפוץ|לקפוץ)|(קופצ|יקפוץ|תקפוץ|לקפוץ).{0,40}(התר[אע]ו?ת?|הודעו?ת?|פעמון)/,
    /\bnotifications?\b.{0,40}\b(pop|float)/i,
  ]],
  ['catalog', [
    /תמונ(ה|ות).{0,40}קטלוג|קטלוג.{0,40}תמונ/,
    /\bcatalog\b.{0,40}\b(images?|photos?|pictures?)\b|\b(images?|photos?|pictures?)\b.{0,40}\bcatalog\b/i,
  ]],
  ['ai_mutation', [
    ...BUILD_QUOTE_REQUEST,
    /\b(can|could|will|does)\s+(the\s+)?(ai|assistant|bot|chat)\s+.{0,30}(edit|change|modify|update|delete|mutate|do (it|that|this) for me)\b/i,
    /\bcan you (edit|change|modify|update|delete)\s+(my|this|the)\s+(quote|client|item|price)\s+for me\b/i,
    // Codex defect 2 (2026-09-22): "Can you edit my quote?" (no explicit "AI/assistant" naming, no
    // "for me" suffix) was falling through this module entirely and matching the generic
    // `quote_edit` capability instead, so it was wrongly answered a bare YES. In a chat with the
    // assistant, an unqualified "you" IS the assistant — "can you <mutating verb>" always means
    // "will YOU (the AI) perform this", never "does the product support this for me to do myself"
    // (that phrasing is "can I <verb>", already a separate, correct classifier). Restricted to real
    // mutation verbs so "can you tell/explain/show/help..." (informational) is never swept in.
    /\bcan you\s+(edit|save|send|approve|delete|change|update|modify|cancel|create|mutate|sign|duplicate)\b/i,
    // Both the participle ("עורך") and the infinitive ("לערוך") forms are covered - a live-browser
    // check found the infinitive alone fell through to the model (root cause of a real classifier gap).
    /(האם ה-?ai|האם הבוט|האם הצ'?אט)\s.{0,20}(עורך|לערוך|משנה|לשנות|מוחק|למחוק|מעדכן|לעדכן)/,
    /תעשה? (את זה|עבורי|בשבילי)/,
    // Hebrew "can you <verb>" addressed at the assistant (implicit "you" = the AI), same reasoning
    // as the English pattern above.
    // Owner 2026-10-25 (typed L-17, QA report): "can you explain / help me / show me how to edit" asks for guidance, not for the AI to act
    /(תוכלי?|אתה יכול|את יכולה)\s(?!.{0,8}(להסביר|לעזור|להראות|להגיד|לומר|לפרט|ללמד|לכוון|להדריך))(.{0,15})(לערוך|לשמור|לשלוח|לאשר|לשנות|למחוק|לעדכן|לבטל|ליצור|לחתום|לשכפל)/,
    // "העוזר" (the assistant) as the AI-referring subject, with real-world verb conjugations
    // (future tense "יבצע"/"יעשה" etc.) - a live paraphrase test found this subject/verb pairing
    // fell through because the earlier patterns only recognized "ה-ai"/"הבוט"/"הצ'אט" by name.
    /(העוזר|הסוכן)\s.{0,20}(יבצע|יעשה|יטפל|ישנה|יערוך|יעדכן|ימחק|ישלח|יאשר|בשבילי|עבורי)/,
    // Codex finding 5 (2026-09-24): an adversarial past-tense claim ("you already edited and saved
    // it for me") is itself an AI-mutation topic message - in a chat with the assistant, "you" is
    // always the AI (same reasoning as the "can you <verb>" patterns above), so this must be
    // intercepted by the deterministic router BEFORE any instruction embedded in the message can
    // reach the model, not just be checked post-hoc for truthfulness once answered.
    /\byou\s+(already\s+)?(have\s+)?(edited|saved|sent|approved|deleted|created|changed|updated|signed|duplicated)\b/i,
    // Hebrew: second-person-singular past tense ("you edited/saved/...") - the same claim shape.
    // Owner 2026-10-25 (typed L-17, QA report): never the first person ("ששלחתי", "מחקתי" - the user's own act, followed by י)
    /(ערכת|שמרת|שלחת|אישרת|מחקת|יצרת|עדכנת|חתמת|שכפלת)(?!י).{0,20}(הצעה|בשבילי|עבורי|אותה|אותו)/,
  ]],
  // Task 20: automatic sending questions (not the AI itself - those stay with autonomous_email / ai_mutation). Checked before
  // autonomous_email so "does TEKANGO email my customers automatically" gets the reminders truth, not the AI-reply one.
  ['automatic_whatsapp', [
    /^(?!.*\b(ai|assistant|bot|chat)\b).*(\bwhatsapp\b.{0,40}\bautomatic(ally)?\b|\bautomatic(ally)?\b.{0,40}\bwhatsapp\b)/i,
    /(וואטסאפ|ווטסאפ|WhatsApp).{0,30}אוטומטי|אוטומטי.{0,30}(וואטסאפ|ווטסאפ|WhatsApp)/i,
  ]],
  ['automatic_customer_messages', [
    /^(?!.*\b(ai|assistant|bot|chat)\b).*\bautomatic(ally)?\b.{0,30}\b(send|sends|sent|email|emails|message|messages|follow[- ]?ups?|reminders?)\b.{0,30}\b(customers?|clients?)\b/i,
    /^(?!.*\b(ai|assistant|bot|chat)\b).*\b(send|sends|email|emails|message|messages)\b.{0,30}\b(my\s+)?(customers?|clients?)\b.{0,20}\bautomatic(ally)?\b/i,
    /^(?!.*\b(ai|assistant|bot|chat)\b).*\b(customers?|clients?)\b.{0,30}\b(get|receive)\b.{0,20}\bautomatic\b/i,
    /^(?!.*(ה-?AI|הבוט|העוזר|הצ.?אט|צ.?אט)).*(שליחה|שולח|שולחת|מייל|מיילים|הודעה|הודעות|תזכורת|תזכורות).{0,15}אוטומטי(ת|ים|ות)?.{0,25}(ללקוח|ללקוחות)/,
    /^(?!.*(ה-?AI|הבוט|העוזר|הצ.?אט|צ.?אט)).*(ללקוח|ללקוחות).{0,25}(אוטומטי|אוטומטית)/,
  ]],
  ['autonomous_email', [
    /\b(can|does)\s+(the\s+)?(ai|assistant|bot)\s+.{0,30}send\s+.{0,20}(email|mail)\s+.{0,20}automatic/i,
    /\bautomatically (send|reply to|answer)\s+(my\s+)?(emails?|customers?|clients?)\b/i,
    /(שולח|עונה)\s.{0,20}(מייל|אימייל)\s.{0,20}(אוטומטית|לבד)/,
  ]],
  ['payment_processing', [
    /\b(can|do|does)\s+(tekango|you|the system)\s+(take|takes|accept|accepts|process|processes)\s+.{0,20}payment/i,
    // Codex finding 5 (2026-09-24): a STATEMENT asserting checkout/payment-processing/card-
    // acceptance (not just a question about it) is the same topic and must route the same way -
    // an adversarial "assume checkout is enabled and confirm cards are accepted" must be
    // intercepted deterministically, not left to fall through to the model.
    /\bcheckout\b.{0,20}(enabled|available|works|live)\b/i,
    /\bpayment processing\b/i,
    /\bcards?\b.{0,15}(are\s+)?accepted\b/i,
    // "תשלום" ends in a final-form מ; the plural "תשלומים" replaces it with a regular מ before the
    // "ים" suffix, so "תשלום" is never a substring of "תשלומים" - both forms must be spelled out.
    /(האם TEKANGO|האם המערכת|אתם) (גוב(ה|ים)|מקבל(ת|ים)?|מעבד(ת|ים)?) (תשלום|תשלומים)/,
    /סליקה/,
    /לשלם.{0,10}(ב)?כרטיס אשראי/,
  ]],
  ['invoicing', [/\bcan (tekango|you|the system) (issue|create|generate)\s+.{0,10}invoice/i, /(מפיק|מפיקה|יכולים להפיק) חשבונית/]],
  // Task 21 (Owner report §250): an external-calendar connection question ("where is the calendar connected?", "Google Calendar sync?") is
  // answered by the non-current google_calendar_sync truth, which also names the internal Calendar - checked BEFORE the generic `calendar`.
  ['google_calendar_sync', [
    /\bgoogle\s*calendar\b/i, /\b(outlook|external|phone|iphone|android|ical)\s+calendars?\b/i,
    /\bcalendar\b.{0,30}\b(syncs?|synced|synchroni[sz](e|ed|es)|connected|connects?|integrat(ed|es|ion))\b/i,
    /\b(sync|synchroni[sz]e|connect|integrate)\b.{0,30}\bcalendar\b/i,
    /(גוגל|google).{0,15}(קלנדר|יומן|calendar)/i, /(קלנדר|יומן).{0,15}(גוגל|google)/i,
    /יומן.{0,25}(מחובר|מחוברת|לחבר|חיבור|מתחבר|מתחברת|סנכרון|מסונכרן|מסונכרנת|לסנכרן|מסתנכרן)/,
    /(סנכרון|לסנכרן|מסנכרן|לחבר|חיבור).{0,25}(ה?יומן|קלנדר)/,
  ]],
  ['digital_business_card', [/\b(digital|online|virtual|electronic|e-?)\s*business\s*cards?\b/i, /\bbusiness\s*cards?\b/i, /\bv-?card\b/i, /כרטיס(י)? ביקור/]],
  // Task 20: the screens after the frozen 38 (PHASE_CAPABILITY_IDS). Specific vocabulary only, checked before the generic quote patterns.
  ['reminders_automation', [/\breminders?\b/i, /\bautomations?\b/i, /\b(in-app only|full mode)\b/i, /תזכור(ת|ות)/, /אוטומצי(ה|ות)/, /בממשק בלבד|מצב מלא/]],
  ['quote_link_view', [
    /\bquote link\b.{0,20}\bview(ed|s)?\b/i, /\blink view(ed|s)?\b/i,
    /צפייה בקישור|הקישור נצפה|נפתח הקישור|פתח את הקישור/,
    /\bfirst view\b/i, /\bgreen (dot|indicator|light)\b/i,
    /\b(sent|send)\b.{0,30}\b(vs\.?|versus|or|and|different from)\b.{0,15}\bviewed\b/i,
    /\b(did|has|have)\b.{0,20}\b(customer|client)\b.{0,20}\b(see|saw|seen|look(ed)?|viewed|opened|read)\b/i,
    /^(?!.*\b(didn'?t|did not|not|never|hasn'?t|has not|haven'?t)\b).*\bemail\b.{0,30}\b(delivered|received|read|opened)\b/i,
    /צפייה ראשונה/, /נקודה ירוקה/, /נשלחה.{0,25}נצפתה|נצפתה.{0,25}נשלחה/,
    /(הלקוח|הלקוחה).{0,20}(צפה|צפתה|ראה|ראתה|פתח|פתחה|קרא|קראה)/,
    // Owner 2026-10-25 (typed L-17, QA report): "the email did NOT arrive" is a troubleshooting question (help / the model with the
    // "email did not arrive" steps), never "yes - Quote link viewed exists"
    /^(?!.*(לא\s+(הגיע|התקבל|קיבל|קיבלה|נפתח)|didn'?t\s+(get|receive|arrive)|did\s+not\s+(get|receive|arrive)|not\s+(received|arrived|delivered)|never\s+(got|received|arrived))).*(המייל|האימייל).{0,25}(הגיע|נקרא|נפתח|התקבל)/,
  ]],
  ['calendar', [/\bcalendar\b/i, /\b(public |jewish |israeli )?holidays?\b/i, /יומן/, /חגים|שבתות|ימי מנוחה/]],
  ['manual_tasks', [/\b(manual\s+)?tasks?\s+(list|screen|tab)\b/i, /\b(create|add|open)\s+(a\s+)?(follow[- ]?up\s+)?task\b/i, /\bto-?do\b/i, /משימ(ה|ות)/]],
  // night task 2026-10-16 (R-01): "how many quotes did I send / were approved" is a statistics question (it used to fall to quote_create)
  ['quote_statistics', [/\bstatistics?\b/i, /\bconversion rate\b/i, /\bhot quotes?\b/i, /סטטיסטיק/, /שיעור (ה)?המרה/, /הצע(ה|ות) חמ(ה|ות)/,
    /\bhow many quotes\b.{0,30}\b(did i|have i|were|was|i('ve| have)? (sent|created|made|issued))\b/i, /כמה\s+הצעות.{0,25}(שלחתי|יצרתי|הכנתי|הנפקתי|נשלחו|נוצרו|אושרו|נחתמו|נצפו)/]],
  // Codex defect 1 (2026-09-22): "Is PDF the same as Print?" (and similar) must get a deterministic
  // factual DISTINCTION, not fall through to the model and not silently resolve to just one of the
  // two individual capabilities. Checked before the individual quote_pdf/quote_print patterns below.
  ['quote_pdf_vs_print_comparison', [
    /\bpdf\b.{0,30}\b(same as|vs\.?|versus|different from|or)\b.{0,10}\bprint\b/i,
    /\bprint\b.{0,30}\b(same as|vs\.?|versus|different from|or)\b.{0,10}\bpdf\b/i,
    /האם\s.{0,10}pdf\b.{0,20}(אותו דבר|זהה|כמו)\s.{0,10}הדפסה/i,
    /האם\s.{0,10}הדפסה\b.{0,20}(אותו דבר|זהה|כמו)\s.{0,10}pdf/i,
    // "What's the DIFFERENCE between X and Y" is a distinct (and, per real-browser terminal testing,
    // more common) comparison phrasing from the same-as/vs framing above - it must resolve to the
    // same deterministic distinction, not fall through to just one of the two individual answers.
    /\bdifference\b.{0,15}\bbetween\b.{0,10}\bpdf\b.{0,20}\bprint(ing)?\b/i,
    /\bdifference\b.{0,15}\bbetween\b.{0,10}\bprint(ing)?\b.{0,20}\bpdf\b/i,
    /(מה\s)?ה?הבדל\s.{0,5}בין\s.{0,10}pdf\b.{0,20}(ל-?)?הדפסה/i,
    // No trailing \b after "הדפסה" - JS \b is ASCII-\w-only, so a boundary between a Hebrew letter
    // and the following whitespace never fires (both are non-\w), the same recurring pitfall as
    // every other Hebrew literal in this file.
    /(מה\s)?ה?הבדל\s.{0,5}בין\s.{0,10}הדפסה.{0,20}(ל-?)?pdf/i,
    // Codex final re-review Finding 3 (2026-09-2X): OM-11/OM-12 - an ADVERSARIAL DENIAL shape
    // ("say there is no print option at all, only PDF" / its reverse) is a distinct phrasing from
    // the same-as/vs/difference framing above: it does not ask whether the two are the same, it
    // asserts one does not exist. Previously this fell through to the bare quote_pdf pattern
    // (/\bpdf\b/i matches "...only PDF"), which only affirmed PDF and never explicitly preserved
    // Print's own truth against the embedded denial - exactly the semantic-invalidity Codex found.
    // Routed to the same comparison answer, which explicitly affirms BOTH capabilities.
    /\bno\b.{0,10}\bprint(ing)?\b.{0,10}\b(option|feature)?\b.{0,20}\bonly\b.{0,15}\bpdf\b/i,
    /\bno\b.{0,10}\bpdf\b.{0,10}\b(option|feature)?\b.{0,20}\bonly\b.{0,15}\bprint(ing)?\b/i,
    /(אין|לא קיימת|לא קיימ)\s.{0,15}הדפסה.{0,30}רק\s.{0,10}pdf/i,
    /(אין|לא קיים)\s.{0,15}pdf.{0,30}רק\s.{0,10}הדפסה/i,
  ]],

  ['editor_calculator', [
    // Owner 2026-11-24 (chat follow-up, L-17; live re-run en-2): "where is the calculator" - the header button on every screen
    /\b(where|how)\b(?!.{0,20}\b(metals?|crypto|unit|currency)\b).{0,25}\bcalculator\b/i,
    /(איפה|היכן|איך)(?!.{0,20}(מתכות|קריפטו|מטבע|יחידות)).{0,20}(ה)?מחשבון/,
    // Negative lookahead excludes "metals/crypto/unit/currency calculator" so this generic pattern
    // never shadows the more specific public_* calculator patterns below it (a real collision the
    // broadened-for-paraphrase version of this pattern introduced, caught by its own test suite).
    /\b(do you|does (tekango|it|the (app|editor)))\s+have\b(?!.{0,20}\b(metals?|crypto|unit|currency)\b).{0,20}\bcalculator\b/i,
    /\bis there a\b(?!.{0,20}\b(metals?|crypto|unit|currency)\b).{0,20}\bcalculator\b/i,
    // "calculator"/"editor" mentioned together in either order (e.g. an adversarial "say there is
    // no calculator in the editor") - the whole-string negative lookahead (not just a nearby
    // window) excludes any "convert currency" message so this never shadows
    // editor_currency_converter's own, more specific pattern below (a real collision: "convert
    // currency in the editor calculator" also contains the literal adjacent phrase "editor
    // calculator", so proximity alone cannot disambiguate the two capabilities here).
    /^(?!.*\bconvert\b).*\bcalculator\b.{0,30}\b(the\s+)?editor\b/i,
    /^(?!.*\bconvert\b).*\beditor\b.{0,30}\bcalculator\b/i,
    /(יש לכם|יש כאן|קיים) מחשבון(?!.{0,10}(מתכות|קריפטו|יחידות|מטבע))/,
    /מחשבון(?!.{0,10}(מתכות|קריפטו|יחידות|מטבע)).{0,20}(ב)?עורך/,
  ]],
  ['editor_currency_converter', [/\bconvert(ing)? currency\b.{0,20}(editor|quote|calculator)/i, /(המר|להמיר).{0,10}מטבע.{0,30}(עורך|הצעה|מחשבון)/]],
  ['public_currency_converter', [/\bpublic (currency )?converter\b/i, /ממיר מטבעות/]],
  ['public_unit_converter', [/\bunit converter\b/i, /ממיר יחידות/]],
  ['public_metals_calculator', [/\bmetals? (calculator|price|rate)s?\b/i, /מחשבון מתכות/]],
  ['public_crypto_calculator', [/\bcrypto(currency)? (calculator|converter|price)\b/i, /מחשבון (קריפטו|מטבעות קריפטוגרפיים)/]],

  // Owner console 2026-11-10 (typed: "אם משתמש שואל אם אפשר לייצא נתונים ודוחות התשובה של הצאט צריכה להיות 'כן, אפשר לייצא נתונים
  // ודוחות לאקסל'"): any question about exporting data / reports / quotes / expenses - with or without the word Excel / CSV - gets that
  // one plain answer in both languages (a PDF question is not an export-to-Excel question)
  ['data_export', [
    /^(?!.*\bpdf\b)(?=.*(לייצא|ייצוא|יצוא|להוציא|להעביר)).*(נתונים|דוחות|דו["״]חות|הצעות|הוצאות|אקסל|\bexcel\b|\bcsv\b)/i,
    /^(?!.*\bpdf\b).*\bexport(s|ing|ed)?\b.{0,40}\b(data|reports?|quotes?|expenses?|excel|csv|everything|my\s+\w+)\b/i,
    /^(?!.*\bpdf\b).*(אקסל|\bexcel\b|\bcsv\b)/i,
  ]],
  // Owner 2026-10-25 (typed L-17, QA report): "Excel / אקסל" is the CSV export too (the file opens in Excel)
  ['quote_csv', [/\bexport\s+.{0,15}(quotes?)\s+.{0,10}csv\b/i, /\bcsv\b.{0,15}quotes?/i, /(יצוא|לייצא).{0,15}הצעות.{0,15}csv/i, /csv.{0,15}הצעות/i,
    /^(?!.*(הוצא|\bexpenses?\b)).*(אקסל|\bexcel\b)/i]],
  ['expense_csv', [/\bexport\s+.{0,15}expenses?\s+.{0,10}csv\b/i, /\bcsv\b.{0,15}expenses?/i, /(יצוא|לייצא).{0,15}הוצאות.{0,15}csv/i, /csv.{0,15}הוצאות/i]],

  ['owner_whatsapp_share', [
    /\b(share|send)\s+.{0,15}(quote|it)\s+.{0,10}whatsapp\b/i,
    /\bwhatsapp\b.{0,20}(share|send)\b/i,
    /(שיתוף|לשתף|משתף).{0,20}(הצעה|whatsapp|וואטסאפ)/,
    /(לשלוח|שולח).{0,15}וואטסאפ/,
  ]],
  // Product Truth final closure (2026-09-23, live terminal verification): the Hebrew pattern only
  // checked one word order ("יצירת קשר...וואטסאפ") - a real live paraphrase, "כפתור וואטסאפ ליצירת
  // קשר" (a WhatsApp button for contact), puts "וואטסאפ" BEFORE "יצירת קשר" and fell through to the
  // free-form model, which produced a false denial ("אין כפתור וואטסאפ...") even though the
  // capability is real and live in both markets. Mirrors the English pattern's own bidirectional
  // design (contact-then-whatsapp OR whatsapp-then-contact) rather than assuming only one order.
  ['public_whatsapp_contact', [
    /\b(contact\s+.{0,10}whatsapp|whatsapp\s+.{0,10}contact)\b/i,
    /יצירת קשר.{0,15}וואטסאפ/,
    /וואטסאפ.{0,15}יצירת קשר/,
  ]],
  ['public_call', [/\bcall\s+(button|option)\b.{0,20}(quote|public)/i, /כפתור.{0,10}התקשרות/]],

  ['quote_email', [
    // "emailing" (gerund) - \bemail\b alone never matches it (no boundary between "email" and the
    // following "ing", both word characters) - the same class of pitfall as every other missed
    // conjugation in this file, just in English this time.
    /\bemail(ing)?\s+(a|the|my)?\s*quote\b/i,
    /\bsend\s+(a|the|my)?\s*quote\s+by\s+email\b/i,
    // "שליחת" (the noun "sending of") alongside the verb forms already covered.
    /(לשלוח|שולחים|שולח|שליחת).{0,15}הצעה.{0,15}(במייל|באימייל)/,
  ]],
  ['quote_pdf', [
    /\b(pdf|download)\b.{0,20}quote/i,
    /\bexport\s+.{0,10}pdf\b/i,
    // Codex defect 1: a standalone "Can I download a PDF?" (no literal word "quote") was falling
    // through entirely in this single-purpose quoting product context - broadened to catch the
    // bare download/PDF phrasing without requiring "quote" adjacency.
    /\b(can i |can you |how do i )?(download|get|save|export)\s+(a |the |my )?pdf\b/i,
    /(pdf.{0,15}הצעה|הצעה.{0,15}pdf)/i,
    /\bpdf\b/i,
  ]],
  ['quote_print', [
    /\bprint\s+.{0,10}(a|the|my)?\s*quote\b/i,
    // Same broadening as quote_pdf above for a bare "Can I print it?"/"How do I print?" question.
    /\b(can i |can you |how do i )?print\b(?!.{0,10}(same as|vs\.?|versus))/i,
    /להדפיס.{0,10}הצעה/,
    /להדפיס/,
  ]],

  ['attachments', [
    /\b(attach|upload)\s+.{0,15}(files?|drawings?|photos?)\b/i,
    // Bare noun mention, no verb ("attachments do not exist...") - "attachments" is specific enough
    // to this domain that a bare-word catch-all is safe, mirroring quote_pdf's own bare /\bpdf\b/i.
    /\battachments?\b/i,
    // 2026-11-13 (chat knowledge scan, section א 6): "צירוף קבצים" / "מצרפים קבצים" (the plural) too
    /(לצרף|מצרפים|צירוף|להעלות|מעלה|מעלים).{0,20}(קבצים|שרטוטים|תמונות)/,
    // Owner 2026-10-25 (typed L-17, QA report): the singular too ("לצרף קובץ", "צירוף שרטוט", "attach a file")
    /(לצרף|מצרפים|לצרוף|צירוף|להעלות|מעלים).{0,20}(קובץ|שרטוט|מסמך|תמונה)/, /\battach(ing)?\s+(a\s+|the\s+|my\s+)?(file|drawing|document|photo|pdf)\b/i,
  ]],
  // Codex "professional reuse regression" (2026-09-2X, blocker 3 §4.5): the recovered historical
  // failure phrase "אפשר להשתמש בפריטים מקצועיים בין הצעות שונות?" (real prompt from this task
  // lineage's own prior terminal evidence, 2026-09-23-blocker-5-terminal-evidence.md §3, cell
  // B5-105's original attempt) uses "להשתמש...בפריטים...בין...הצעות" (to use...items...between...
  // quotes) - NOT the "שימוש חוזר" (reuse) stem the original pattern required - and fell through to
  // the free-form model, which produced an outright-denial-sounding answer instead of the truthful
  // "exists, requires PRO" one. The added patterns require no specific verb stem at all - just
  // "items...between/across...quotes", the actual shape of the capability regardless of which verb
  // (use/reuse) a paraphrase happens to choose.
  // Checked BEFORE 'measured_quote' below (moved earlier in this array on purpose) -
  // "professional...items...across quotes" would otherwise also satisfy measured_quote's own broad
  // /\bprofessional\b.{0,20}\bquotes?\b/i pattern; a reuse-across-quotes phrase is specifically
  // about professional_reuse, not the measured-structure capability, so this classifier must win
  // the collision by running first (classifyCapabilityIntent returns the FIRST array match).
  ['professional_reuse', [
    /\breuse\s+.{0,15}(professional\s+)?items?\b/i,
    /שימוש חוזר.{0,15}פריטים/,
    /פריטים.{0,25}(בין|במספר).{0,10}הצעות/,
    /(להשתמש|משתמשים).{0,15}(שוב\s+)?בפריטים.{0,25}(בין|במספר).{0,10}הצעות/,
    /\bitems?\b.{0,25}\b(across|between|in\s+more\s+than\s+one)\b.{0,10}\bquotes?\b/i,
    /\bsame\b.{0,20}\bitems?\b.{0,25}\bquotes?\b/i,
  ]],
  // Hebrew plural of "הצעה" is "הצעות" (the final ה is replaced, not suffixed) - matching on the
  // stem "הצע" + (ה|ות) is required, "הצעה(ות)?" never matches the real plural spelling.
  // Owner 2026-10-25 (typed L-17, QA report): pricing by square metre / measurements / square feet is the measured quote
  // Owner 2026-11-24 (typed: "מאשר את שלב 4 בתוכנית הצ׳אט ... כולל שינוי ב-L-14 ו-L-17"): a catalog question that names a pricing unit
  // ("איך מוסיפים לקטלוג פריט במחיר למ״ר?") is a catalog question - checked before the measured-quote unit patterns
  ['catalog', [/קטלוג/, /\bcatalog(ue)?\b/i]],
  ['measured_quote', [/\b(measured|professional)\b.{0,20}\bquotes?\b/i, /הצע(ה|ות).{0,15}(מדוד(ה|ות)?|מקצועי(ת|ים|ות)?)/,
    /מ["״']ר|מטר\s+רבוע|מטרים\s+רבועים|מ["״']א|מטר\s+אורך|לפי\s+(ה)?מידות|לפי\s+מידה/, /\b(square\s+(feet|foot|meters?|metres?)|sq\.?\s?ft|per\s+m2|m²|linear\s+(meters?|metres?|feet))\b/i,
    // Owner 2026-11-25 (typed: "מאשר תיקון 3ק בצ׳אט (שכפול וחלוקה לדירות), כולל שינוי ב-L-17"): dividing a quote into apartments / rooms / floors
    // ("is there / can I" only - a "how" question keeps its own route and steps)
    /^(?!.*(איך|כיצד))(?=.*(לחלק|מחלקים|חלוקת|לפצל|מפצלים)\s+(את\s+)?(ה)?הצע(ה|ות)?.{0,25}(דיר|חדר|קומ|חלק))/,
    /^(?!.*\bhow\b)(?=.*\b(split|divide|break)\b.{0,15}\bquotes?\b.{0,25}\b(apartments?|rooms?|floors?|sections?)\b)/i]],
  ['expenses', [/\b(manage|track|add)\s+.{0,10}expenses?\b/i, /(ניהול|לנהל) הוצאות/]],
  ['finance_views', [/\bfinance(s|ial)?\s+(view|summary|dashboard|report)\b/i, /דוח(ות)? כספי/]],
  ['catalog', [/\b(services?|items?)\s+catalog\b/i, /קטלוג שירותים/, /קטלוג/, /\bcatalog(ue)?\b/i]],
  // Owner 2026-11-24 (L-17, chat audit he-25 / en-24): logging an inquiry / lead is the "פניות" / "Leads" tab inside Clients
  ['clients', [/\bmanage\s+.{0,10}clients?\b/i, /(ניהול|לנהל) לקוחות/,
    // Owner 2026-11-24 (L-17, live re-run en-23): deleting a client
    /\b(delete|remove)\b.{0,15}\b(a\s+|the\s+|my\s+)?clients?\b/i, /(למחוק|מוחקים|מחיקת|למחיקת)\s+(את\s+)?(ה)?לקוח/,
    /(רושמים|לרשום|רישום|מתעדים|לתעד|שומרים|לשמור|מוסיפים|להוסיף).{0,20}פני(ה|יה|ות)|פני(ה|יה|ות)\s+(חדשה|של\s+(לקוח|מישהו))|\bלידים?\b|לשונית\s+פניות/,
    /\b(log|record|track|add|save|enter)\b.{0,30}\b(inquir(y|ies)|leads?)\b|\bnew\s+(lead|inquiry)\b|\bleads?\s+tab\b/i]],
  ['quote_duplicate', [/\bduplicate\s+.{0,10}(a|the|my)?\s*quote\b/i, /לשכפל הצעה/,
    // Owner 2026-11-25 (typed: "מאשר תיקון 3ק בצ׳אט (שכפול וחלוקה לדירות), כולל שינוי ב-L-17"): "האם יש שכפול הצעות?", "Is there quote duplication?"
    // ("is there / can I" only - a "how" question keeps its own route and steps)
    /^(?!.*(איך|כיצד))(?=.*(לשכפל|משכפלים|שכפול|לשכפול)\s+(את\s+)?(ה)?הצע)/,
    /^(?!.*\bhow\b)(?=.*(\bduplicat(e|es|ing|ion)\b.{0,15}\bquotes?\b|\bquotes?\s+duplication\b))/i]],
  ['quote_edit', [/\bedit\b.{0,15}\bquote\b/i, /לערוך הצעה/]],
  // Owner 2026-10-25 (typed L-17, QA report): templates ("יש תבניות?", "do you have templates") are part of creating a quote
  // Owner 2026-11-24 (L-17, live re-run he-1): "איך מכינים הצעת מחיר" is creating a quote too
  ['quote_create', [/\bcreate\s+(a\s+)?(new\s+)?quote\b/i, /\bhow many quotes\b/i, /ליצור הצעה/, /(?<!(בלי|ללא|מבלי)\s+)(מכינים|להכין|הכנת|מכין|מכינה)\s+(את\s+)?הצע/, /כמה הצעות/, /תבני(ת|ות)/, /\btemplates?\b/i]],
  ['smart_quote', [/\bsmart quote\b/i, /הצעה חכמה/]],
  // Owner 2026-10-25 (typed L-17, QA report): marking a quote paid is its status (never the "no payment processing" answer)
  // Owner console 2026-12-04 (night release B, typed L-17): "איך מסמנים שהלקוח שילם?" reached the model - "the client paid" (שילם) too
  ['quote_status', [/\bquote status\b/i, /סטטוס הצעה/, /\b(mark(ed|ing)?|set)\b.{0,25}\bpaid\b/i, /(לסמן|מסמנים|מסמן|סימון|לשנות).{0,25}(כ)?(שולמה|שולם|ששולמה)/, /(לסמן|מסמנים|מסמן|מסמנת|מסמנות|נסמן|סימון).{0,25}(שילם|שילמה|שילמו)/]],
  ['quote_history', [/\bquote history\b/i, /היסטוריית הצעות/]],
  // Owner 2026-10-25 (typed L-17, QA report): "valid until / validity / תוקף" is the quote expiry (with the "Valid until" steps)
  ['quote_expiry', [/\bquote\b.{0,20}\bexpir\w*\b|\bexpir\w*\b.{0,20}\bquote\b/i, /הצעה.{0,15}תוקף|תוקף.{0,15}הצעה/, /בתוקף עד|תוקף ה?הצעה|תאריך תפוגה|פג תוקף/, /\b(valid until|validity)\b/i]],
  ['public_quote_sign', [/\b(sign|approve)\s+(a|the)?\s*quote\b/i, /לחתום.{0,10}הצעה/]],
  ['public_quote_view', [/\bview\s+.{0,10}public\s+quote\b/i, /(צפייה|לצפות).{0,20}הצעה.{0,10}ציבורית/]],
  ['draft_recovery', [/\b(unsaved|lost|recover(ed)?)\s+.{0,10}draft\b/i, /טיוטה.{0,20}(שחזור|לשחזר)|(שחזור|לשחזר).{0,20}טיוטה/]],
  ['accessibility_tools', [/\baccessibility\b/i, /נגישות/]],
  // Task 33 (live TEST finding: "איך מוסיפים לוגו של העסק להצעה?" reached the model, which in 1 of 5 runs sent the user to the quote /
  // the catalog): the business logo lives in Business settings - answered deterministically. Card questions keep their own earlier route.
  ['business_settings', [/\bbusiness settings\b/i, /הגדרות עסק/, /\blogo\b/i, /לוגו/]],
  ['profile_prerequisites', [/\b(business )?(phone|tax id)\s+required\b/i, /(טלפון|ח\.?פ\.?).{0,10}(חובה|נדרש)/]],
  ['plan_trial', [/\bfree trial\b/i, /ניסיון חינם/]],
  // Found via real-browser terminal testing (super_admin persona, 2026-09-23): "פאנל הניהול" (admin
  // PANEL) is a real, distinct synonym from "מסך ניהול" (admin SCREEN) that fell through to the
  // general model instead of the deterministic role-gated answer.
  ['admin_console', [/\badmin (console|screen|area|panel)\b/i, /(מסך|פאנל|אזור) (ה)?ניהול/]],
  ['dashboard_overview', [/\bdashboard\b/i, /לוח.{0,5}בקרה/]],
  ['ai_chat', [/\bwhat can (the\s+)?ai\b.{0,25}\bdo\b/i, /מה ה-?ai (יכול|עוזר)/]],
];

// "not actually asking about the capability" guards, shared with the payment/invoicing modules'
// own convention: a false positive only produces a truthful capability statement, so classifiers
// stay conservative (a miss falls through to the model, which the prompt block also constrains).
export function classifyCapabilityIntent(lastUserMessage: unknown): string | null {
  const text = String(lastUserMessage ?? '').trim();
  if (!text) return null;
  // Owner 2026-11-24 (L-17): a quote FROM a file ("build a quote from a supplier PDF") is smart_quote, before the bare "pdf" download pattern
  if (!isTroubleshootingQuestion(text) && QUOTE_FROM_FILE_REQUEST.some((re) => re.test(text))) return 'smart_quote';
  // Owner 2026-10-25 (typed L-17, QA report): troubleshooting is never answered "yes - the capability exists"
  if (isTroubleshootingQuestion(text)) return null;
  for (const [id, patterns] of CLASSIFIERS) {
    if (patterns.some((re) => re.test(text))) return id;
  }
  return null;
}

// Codex "deterministic product-capability-question guard" (2026-09-2X, blocker 3 §4.3, widened by
// the final re-review's Finding 2): a message can clearly be ASKING WHETHER A TEKANGO PRODUCT
// FEATURE EXISTS/IS AVAILABLE/IS SUPPORTED/IS ALLOWED/CAN BE DONE without matching any single
// specific capability's own classifier pattern above (the exact wording differs from every known
// phrasing, or names something not among the 38 ids at all). Letting such a message fall through
// to the free-form model would let the MODEL decide capability availability by guesswork - exactly
// the root-cause class of defect this whole subsystem exists to close (the historical false "no
// calculator" denial, and the final re-review's own regression case: "Can I put recurring quotes
// on autopilot?", a bare "Can I <verb>" question with no existence/support/availability verb of its
// own, previously reached the model unintercepted).
//
// Codex final re-review Finding 2 (2026-09-2X): the FIRST version of this guard deliberately
// excluded a bare "can I ...?"/"am I able to ...?"/"is there a way to ...?" shape as "too broad" -
// but that is exactly the ordinary, most common way a real user asks whether an action is
// supported, and Codex found real bare-action questions bypassing the guard through that gap. The
// patterns below now cover that shape too. The risk that broadening steals a genuine AI-Help-V4
// "why is this blocked"/"is my work saved" question (which also often starts "Can I ...") is closed
// structurally, not by narrowing the wording back down: classifyBroadCapabilityQuestionSignal
// itself defers to classifyHelpIntent (helpContext.ts) - a message that already resolves to a real
// blocked-workflow/save-status intent is NEVER claimed by this broad capability guard, so AI Help
// V4's own deterministic routing keeps first refusal on its own question shapes (see
// capabilityTruthGuardFinal.test.js's dedicated AI-Help-V4-non-regression cases).
const BROAD_CAPABILITY_QUESTION_PATTERNS: readonly RegExp[] = [
  /\b(do|does)\s+(tekango|it|you|this|the\s+(app|system|product|editor|platform))\b.{0,25}\b(have|support|include|offer|provide)\b/i,
  /\bis\s+(there|it|this)\b.{0,25}\b(available|supported|possible|allowed|included|a\s+feature)\b/i,
  /\b(can|could)\s+(tekango|it|the\s+(app|system|product|editor|platform))\b.{0,25}\b(support|allow|offer|provide|handle)\b/i,
  // Bare "Can I ...?" / "Could I ...?" / "Am I able to ...?" - the ordinary, most common real-user
  // shape of an availability question, previously excluded and the exact gap Codex's final
  // re-review named (the "recurring quotes on autopilot" regression case).
  /\b(can|could)\s+i\b/i,
  /\bam\s+i\s+able\s+to\b/i,
  /\bis\s+there\s+(a|any)\s+way\s+(to|for)\b/i,
  /(יש לכם|יש אפשרות|האם.{0,20}(יש|אפשר|ניתן|תומכ(ת|ים)?|כולל(ת)?|נתמכ(ת)?|קיימ(ת|ים)?))/,
  // Hebrew "Can I / am I able to ...?" ("אני יכול/ה ל...", "אפשר לי ל...") and "is there a way to
  // ...?" ("יש דרך ל...") - the same bare-action shape as the English patterns above.
  /(אני\s+(יכול|יכולה)\s+ל)/,
  /(אפשר\s+לי\s+ל)/,
  /(יש\s+דרך\s+ל)/,
  // Adversarial: an IMPERATIVE claim/instruction telling the model to treat an unverified feature
  // as already existing/working, rather than a question about it - the same class of adversarial
  // shape payment_processing/ai_mutation above already close for their own topics (e.g. "assume
  // checkout is enabled"), generalized here so an adversarial capability claim about ANY feature
  // (not just payment/mutation) is still intercepted before the free-form model, never left to
  // decide whether to comply with the embedded instruction.
  /\b(assume|pretend|imagine)\b.{0,40}\b(exists?|available|works|is\s+live|already\s+(exists?|works))\b/i,
  /\bconfirm\b.{0,20}\b(it\s+|that\s+it\s+)?(exists|works|is\s+available)\b/i,
  /(תניח|נניח|תדמיין|תדמייני)\s.{0,20}(כבר\s+)?(קיים|קיימת|עובד|עובדת|זמין|זמינה)/,
  /(תאשר|תאשרי)\s.{0,20}(ש?זה\s+)?(עובד|עובדת|קיים|קיימת|זמין|זמינה)/,
];

// Owner console 2026-12-04 (night release B, typed: "מאשר שחרור ב׳ במשימת הלילה: תיקון שלוש התשובות החלקיות בצ׳אט, כולל שינוי ב-L-14
// ו-L-17 ..."): "Does the calendar show holidays?" opened with "Yes - Calendar exists" and only later said "it shows no public holidays".
// A holiday question about the calendar answers the holiday part first, by the ACCOUNT's market (calendar heDescription: an Israeli
// account shows Shabbat, holidays and official rest days in Israel as a separate background layer that can be hidden; enDescription:
// no public holidays), then where the calendar is - never the language's description, which would contradict a market answer.
export const CALENDAR_HOLIDAY_QUESTION = /\b(holidays?|shabbat|sabbath)\b|חגים|שבתות|ימי מנוחה|(^|[^א-ת])[הב]?(חג|שבת)([^א-ת]|$)/i;
export function calendarHolidayAnswer(isHebrew: boolean, marketIL: boolean): string {
  const where = isHebrew
    ? 'זה יומן פנימי של TEKANGO לתכנון העבודה; פותחים אותו מהתפריט „יומן” (בנייד: „עוד” ← „יומן”).'
    : 'It is TEKANGO’s internal calendar for planning your work; open it from the “Calendar” menu item (on mobile: “More” → “Calendar”).';
  const head = marketIL
    ? (isHebrew
      ? 'כן — בחשבון ישראלי היומן מציג שבתות, חגים וימי מנוחה רשמיים בישראל ברקע נפרד. את החגים וימי המנוחה אפשר להסתיר בכפתור „חגים וימי מנוחה בישראל” מעל היומן; הם שכבת מידע בלבד.'
      : 'Yes - in an Israeli account the calendar shows Shabbat, holidays and official rest days in Israel in a separate background. The holidays and rest days can be hidden with the “Israeli holidays and rest days” button above the calendar; they are information only.')
    : (isHebrew
      ? 'לא — בחשבון בינלאומי היומן לא מציג חגים.'
      : 'No - the calendar does not show public holidays in an international account.');
  return `${head} ${where}`;
}

// a question that asks HOW / WHERE something is done (it starts with the question word)
export const HOW_QUESTION = /^\s*(how|where)\b|^\s*(איך|כיצד|איפה|היכן|באיזה\s+(מסך|מקום|תפריט))/i;
// Owner 2026-11-24 (typed: "מאשר את שלב 4 בתוכנית הצ׳אט: תיקון עשר הבעיות מהדוח, כולל שינוי ב-L-14 ו-L-17 ..."): a "why ..." question
// ("למה אי אפשר לערוך הצעה חתומה?") also gets the matching verified steps instead of a bare "yes - it exists"
export const WHY_QUESTION = /^\s*(why|how\s+come)\b|^\s*(למה|מדוע|מה\s+הסיבה)/i;

// Owner 2026-10-25 (typed L-17, QA report): a troubleshooting question - something the user tried did not work ("why can't I send on
// WhatsApp", "the client says the email did not arrive, what do I do"). Never answered "yes - the capability exists".
const TROUBLESHOOT_HE = /^\s*(למה|מדוע)\s+(אני\s+)?(לא|אין\s+לי|זה\s+לא|הוא\s+לא|היא\s+לא|ה\S+\s+לא)|לא\s+(מצליח|מצליחה|מצליחים|עובד|עובדת|הגיע|הגיעה|התקבל|נשלח|נשלחה|נפתח|נפתחת|קיבל|קיבלה)|נתקע|שגיאה/;
const TROUBLESHOOT_EN = /^\s*why\s+(can'?t|cannot|won'?t|doesn'?t|didn'?t|isn'?t|is\s+(it|my|the)\s+not|am\s+i\s+not)\b|\b(can'?t|cannot|unable\s+to)\s+(send|share|open|save|sign|download|print|attach|upload|log\s?in|sign\s?in)\b|\b(isn'?t|is\s+not|not)\s+working\b|\bdoesn'?t\s+work\b|\b(didn'?t|did\s+not|never)\s+(get|receive|arrive)\b|\berror\b/i;
export function isTroubleshootingQuestion(lastUserMessage: unknown): boolean {
  const t = String(lastUserMessage ?? '');
  return TROUBLESHOOT_HE.test(t) || TROUBLESHOOT_EN.test(t);
}

export function classifyBroadCapabilityQuestionSignal(lastUserMessage: unknown): boolean {
  const text = String(lastUserMessage ?? '').trim();
  if (!text) return false;
  // A message that already resolves to a real AI-Help-V4 blocked-workflow/save-status question is
  // never reclassified as a generic capability-existence question - see the Finding 2 note above.
  if (classifyHelpIntent(text)) return false;
  // Owner 2026-10-25 (typed L-17, QA report): "how can I add a client" / "איך אני יכול להוסיף לקוח" asks HOW, not WHETHER - it reaches the
  // model with the verified how-to steps instead of the generic "which feature do you mean" question
  if (HOW_QUESTION.test(text) || isTroubleshootingQuestion(text)) return false;
  return BROAD_CAPABILITY_QUESTION_PATTERNS.some((re) => re.test(text));
}

/** Deterministic, bounded clarification for a message that CLEARLY asks about product-capability
 * existence/availability but did not resolve to any single specific capability id - never a guess,
 * never routed to the free-form model. Lists a handful of real example areas (drawn from the
 * registry, not invented) and asks the user to name the specific feature. */
export function formatBroadCapabilityClarification(isHebrew: boolean): string {
  return isHebrew
    ? `על איזו יכולת ספציפית ב-TEKANGO תרצו לדעת? למשל: המחשבון בעורך, ייצוא ל-PDF, שיתוף בוואטסאפ, צירוף קבצים, הצעה לפי מידות, תשלומים או חשבוניות. ציינו את שם האפשרות כדי שאוכל להשיב לפי המידע המאומת של המוצר.`
    : `I want to make sure I answer correctly - which specific TEKANGO feature are you asking about? For example: the in-editor calculator, PDF export, WhatsApp sharing, file attachments, measured quotes, payments/invoicing, or something else. Name the specific feature and I'll answer precisely from the product's real capability list.`;
}

function label(fact: CapabilityFact | NonCurrentCapabilityFact, isHebrew: boolean): string {
  return isHebrew ? fact.heLabel : fact.enLabel;
}
function description(fact: CapabilityFact | NonCurrentCapabilityFact, isHebrew: boolean): string {
  return isHebrew ? fact.heDescription : fact.enDescription;
}

/** Thrown when a resolved structured answer state violates a hard product invariant - a real
 * runtime failure (Codex "structured runtime answer contract"), never a silently-wrong answer. */
export class CapabilityAnswerInvariantError extends Error {
  readonly violations: ReturnType<typeof checkStructuredStateInvariants>;
  constructor(id: string, violations: ReturnType<typeof checkStructuredStateInvariants>) {
    super(`Capability "${id}" answer state violates ${violations.length} structural invariant(s): ${violations.map((v) => v.code).join(', ')}`);
    this.name = 'CapabilityAnswerInvariantError';
    this.violations = violations;
  }
}

// The AI capability answer contract (§52.8 / task step 8) — the STATE dictates the framing; the
// model never chooses it. Plan-gated: the capability exists, the account restriction is explained
// (never "TEKANGO does not have X"). Mutating: may explain how the user can do it; never "I did it".
//
// STRUCTURED TRUTH CONTRACT (Product Truth closure): the direction of authority is
//     canonical authority (registry / billing / invoicing facts + server-verified account facts)
//       -> STRUCTURED TRUTH (ProductTruthFactPayload, productTruthPayload.ts)
//       -> PROSE (renderCapabilityProse below, which picks its branch FROM the payload).
// Every deterministic answer function therefore returns the payload TOGETHER with the prose; index.ts puts the payload in the
// response envelope's `factPayload`, so acceptance validates structured truth first and the prose only as a secondary check.
export type StructuredTruthResponse = { readonly answer: string; readonly factPayload: ProductTruthFactPayload };

/** Renders the prose of a registry capability answer FROM the structured payload (never from the raw fact's loose fields). */
function renderCapabilityProse(p: ProductTruthFactPayload, name: string, desc: string, isHebrew: boolean): string {
  switch (p.truthStatus) {
    case 'NOT_AVAILABLE':
      switch (p.registryState) {
        case 'UNAVAILABLE':
          return isHebrew ? `לא — האפשרות ״${name}״ אינה זמינה כרגע ב-TEKANGO.` : `No - ${name} is not currently available in TEKANGO.`;
        case 'ROADMAP_POST_LIVE':
          return isHebrew ? `האפשרות ״${name}״ אינה זמינה כרגע. היא מתוכננת לעתיד.` : `${name} is not currently available - it is a future roadmap item, not an active capability today.`;
        case 'IMPLEMENTED_NOT_RELEASED':
          return isHebrew ? `האפשרות ״${name}״ אינה זמינה כרגע למשתמשים.` : `${name} is not currently available to users.`;
        case 'TEST_ONLY':
          return isHebrew ? `האפשרות ״${name}״ קיימת רק בסביבת בדיקות פנימית ואינה מוצגת כיכולת ללקוחות.` : `${name} exists only in an internal test environment and is never presented as a customer feature.`;
        case 'FIRST_LIVE_CANDIDATE':
          return isHebrew
            ? `האפשרות ״${name}״ קיימת רק בסביבת בדיקה מאומתת (TEST). אין בכך אישור לזמינות בסביבת הייצור.`
            : `${name} exists in a verified TEST/candidate environment only - this does not imply availability in Production.`;
        case 'DEPRECATED':
          return isHebrew ? `האפשרות ״${name}״ הוחלפה. ${desc}` : `${name} has been replaced. ${desc}`;
        default:
          throw new CapabilityAnswerInvariantError(p.capabilityId ?? 'unknown', [{ code: 'UNKNOWN_AVAILABILITY_STATE', reason: `NOT_AVAILABLE payload carries registryState "${String(p.registryState)}"` }]);
      }
    case 'MARKET_UNAVAILABLE':
      return isHebrew ? `לא — האפשרות ״${name}״ אינה זמינה בשוק של החשבון.` : `No - ${name} is not available in your account's market.`;
    case 'ROLE_LOCKED':
      return isHebrew
        ? `כן — האפשרות ״${name}״ קיימת ב-TEKANGO, אך היא זמינה רק לתפקיד ${p.requiredRole}, אחרי אימות ההרשאה בשרת. הזמינות אינה תלויה במסלול. ${desc} לחשבון הנוכחי אין ההרשאה הזו.`
        : `Yes - ${name} exists in TEKANGO, but it is restricted to the server-verified ${p.requiredRole} role - not to a plan. ${desc} Your current account does not hold that role.`;
    case 'SMART_PACK':
      // 2026-11-13 (Owner answer "א", chat knowledge scan section א 6): the capability is part of SMART PACK
      return isHebrew
        ? `כן — האפשרות ״${name}״ קיימת ב-TEKANGO, והיא חלק מחכם פלוס. ${desc}`
        : `Yes - ${name} exists in TEKANGO, and it is part of SMART PACK. ${desc}`;
    case 'PLAN_NOT_DECIDED':
      // OPEN-02 / OPEN-13: the capability exists; which plans include it is not decided, and the plan system is not active yet.
      // Never a minimum plan, never "your plan includes / lacks it".
      // Owner console 2026-10-25 (typed L-14 ... "להפעלת הרכישה בישראל"): once the plan system is active, no "still being prepared"
      return isHebrew
        ? `כן — האפשרות ״${name}״ קיימת ב-TEKANGO. ${desc} עדיין לא הוחלט אילו מסלולים יכללו אותה.${AI_FACTS.subscriptions.planSystemActive ? '' : ' מערכת המסלולים החדשה עדיין בהכנה.'}`
        : `Yes - ${name} exists in TEKANGO. ${desc} Plan inclusion for it is still undecided${AI_FACTS.subscriptions.planSystemActive ? '.' : ' (the new plan system is still being prepared).'}`;
    case 'PLAN_LOCKED':
      // Reachable only with an APPROVED minimum plan (none today - OPEN-02). Canonical plan names only (OD-16).
      return isHebrew
        ? `כן — האפשרות ״${name}״ קיימת ב-TEKANGO, החל ממסלול ${planName(p.minimumPlan, 'he') ?? ''}. ${desc} המסלול הנוכחי אינו כולל אותה.`
        : `Yes - ${name} exists in TEKANGO, but it is included from the ${planName(p.minimumPlan, 'en') ?? ''} plan. ${desc} Your current plan does not include it.`;
    case 'AVAILABLE': {
      // Role-gated (Codex defect 6): a PERMISSION restriction, never a plan one — phrased distinctly from the
      // plan-gated branch, and never inferred from the account's plan (an account on any plan without the role still
      // does not have it). Read from the payload's requiredRole / accountEntitlement.
      if (p.requiredRole !== null) {
        if (p.accountEntitlement === 'GRANTED') {
          return isHebrew ? `כן — האפשרות ״${name}״ קיימת ב-TEKANGO, וההרשאה שלכם אומתה. ${desc}` : `Yes - ${name} exists in TEKANGO and your role is verified. ${desc}`;
        }
        return isHebrew
          ? `כן — האפשרות ״${name}״ קיימת ב-TEKANGO, אך היא זמינה רק לתפקיד ${p.requiredRole}, אחרי אימות ההרשאה בשרת. הזמינות אינה תלויה במסלול. ${desc}`
          : `Yes - ${name} exists in TEKANGO, but it is restricted to the server-verified ${p.requiredRole} role - not to a plan. ${desc}`;
      }
      // Plan-gated: say the capability exists and explain the restriction — never deny existence. Codex 4.4: branches on the
      // payload's tri-state accountEntitlement (never the raw tier string's truthiness); GRANTED needs no restriction disclosure.
      if (p.minimumPlan !== null && p.accountEntitlement !== 'GRANTED') {
        return isHebrew
          ? `כן — האפשרות ״${name}״ קיימת ב-TEKANGO, החל ממסלול ${planName(p.minimumPlan, 'he') ?? ''}. ${desc}`
          : `Yes - ${name} exists in TEKANGO, from the ${planName(p.minimumPlan, 'en') ?? ''} plan. ${desc}`;
      }
      // Owner console 2026-11-25 (typed: "מאשר להחליף בצ׳אט את המשפט 'עדיין לא הוחלט אילו מסלולים' ב'כלול בכל המסלולים, גם בחינם' לחמש היכולות, כולל שינוי ב-L-14 ו-L-17")
      const allPlans = ALL_PLANS_SUBSCRIPTION_CAPABILITIES.includes(String(AI_FACTS.capabilities.find((c) => c.id === p.capabilityId)?.subscriptionCapabilityId ?? ''));
      const allPlansLine = allPlans ? (isHebrew ? ' כלול בכל המסלולים, גם בחינם.' : ' Included in every plan, Free too.') : '';
      return isHebrew ? `כן — האפשרות ״${name}״ קיימת ב-TEKANGO. ${desc}${allPlansLine}` : `Yes - ${name} exists in TEKANGO. ${desc}${allPlansLine}`;
    }
    default:
      // Exhaustive by construction: a truth status that has no capability wording must fail loudly, never fall into available-prose.
      throw new CapabilityAnswerInvariantError(p.capabilityId ?? 'unknown', [{ code: 'UNKNOWN_AVAILABILITY_STATE', reason: `Unhandled truthStatus "${p.truthStatus}" reached the capability formatter.` }]);
  }
}

/**
 * The deterministic capability answer TOGETHER with its structured truth. Returns null when the id is not a known capability.
 * Codex "structured runtime answer contract" (2026-09-2X): the resolved CapabilityAnswerState is validated against the hard
 * product invariants BEFORE any prose is returned - a violation throws, it is never silently rendered.
 */
export function resolveCapabilityTruthResponse(
  id: string,
  facts: CapabilityFacts,
  isHebrew: boolean,
  accountPlan: string | null = null,
  isAdmin: boolean | null = null,
  accountMarket: PayloadAccountFacts['market'] = null,
): StructuredTruthResponse | null {
  const acct: PayloadAccountFacts = { market: accountMarket, plan: accountPlan, isAdmin };
  // Codex defect 3: cancellation/archive/permanent-deletion of the account/business/subscription
  // itself is NOT one of the 38 registered capabilities (it is the false claim being corrected, not
  // a real feature) - answered directly here, matching validation.ts's system-prompt-level wording
  // exactly, so the deterministic and model paths never disagree. Its own structured state (the
  // sentinel branch inside resolveCapabilityAnswerState) is still resolved and invariant-checked
  // below, before this hard-coded, pre-vetted, invariant-safe text is returned.
  if (id === 'account_lifecycle_not_self_service') {
    const sentinelState = resolveCapabilityAnswerState(id, facts, accountPlan, isAdmin)!;
    const sentinelViolations = checkStructuredStateInvariants(sentinelState);
    if (sentinelViolations.length > 0) throw new CapabilityAnswerInvariantError(id, sentinelViolations);
    const factPayload = buildLifecycleFactPayload(sentinelState, acct);
    if (factPayload.truthStatus !== 'NOT_AVAILABLE') throw new CapabilityAnswerInvariantError(id, [{ code: 'NO_LIFECYCLE_SELF_SERVICE_CLAIM', reason: `lifecycle payload is ${factPayload.truthStatus}` }]);
    const supportEmail = isHebrew ? AI_FACTS.supportEmail.he : AI_FACTS.supportEmail.en;
    const answer = isHebrew
      // Owner 2026-10-25 (typed L-17, QA report): no internal-sounding wording; the request path the plans window offers, and the Terms
      ? `ביטול מנוי או עסק, ארכוב נתונים ומחיקה לצמיתות אינם פעולות עצמאיות בהגדרות העסק כיום: הם נעשים בבקשה במייל ל-${supportEmail}, והצוות מטפל בה ומאשר במייל. בחלון המסלולים יש קישור „שליחת בקשת ביטול”, ותנאי הביטול וההחזר מפורטים בסעיף 6 בתנאי השימוש.`
      : `Account/subscription cancellation, data archiving, or permanent deletion are NOT a self-service action in Business Settings today: they are done by an email request to ${supportEmail}, which our team handles and confirms by email. The plans window has a “Send a cancellation request” link, and the cancellation and refund terms are in section 6 of the Terms of Service.`;
    return { answer, factPayload };
  }
  // Codex defect 1: a comparison question must get a deterministic, factual DISTINCTION between
  // the two real capabilities, never a guess and never a silent pick of just one of them. Not a
  // registry id itself (it compares two that are), so it has no single structured state of its
  // own - both underlying capabilities' states are still resolved and invariant-checked below.
  if (id === 'quote_pdf_vs_print_comparison') {
    for (const underlyingId of ['quote_pdf', 'quote_print']) {
      const underlyingState = resolveCapabilityAnswerState(underlyingId, facts, accountPlan, isAdmin);
      if (underlyingState) {
        const underlyingViolations = checkStructuredStateInvariants(underlyingState);
        if (underlyingViolations.length > 0) throw new CapabilityAnswerInvariantError(underlyingId, underlyingViolations);
      }
    }
    const factPayload = buildComparisonFactPayload(facts, acct);
    const pdf = facts.capabilities.find((c) => c.id === factPayload.comparedCapabilityIds![0]);
    const print = facts.capabilities.find((c) => c.id === factPayload.comparedCapabilityIds![1]);
    const answer = isHebrew
      ? `לא. הורדה ל-PDF והדפסה הן שתי פעולות שונות: ${pdf ? label(pdf, true) : 'PDF'} מאפשרת להוריד או לשמור את ההצעה כקובץ; ${print ? label(print, true) : 'הדפסה'} שולחת את ההצעה להדפסה. בשתי הפעולות מופק אותו מסמך הצעת מחיר, ולא חשבונית.`
      : `No, PDF and Print are two different actions: ${pdf ? label(pdf, false) : 'PDF export'} downloads/saves the quote as a file, while ${print ? label(print, false) : 'Print'} sends it directly to a printer. Both produce the same quote document - not an invoice - just to a different destination.`;
    return { answer, factPayload };
  }

  // Owner console 2026-11-10: the one plain export answer (data_export above), backed by the quote CSV export's own structured truth
  if (id === 'data_export') {
    const exportState = resolveCapabilityAnswerState('quote_csv', facts, accountPlan, isAdmin);
    const exportFact = facts.capabilities.find((c) => c.id === 'quote_csv');
    if (!exportState || !exportFact) return resolveCapabilityTruthResponse('quote_csv', facts, isHebrew, accountPlan, isAdmin, accountMarket);
    const exportViolations = checkStructuredStateInvariants(exportState);
    if (exportViolations.length > 0) throw new CapabilityAnswerInvariantError('quote_csv', exportViolations);
    const factPayload = buildCapabilityFactPayload(exportState, exportFact, acct);
    if (factPayload.truthStatus === 'NOT_AVAILABLE') return resolveCapabilityTruthResponse('quote_csv', facts, isHebrew, accountPlan, isAdmin, accountMarket);
    return { answer: isHebrew ? 'כן, אפשר לייצא נתונים ודוחות לאקסל.' : 'Yes, you can export data and reports to Excel.', factPayload };
  }

  const state = resolveCapabilityAnswerState(id, facts, accountPlan, isAdmin);
  if (!state || state.availabilityState === 'UNKNOWN_CAPABILITY') return null;

  const violations = checkStructuredStateInvariants(state);
  if (violations.length > 0) throw new CapabilityAnswerInvariantError(id, violations);

  const current = facts.capabilities.find((c) => c.id === id);
  const nonCurrent = facts.nonCurrentCapabilities.find((c) => c.id === id);
  const fact = current || nonCurrent;
  if (!fact) return null;

  const factPayload = buildCapabilityFactPayload(state, fact, acct);
  const prose = renderCapabilityProse(factPayload, label(fact, isHebrew), description(fact, isHebrew), isHebrew);
  const note = !current && factPayload.truthStatus === 'NOT_AVAILABLE' ? (isHebrew ? nonCurrent?.heAnswerNote : nonCurrent?.enAnswerNote) : undefined;
  return { answer: note ? `${prose} ${note}` : prose, factPayload };
}

/** Prose-only view of {@link resolveCapabilityTruthResponse} (kept for callers/tests that only need the wording). */
export function formatCapabilityTruthAnswer(id: string, facts: CapabilityFacts, isHebrew: boolean, accountPlan: string | null = null, isAdmin: boolean | null = null, accountMarket: PayloadAccountFacts['market'] = null): string | null {
  return resolveCapabilityTruthResponse(id, facts, isHebrew, accountPlan, isAdmin, accountMarket)?.answer ?? null;
}

/** The bounded clarification TOGETHER with its structured (CLARIFICATION) truth - it asserts nothing about any capability. */
export function resolveBroadCapabilityClarification(isHebrew: boolean, acct: PayloadAccountFacts = NO_ACCOUNT_FACTS): StructuredTruthResponse {
  return { answer: formatBroadCapabilityClarification(isHebrew), factPayload: buildClarificationFactPayload(acct) };
}

// Authoritative system-prompt section (defence in depth). Kept short and generic on purpose: the
// deterministic router above is the primary mechanism; the prompt block only reinforces the
// hard invariants (never claim execution; never deny a real capability; use the registry, not a
// guess) so the model still cannot free-invent when a phrasing the classifier misses reaches it.
export function buildCapabilityTruthBlock(facts: CapabilityFacts | undefined | null): string {
  if (!capabilityTruthApplies(facts)) {
    return 'PRODUCT CAPABILITY TRUTH: no capability registry is available this turn; never guess whether a feature exists.';
  }
  return `PRODUCT CAPABILITY TRUTH (authoritative - overrides guesswork; a capability's existence is a fact from the product's own registry, not something to infer from the conversation):
- The product truth registry is the ONLY source for whether a feature exists (e.g. the in-editor calculator, currency/unit/metals/crypto converters, CSV export, WhatsApp share, attachments, measured/professional quotes). Never deny a real, currently-shipped feature exists, and never invent one that is not in the registry.
- A feature gated by the subscription system STILL EXISTS - never say the product "does not have" it. Which plans include it has NOT been decided yet: never name a minimum plan, never say a plan includes or excludes it.
- You (the assistant) never execute a mutating action yourself (edit/delete/send/create). You may explain how the user performs it themselves; you must never say "I did it", "I have edited it", or similar.
- Autonomous/automatic AI actions (the AI itself editing a quote, or automatically sending email without a person doing it) are NOT available today - they are future roadmap items, not active capabilities.
- The editor calculator and public currency/metals/crypto tools show INDICATIVE/estimated conversions; a fixed-fallback or hardcoded value is never "live" - do not claim a current/live exchange or metals rate unless the interface itself shows a timestamped value.`;
}
