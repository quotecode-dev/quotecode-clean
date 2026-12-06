// ==============================================================================
// 🚨 חוק ברזל קשוח (Dashboard.jsx): הודעות צפות מודרניות במרכז המסך ושמירה על יציבות.
// ==============================================================================

import React, { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from 'react';
import EllipsisText from '../components/EllipsisText';
import { useSearchParams } from 'react-router-dom';
import { supabase, rootRecoveryIntent, consumeRootRecoveryIntent, consumeRootSignupIntent, isLocalTestMode } from '../shared/supabase';
import ProFlowLogo from '../components/ProFlowLogo';
import AccessibilityModal from '../components/AccessibilityModal';
import AIChatWidget from '../AIChatWidget';
import { AI_NAVIGATE_EVENT } from '../utils/safeNavigation';
import { OPEN_REMINDERS_SETTINGS_EVENT } from '../utils/reminders';
import { BELL_SUBJECT_EVENT, firstFreeSignatureQuoteId } from '../utils/bellSubject';
import { markQuoteSentAfterShare } from '../utils/quoteSentMark';
import { invokeWithFreshSession } from '../shared/invokeWithFreshSession';
import { publishBlocker, resolveBlockers, clearScope, SAVE_ATTEMPT_CODES, blockerCodeForActionError, blockerCodeForSaveFailure, blockerCodeForEmailError } from '../utils/aiHelpBlockers';
import AiHelpButton from '../components/AiHelpButton';
import { computeQuoteWorkflowContext } from '../utils/quoteWorkflowContext';
import { formatShortDate, deviceCalendarDate, isUsCountry, setInternationalDateOrder } from '../utils/shortDate';
import { marketOfStoredCountry } from '../utils/regionConfig';
import { isOpenQuoteExpired, isQuoteAcceptanceExpired } from '../utils/quoteValidity';
import { resolveAdminMarket } from '../utils/adminMarket';
import { diagLog, diagBoot, idPrefix, installLifecycleDiag } from '../utils/returnDiag';
import { loadWithRetry } from '../utils/resilientLoad';
import useQuoteDraftPersistence from '../hooks/useQuoteDraftPersistence';
import { allowDraftWrites, decideRestore, suppressDraftWrites, flushAllDrafts, formHash, newDraftId, serverFingerprintFromQuote } from '../utils/quoteDraft';
import { getBlobStore } from '../utils/draftAttachments';
import { getPristineQuoteFormState, projectNameForPersist } from '../utils/quoteFormState';
import { DraftConflictModal, DraftRecoveredBanner, DraftStorageWarning, DraftAttachmentsWarning, PendingDraftRow } from '../components/QuoteDraftNotices';
import { financialsMatchingStored } from '../utils/storedQuoteFinancials';
import { isFinancialChange } from '../utils/financialEdit';
import { reportMonthRange, recurringMonthsInRange, calendarDateOf } from '../utils/recurringExpense';
import { settingsFormDirty } from '../utils/settingsBaseline';
import { logoBase64For } from '../utils/logoImport';
import { inConsentRegion, reportSignup } from '../shared/siteAnalytics';
import { marketCalendarDate } from '../utils/recurringExpense';
import { isValidEmailAddress } from '../utils/emailAddress';
import { isHebrewEnv, calculateQuoteFinancials, getMarketRoutingCorrection, getPostRecoveryLoginLang, canonicalMarket } from '../utils/regionConfig';
import { isQuoteImmutable, canMarkQuotePaid } from '../utils/quoteLock';
import { isUnfinishedQuoteForm, isUnfinishedSavedQuote, missingPriceItems, missingPriceOutputNotice, appendPartialTotalNote } from '../utils/quoteCompleteness';
import { itemPricePayload, formPriceFromSavedItem } from '../utils/itemPrice';
import { resolveAccountEntitlement } from '../utils/accountEntitlement';
import useAccountSummary from '../hooks/useAccountSummary';
import useBillingReturn, { markBillingDeparture } from '../hooks/useBillingReturn';
import HeaderPlanMedallion from '../components/HeaderPlanMedallion';
import { accountStatus, statusMedallionModel, accountStatusSentence, freePeriodActive } from '../domain/subscriptions/subscriptionStatus';
import { timeGreeting } from '../utils/timeGreeting';
import { installFieldBubble } from '../utils/fieldFullText';
import CapabilityUpgradeNotice from '../components/subscriptions/CapabilityUpgradeNotice';
import { AccountSummaryContext } from '../domain/subscriptions/AccountSummaryContext';
import { decideCapability, outputPhaseOf, decideFree10Action, decideSmartPack } from '../../supabase/functions/_shared/subscriptionContract.ts';
import { normalizeAuthError, isCaptchaError, isEmailNotConfirmed } from '../utils/authErrorClassification';
import { classifyDashboardActionError } from '../utils/dashboardActionErrorClassification';
import { formatQuoteFallback } from '../utils/quoteNumber';
import { sortQuotes } from '../utils/quoteListSort';
import { quoteMatchesSearch } from '../utils/quoteSearch';
import { formatMoney, formatMoneyForCurrency, totalsByQuoteCurrency, normalizeQuoteCurrency } from '../utils/money';
import { DEFAULT_EXPENSE_CATEGORY, expenseCategoryLabel } from '../utils/expenseCategory';
import { defaultGroupName, groupWord } from '../utils/quoteGroups';
import { CurrencyTotals } from '../components/NumericValue';
import { compareClients } from '../utils/clientSort';
import { withWeightedActiveQuantities, normalizeRepeatCount, getActiveQuantity, sumMeasurementAreas, getEntryRecommendedPricingMethod, isMeasurableUnit, resolveCalculationMethod, computeMeasurementValue, normalizeSpecificationRows, withPersistableQuantity } from '../utils/professionalQuoteItem';
import { excludeUntouchedPlaceholderItems } from '../utils/structuredQuoteItemPersistence';
import { getBusinessProfileGateMessage, getMissingBusinessProfileFields } from '../utils/businessProfileCompleteness';
import { getDashboardNavCapabilities } from '../utils/dashboardNavCapabilities';
import { getFunctionErrorMessage } from '../utils/functionError';
import { classifyQuoteEmailError, SEND_ANYWAY_CATEGORIES } from '../utils/quoteEmailErrorClassification';
import ExcelJS from 'exceljs';
import { downloadListXlsx } from '../utils/listExport';
import { priceBasisLabel as catalogBasisLabel, priceBasisForSave as catalogBasisForSave } from '../utils/catalogPriceBasis';
import { formatAddress as formatClientAddress } from '../utils/addressFormat';

import PricingModal from '../components/PricingModal';
import Free10UpgradeWindow from '../components/Free10UpgradeWindow';
import BillingNoticeBar from '../components/BillingNoticeBar';
import Free10EndedBar from '../components/Free10EndedBar';
import ProfileGateDialog from '../components/ProfileGateDialog';
import { billingNoticeModel, billingBellItem, sendReminderText } from '../domain/subscriptions/billingNotices';
import CustomerTwinPanel from '../components/CustomerTwinPanel';
import { twinPayloadFromEditor, twinPayloadFromQuoteRow } from '../utils/customerTwinClient';
import { applyTwinEdit } from '../../supabase/functions/_shared/customerTwin.js';
import { startPackageCheckout, packageCheckoutAvailable, israelPurchaseOpen, isAddOnReturn, smartPackAddOnAvailable, smartPackRemovalAvailable, plansAvailabilityLine } from '../domain/subscriptions/packageCheckout';
import EditClientModal from '../components/EditClientModal';
import EditExpenseModal from '../components/EditExpenseModal';
import EmailConfirmModal from '../components/EmailConfirmModal';
import DeleteConfirmModal from '../components/DeleteConfirmModal';
import SignOutModal from '../components/SignOutModal';
import ClientsTab from '../components/ClientsTab';
import FinancesTab from '../components/FinancesTab';
import TasksTab from '../components/TasksTab';
import NotificationCenter from '../components/NotificationCenter';
import { VOICE_ASSISTANT_ANNOUNCEMENT, smartPackAnnouncementFor } from '../utils/bellAnnouncements';
import { voiceSupported, transcribeRecording } from '../utils/voiceAssistant';
import RemindersFirstSetupNotice from '../components/RemindersFirstSetupNotice';
import CalendarTab from '../components/CalendarTab';
import { followUpDraftFor } from '../utils/manualTasks';
import StatisticsTab from '../components/StatisticsTab';
import QuoteForm from '../components/QuoteForm';
import useQuotePresentationEditor from '../components/quotePresentation/useQuotePresentationEditor';
import QuoteCreatorLayout from '../components/quotePresentation/QuoteCreatorLayout';
import { buildPreviewQuoteData } from '../components/quotePresentation/buildPreviewQuoteData';
import { createPristinePresentation, normalizePresentationState, hasServerContent } from '../components/quotePresentation/presentationState';
import { purgePendingPresentations } from '../components/quotePresentation/pendingPresentationStore';
import { persistQuote, deleteQuoteWithAttachments, newUuid } from '../utils/quoteSaveOrchestrator';
import PaymentFrame from '../components/PaymentFrame';
import { framedPaymentUrl, PAYMENT_FRAME_RETURN, PAYMENT_FRAME_CLOSED } from '../shared/paymentFrameReturn';
import { resolveEditorAttachmentOpen } from '../utils/attachmentCompatPath';
import QuotesTab from '../components/QuotesTab';
import HelpVideoHost from '../components/HelpVideoPlayer';
import NewQuoteMenu from '../components/NewQuoteMenu';
import QuoteSavedScreen from '../components/QuoteSavedScreen';
import { SketchIcon } from '../components/SketchIcons';
import { getQuoteViewLink } from '../utils/quoteListRows';
import { menuChoices, START_SENTENCE } from '../utils/newQuoteChoices';
import { SaveTemplateDialog, TemplatePickerDialog } from '../components/QuoteTemplateDialogs';
import { matchesQuoteFilter } from '../utils/quoteStatusDisplay';
import { templateToFormState, templateCurrencyMismatch, templateCurrencyUnknown, withoutPrices, templatePriceBasis, unitTemplateToRows, unitTemplatePriceQuestions, TEMPLATE_KIND_UNIT } from '../utils/quoteTemplates';
import { rowEntry, storedBillingMethod } from '../utils/quoteItemEntry';
import AiQuoteDraftDialog from '../components/AiQuoteDraftDialog';
import { requestAiQuoteDraft, draftLinesToQuoteItems, aiQuoteSnapshot, applyDraftUpdateToItem, applyDraftNotes, aiPlacesToSections } from '../utils/aiQuoteDraftClient';
import QuoteFromFileDialog from '../components/QuoteFromFileDialog';
import { requestQuoteFromFile, readQuoteFileAllowance } from '../utils/quoteFromFileClient';
// Owner console 2026-11-06 (typed night-task approval): the SMART PACK usage line in the AI smart quote / smart edit window
import { fetchSmartPackUsage } from '../utils/smartPackUsage';
import { buildQuoteDraftSnapshot } from '../utils/quoteDraftSnapshot';
import { isUntouchedPlaceholderItem } from '../utils/structuredQuoteItemPersistence';
import SidebarAccountMenu from '../components/SidebarAccountMenu';

import AuthScreen from '../components/AuthScreen';
import ServicesCatalog from '../components/ServicesCatalog';
import SettingsTab from '../components/SettingsTab';
import { AuthenticatedSidebarFrame } from '../components/AuthenticatedShellFrames';
import AdminDestinationHost from '../components/AdminDestinationHost';
import AdminSidebarNav from '../components/AdminSidebarNav';
import { ADMIN_NAV_GROUPS, ADMIN_SECTION_IDS, DEFAULT_ADMIN_SECTION, hubOfSection } from '../utils/adminNavGroups';
import { ADMIN_DESTINATIONS, canOpenDestination } from '../components/adminDestinations';
import { takeCaptchaToken } from '../shared/captcha';
// חוק ברזל: ה-Dashboard (ה"קליפה" של בעל העסק - ניווט/KPI/היסטוריית הצעות/
// טאבים) עבר לערכת הנושא הבהירה שאושרה ע"י הבעלים (LIGHT), דרך אותה טכניקת
// alias-at-import שכבר משמשת ב-QuotesTab.jsx/ServicesCatalog.jsx - שינוי
// שורת ה-import היחיד הזה משנה את *כל* השימושים הקיימים ב-NEON.xxx בקובץ,
// בלי לגעת בכל אחד מהם בנפרד. AdminUsersTab.jsx (Super Admin) מייבא NEON
// האמיתי (הכהה) בעצמו ונשאר כך בכוונה - עיצובו מחדש אושר בעיקרון בנפרד
// ואינו בתחום המשימה הזו.
import BrandName from '../components/BrandName';
import { outputGate, authorizeWithNotice, capabilityTokenFromPath, outputBlockedMessage } from '../domain/subscriptions/outputAuthority';
import { APP as NEON, APP as DARK_ACCENT, FONT_HE, FONT_EN, appHeadingTextStyle as neonGlowTextStyle, RADIUS, SHADOW, APP_HEADER as SHELL, APP_SHELL as SIDEBAR, APP_FOCUS } from '../theme/neonTheme';
import {
  AlertTriangle, Shield, LogOut,
  PlusCircle,
  Accessibility as AccessibilityIcon,
  Calculator
} from 'lucide-react';
import DraggableCalculator from '../components/DraggableCalculator';
import TekangoBotIcon from '../components/TekangoBotIcon';
// Owner console 2026-10-23: the daily tip ("הידעתם?") - one a day at most, chosen by where the user is
import DailyTipCard from '../components/DailyTipCard';
import { pickDailyTip, parseTipState, markTipShown, turnTipsOff, tipStorageKey, firstUnsentQuote, tipBellItems, tipQuoteLabel, DAILY_TIP_ACTION_EVENT } from '../utils/dailyTips';
// Owner console 2026-11-04: installing TEKANGO on the home screen from the site (the daily tip and the "More" menu)
import InstallAppSheet, { INSTALL_APP_ICON } from '../components/InstallAppSheet';
import { canOfferInstall, startInstall } from '../shared/installApp';
import { loadServiceSchedule, normalizeServiceSchedule, probeServiceSchedule, saveServiceSchedule } from '../utils/serviceScheduleClient';
import { loadShareDefaults } from '../utils/shareDefaultsClient';
import { useInAppBack, closeTopDialogWithEscape } from '../hooks/useInAppBack';
import NavBackBar from '../components/NavBackBar';
import { askConfirm, askChoice, showCopyText, andAllowed, whenAllowed, leaveLabels } from '../components/AppDialog';
import { buildShareText } from '../../supabase/functions/_shared/shareMessage.js';

// IRON-ILS-001: formatNum is now NON-MONEY only (quantities/measurements). Every displayed money
// amount goes through formatMoneyDisplay (defined in the component, currency-keyed) ->
// utils/money.js formatMoneyForCurrency: ILS => whole shekel half-up ".00"; others full precision.
const formatNum = (val) => formatMoney(val);
// Owner console 2026-11-06 (typed night-task approval): the caller's own SMART PACK usage (one stable reader for the windows that show it)
const readSmartPackUsage = () => fetchSmartPackUsage(supabase);
const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
// The server's two "free plan ended" refusals (10 quotes used, or the 7 free days ended - Owner 2026-10-20): both open the upgrade window
const FREE10_END_CODES = new Set(['free_issue_limit_reached', 'free_period_ended']);
// + a paid account in limited mode after a failed charge (Owner 2026-10-18; the server new-quote guard, 20261021200000)
const FREE10_END_RE = /free_issue_limit_reached|free_period_ended|subscription_limited/;

// קורא geo טרי ואמין ישירות מהשרת (api/geo.js), לא מעוגייה/localStorage
// שהלקוח יכול לשנות או שיכולים להיות ישנים. משמש אך ורק לברירת המחדל של
// חשבון business_settings *חדש* (ר' fetchSettings למטה) - לעולם לא לחשבון
// קיים. אם הקריאה נכשלת/geo לא זמין, מחזיר null - ואז fetchSettings אינו
// מנחש אזור בעצמו אלא מבקש בחירה מפורשת מהמשתמש (ר' needsRegionChoice).
const fetchFreshGeoCountry = async () => {
  try {
    const res = await fetch('/api/geo');
    if (!res.ok) return null;
    const data = await res.json();
    // מנורמל ל-uppercase כאן (ולא סומך על הפורמט שהשרת מחזיר) לפני שמושווה
    // ל-'IL' בהמשך.
    return data?.country ? String(data.country).toUpperCase() : null;
  } catch {
    return null;
  }
};

const DEFAULT_TERMS_HEB = `תנאים כלליים:
1. תוקף ההצעה: ההצעה בתוקף ל-30 ימים מיום הצעת המחיר.
2. מחירים: המחירים כוללים מע״מ, אלא אם צוין אחרת.
3. תשלום: התשלום יתבצע במזומן או באמצעות העברה בנקאית, בתנאים שיוסכמו מראש.
4. אספקה: אספקת המוצרים תתבצע תוך 30 ימי עבודה ממועד אישור ההזמנה והתשלום, אלא אם כן צוין אחרת.`;

// Owner 2026-11-11 (finding 43, Codex U25): the built-in Hebrew terms follow the client type - a business client is priced before VAT,
// so its default says "המחירים אינם כוללים מע״מ". Only the untouched built-in text is swapped; terms the owner wrote are never changed.
const DEFAULT_TERMS_HEB_BUSINESS = DEFAULT_TERMS_HEB.replace('2. מחירים: המחירים כוללים מע״מ, אלא אם צוין אחרת.', '2. מחירים: המחירים אינם כוללים מע״מ.');
function termsForClientType(text, clientType) {
  if (text === DEFAULT_TERMS_HEB && clientType === 'business') return DEFAULT_TERMS_HEB_BUSINESS;
  if (text === DEFAULT_TERMS_HEB_BUSINESS && clientType !== 'business') return DEFAULT_TERMS_HEB;
  return text;
}

const DEFAULT_TERMS_ENG = `General Terms:
1. Validity: This quote is valid for 30 days from issuance.
2. Payment: Payment shall be made in cash or via bank transfer as agreed in advance.
3. Delivery: Product delivery within 30 business days from order confirmation and payment, unless stated otherwise.`;

// חוק ברזל: אזור/מטבע/תקנון של חשבון *חדש* אינם נגזרים יותר מהבאנדל
// (AppLocal/AppGlobal) שהציג את הדשבורד - הם נקבעים אך ורק ע"י geo טרי
// מהשרת, או בבחירה מפורשת של המשתמש אם geo נכשל (ר' fetchSettings ->
// createNewBusinessSettings / handleRegionChoiceSelect למטה).
// Header date/time: one line '<weekday>, DD/MM/YYYY | HH:mm' on desktop (weekday + separator hidden on phones, which keep the
// compact stacked date over time). Date and time are bidi-isolated LTR atoms (.pf-num) inside the mirrored header, so Hebrew
// punctuation never reorders them.
// Owner console 2026-10-18, typed: "1 - עם שניות", "2 - שיהיה מסונכרן בדיוק לפי שעון המחשב", "3 - להחזיר את האנימציה": the time shows SECONDS and ticks exactly
// on the device clock's second boundary (each tick schedules the next one at the start of the following second - no drift).
function HeaderClock({ country, isHebrew }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let id = null;
    const schedule = () => { id = setTimeout(() => { setNow(new Date()); schedule(); }, 1000 - (Date.now() % 1000) + 2); };
    schedule();
    return () => clearTimeout(id);
  }, []);
  // Owner console 2026-11-20/21 (the simple-quotes sketch, typed L-03 / L-04): the greeting, then "date · time" - hours and minutes (the
  // device clock still ticks on the second boundary, so the minute changes exactly on time); no weekday
  const time = now.toLocaleTimeString(isHebrew ? 'he-IL' : 'en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
  return (
    <>
      {/* the greeting enters with the approved animation (dashHeaderGreetingEnter); keyed by its text, so a new part of the day enters the same way */}
      <span key={timeGreeting(now.getHours(), isHebrew)} className="dash-header-mgreet dash-header-greeting-text">{timeGreeting(now.getHours(), isHebrew)}</span>
      <span className="dash-header-when">
        {/* IRON-DATE-001: live clock = the device's own current day, ordered by the ACCOUNT MARKET (unknown -> International). */}
        <bdi dir="ltr" className="dash-header-date pf-num">{formatShortDate(deviceCalendarDate(now), resolveAdminMarket({ country }).market)}</bdi>
        <span className="dash-header-sep" aria-hidden="true">·</span>
        <bdi dir="ltr" className="dash-header-time pf-num">{time}</bdi>
      </span>
    </>
  );
}

// Owner 2026-10-14: the header greets by the time of day INSTEAD of showing the business name; since 2026-11-20/21 (the simple-quotes sketch,
// typed L-03 / L-04) the greeting opens the clock at the start of the header (HeaderClock) on every screen size.

// The "new client" window's client: ONE stable empty object. A fresh {} on every Dashboard render re-ran the window's reset effect
// and wiped what the user had typed whenever the Dashboard re-rendered (e.g. a realtime quote update) while the window was open.
const NEW_CLIENT = Object.freeze({});

// PRODUCT_TRUTH_CAPABILITY: dashboard_overview
export default function Dashboard({ bundleIsHebrew } = {}) {
  const now = new Date();
  // Owner console 2026-11-19 (typed "מאשר, כולל L-09, עד הלייב"): nothing moves in a field (the 16/11 slide is gone) - a long text ends with "…"
  // at the field edge (index.css) and a mouse over it shows the whole text in the bubble; a click starts the normal editing
  useEffect(() => (typeof document !== 'undefined' ? installFieldBubble(document.body) : undefined), []);

  const [session, setSession] = useState(null);
  // Owner 2026-10-19 (typed L-17 approval): the voice-assistant announcement only where the browser can record (the microphone shows)
  // Owner 2026-10-20 (L-17): the SMART PACK announcement is for every account (no device condition); the voice one needs a microphone
  const [voiceAnnounce] = useState(() => voiceSupported());
  const [isInitializing, setIsInitializing] = useState(true);
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  // Owner 2026-10-15: optional signup names + the Terms / Privacy consent (unticked by default)
  const [signupFullName, setSignupFullName] = useState('');
  const [signupBusinessName, setSignupBusinessName] = useState('');
  const [signupTermsAccepted, setSignupTermsAccepted] = useState(false);
  const [authError, setAuthError] = useState('');
  // Owner 2026-10-25 (typed L-12): the address whose verification e-mail can be sent again (set when a sign-in finds it unverified)
  const [verifyResendEmail, setVerifyResendEmail] = useState(null);
  const [verifyResendState, setVerifyResendState] = useState('idle'); // idle | sending | sent | failed
  const [authSuccess, setAuthSuccess] = useState('');

  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetMsg, setResetMsg] = useState('');
  // Auth Lifecycle Forensic Audit (2026-09-09): styling used to be decided
  // by `resetMsg.includes('Error')`, which never matches a Hebrew message
  // (the English substring "Error" is never present) - a real, confirmed
  // bug that rendered genuine Hebrew failures with success/green styling.
  // This explicit flag, set alongside the message from the same
  // normalizeAuthError() result, replaces that substring-sniffing.
  const [resetMsgIsError, setResetMsgIsError] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  const [isPasswordRecoveryMode, setIsPasswordRecoveryMode] = useState(false);
  const [newPasswordInput, setNewPasswordInput] = useState('');
  // Password Recovery End-to-End Fix, Wave 1, §227/§228: the recovery form
  // previously had only a single password field with no confirmation - a
  // typo would save silently with no way for the user to notice before
  // submitting. Added per this task's own explicit required behavior
  // ("new password, confirm password... validate: non-empty, match").
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [recoveryUpdateMsg, setRecoveryUpdateMsg] = useState('');
  // Same substring-sniffing bug as resetMsgIsError above, same fix.
  const [recoveryUpdateMsgIsError, setRecoveryUpdateMsgIsError] = useState(false);
  const [recoveryUpdateLoading, setRecoveryUpdateLoading] = useState(false);

  const [quotes, setQuotes] = useState([]);
  // Owner 2026-10-15 (quotes vanished with zero counters until a refresh - "no user action, no refresh, a permanent fix"): every list
  // load is self-healing (utils/resilientLoad.js). 'idle' | 'loading' | 'retrying' | 'ok' per list; a failure never reads as "none".
  const [dataLoad, setDataLoad] = useState({ quotes: 'idle', clients: 'idle', services: 'idle', expenses: 'idle', attachments: 'idle' });
  const dataLoadRef = useRef(dataLoad);
  dataLoadRef.current = dataLoad;
  const loadGenRef = useRef(0); // bumped on sign-out / user switch: older retry loops stop
  const lastOkAtRef = useRef({});
  const inFlightRef = useRef({});
  const loadSeqRef = useRef({}); // the latest request per list; an older answer never overwrites a newer one
  const [clients, setClients] = useState([]);
  const [services, setServices] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [allUserAttachments, setAllUserAttachments] = useState([]);
  
  // the account's stored country exactly as saved (bizCountry holds its canonical market)
  const storedCountryRef = useRef(null);
  // Owner 2026-11-11 (IRON-DATE-001 as amended): the country a business abroad chose ('' = not chosen yet; 'International' is no country)
  const countryCodeOf = (stored) => { const c = marketOfStoredCountry(stored).countryCode; return c && c !== 'IL' ? c : ''; };
  const [bizCountryCode, setBizCountryCode] = useState('');
  const [bizCountry, setBizCountry] = useState(() => {
    if (typeof window === 'undefined') return 'International';
    const cached = localStorage.getItem('proflow_cached_country');
    if (cached) return cached;
    return 'International';
  });

  const queryParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const isExplicitEnglish = (typeof window !== 'undefined' && window.location.pathname.startsWith('/en')) || queryParams.get('lang') === 'en';
  const isExplicitHebrew = (typeof window !== 'undefined' && window.location.pathname.startsWith('/he')) || queryParams.get('lang') === 'he';

  // חוק ברזל: השפה המוצגת בדשבורד המחובר נגזרת אך ורק מהאזור המשפטי האמיתי
  // של העסק (bizCountry, שמגיע ממסד הנתונים). ?lang=/‎/he/‎/en בכתובת אינם
  // רשאים עוד לעקוף אותה עבור חשבון קיים - הם עדיין משמשים רק לבחירת
  // הבאנדל (AppLocal/AppGlobal) לפני התחברות, ולברירת המחדל של חשבון חדש.
  const isHebrew = isHebrewEnv(bizCountry, session);

  const [statusMsg, setStatusMsg] = useState({ text: '', type: 'success' });
  // night task 2026-11-16 (Owner typed, L-03 / L-04, item 4): the message sits UNDER the dark header band that holds the date / time /
  // greeting - measured when it shows (its height differs by screen and width: the quote editor, Business settings, phone / desktop);
  // a band scrolled away puts it at the top. The CSS top stays the fallback.
  const [statusToastTop, setStatusToastTop] = useState(null);
  // it follows the band while it shows: the screen can scroll or change under it (a save at the bottom of the form, then the saved
  // screen at the top) - so it is placed again on every scroll / resize and every 300ms
  useLayoutEffect(() => {
    if (!statusMsg.text || typeof document === 'undefined' || typeof window === 'undefined') return undefined;
    const place = () => {
      try {
        const anchor = [...document.querySelectorAll('.dash-header-datetime, .dash-header-greeting')].find((e) => e.getBoundingClientRect().width > 0);
        let band = null;
        for (let el = anchor; el && el !== document.body; el = el.parentElement) {
          const n = (getComputedStyle(el).backgroundColor.match(/[\d.]+/g) || []).map(Number);
          if (n.length >= 3 && (n.length < 4 || n[3] > 0.5) && 0.299 * n[0] + 0.587 * n[1] + 0.114 * n[2] < 90) { band = el; break; }
        }
        const bottom = band ? band.getBoundingClientRect().bottom : null;
        const next = bottom == null ? null : Math.round(Math.max(16, bottom + 8));
        setStatusToastTop((v) => (v === next ? v : next));
      } catch { setStatusToastTop(null); }
    };
    place();
    let raf = 0;
    const onMove = () => { if (raf) return; raf = window.requestAnimationFrame(() => { raf = 0; place(); }); };
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    const timer = window.setInterval(place, 300);
    return () => { window.removeEventListener('scroll', onMove, true); window.removeEventListener('resize', onMove); window.clearInterval(timer); if (raf) window.cancelAnimationFrame(raf); };
  }, [statusMsg.text]);
  // חוק ברזל (תיקון בעלים - הודעת "התחברת בהצלחה"): ההודעה תפסה שורה
  // קבועה בפריסה (עד שנדרסה ע"י setStatusMsg הבא) ולא נעלמה מעצמה. במקום
  // לבנות מנגנון התראות גלובלי חדש, נוסף כאן טיימר יחיד שמנקה אוטומטית כל
  // statusMsg (לא רק הודעת ההתחברות - זהו אותו state משותף לכל 15+ נקודות
  // הקריאה הקיימות) כעבור ~2.7 שניות, בהתאמה לאופי ה"טוסט" הזמני שהטקסט
  // עצמו כבר רומז עליו ("...בהצלחה!"). הרינדור עצמו הוזז לשכבת-על צפה מעל
  // הכותרת הסגולה (ר' למטה) כדי שלא ידחוף תוכן כלל, גם לפני שהטיימר מפעיל.
  useEffect(() => {
    if (!statusMsg.text) return;
    // Owner console 2026-11-09 ("אחרי השמירה אין הודעה שההצעה נשמרה ... - להוסיף הודעה"): the quote-saved message carries hold: 8000 and a
    // close button; every other message keeps the 2.7 seconds
    const timer = setTimeout(() => setStatusMsg({ text: '', type: 'success' }), statusMsg.hold || 2700);
    return () => clearTimeout(timer);
  }, [statusMsg.text, statusMsg.hold]);
  const [alertModalMsg, setAlertModalMsg] = useState(null); // חלון צף מודרני במרכז המסך עבור הודעות שגיאה/התרעה
  // AI HELP V4 (AI-HELP-AVAILABILITY-001): the owner of a blocked action shows its own message AND publishes the typed blocker code.
  // Dismissing the alert never clears the blocker - only confirmed resolution or a context transition does (see the effects below).
  const alertWithBlocker = (code, opts, msg) => { publishBlocker(code, { scope: 'surface', ...opts }); setAlertModalMsg(msg); };
  
  const [emailStatuses, setEmailStatuses] = useState({});

  const [activeTab, setActiveTab] = useState('main');
  // Task 18: a follow-up draft handed from a hot quote to the Tasks screen (nothing is created until the user saves there)
  const [taskFollowUpDraft, setTaskFollowUpDraft] = useState(null);
  // Task 19: a calendar task opens the existing task flow (the Tasks screen's own edit form)
  const [taskOpenId, setTaskOpenId] = useState(null);
  // PRODUCT_TRUTH_CAPABILITY: quote_create
  const [isCreatingQuote, setIsCreatingQuote] = useState(false);
  const [financeReportType, setFinanceReportType] = useState('monthly');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [settingId, setSettingId] = useState(null);
  const [bizName, setBizName] = useState('TEKANGO');
  // חוק ברזל (Business Professional Profile, Owner Night Run task, §160.4):
  // אותה תבנית בדיוק כמו defaultWarranty (Item 23) - שדה business_settings
  // נוסף, נטען ב-fetchSettings, נשמר ב-handleSaveSettings, מוצג ב-SettingsTab.jsx.
  // '' (ולא null) הוא ערך-ברירת-המחדל התקין - "לא נבחר עדיין", מתפרש כ-'general'
  // (ללא הצעת-ברירת-מחדל) ב-getDefaultProfessionalUnit.
  const [professionalDomain, setProfessionalDomain] = useState('');
  // חוק ברזל: אם אין עדיין business_settings וגם geo טרי לא היה זמין, אסור
  // לנחש אזור משפטי משפה/באנדל/עוגייה - יש לבקש בחירה מפורשת מהמשתמש (ר'
  // fetchSettings/createNewBusinessSettings למטה). needsRegionChoice חוסם
  // רינדור הדשבורד המלא עד שנבחר אזור, בדיוק כמו isInitializing.
  const [needsRegionChoice, setNeedsRegionChoice] = useState(false);
  const [pendingNewAccount, setPendingNewAccount] = useState(null);
  // מצב טעינה/שגיאה עבור ניסיון יצירת business_settings (אוטומטי מ-geo או
  // מבחירה מפורשת). isCreatingBusinessSettingsRef הוא ref (לא state) בכוונה -
  // עדכון ref הוא מיידי/סינכרוני, ולכן חוסם הפעלה כפולה/מקבילה גם אם שני
  // קליקים קורים לפני שריצה חוזרת של React "רואה" עדכון state קודם.
  const isCreatingBusinessSettingsRef = useRef(false);
  const [isCreatingBusinessSettings, setIsCreatingBusinessSettings] = useState(false);
  // Owner 2026-10-15 (a new account stuck on "Where is your business located?"): { market } while the first business row of an
  // account that signed up on the site is still being created after a failed attempt (it retries by itself; never a market question)
  const [accountSetup, setAccountSetup] = useState(null);
  const businessSettingsCreationRef = useRef(null); // the creation in flight: a second caller waits for ITS outcome
  const accountSetupRetryRef = useRef(null); // at most one scheduled setup retry
  // Night task 2026-10-16 (R-12, Owner-approved L-10 / L-15): the business settings keep failing -> the loading screen says so and
  // offers "Try again" / "Sign out" (the automatic retries continue); never an endless "Loading system..." with no way out
  const [startupStuck, setStartupStuck] = useState(false);
  // "Try again" never reloads the page (drafts / the no-reload rule): it wakes the waiting retry of the SAME loop at once
  const settingsRetryWakeRef = useRef(null);
  const settingsRetrySleep = (ms) => new Promise((resolve) => {
    const t = setTimeout(() => { settingsRetryWakeRef.current = null; resolve(); }, ms);
    settingsRetryWakeRef.current = () => { clearTimeout(t); settingsRetryWakeRef.current = null; resolve(); };
  });
  const retryStartupNow = () => { setStartupStuck(false); settingsRetryWakeRef.current?.(); };
  const accountSetupArgsRef = useRef(null); // the pending setup retry (R-13 "Try again" runs it at once)
  const retryAccountSetupNow = () => {
    const args = accountSetupArgsRef.current;
    if (!args) return;
    if (accountSetupRetryRef.current) { clearTimeout(accountSetupRetryRef.current); accountSetupRetryRef.current = null; }
    setAccountSetup((cur) => (cur ? { ...cur, stuck: false } : cur));
    setupSignupAccount(args.userId, args.userEmail, args.userMetadata, args.market, args.attempt);
  };
  // Auth Final Blockers task (2026-09-09): live-reproduced a real, serious
  // login defect - after a genuine interactive sign-in (not a page reload),
  // loadData() sometimes never fired at all (zero business_settings/quotes/
  // etc. network calls for 30+ seconds), leaving the user stuck on the
  // generic pre-load dashboard shell indefinitely; a manual reload always
  // recovered correctly. Root cause: the previous onAuthStateChange handler
  // decided "is this a new user" via a side effect (`isNewUser = true`)
  // mutated *inside* the setSession(prevSession => ...) updater function -
  // an anti-pattern that is fragile under React 18/StrictMode, which may
  // invoke a state-updater function more than once per dispatch to check
  // for purity. A ref-based check is immune to that: refs are never
  // double-invoked the way updater functions are, so this reliably loads
  // data exactly once per distinct real user id, on every fresh login.
  const lastAccessTokenRef = useRef(null);
  const lastLoadedUserIdRef = useRef(null);
  const realtimeDroppedRef = useRef(false);
  const [regionChoiceError, setRegionChoiceError] = useState(null);
  const [bizTaxId, setBizTaxId] = useState('');
  const [bizEmail, setBizEmail] = useState('');
  const [bizPhone, setBizPhone] = useState('');
  const [bizAddress, setBizAddress] = useState('');
  const [bizLogoUrl, setBizLogoUrl] = useState('');
  // Approved 980px dashboard: the sidebar top is the TEKANGO logo card. Owner 2026-10-14 (option A): a business that uploaded a logo
  // sees ITS logo in that card (as before the new interface); no logo, or a logo that fails to load -> the TEKANGO wordmark.
  const [sidebarLogoFailed, setSidebarLogoFailed] = useState(false);
  useEffect(() => { setSidebarLogoFailed(false); }, [bizLogoUrl]);
  const [bizPlan, setBizPlan] = useState('free');
  const [bizRole, setBizRole] = useState('user');
  // חוק ברזל (Explicit Lifetime Entitlement Model, 2026-09-08, Owner
  // mandate: "No more inference-based Lifetime model."): קריאה ישירה של
  // business_settings.is_lifetime (migration 20260908000000) - Lifetime
  // כבר לא נגזר מ-trial_ends_at===null. ר' src/utils/accountEntitlement.js
  // לפירוט המלא.
  const [bizIsLifetime, setBizIsLifetime] = useState(false);

  const [defaultTerms, setDefaultTerms] = useState(isHebrew ? DEFAULT_TERMS_HEB : DEFAULT_TERMS_ENG);
  const [defaultWarranty, setDefaultWarranty] = useState('');
  const [trialEndsAt, setTrialEndsAt] = useState(null);
  const [allAccounts, setAllAccounts] = useState([]);
  const [adminAccountsStatus, setAdminAccountsStatus] = useState('loading');
  const [adminSearchTerm, setAdminSearchTerm] = useState('');
  const [clientSearchTerm, setClientSearchTerm] = useState('');
  const [activeTooltip] = useState({ quoteId: null, action: null });
  const [openDropdownId, setOpenDropdownId] = useState(null);
  const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0 });
  const dropdownRef = useRef(null);

  // חוק ברזל (UI Stability + Hot Quote Forensic Check task, 2026-09-08,
  // "Quote History — Stable Scroll Contract"): מודדים את הגובה האמיתי
  // המרונדר של dash-upper-section (ברכה/סטטיסטיקות/הצעה-חמה) כדי ש-
  // QuotesTab.jsx יוכל למקם את שורת-הכותרת/חיפוש/סינון שלו כ-position:
  // sticky בדיוק מתחתיו, ולא מעליו/חופף לו - ResizeObserver, לא מספר-קסם
  // קבוע, כי הגובה משתנה (הצעה חמה מורחבת/מכווצת, אורך-שם-עסק, HE מול EN,
  // Trial Notice). דסקטופ בלבד בפועל (ר' ה-CSS media query ב-QuotesTab.jsx
  // ו-.dash-upper-section למטה) - במובייל הערך הזה פשוט לא נצרך.
  const upperSectionRef = useRef(null);
  const upperSectionObserverRef = useRef(null);
  const [upperSectionHeight, setUpperSectionHeight] = useState(0);
  // TEKANGO — Sticky Filter Row Overlap Root-Cause Fix (2026-09-19): the
  // prior `useEffect(..., [activeTab])`-keyed measurement (both the
  // getBoundingClientRect pass and the ResizeObserver attach) assumed
  // .dash-upper-section is present in the DOM by the time those effects
  // first run. Live testing on the canonical TEST server proved that's
  // false: two EARLIER conditional early-returns in this same component
  // (`isInitializing || isPasswordRecoveryMode || !session`, and
  // `needsRegionChoice` - the region-selection screen) can render a
  // completely different tree on the first commit(s), during which
  // upperSectionRef.current is null. Once those clear and the real
  // dashboard JSX renders .dash-upper-section for the first time,
  // `activeTab` has not changed value, so the `[activeTab]`-keyed effects
  // never re-run and the ref is never (re)measured - confirmed live via a
  // temporary debug global showing `hasEl: false` at the moment the old
  // effect fired. A callback ref sidesteps this whole class of ordering
  // bug entirely: it fires the instant React actually attaches the node,
  // regardless of which gate delayed that first real mount, and (since
  // .dash-upper-section itself never unmounts again after that - it is
  // unconditional on `!isSuperAdmin`) the ResizeObserver it attaches stays
  // live for the rest of the session, correctly catching later height
  // changes (Hot Quote banner, Trial Notice) that the old per-activeTab
  // recreate-on-every-change pattern could otherwise miss between
  // attachments.
  // A second, independently-confirmed defect on top of the mount-timing one
  // above: even once correctly attached, this ResizeObserver instance does
  // NOT reliably deliver follow-up callbacks when the section's height
  // settles shortly after attach (Hot Quote banner/Trial Notice finishing
  // their own async render) - live-reproduced by switching tabs away and
  // back (captured 94px, real height already 124px, stayed wrong 3+
  // seconds with zero self-correction) and again right here on a cold
  // mount. Root cause of the missed callbacks themselves not conclusively
  // identified (candidates: Chromium/CDP-automation-specific coalescing,
  // or an interaction with this element's own `transition: height` inline
  // style - not established either way) - rather than depend on a
  // mechanism proven unreliable twice, a bounded set of direct
  // getBoundingClientRect re-checks across the window late content
  // typically settles in closes the gap without waiting on the observer.
  const measureUpperSection = useCallback((el) => {
    if (!el) return;
    const h = el.getBoundingClientRect().height;
    if (h > 0) setUpperSectionHeight((prev) => (prev === Math.round(h) ? prev : Math.round(h)));
  }, []);
  const setUpperSectionNode = useCallback((el) => {
    upperSectionRef.current = el;
    if (upperSectionObserverRef.current) {
      upperSectionObserverRef.current.disconnect();
      upperSectionObserverRef.current = null;
    }
    if (!el) return;
    measureUpperSection(el);
    [100, 300, 600, 1200, 2500].forEach((ms) => setTimeout(() => measureUpperSection(upperSectionRef.current), ms));
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const oh = entries[0]?.contentRect?.height;
      if (typeof oh === 'number' && oh > 0) setUpperSectionHeight((prev) => (prev === Math.round(oh) ? prev : Math.round(oh)));
    });
    observer.observe(el);
    upperSectionObserverRef.current = observer;
  }, [measureUpperSection]);

  // חוק ברזל (Authenticated UI Coherence task, Mobile Navigation Redesign):
  // ניווט-מובייל-תחתון צומצם מ-6 יעדים ל-5 (Owner-required limit) - Settings
  // ו-Catalog (שני היעדים בתדירות-הנמוכה יותר, לפי המבנה הקיים כבר - שניהם
  // כבר טאבים "שקטים" יותר מ-Quotes/Clients/Finances) אוחדו ליעד "עוד"/
  // "More" יחיד, שנפתח כ-popover קומפקטי מעל שורת-הניווט - לא הוסתרו, רק
  // אורגנו מחדש. New Quote נשאר בדיוק כפי שהיה - בולט, לא הוזז לתוך "עוד".
  const [showMobileMoreMenu, setShowMobileMoreMenu] = useState(false);
  // Task 21: the bottom-row "New" opens the same three choices as the desktop menu (standard / AI / measured) instead of a direct blank quote.
  const [showMobileNewQuoteMenu, setShowMobileNewQuoteMenu] = useState(false);
  useEffect(() => {
    if (showMobileNewQuoteMenu) document.querySelector('.dash-mobile-newquote-menu [role="menuitem"]')?.focus();
  }, [showMobileNewQuoteMenu]);
  // Task 21: a quote started from the "measured" choice (drives the wizard's measurement recommendation) and the AI quote-draft dialog.
  const [measuredQuoteEntry, setMeasuredQuoteEntry] = useState(false);
  // 2026-11-12 (unified quote, spec 1): a NEW quote starts at the client step; the chosen source (AI / file) opens after it
  const [quoteFlowStep, setQuoteFlowStep] = useState('editor');
  const [pendingStartSource, setPendingStartSource] = useState(null);
  // 2026-11-12 (unified quote, spec 1 row 8): the saved screen after a save that did not reach the customer ({ quoteId, link })
  const [savedScreen, setSavedScreen] = useState(null);
  const [showAiQuoteDraft, setShowAiQuoteDraft] = useState(false);
  // Owner 2026-11-03: the "quote from a file" review dialog (SMART PACK)
  const [showFileQuote, setShowFileQuote] = useState(false);
  const [shellDrawerOpen, setShellDrawerOpen] = useState(false);
  const closeShellDrawer = useCallback(() => setShellDrawerOpen(false), []);
  // AV-14: the admin page head opens the shared sidebar drawer on a portrait tablet
  useEffect(() => {
    const open = () => { if (window.matchMedia && window.matchMedia('(min-width:769px) and (max-width:999px)').matches) setShellDrawerOpen(true); };
    window.addEventListener('tekango-open-admin-drawer', open);
    return () => window.removeEventListener('tekango-open-admin-drawer', open);
  }, []);

  // TEKANGO — Owner Header Reference Correction task (2026-09-18): the ONE
  // AI Chat entry point, rendered inside the canonical business Header
  // (dash-upper-section's own rich card, now on every business screen - see
  // its own call site further below). Defined once here so there is never a
  // second, drifting implementation - every render site shares this exact
  // function/handler/icon/label. Same open-proflow-ai-chat CustomEvent
  // AIChatWidget.jsx has always listened for - no new chat mechanism,
  // purely a placement change.
  // Header Package/Chat Order Correction task (2026-09-18): gained a
  // visible label - "Do not use icon-only Chat in this Header" - the exact
  // same HE/EN copy ("צ׳אט AI"/"AI Chat") this project's own product copy
  // already used for this identical action in every prior location
  // (the now-retired sidebar/topbar buttons), not new wording.
  // The ONE dispatcher of the existing AI-chat open event (header button on phones + the AI smart-quote menu choice).
  const openAiChat = () => window.dispatchEvent(new CustomEvent('open-proflow-ai-chat'));
  // Owner console 2026-11-29 (L-02 / L-11, typed): "להגדיל רק את אייקון הצ׳אט ב-50% ... בלי שינוי בגודל הכפתור או בשום דבר אחר" - the robot below
  // is drawn 1.5x by a transform; its layout box stays 22px, so the button keeps its size on every width.
  // PRODUCT_TRUTH_CAPABILITY: ai_chat
  const renderHeaderAIChatButton = () => (
    <button
      type="button"
      onClick={openAiChat}
      className="dash-header-ai-btn"
      title={isHebrew ? 'פתיחת צ׳אט AI' : 'Open AI Chat'}
      aria-label={isHebrew ? 'פתיחת צ׳אט AI' : 'Open AI Chat'}
    >
      {/* Owner console 2026-11-20/21 (L-02 / L-11, law 45): the robot with the headset on the blue-teal tile (TekangoBotIcon) - replaces the 2026-10-23 AI head tile. */}
      {/* Owner 2026-11-24 (L-02 / L-11): the robot without the blue tile on the white header button - navy */}
      <TekangoBotIcon size={22} plain ink="#102444" face="#FFFFFF" style={{ transform: 'scale(1.5)' }} />
      <span>{isHebrew ? 'צ׳אט AI' : 'AI Chat'}</span>
    </button>
  );

  // Owner console 2026-11-06 (release C, typed incl. L-09: "צריך לשים כפתור מחשבון - שיצוף תמיד ... בהכנת הצעה ובעריכת הצעה ובכל מקום
  // שצריך מחשבון") + 2026-11-20/21 (the simple-quotes sketch, typed L-09): the calculator is an icon of the header, before the bell, on every
  // screen; it opens the same calculator (for calculation only)
  const [isCalcOpen, setIsCalcOpen] = useState(false);
  // PRODUCT_TRUTH_CAPABILITY: editor_calculator
  const renderHeaderCalcButton = () => (
    <button type="button" className="dash-header-calc" data-testid="calc-fab" onClick={() => setIsCalcOpen(true)} aria-label={isHebrew ? 'מחשבון' : 'Calculator'} title={isHebrew ? 'מחשבון' : 'Calculator'}>
      <Calculator size={19} strokeWidth={2} aria-hidden="true" />
    </button>
  );

  // TEKANGO — Dynamic Greeting + Inner Table Scrollbar Top-Anchor task
  // (2026-09-18), Part 1, CORRECTED (Owner fresh evidence: the first
  // attempt below - opacity/transform driven by React state, triggered via
  // a single requestAnimationFrame after mount - was not visibly
  // perceptible live). Root cause: React's initial commit (opacity:0/
  // translateY) and the RAF callback flipping it to opacity:1 both land
  // within the same ~16ms window in practice, so the browser often never
  // actually PAINTS the "before" frame at all before the transition target
  // changes - a well-known React/CSS-transition race, not a CSS bug.
  // Fixed by switching to a real CSS @keyframes animation (see
  // .dash-header-greeting-text below), which the browser runs from its own
  // 0% frame unconditionally the moment the element is inserted into the
  // DOM - no React-render-timing race is possible. Combined with `key`-
  // forced remounts (see the JSX below) so the SAME animation genuinely
  // re-triggers, cleanly, exactly twice per page load (greeting enters,
  // then date/time enters when it takes over) - never a third time, never
  // looping.
  // Deliberately still does NOT introduce any new first-login/returning-
  // user inference (no localStorage read, no new heuristic) - the existing
  // greeting text/logic (a plain, always-shown "ברוך שובך"/"Welcome back"
  // string) is used completely unchanged - "GREETING SEMANTICS: PRESERVED"
  // by construction.
  // The seconds clock lives in its own component (HeaderClock) so its 1s tick
  // re-renders only the date/time block, not the whole Dashboard.
  const headerDateTimeText = <HeaderClock country={bizCountry} isHebrew={isHebrew} />;
  const [editingClient, setEditingClient] = useState(null);
  // חוק ברזל (Consolidated Open UI Corrections task, §G1): state נפרד
  // (לא "editingClient עם client.id ריק") כדי לשמור על ההבחנה המפורשת בין
  // "עריכת לקוח קיים" ל"יצירת לקוח חדש" ברורה בקוד עצמו, בלי לסמוך על
  // בדיקת-נוכחות-שדה עדינה.
  const [isCreatingClient, setIsCreatingClient] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [showSignOutModal, setShowSignOutModal] = useState(false);
  
  const [editingServiceId, setEditingServiceId] = useState(null);
  const [editServiceName, setEditServiceName] = useState('');
  const [editServicePrice, setEditServicePrice] = useState('');

  const [currency, setCurrency] = useState('ILS');
  // Owner console 2026-10-26 (typed L-01 / L-22, item ג): the ACCOUNT's currency (business settings) for the plans window prices abroad -
  // never the open quote's currency (opening a USD quote used to switch the plans window from GBP to USD)
  const [businessCurrency, setBusinessCurrencyState] = useState(null);
  // Codex N16 (Owner 2026-10-28, L-01/L-09/L-15/L-23): a reset in the same click as a save (the profile-save resume) reads the saved
  // currency at once, never the value captured by the earlier render
  const businessCurrencyRef = useRef(null);
  const setBusinessCurrency = (c) => { businessCurrencyRef.current = c; setBusinessCurrencyState(c); };
  // 20261029000000 (Codex F18, L-23 #17): the Settings currency is the business's own - never the open quote's currency
  const [settingsCurrency, setSettingsCurrency] = useState('USD');

  const [quoteSubject, setQuoteSubject] = useState('');
  const [attnName, setAttnName] = useState('');
  const [attnRole, setAttnRole] = useState('');
  const [quoteFiles, setQuoteFiles] = useState([]);

  // 🚨 חוק ברזל: אזור (country) הוא שדה משפטי/מס שנקבע אך ורק ע"י המנהל בטבלת
  // המשתמשים, ואינו קשור לשפת התצוגה (isHebrew) של מי שצפה בו. חיבור בין
  // השניים (כפי שהיה כאן בעבר) עלול לגרום למטבע/מע"מ סותרים - למשל עסק
  // "International" (0% מע"מ) שמקבל הצעות ב-ILS רק כי הדפדפן/מטמון שפתו עברית.
  const isLocalIsraeliBusiness = bizCountry === 'Local' || bizCountry === 'LCL';
  // Leads stage 1 (Owner console 2026-11-18): the Leads tab's data path (one stable object per signed-in user and market)
  const leadsUserId = session?.user?.id || null;
  const leadsApi = useMemo(() => (leadsUserId ? { client: supabase, userId: leadsUserId, isLocalIsraeliBusiness } : null), [leadsUserId, isLocalIsraeliBusiness]);

  const upperCurr = (currency || '').toUpperCase();
  const sym = isLocalIsraeliBusiness ? '₪' : (upperCurr === 'EUR' ? '€' : upperCurr === 'GBP' ? '£' : '$');
  // IRON-ILS-001: single money presentation path (account market authority: Local => ILS whole-shekel .00).
  const formatMoneyDisplay = (val, cur) => formatMoneyForCurrency(val, cur || (isLocalIsraeliBusiness ? 'ILS' : currency));

  // Keyed on session PRESENCE, not object identity: a token refresh (new object, same signed-in
  // state) must not push another history entry. Behavior at sign-in/sign-out is unchanged.
  // Owner 2026-10-19 (L-15 approval, Back everywhere): the system Back is handled by useInAppBack (declared with the editor below) -
  // one step back inside the app; only the first screen with nothing open still asks to sign out.
  const hasSession = !!session;

  // Item 25 - סנכרון אוטומטי חד-פעמי בין הבאנדל הנוכחי (bundleIsHebrew,
  // שנקבע אנונימית לפני ההתחברות ב-main.jsx: URL/localStorage/geo/שפת
  // דפדפן) לבין האזור האמיתי של החשבון המחובר (bizCountry, ממסד הנתונים,
  // דרך isHebrew למעלה). אם הם לא תואמים - התוכן כבר נכון (isHebrew תמיד
  // מנצח, ר' הערה למעלה), אבל document.dir/lang נשאר תקוע על מה שהבאנדל
  // קבע פעם אחת ב-mount (AppLocal.jsx/AppGlobal.jsx) ולעולם לא מתעדכן.
  // התיקון היחיד האפשרי הוא ניווט מלא (reload) לנתיב הקנוני הקיים כבר
  // (?lang=he/en - אותו מנגנון בעדיפות עליונה שכבר קיים ב-main.jsx, לא
  // נתיב חדש) כדי שבאנדל אחר בכלל ימומש. חד-פעמי מטבעו: אחרי ה-reload
  // isHebrew ו-bundleIsHebrew כבר יתאימו (הבאנדל החדש נכון), כך שהתנאי
  // למטה כבר לא מתקיים ואין לולאה. ההחלטה עצמה (מתי מותר לתקן, לעולם לא
  // ניחוש) היא getMarketRoutingCorrection הטהורה ב-regionConfig.js - נבדקת
  // ישירות ביחידה, בלי React/Supabase - ה-effect כאן רק מפעיל אותה ומבצע
  // את ה-side effect היחיד (הניווט) כשהיא מחזירה יעד.
  useEffect(() => {
    const correctLang = getMarketRoutingCorrection({
      hasSession: !!session?.user?.id,
      isInitializing,
      isPasswordRecoveryMode,
      needsRegionChoice,
      settingId,
      bundleIsHebrew,
      isHebrew,
    });
    diagLog('market-routing-effect-run', { willRedirect: !!correctLang });
    if (correctLang) {
      diagLog('market-routing-redirect', { to: correctLang });
      window.location.href = '/dashboard?lang=' + correctLang;
    }
  }, [session, isInitializing, isPasswordRecoveryMode, needsRegionChoice, settingId, bundleIsHebrew, isHebrew]);

  // TEKANGO Admin V1 (Task 2): the 10-minute "liveTick" re-render interval
  // that used to live here existed only to keep the old Admin table's
  // last-sign-in-recency "online" dot ticking over live - that signal is
  // removed outright (Owner-binding rule against "active now" inference),
  // so the interval that forced re-renders for it is genuinely dead work
  // now, not just an unused variable, and is removed rather than kept.

  // מאזין חי לעדכוני שורת quotes - כשה-Webhook של Resend (resend-email-webhook)
  // מסמן הצעה כ"הוחזרה" בעקבות כתובת לא קיימת, הנורית בטבלה הופכת לאדומה
  // מיידית בלי צורך לרענן את העמוד
  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId) return;

    const channel = supabase
      .channel(`quotes-email-status-${userId}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'quotes', filter: `user_id=eq.${userId}` }, (payload) => {
        setQuotes(prev => prev.map(q => q.id === payload.new.id ? { ...q, ...payload.new } : q));
      })
      .subscribe((status) => {
        // Owner 2026-10-15: after the live channel drops (sleep, network), its reconnect reloads the quotes quietly
        if (status === 'SUBSCRIBED') {
          if (realtimeDroppedRef.current) { realtimeDroppedRef.current = false; diagLog('data-refresh', { reason: 'realtime-reconnect' }); fetchQuotes(userId, { background: true }); }
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          realtimeDroppedRef.current = true;
        }
      });

    return () => { supabase.removeChannel(channel); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user?.id]);

  // Owner 2026-10-15: back in the app / the network back -> a quiet reload of every list that failed or is older than 2 minutes. The lists
  // on screen stay as they are until the fresh answer arrives; the page itself never reloads (unsaved work is never touched).
  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId) return undefined;
    const STALE_MS = 2 * 60 * 1000;
    const loaders = { quotes: fetchQuotes, clients: fetchClients, services: fetchServices, expenses: fetchExpenses, attachments: fetchAllUserAttachments };
    const refresh = (reason) => {
      const now = Date.now();
      const due = Object.keys(loaders).filter((name) => dataLoadRef.current[name] !== 'ok' || now - (lastOkAtRef.current[name] || 0) > STALE_MS);
      if (!due.length) return;
      diagLog('data-refresh', { reason, lists: due.join(',') });
      for (const name of due) loaders[name](userId, { background: true });
    };
    const onVisible = () => { if (document.visibilityState === 'visible') refresh('visible'); };
    const onOnline = () => refresh('online');
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    window.addEventListener('pageshow', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('pageshow', onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user?.id]);

  // Password Recovery End-to-End Fix, Wave 1, §227/§228: a recovery link
  // that Supabase itself already rejects (already used, expired, malformed)
  // never carries type=recovery at all - it comes back as {redirectTo}
  // ?error=access_denied&error_code=otp_expired&... with NO session ever
  // established. Before this fix, that case fell straight through to a
  // blank, unexplained ordinary login screen - technically "safe" (no
  // crash, no raw provider error) but not the curated bilingual messaging
  // this task explicitly requires. Reuses the exact same curated text
  // already proven for the sibling case (a stale recovery session that
  // reaches updateUser() and fails there) so the user sees one consistent
  // message regardless of which of the two ways an invalid/expired link
  // can fail. Kept as its own small effect (rather than folded into the
  // big mount-only auth-init effect below) so it can correctly declare its
  // one real dependency, bundleIsHebrew, instead of suppressing lint.
  useEffect(() => {
    const hash = window.location.hash;
    const search = window.location.search;
    // Password Recovery Fresh-Link Root-Landing Hardening (2026-09-15 task):
    // rootRecoveryIntent (src/shared/supabase.js) is the fallback source for
    // exactly one case - this exact Dashboard instance was mounted via the
    // "/" route (AppLocal.jsx/AppGlobal.jsx) because a fresh recovery link's
    // callback landed there instead of /dashboard, and by the time this
    // component's effect runs, Supabase's own client may already have
    // consumed/cleared window.location.hash. The direct /dashboard?lang=he|en
    // case (hash/search still present) is completely unchanged - this only
    // adds an OR-fallback, never removes the existing URL-based check.
    const isRecoveryLink = hash.includes('type=recovery') || search.includes('type=recovery') || rootRecoveryIntent.isRecovery;
    const isErrorRedirect = hash.includes('error_code=') || search.includes('error_code=') || hash.includes('error=') || search.includes('error=') || rootRecoveryIntent.isError;
    if (isRecoveryLink) {
      setIsPasswordRecoveryMode(true);
    } else if (isErrorRedirect) {
      setAuthError(bundleIsHebrew
        ? '❌ קישור השחזור אינו תקין או שפג תוקפו. יש לבקש קישור חדש.'
        : '❌ This recovery link is invalid or has expired. Please request a new one.');
    }
    // Cleared unconditionally (whether it was used or not) so a later
    // remount/navigation within the same page load can never re-trigger
    // recovery mode from stale boot-time state.
    consumeRootRecoveryIntent();
    // Signup Callback Fix (2026-09-16): same one-shot-clear rationale as
    // consumeRootRecoveryIntent() immediately above, for the independent
    // signup-intent marker (src/shared/supabase.js's rootSignupIntent) - a
    // later "/" navigation within the same page load must not re-trigger
    // mounting Dashboard from stale boot-time state. Does not read or touch
    // any recovery-related variable.
    consumeRootSignupIntent();
  }, [bundleIsHebrew]);

  useEffect(() => {
    const search = window.location.search;

    const params = new URLSearchParams(search);
    if (params.get('signup') === 'true') {
      setIsSignUp(true);
    }

    const initAuth = async () => {
      diagBoot();
      installLifecycleDiag();
      setIsInitializing(true);
      const { data: { session } } = await supabase.auth.getSession();
      lastAccessTokenRef.current = session?.access_token;
      diagLog('init-auth', { hasSession: !!session });
      setSession(session);
      if (session?.user?.id) {
        lastLoadedUserIdRef.current = session.user.id;
        await loadData(session.user.id, session.user.email, session.user.user_metadata);
      }
      setIsInitializing(false);
    };

    initAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, newSession) => {
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        diagLog('auth-event', {
          event,
          prevUser: idPrefix(lastLoadedUserIdRef.current),
          nextUser: idPrefix(newSession?.user?.id),
          tokenChanged: newSession?.access_token !== lastAccessTokenRef.current,
          setSessionCalled: true,
          loadDataTriggered: !!(newSession?.user?.id && newSession.user.id !== lastLoadedUserIdRef.current),
        });
        lastAccessTokenRef.current = newSession?.access_token;
        if (newSession?.user?.id) allowDraftWrites(newSession.user.id);
        // Returning to the app makes supabase-js re-emit SIGNED_IN for the SAME session.
        // Replacing the session object then re-ran every [session] effect (incl. a
        // history.pushState per return). Keep the existing object when user id AND access
        // token are unchanged; a real token refresh, user switch or sign-out still updates.
        setSession(prev => (
          prev?.user?.id && prev.user.id === newSession?.user?.id && prev.access_token === newSession?.access_token
            ? prev
            : newSession
        ));
        // Ref-based check (see lastLoadedUserIdRef's own declaration comment
        // above for why this replaced a fragile setSession-updater side
        // effect): synchronous and immune to React double-invoking anything,
        // so this reliably fires exactly once per distinct real user id.
        if (newSession?.user?.id && newSession.user.id !== lastLoadedUserIdRef.current) {
          lastLoadedUserIdRef.current = newSession.user.id;
          loadGenRef.current += 1;
          inFlightRef.current = {};
          lastOkAtRef.current = {};
          // כמו ב-initAuth למעלה: יש לחסום את רינדור ה-Dashboard (שם bizCountry
          // קובע שפה/כיוון) עד ש-loadData/fetchSettings מסיימים לטעון את
          // האזור האמיתי של המשתמש *החדש*. בלי זה, מעבר בין חשבונות באותו
          // טאב (או כניסה ראשונה) היה מרנדר לרגע עם bizCountry הישן/ברירת
          // המחדל, לפני שהוא מתוקן - בדיוק ה"הבזק" בשפה הלא-נכונה שאסור שיקרה.
          setIsInitializing(true);
          await loadData(newSession.user.id, newSession.user.email, newSession.user.user_metadata);
          setIsInitializing(false);
        }
      } else if (event === 'SIGNED_OUT') {
        setSession(null);
        // Unexpected expiry keeps the durable draft on disk (only an EXPLICIT logout purges it, see handleSignOut).
        // Flush now: the state update above only takes effect on the NEXT render, so the persistence hook still holds the
        // live editor state and the last debounced edits are written before the editor is disabled.
        flushAllDrafts();
        diagLog('auth-event', { event, explicit: explicitLogoutRef.current });
        lastLoadedUserIdRef.current = null;
        loadGenRef.current += 1;
        inFlightRef.current = {};
        lastOkAtRef.current = {};
        setDataLoad({ quotes: 'idle', clients: 'idle', services: 'idle', expenses: 'idle', attachments: 'idle' });
        setQuotes([]);
        setClients([]);
        setServices([]);
        setExpenses([]);
        setAllUserAttachments([]);
        setSettingId(null);
        setAccountSetup(null);
        setBizCountry('International');
        localStorage.removeItem('proflow_cached_country');
        setIsInitializing(false);
      } else if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecoveryMode(true);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // TEMP diagnostics: how often does the session OBJECT change identity, and was it
  // the same user + same token (a redundant re-render) or a real change?
  const prevSessionDiagRef = useRef(null);
  useEffect(() => {
    const prev = prevSessionDiagRef.current;
    if (prev !== null || session) {
      diagLog('session-object-changed', {
        sameUser: prev?.user?.id === session?.user?.id,
        sameToken: prev?.access_token === session?.access_token,
      });
    }
    prevSessionDiagRef.current = session;
  }, [session]);

  const handleToggleDropdown = (e, quoteId) => {
    e.stopPropagation();
    if (openDropdownId === quoteId) {
      setOpenDropdownId(null);
    } else {
      const rect = e.currentTarget.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUpward = spaceBelow < 250;

      const menuWidth = 210;
      let calculatedLeft = isHebrew ? rect.right - menuWidth : rect.left;
      if (calculatedLeft + menuWidth > window.innerWidth - 10) {
        calculatedLeft = window.innerWidth - menuWidth - 10;
      }
      if (calculatedLeft < 10) {
        calculatedLeft = 10;
      }

      setDropdownPos({
        top: openUpward ? rect.top - 245 : rect.bottom + 6,
        left: calculatedLeft
      });
      setOpenDropdownId(quoteId);
    }
  };
  
  // Default: newest registration first (created_at desc) - see the
  // filteredAdminAccounts comment above for why this replaced the prior
  // 'default_online' (last-sign-in-recency) default.
  const [sortField, setSortField] = useState('created_at');
  const [sortDirection, setSortDirection] = useState('desc');

  const [clientSortField, setClientSortField] = useState('company_name');
  const [clientSortDirection, setClientSortDirection] = useState('asc');

  const [quoteSortField, setQuoteSortField] = useState('created_at');
  const [quoteSortDirection, setQuoteSortDirection] = useState('desc');

  const handleQuoteSort = (field) => {
    if (quoteSortField === field) {
      setQuoteSortDirection(quoteSortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setQuoteSortField(field);
      // Owner console 2026-11-20/21 (the simple-quotes sketch, typed L-29): a new column starts newest / highest first (descending)
      setQuoteSortDirection('desc');
    }
  };

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection(field === 'last_sign_in' ? 'desc' : 'asc');
    }
  };

  const handleClientSort = (field) => {
    if (clientSortField === field) {
      setClientSortDirection(clientSortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setClientSortField(field);
      setClientSortDirection('asc');
    }
  };

  const [showAccessibility, setShowAccessibility] = useState(false);
  const [showPricingModal, setShowPricingModal] = useState(false);
  // Owner night task 2026-10-22: Customer Twin ("בדיקת הלקוח") - null | { mode: 'editor' } | { mode: 'list', quote }
  const [customerTwin, setCustomerTwin] = useState(null);
  // Owner 2026-10-20 (L-17): the SMART PACK bell announcement's action opens this plans view
  useEffect(() => {
    const open = () => setShowPricingModal(true);
    window.addEventListener('tekango:open-plans', open);
    return () => window.removeEventListener('tekango:open-plans', open);
  }, []);
  // Task 27 (§253): the dismissible Free-10 upgrade window - opened only by an attempted paid action, never by a timer or a screen
  const [free10Window, setFree10Window] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  // PRODUCT_TRUTH_CAPABILITY: quote_edit
  const [editingQuoteId, setEditingQuoteId] = useState(null);

  // AI Chat workflow-awareness wiring (AI Chat Hardening overnight
  // continuation, Track B/C): the item-wizard's own open/add-vs-edit/
  // professional-vs-simple/measurements-present state, bubbled up from
  // QuoteForm.jsx's own private state via the new onWizardStateChange
  // callback below. Everything else the workflow snapshot needs
  // (editingQuoteId/clientName/projectName/sections/quoteStructureMode/
  // items) is already Dashboard-owned lifted state - see quoteWorkflowContext
  // just below showQuoteForm's own declaration.
  const [itemWizardState, setItemWizardState] = useState(null);

  // AI Chat safe-navigation wiring (AI Chat Hardening overnight task,
  // Track H - "action guidance, never silent action"): the AI can only ever
  // suggest one of a fixed, allowlisted set of destination ids (see
  // src/utils/safeNavigation.js / supabase/functions/chat-ai/navigation.ts);
  // this effect is the ONE place that maps a user-clicked suggestion to this
  // component's own existing tab-switch/modal-open state - it never mutates
  // any quote/client/business data itself.
  // Latest editor/role facts for the navigation handler (declared further down; read at click time, never during render).
  const aiNavStateRef = useRef({ showQuoteForm: false, isDirty: () => false, isSuperAdmin: false });
  // Task 40: a one-shot request for the Business settings sub-screen (consumed by SettingsTab, then cleared)
  const [settingsViewRequest, setSettingsViewRequest] = useState(null);
  // Owner 2026-10-19 (Back everywhere): the Business settings sub-screen shown (reported by SettingsTab; part of the back stack)
  const [settingsView, setSettingsView] = useState('business');
  useEffect(() => { if (activeTab !== 'settings') setSettingsView('business'); }, [activeTab]);
  // night task 2026-10-19: a one-shot request from the bell to open one quote's tracking details in the list (consumed by QuotesTab)
  const [bellQuoteFocus, setBellQuoteFocus] = useState(null);
  useEffect(() => {
    function handleAiNavigate(e, confirmed = false) {
      const action = e?.detail?.action;
      const focus = e?.detail?.meta?.focus || null;
      const { showQuoteForm, isDirty, isSuperAdmin } = aiNavStateRef.current;
      // AI HELP V4 §11: a destination that leaves the quote editor goes through the SAME unsaved-work guard as Cancel.
      const leavesEditor = showQuoteForm && action !== 'open_plan_information';
      if (leavesEditor && !confirmed && isDirty()) {
        const msg = isHebrew ? 'יש שינויים שלא נשמרו בהצעה. לעזוב את העורך? הטיוטה נשארת שמורה מקומית במכשיר הזה (לא בשרת).' : 'You have unsaved changes in this quote. Leave the editor? The draft stays stored locally on this device (not on the server).';
        // Owner 2026-10-26 (typed L-15 / L-17 approval): the app's own question; the same navigation runs again after "leave"
        askConfirm(msg, isHebrew, leaveLabels(isHebrew, 'editor')).then((ok) => { if (ok) handleAiNavigate(e, true); });
        return;
      }
      const closeEditor = () => { if (showQuoteForm) { setEditingQuoteId(null); setIsCreatingQuote(false); } };
      const focusSettings = (target) => {
        setActiveTab('settings');
        // product-owned section ids only (SettingsTab renders them) - never a model-supplied selector
        window.setTimeout(() => {
          const el = document.getElementById(`pf-settings-${target}`);
          if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); const input = el.querySelector('input, textarea, select'); if (input) input.focus({ preventScroll: true }); }
        }, 120);
      };
      switch (action) {
        case 'open_dashboard':
          closeEditor();
          setShowPricingModal(false);
          setActiveTab('main');
          break;
        case 'open_quote_history':
          closeEditor();
          setActiveTab('main');
          break;
        case 'open_new_quote':
          closeEditor();
          setActiveTab('main');
          handleCreateNewQuoteClick();
          break;
        // Owner 2026-10-24 (typed L-15, L-17): the AI smart quote, the same entry as the "New quote" menu choice
        case 'open_ai_quote':
          closeEditor();
          setActiveTab('main');
          handleCreateAiQuoteClickRef.current?.(); // the click-time SMART PACK decision (this listener is registered once per list change)
          break;
        // Owner console 2026-11-03 (typed approval incl. L-17): "quote from a file", the same entry as its "New quote" menu choice
        case 'open_file_quote':
          closeEditor();
          setActiveTab('main');
          handleCreateFileQuoteClickRef.current?.();
          break;
        case 'open_clients':
          closeEditor();
          setActiveTab('clients');
          break;
        case 'open_business_settings':
        case 'open_business_details':
          closeEditor();
          focusSettings('business_details');
          break;
        case 'open_business_phone':
          closeEditor();
          focusSettings(focus === 'business_phone' || !focus ? 'business_phone' : 'business_details');
          break;
        case 'open_business_tax_id':
          closeEditor();
          focusSettings('business_tax_id');
          break;
        case 'open_admin':
          if (isSuperAdmin) { closeEditor(); setActiveTab('admin_clients'); }
          break;
        case 'open_catalog':
          closeEditor();
          setActiveTab('catalog');
          break;
        case 'open_finances':
          closeEditor();
          setActiveTab('finances');
          break;
        case 'open_plan_information':
          setShowPricingModal(true);
          break;
        case 'open_selected_quote': {
          const quoteId = e?.detail?.meta?.quoteId;
          const quote = quotes.find((q) => q.id === quoteId);
          if (quote) {
            setActiveTab('main');
            handleEditClick(quote);
          } else {
            setAlertModalMsg(isHebrew ? 'ההצעה שנבחרה כבר אינה זמינה.' : 'The selected quote is no longer available.');
          }
          break;
        }
        // Task 40: product-owned (never an AI destination - it arrives only through OPEN_REMINDERS_SETTINGS_EVENT below)
        case 'open_reminders_settings_internal':
          closeEditor();
          setActiveTab('settings');
          setSettingsView('reminders');
          setSettingsViewRequest({ view: 'reminders' });
          break;
        // night task 2026-10-19 (Owner, doc 4559529a): a bell notification's own subject - product-owned, never an AI destination
        case 'open_bell_quote_internal': {
          const quoteId = e?.detail?.meta?.quoteId;
          if (!quotes.some((q) => q.id === quoteId)) {
            setAlertModalMsg(isHebrew ? 'ההצעה של ההודעה כבר אינה זמינה.' : 'The quote of this notification is no longer available.');
            break;
          }
          closeEditor();
          setSearchTerm('');
          setStatusFilter('All');
          setActiveTab('main');
          setBellQuoteFocus({ quoteId, nonce: Date.now() });
          break;
        }
        case 'open_bell_task_internal':
          closeEditor();
          setTaskOpenId(e?.detail?.meta?.taskId || null);
          setActiveTab('tasks');
          break;
        case 'open_bell_client_internal': {
          const clientId = e?.detail?.meta?.clientId;
          const missing = () => setAlertModalMsg(isHebrew ? 'הלקוח של ההודעה כבר אינו זמין.' : 'The client of this notification is no longer available.');
          const openClient = (target) => { closeEditor(); setActiveTab('clients'); setEditingClient(target); };
          const known = clients.find((c) => c.id === clientId);
          if (known) { openClient(known); break; }
          // a client added on another device / after this list loaded: read it (RLS = only the account's own rows) before saying "missing"
          if (!clientId) { missing(); break; }
          Promise.resolve(supabase.from('clients').select('*').eq('id', clientId).maybeSingle())
            .then(({ data }) => { if (data) openClient(data); else missing(); })
            .catch(() => missing());
          break;
        }
        default:
          break;
      }
    }
    // Task 40: the welcome item's "Business settings › Reminders & automation" link - the same unsaved-work guard as above
    const handleOpenReminders = () => handleAiNavigate({ detail: { action: 'open_reminders_settings_internal' } });
    const BELL_ACTIONS = { quote: 'open_bell_quote_internal', task: 'open_bell_task_internal', client: 'open_bell_client_internal' };
    const handleBellSubject = (ev) => {
      const d = ev?.detail || {};
      if (BELL_ACTIONS[d.kind]) handleAiNavigate({ detail: { action: BELL_ACTIONS[d.kind], meta: d } });
    };
    window.addEventListener(AI_NAVIGATE_EVENT, handleAiNavigate);
    window.addEventListener(OPEN_REMINDERS_SETTINGS_EVENT, handleOpenReminders);
    window.addEventListener(BELL_SUBJECT_EVENT, handleBellSubject);
    return () => {
      window.removeEventListener(AI_NAVIGATE_EVENT, handleAiNavigate);
      window.removeEventListener(OPEN_REMINDERS_SETTINGS_EVENT, handleOpenReminders);
      window.removeEventListener(BELL_SUBJECT_EVENT, handleBellSubject);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quotes, clients, isHebrew]);

  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientType, setClientType] = useState('private'); // the simplify sketch (Owner 22/11): a new quote starts with a private client
  const [clientTaxId, setClientTaxId] = useState('');
  const [clientAddress, setClientAddress] = useState('');
  
  const [quoteStatus, setQuoteStatus] = useState('Draft');
  const [validUntil, setValidUntil] = useState('');
  // Task 27 (spec §6): the optional work date of the open quote. NOT part of the quote save payload (separate owner-only table, written
  // after the quote is saved); serviceScheduleBaselineRef is what the server last returned, so an unchanged value is never re-written.
  const [serviceSchedule, setServiceSchedule] = useState({ date: '', time: '' });
  const [serviceScheduleState, setServiceScheduleState] = useState('ready');
  const serviceScheduleBaselineRef = useRef({ date: '', time: '' });
  const serviceScheduleTokenRef = useRef(0);
  const serviceScheduleAvailableRef = useRef(null); // null = not known yet, false = this server has no work-date table
  // Task 27 (spec §6): the owner's default WhatsApp text (manual sharing). Preloaded so the share click stays synchronous (popup rules);
  // '' (none / not on this server / not loaded) keeps the built-in message unchanged.
  const [shareTextDefault, setShareTextDefault] = useState('');
  const [templateDialog, setTemplateDialog] = useState(null); // Task 27 (spec §6): 'save' | 'pick' | null; stage 4: { kind: 'save-unit', section } | 'pick-unit'
  useEffect(() => {
    const uid = session?.user?.id;
    setShareTextDefault('');
    if (!uid) return undefined;
    let live = true;
    loadShareDefaults(supabase, uid).then((r) => { if (live && r.ok) setShareTextDefault(r.value.share_text || ''); });
    return () => { live = false; };
  }, [session?.user?.id]);
  const [discount, setDiscount] = useState('');
  const [terms, setTerms] = useState(isHebrew ? DEFAULT_TERMS_HEB : DEFAULT_TERMS_ENG);
  const [warranty, setWarranty] = useState('');
  const [notes, setNotes] = useState('');
  
  const [items, setItems] = useState([{ description: '', quantity: '1', unit_price: '' }]);
  // חוק ברזל (§168 - Project/Section hierarchy, PROFLOW_TODO.md 30.C):
  // sections נשאר מערך ריק כברירת-מחדל - הצעה שלא נוגעת בו מתנהגת זהה-
  // בייט להצעה שטוחה קיימת. כל section הוא {key, id?, name, sort_order} -
  // key הוא מזהה-הצטרפות מנורמל (id אמיתי אחרי טעינה, tempKey לפני-שמירה
  // חדש - ר' addSection למטה), items מפנים אליו דרך item.section_key. אין
  // "מבנה כפוי" - זו תוספת אופציונלית בלבד, לעולם לא שדה-חובה.
  const [sections, setSections] = useState([]);
  // חוק ברזל (Smart Quote Structure-First UX Correction task, Locked
  // Decision 1/9): מבחין בין "עדיין לא הוחלט" (null - חובה להציג את בורר-
  // המבנה לפני פריט ראשון) לבין "נבחר Regular במפורש" (sections.length===0
  // לבד לא מספיק להבחנה הזו - שתי המצבים חולקים sections ריקות). הצעה
  // חדשה-ריקה-לגמרי מתחילה ב-null; הצעה קיימת (עריכה/שכפול) לעולם לא
  // מציגה את הבורר - נגזרת-אוטומטית מ-inferStructureMode למטה לפי הנתונים
  // שכבר נשמרו (יש sections אמיתיות => divided; אין => regular).
  const [quoteStructureMode, setQuoteStructureMode] = useState(null);
  const [projectName, setProjectName] = useState('');
  // Task 16 (Quote Experience V2): presentation draft { style|null, media: MediaRef[], detail|null } - part of the durable
  // local draft payload (`quotePresentation`). 'server' = an opened edit may hydrate it from the saved record; 'local' = a
  // restored local draft wins over the server.
  const [quotePresentation, setQuotePresentation] = useState(createPristinePresentation);
  const presentationSourceRef = useRef('server');
  const [issueRequest, setIssueRequest] = useState(null); // { quoteId, prevStatus, started } while "Issue quote" runs
  const lastSaveOutcomeRef = useRef(null); // 'saved' once handleSaveQuote persisted the quote header
  // ---- Durable drafts (2026-09-21) ----
  const [newDraftUuid, setNewDraftUuid] = useState(null);            // draft UUID of the current NEW-quote editor
  const [pendingAttachmentRemovals, setPendingAttachmentRemovals] = useState([]); // existing attachments staged for removal (deleted only on successful Save)
  const [wizardDraft, setWizardDraft] = useState(null);               // live snapshot of an unfinished item wizard
  const [wizardResume, setWizardResume] = useState(null);             // unfinished wizard to re-open after a restore
  const [recoveredDraftInfo, setRecoveredDraftInfo] = useState(null); // { updatedAt, mode, missingAttachments, conflictCopy }
  // Owner 2026-11-11 (finding 9): a recovered draft waits on the quotes list ({ env, quote }) until the user continues or deletes it
  const [pendingDraft, setPendingDraft] = useState(null);
  const [draftConflict, setDraftConflict] = useState(null);           // { envelope, quote, label, reason }
  const [editBaselineFingerprint, setEditBaselineFingerprint] = useState(null);
  const [editCleanHash, setEditCleanHash] = useState(null);
  const [draftStorageProbe, setDraftStorageProbe] = useState(null);
  const captureCleanRef = useRef(false);
  const restoreAttemptedForRef = useRef(null);
  const explicitLogoutRef = useRef(false);
  const editorOwnerRef = useRef(null);
  const [newServiceName, setNewServiceName] = useState('');
  const [newServicePrice, setNewServicePrice] = useState('');

  const [expenseDesc, setExpenseDesc] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  // Owner console 2026-12-04 (night release A): the default is the first value of the category list - the saved value is what the list shows
  const [expenseCategory, setExpenseCategory] = useState(DEFAULT_EXPENSE_CATEGORY);
  const [isRecurring, setIsRecurring] = useState(false);

  const [pendingEmailQuote, setPendingEmailQuote] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // חוק ברזל (Trial Expiration -> FREE, Full Entitlement Audit + Fix):
  // נקודת-אמת יחידה, ר' src/utils/planEntitlements.js לפירוט מלא של שורש
  // הבעיה שתוקנה כאן (ניסיון שפג היה נשאר PRO לצמיתות כי raw plan נשאר
  // 'pro' לצמיתות אחרי הרשמה) והנימוק המלא לכל ענף בנוסחה. SettingsTab.jsx
  // (שער העלאת לוגו) קורא לאותו effectivePlan דרך prop, לא מחשב נוסחה
  // משלו יותר - כדי שלא יהיו שתי נוסחאות סותרות (ר' התיקון המקביל שם).

  const isSuperAdmin = bizRole === 'super_admin';

  // Owner console 2026-10-20, typed: "מאשר שינוי ב-L-22: ... ומשתמש מפקח עם מסך הרשאות מנהל": a supervisor is an ordinary account the
  // Owner granted admin permissions (admin_permission_grants, read through get_my_admin_permissions()). The Owner keeps everything; a
  // supervisor additionally sees the Admin hubs / tools granted - UI hygiene only, every read and action is checked again on the server.
  const [adminGrants, setAdminGrants] = useState({ loaded: false, owner: false, permissions: [] });
  useEffect(() => {
    if (!session?.user?.id) return undefined;
    if (isSuperAdmin) { setAdminGrants({ loaded: true, owner: true, permissions: [] }); return undefined; }
    // L-15 / L-22 (Owner 2026-10-22): another account never inherits the previous account's permissions while its own load
    setAdminGrants((g) => (g.loaded ? { loaded: false, owner: false, permissions: [] } : g));
    let cancelled = false;
    const done = (data) => { if (!cancelled) setAdminGrants({ loaded: true, owner: data?.owner === true, permissions: Array.isArray(data?.permissions) ? data.permissions : [] }); };
    try {
      Promise.resolve(supabase?.rpc?.('get_my_admin_permissions')).then((res) => done(res && !res.error ? res.data : null)).catch(() => done(null));
    } catch {
      done(null);
    }
    return () => { cancelled = true; };
  }, [session?.user?.id, isSuperAdmin]);
  const adminAccess = useMemo(() => ({ owner: isSuperAdmin, permissions: isSuperAdmin ? [] : adminGrants.permissions }), [isSuperAdmin, adminGrants]);
  const canAdmin = isSuperAdmin || adminAccess.permissions.length > 0;
  const canAdminPermission = (permission) => isSuperAdmin || adminAccess.permissions.includes(permission);

  const [searchParams, setSearchParams] = useSearchParams();

  // TEKANGO Admin V1 (Task 1, shared shell + URL-backed Admin routing):
  // activeTab stays the single source of truth for which content renders
  // (unchanged existing pattern, admin_clients is still one of its values) -
  // adminSection is a second, admin-only piece of state for which Admin
  // destination (Overview/Users/Plans/Activity) is showing. The URL
  // (?view=admin&section=<id>) is kept in sync as a reflection of this
  // state, not a competing source of truth, so an Admin link is
  // bookmarkable/shareable without changing how activeTab itself works.
  const isAdminMode = canAdmin && activeTab === 'admin_clients';
  const [adminSection, setAdminSectionState] = useState(DEFAULT_ADMIN_SECTION);
  // The section actually shown: one this account may open, else the first hub it may open (a supervisor's deep link to a closed tool).
  const adminSectionShown = canOpenDestination(ADMIN_DESTINATIONS.find((d) => d.id === adminSection), adminAccess)
    ? adminSection
    : (ADMIN_DESTINATIONS.find((d) => d.isHub && d.available && canOpenDestination(d, adminAccess))?.id || adminSection);
  // Selected account for the shell-preserving User Details view (Task 2,
  // §2.3) - session-scoped component state, not a URL param, so the URL
  // stays clean while filters/sort/page/scroll are naturally preserved
  // underneath (the Users list unmounts nothing when Details is shown).
  const [adminSelectedUserId, setAdminSelectedUserId] = useState(null);
  // Owner console 2026-10-22, typed: "מאשר שינוי ב-L-15 וב-L-22: איפוס המסך וההיסטוריה בהתנתקות ובמעבר בין חשבונות, וחשבון בלי הרשאת
  // ניהול שמגיע למסך הניהול עובר להצעות מחיר" (LIVE: "דוד אלומיניום" signed in on a tab an admin had left in Admin -> an empty screen
  // with "חזרה לניהול"). Signing out / another account in the same tab starts on Quotes with no Admin section or selected user. Done
  // DURING the render that sees the new account (not in an effect), so the Back history (reset by the same account id) never records
  // the previous account's screen.
  const [screenAccountId, setScreenAccountId] = useState(session?.user?.id || null);
  const currentAccountId = session?.user?.id || null;
  if (currentAccountId !== screenAccountId) {
    setScreenAccountId(currentAccountId);
    if (screenAccountId) {
      setActiveTab('main');
      setAdminSectionState(DEFAULT_ADMIN_SECTION);
      setAdminSelectedUserId(null);
    }
  }
  const navigateToAdminSection =(sectionId = DEFAULT_ADMIN_SECTION, selectedUserId = null) => {
    setAdminSelectedUserId(selectedUserId);
    setShellDrawerOpen(false);
    setAdminSectionState(ADMIN_SECTION_IDS.has(sectionId) ? sectionId : DEFAULT_ADMIN_SECTION);
    setActiveTab('admin_clients');
  };
  const openAdminUserDetails = account => navigateToAdminSection('users', account?.id ?? null);
  // Reads a bookmarked/shared Admin deep link exactly once on mount.
  const adminUrlSyncedRef = useRef(false);
  useEffect(() => {
    if (adminUrlSyncedRef.current) return;
    adminUrlSyncedRef.current = true;
    if (searchParams.get('view') === 'admin') {
      const requested = searchParams.get('section');
      setAdminSectionState(ADMIN_SECTION_IDS.has(requested) ? requested : DEFAULT_ADMIN_SECTION);
      setActiveTab('admin_clients');
    } else if (searchParams.get('code') && /^tt1\./.test(searchParams.get('state') || '')) {
      // tiktok1130 (Owner 2026-11-30, L-22): the return from TikTok's consent page opens the social media screen, which finishes the connection
      setAdminSectionState(ADMIN_SECTION_IDS.has('social') ? 'social' : DEFAULT_ADMIN_SECTION);
      setActiveTab('admin_clients');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Reflects Admin mode/section into the URL whenever it changes.
  useEffect(() => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (isAdminMode) {
        next.set('view', 'admin');
        next.set('section', adminSectionShown);
      } else {
        next.delete('view');
        next.delete('section');
      }
      return next;
    }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdminMode, adminSectionShown]);
  // L-15 / L-22 (Owner 2026-10-22): an account that may not open Admin (no Owner role, no granted permission - known, not loading) is
  // never left on the Admin screen, which would render nothing for it: it goes to Quotes (also covers a hand-typed ?view=admin).
  useEffect(() => {
    if (session && !isSuperAdmin && adminGrants.loaded && !adminGrants.owner && !canAdmin && activeTab === 'admin_clients') setActiveTab('main');
  }, [session, isSuperAdmin, adminGrants, canAdmin, activeTab]);
  // Non-admin URL-tamper guard (URL hygiene only, never the real
  // authorization boundary - see is_super_admin()/is_admin() RLS + every
  // privileged Edge Function's own independent server-side role check):
  // a non-admin session can never gain Admin reachability by hand-crafting
  // the URL, so a stray view=admin is silently stripped, never trusted.
  useEffect(() => {
    if (session && !isSuperAdmin && adminGrants.loaded && !adminGrants.owner && !canAdmin && searchParams.get('view') === 'admin') {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete('view');
        next.delete('section');
        return next;
      }, { replace: true });
    }
  }, [session, isSuperAdmin, adminGrants, canAdmin, searchParams, setSearchParams]);

  // חוק ברזל (Stage 1 - Plan Identity / Trial / Lifetime Centralization,
  // PROFLOW_PROJECT_CONTEXT.md §148): קריאה נוספת לנקודת-האמת הקנונית
  // (resolveAccountEntitlement, כבר בשימוש ב-AdminUsersTab.jsx/
  // UserDetailsModal.jsx) עבור שני השדות היחידים ש-Dashboard.jsx לא חישב
  // בעצמו קודם - isLifetime ו-displayIdentity (אחת מחמש הזהויות הקנוניות:
  // FREE/FREE_TRIAL/BASIC/PRO/LIFETIME). שני הקריאות מחשבות את אותה עובדה
  // בפועל (plan/trialEndsAt/role זהים) - לא סתירה, לא שתי נוסחאות עצמאיות,
  // רק שהשנייה חושפת מידע נוסף שכבר קיים בפונקציה המשותפת.
  const resolvedIdentity = resolveAccountEntitlement({ plan: bizPlan, trialEndsAt, role: bizRole, isLifetime: bizIsLifetime, now });
  const { isLifetime: isLifetimeAccount } = resolvedIdentity;

  // חוק ברזל (Entitlement Audit task, 2026-09-08, ממצא אמיתי): isPro (למטה)
  // ו-isTrialExpired/trialDaysLeft (rawIsTrialExpired/rawTrialDaysLeft,
  // למעלה) הגיעו במקור מ-computeEffectivePlan() בלבד - פונקציה שמצהירה
  // במפורש שהיא "אינה יודעת כלום על Lifetime" (planEntitlements.js). לפני
  // המודל המפורש, זה לא הזיק בפועל: Lifetime-בהסקה-ישנה תמיד קיבל raw
  // plan!=='free' עם trial_ends_at=null, כך ש-effectivePlan כבר יצא 'pro'
  // ממילא. תחת המודל המפורש, is_lifetime אורתוגונלי לגמרי ל-plan/
  // trial_ends_at - חשבון Lifetime על plan='free'/'basic' (מוכח קיים, ר'
  // §206/§207) היה מקבל isPro===false בטעות (מציג "החודש: X/∞" חסר-היגיון
  // באזור הסטטיסטיקות), וחשבון Lifetime עם trial_ends_at שיורי לא-null
  // (לא מטופל ע"י Grant/Revoke בכוונה - ר' §206) היה עלול להציג "הניסיון
  // הסתיים"/"מסתיימת בעוד X ימים" מתחת ל-badge "LIFETIME" עצמו. שני
  // התיקונים כאן מתקנים במקור אחד, לא בכל אתר-צריכה בנפרד - כל צרכן
  // downstream (SettingsTab.jsx כולל) מקבל את הערך הנכון אוטומטית.
  // OD-15/OD-16/OD-20 (subscriptions cross-cut): the legacy plan/trial record above is kept ONLY as the account's existing
  // entitlement while the new plan system is not active (no plan is assumed, nothing granted or revoked by this code). Every
  // account surface (badge, balance, plans view, locked-capability notice) reads the server account summary; every gate goes
  // through decideCapability (shared contract): enforced -> server capabilities, unprovisioned/invalid -> fail closed,
  // not active -> the legacy entitlement exactly as before.
  const { summary: accountSummary, refresh: refreshAccountSummary, refreshQuiet: refreshAccountSummaryQuiet } = useAccountSummary(supabase, session?.user?.id);
  // Owner console 2026-10-21 (typed L-22 / L-01 approval): back from the payment page -> the plans window with the return state (billing on only)
  const openPlansForReturn = useCallback(() => setShowPricingModal(true), []);
  // Owner console 2026-10-25 (typed L-22 ... "להפעלת הרכישה בישראל"): while waiting the server also pulls the result from PayPlus
  const pullCheckoutStatus = useCallback(() => invokeWithFreshSession('subscription-authority', { body: { action: 'checkout_status' } }), []);
  // Owner console 2026-10-26 (typed plan item א2: an automatic retry): a paid SMART PACK whose line is not on the standing order yet
  // (it shows an end date) - opening the plans window asks the server once to add it, then reads the account summary again
  const smartPackLinePending = accountSummary?.state === 'ready' && accountSummary.smartPack?.active === true
    && accountSummary.smartPack.source === 'add_on' && !!accountSummary.smartPack.until;
  useEffect(() => {
    if (!showPricingModal || !smartPackLinePending) return undefined;
    let alive = true;
    pullCheckoutStatus().catch(() => null).then(() => { if (alive) refreshAccountSummaryQuiet(); });
    return () => { alive = false; };
  }, [showPricingModal, smartPackLinePending, pullCheckoutStatus, refreshAccountSummaryQuiet]);
  const billingReturn = useBillingReturn({ summary: accountSummary, userId: session?.user?.id, plansOpen: showPricingModal,
    refreshQuiet: refreshAccountSummaryQuiet, openPlans: openPlansForReturn, pullStatus: pullCheckoutStatus });
  // Owner console 2026-10-16 (approval naming L-03): the header medallion = the admin status medallion (same status, same icon, same
  // words in its bubble); the plans window states the same status ("you have ... until X" where a real date exists).
  const statusDate = (v) => formatShortDate(v, isLocalIsraeliBusiness ? 'Local' : 'International');
  const ownSubscriptionStatus = accountStatus({ is_lifetime: isLifetimeAccount, trial_ends_at: trialEndsAt }, accountSummary);
  const billingNotice = useMemo(() => billingNoticeModel(accountSummary, isLifetimeAccount), [accountSummary, isLifetimeAccount]);
  const headerPlanBadge = statusMedallionModel({ is_lifetime: isLifetimeAccount, trial_ends_at: trialEndsAt }, accountSummary, { isHebrew, formatDate: statusDate });
  // Owner 2026-11-11 (finding 8, the Owner's proposal; typed L-03): the counter stays inside the medallion. Its caption adds the free days
  // left ("10 הצעות חינם · 3/10 נוצלו · עוד 4 ימים"); from 8/10 used or on the last day the ring turns orange; after every counted quote
  // the caption pops for a few seconds (popKey = the server's consumed count). Header only - the admin's shared model is unchanged (L-22).
  const headerFree10 = accountSummary?.state === 'ready' && headerPlanBadge.kind === 'free10' && accountSummary.free10 ? accountSummary.free10 : null;
  const headerDaysLeft = headerFree10?.endsAt && !headerFree10.periodEnded ? Math.max(0, Math.ceil((Date.parse(headerFree10.endsAt) - Date.now()) / 86400000)) : null;
  const headerCaption = headerDaysLeft === null || !Number.isFinite(headerDaysLeft) ? headerPlanBadge.label
    : headerDaysLeft <= 1 ? `${headerPlanBadge.label} · ${isHebrew ? 'היום האחרון' : 'last day'}`
      : `${headerPlanBadge.label} · ${isHebrew ? `עוד ${headerDaysLeft} ימים` : `${headerDaysLeft} days left`}`;
  const headerWarn = !!headerFree10 && (Number(headerFree10.remaining) <= 2 || (headerDaysLeft !== null && headerDaysLeft <= 1));
  const headerPopKey = headerFree10 ? Number(headerFree10.consumed) : null;
  // Owner 2026-11-11 (finding 8): right after the e-mail confirmation the account is provisioned by the server AFTER the settings row is
  // created - the summary is read again quietly until it is ready, so English never says "not yet active" on a live account
  useEffect(() => {
    if (!settingId || accountSummary?.state === 'ready') return undefined;
    let n = 0; let t = null;
    const tick = () => { n += 1; refreshAccountSummaryQuiet(); if (n < 6) t = window.setTimeout(tick, 1500 * n); };
    t = window.setTimeout(tick, 800);
    return () => { if (t) window.clearTimeout(t); };
  }, [settingId, accountSummary?.state, refreshAccountSummaryQuiet]);
  // Owner console 2026-10-14 ("open every quote capability - area, length, AI, templates - to all users now"): while the new plan
  // system is NOT active (no account has a server plan yet, nothing is billed), every quote capability is open to every account, as it
  // will be within the 10 free quotes. Once the system is active, decideCapability ignores these values and the server capabilities rule.
  // The legacy record (entitlement) is no longer a reason to lock a new customer out of the core product.
  const legacyCapabilities = {
    'quote.edit_duplicate': true,
    'quote.whatsapp_delete': true,
    'quote_attachment.upload': true,
    'professional_quote.use': true,
    'professional_quote.reuse': true,
    'catalog_product_image.upload': true,
  };
  const canUseCapability = (capabilityId) => decideCapability(accountSummary, capabilityId, legacyCapabilities[capabilityId]).allowed;
  // Owner console 2026-10-25 (typed: "מאשר שינוי ב-L-05: יכולות חכם פלוס נחסמות ברגע הלחיצה למי שאין לו חכם פלוס"): the smart quote,
  // its dictation and quote attachments open only with SMART PACK while the plan system is enforced (the server summary decides;
  // LIFETIME always has it); otherwise the click shows the SMART PACK notice with the plans button and nothing opens
  const smartPackAllowed = isLifetimeAccount || decideSmartPack(accountSummary).allowed;
  const [lockedCapability, setLockedCapability] = useState(null);
  const outputPhase = outputPhaseOf(accountSummary);
  const accountSummaryContextValue = useMemo(() => ({ summary: accountSummary, openPlans: () => setShowPricingModal(true) }), [accountSummary]);
  // Task 27: an attempted paid action (a NEW quote) after Free-10 is exhausted - decided only from the server account summary (enforced
  // phase only; off / prepared / shadow / loading never block; a paid plan is never blocked). Returns true when the action must stop.
  // Owner 2026-10-18 (Free-10 activation): after the output authority marked a quote Sent, the owner's chosen Approved / Paid is set
  // (allowed once the quote has an output); a failure leaves it Sent, the status the server already holds.
  const markQuoteStatusAfterOutput = async (quoteId, status) => {
    const { error } = await supabase.from('quotes').update({ status }).eq('id', quoteId).eq('user_id', session.user.id);
    if (error) console.warn('[free10] status after output not set', error.message);
  };
  // Owner 2026-10-18 (Free-10 activation): a logo uploaded before the logo import existed is imported once at the first output
  // (the same import action as a new upload in Settings); PNG / JPEG / WebP only - anything else keeps the server refusal.
  // Owner 2026-10-28 (typed L-01): a logo stored as data: is read directly - the site's security policy blocks fetching it (utils/logoImport.js)
  const importLogoForOutput = async () => {
    if (!bizLogoUrl) return false;
    try {
      const dataBase64 = await logoBase64For(bizLogoUrl);
      if (!dataBase64) return false;
      const { data, error } = await invokeWithFreshSession('subscription-authority', { body: { action: 'import_logo', dataBase64 } });
      return !error && data && data.ok === true;
    } catch {
      return false;
    }
  };
  const free10Blocked = () => {
    // Owner 2026-10-18: LIFETIME is unlimited (also when granted after activation; the server guard exempts it the same way)
    if (isLifetimeAccount || decideFree10Action(accountSummary).allowed) return false;
    setFree10Window(true);
    return true;
  };
  // Owner 2026-11-11 (finding 7, "גם הן חסומות"): after the end a DRAFT (never output) goes out to no customer - also one counted at its
  // save; a quote that already went out stays re-sendable (the server answers wouldConsume for a changed version, finding 42)
  const draftOutputBlocked = (quote) => String(quote?.status || '').toLowerCase() === 'draft' && free10Blocked();
  // Owner 2026-10-20 (typed L-17 approval): the bell item of the first customer signature in the free plan also offers the plans -
  // only a Free account while the plan system is enforced (the server summary decides; LIFETIME never)
  const bellUpgradeQuoteId = useMemo(() => {
    if (isLifetimeAccount || accountSummary?.state !== 'ready' || accountSummary.phase.output !== 'enforced' || accountSummary.planId !== 'free') return null;
    return firstFreeSignatureQuoteId(quotes, accountSummary.free10);
  }, [isLifetimeAccount, accountSummary, quotes]);


  // חוק ברזל (Trial Notification, TEST Acceptance Package 1 - עבר כמה
  // תיקוני עיצוב לפי הבהרות בעלים במהלך המשימה, האחרון שבהם: הפרדה מפורשת
  // בין שני מצבים שונים לגמרי, לא עוד עיצוב אחיד אחד:
  // (א) ניסיון פעיל רגיל (לא מתקרב לסיום, לא פג) - טיקר טקסט-בלבד, סגול
  //     ProFlow, בלי רקע/מסגרת/צל/כפתור שדרוג, נע ברציפות (ימין→שמאל
  //     בעברית, שמאל→ימין באנגלית) פעם אחת, ~7 שניות, ואז נעלם מה-DOM
  //     (onAnimationEnd) - ר' TRIAL_TICKER_DURATION_MS/isPlainActiveTrial.
  // (ב) מתקרב לסיום/פג - נשאר הסרגל הסגול-מלא הקודם (כרטיס, לא טיקר) עם
  //     כניסה/שהייה/יציאה - "מצב זה לא עוצב-מחדש בתיקון הזה", נשאר בדיוק
  //     כפי שהיה - ר' TRIAL_NOTICE_ENTER_MS/EXIT_MS/REST_MS/trialNoticeExiting.
  // שני המצבים חולקים trialNoticeVisible/trialNoticeShownRef (מוצג פעם
  // אחת בלבד לכל טעינת Dashboard, לא שוב רק כי המשתמש/ת עברו טאב).
  // isSuperAdmin אף פעם לא רואה אף אחד מהם. לוגיקת הזכאות עצמה
  // (effectivePlan/isPro למעלה) לא נגעה בה כלל בשום שלב - זו רק שכבת תצוגה.
  // (Trial-warning banner and its show/hide state machine were removed by Owner request; trial days/expiry/entitlement are computed above and shown by the compact plan badge.)
  const t = {
    appName: bizName || 'TEKANGO',
    appSub: isHebrew ? 'מערכת לניהול העסק ולהפקת הצעות מחיר' : 'Business management & quoting system',
    totalQuotes: isHebrew ? 'סך כל ההצעות' : 'TOTAL QUOTES',
    approvedPaid: isHebrew ? 'אושרו / שולמו' : 'APPROVED / PAID',
    totalRevenue: isHebrew ? 'סך הכנסות' : 'TOTAL REVENUE',
    totalExpenses: isHebrew ? 'סך הוצאות' : 'TOTAL EXPENSES',
    netProfit: isHebrew ? 'רווח נקי' : 'NET PROFIT',
    clientName: isHebrew ? 'שם הלקוח' : 'Client Name',
    clientEmail: isHebrew ? 'אימייל הלקוח' : 'Client Email',
    clientPhone: isHebrew ? 'טלפון הלקוח' : 'Client Phone',
    currency: isHebrew ? 'מטבע' : 'Currency',
    status: isHebrew ? 'מצב' : 'Status',
    validUntil: isHebrew ? 'בתוקף עד' : 'Valid Until',
    discount: isHebrew ? 'הנחה (%)' : 'Discount (%)',
    quoteItems: isHebrew ? 'פריטי ההצעה' : 'Quote Items',
    addItem: isHebrew ? '+ הוספת פריט ידנית' : '+ Add Custom Item',
    quickAdd: isHebrew ? 'בחירת פריט מהקטלוג…' : 'Choose from catalog...',
    description: isHebrew ? 'תיאור' : 'Description',
    quantity: isHebrew ? 'כמות' : 'Qty',
    unitPrice: isHebrew ? 'מחיר יחידה' : 'Unit Price',
    totalPrice: isHebrew ? 'סכום' : 'Amount',
    total: isHebrew ? 'סה״כ' : 'Total',
    subtotal: isHebrew ? 'סכום ביניים:' : 'Subtotal:',
    vat: isHebrew ? 'מע״מ (18%):' : 'VAT (18%):',
    totalAmount: isHebrew ? 'סה״כ לתשלום:' : 'Total Amount:',
    generateSave: isHebrew ? 'הפקה ושמירה בענן' : 'Generate & Save to Cloud',
    updateQuote: isHebrew ? 'עדכון ההצעה בענן' : 'Update Quote in Cloud',
    cancelEdit: isHebrew ? 'ביטול עריכה' : 'Cancel Edit',
    recentHistory: isHebrew ? 'היסטוריית הצעות מחיר' : 'Recent Quotes History',
    servicesCatalog: isHebrew ? 'קטלוג שירותים ומוצרים' : 'Services & Products Catalog',
    expensesManagement: isHebrew ? 'ניהול הוצאות עסק' : 'Business Expenses Management',
    addExpenseBtn: isHebrew ? 'הוספת הוצאה' : 'Add Expense',
    businessSettings: isHebrew ? 'הגדרות העסק והמנוי' : 'Business & subscription settings',
    saveSettings: isHebrew ? 'שמירת הגדרות העסק' : 'Save Business Settings',
    businessNameLabel: isHebrew ? 'שם העסק' : 'Business Name',
    taxIdLabel: isHebrew ? 'ח.פ / עוסק מורשה' : 'Tax ID',
    logoUrlLabel: isHebrew ? 'כתובת תמונת לוגו (URL)' : 'Logo Image URL',
    addService: isHebrew ? 'הוספה לקטלוג' : 'Add to Catalog',
    serviceName: isHebrew ? 'שם השירות / המוצר' : 'Service Name',
    defaultPrice: isHebrew ? 'מחיר קבוע' : 'Fixed Price',
    searchQuote: isHebrew ? 'חיפוש לפי שם לקוח או מספר הצעה…' : 'Search client or quote #...',
    filterStatus: isHebrew ? 'כל המצבים' : 'All Statuses',
    actions: isHebrew ? 'פעולות' : 'Actions',
    edit: isHebrew ? 'עריכת הצעה' : 'Edit Quote',
    duplicate: isHebrew ? 'שכפול הצעה' : 'Duplicate Quote',
    delete: isHebrew ? 'מחיקת הצעה' : 'Delete Quote',
    clientsManagement: isHebrew ? 'ניהול לקוחות' : 'Clients Management',
    quotesNav: isHebrew ? 'הצעות מחיר' : 'Quotes',
    settingsNav: isHebrew ? 'הגדרות העסק' : 'Business Settings',
    clientsNav: isHebrew ? 'לקוחות' : 'Clients',
    // Owner console 2026-10-18, typed: "אני חושב שפיננסים הכי מתאים כשם כולל": ONE name everywhere (sidebar, phone bar, screen title)
    financesNav: isHebrew ? 'פיננסים' : 'Finances',
    statisticsNav: isHebrew ? 'סטטיסטיקה' : 'Statistics',
    tasksNav: isHebrew ? 'משימות' : 'Tasks',
    calendarNav: isHebrew ? 'יומן' : 'Calendar',
    catalogNav: isHebrew ? 'קטלוג' : 'Catalog',
    usersAdminNav: isHebrew ? 'ניהול משתמשים' : 'Users Admin',
    // חוק ברזל (תיקון בעלים - הצעה חמה): הכותרת "הצעה חמה!"/"Hot Quote!"
    // כבר מוצגת פעם אחת בכותרת הכרטיס (dash-kpi-label) - הטקסט כאן חוזר
    // עליה שוב היה כפילות מיותרת. הטקסט עודכן להשתמש ב-view_count האמיתי
    // (לא מומצא) עם דקדוק יחיד/רבים נכון, במקום "מספר פעמים" הגנרי.
    // חוק ברזל (תיקון בעלים - הדגשת נתונים): מחזיר עכשיו JSX (לא מחרוזת)
    // כדי להדגיש בסגול (אותו גוון בדיוק כמו הבאנר הראשי - NEON.violet,
    // שכן NEON כבר מכונה כאן ל-LIGHT) רק את שם הלקוח ואת מספר הצפיות עצמו
    // - שאר המשפט נשאר בצבע הטקסט הרגיל של הכרטיס, לא כל המשפט בסגול.
    hotQuoteAlert: (name, viewCount) => {
      // Ledger H02d (base Owner rule "להדגיש בסגול") + accessibility (Codex round 4): the emphasis stays violet, in the
      // violet-300 tone #c4b5fd so the 0.78rem text keeps >= 4.5:1 on the dark greeting card (8.80:1 on #152229, 7.43:1 on
      // the hot-quote strip). The literal base #7c3aed measured 2.85:1 / 2.41:1 there - a base colour is no accessibility waiver.
      const purpleStrong = { color: '#c4b5fd', fontWeight: '800' };
      if (isHebrew) {
        return (
          <>
            <span style={purpleStrong}>{name}</span>
            {' צפה בהצעה '}
            {viewCount === 1 ? (
              <span style={purpleStrong}>פעם אחת</span>
            ) : (
              <>
                <span style={purpleStrong}>{viewCount}</span>
                {' פעמים'}
              </>
            )}
            {' ועדיין לא חתם.'}
          </>
        );
      }
      return (
        <>
          <span style={purpleStrong}>{name}</span>
          {' viewed this quote '}
          {viewCount === 1 ? (
            <span style={purpleStrong}>once</span>
          ) : (
            <>
              <span style={purpleStrong}>{viewCount}</span>
              {' times'}
            </>
          )}
          {" and hasn't signed yet."}
        </>
      );
    }
  };

  // חוק ברזל (Functional Parity Across Viewports task, 2026-09-08): מחושב
  // פעם אחת לכל render, נצרך ע"י Desktop sidebar ו-Mobile bottom-nav/More
  // כאחד - ר' src/utils/dashboardNavCapabilities.js לפירוט המלא.
  const navCapabilities = getDashboardNavCapabilities({ isSuperAdmin, t, isHebrew });

  async function loadData(userId, userEmail, userMetadata) {
    // Owner 2026-10-15: each list heals itself (fetchX -> loadResource); they load side by side and never block the settings
    fetchQuotes(userId);
    fetchClients(userId);
    fetchServices(userId);
    fetchExpenses(userId);
    fetchAllUserAttachments(userId);
    await fetchSettings(userId, userEmail, userMetadata);
  }

  // חוק ברזל (Smart Quote Root-Fix task, Phase 0 - Persistence Contract):
  // הבחירה העשירה (quote_item_measurements/quote_sections) נדרשת כדי
  // ש-mapQuoteItemToFormItem/handleEditClick/handleDuplicateQuote (הקוד
  // הקיים כבר, ר' §158) יקבלו בפועל את הנתונים המקצועיים שהם כבר בנויים
  // לצרוך - לפני התיקון הזה הם תמיד קיבלו undefined כי fetchQuotes מעולם
  // לא ביקש את הטבלאות האלה, למרות שהערה קודמת (למעלה, ליד §158) טענה
  // בטעות שכבר נוסף. Fallback לבחירה השטוחה המקורית אם הטבלאות עדיין לא
  // קיימות בסביבה (למשל Production, שה-migrations המקצועיים עדיין
  // TEST-only שם) - זיהוי מדויק של שגיאת יחס-חסר בלבד, לא בליעת שגיאות
  // אחרות, אותו עיקרון בדיוק כמו isMissingAttnColumnError למטה.
  const isMissingProfessionalRelationError = (err) => {
    const msg = String(err?.message || '');
    return msg.includes('quote_item_measurements') || msg.includes('quote_sections');
  };

  // One self-healing load per list (Owner 2026-10-15): retries by itself until it succeeds (an expired session is refreshed first), keeps
  // the data already on screen while it tries, and only a SUCCESSFUL answer replaces the list. One loop per list at a time.
  function loadResource(name, userId, query, apply, { background = false } = {}) {
    if (background && inFlightRef.current[name]) return inFlightRef.current[name];
    const gen = loadGenRef.current;
    const seq = (loadSeqRef.current[name] || 0) + 1;
    loadSeqRef.current[name] = seq;
    const isCurrent = () => gen === loadGenRef.current && seq === loadSeqRef.current[name];
    setDataLoad((prev) => (prev[name] === 'ok' ? prev : { ...prev, [name]: 'loading' }));
    // Owner 2026-10-15: without a session in memory the query would run anonymously and RLS answers "[]" - never applied as the list
    const guardedQuery = async () => {
      const { data: sessionNow } = await supabase.auth.getSession();
      if (!sessionNow?.session) return { ok: false, error: { message: 'no session (jwt)' }, status: 401 };
      return query();
    };
    const p = loadWithRetry(guardedQuery, {
      isCurrent,
      refreshAuth: () => supabase.auth.refreshSession(),
      onRetry: (attempt, error, status) => {
        diagLog('data-load', { resource: name, outcome: 'retry', attempt, status: status ?? error?.status ?? null, message: String(error?.message || '').slice(0, 60) });
        if (attempt >= 2) setDataLoad((prev) => (prev[name] === 'ok' ? prev : { ...prev, [name]: 'retrying' }));
      },
    }).then((res) => {
      if (res.ok && isCurrent()) {
        apply(res.data);
        lastOkAtRef.current[name] = Date.now();
        setDataLoad((prev) => ({ ...prev, [name]: 'ok' }));
        diagLog('data-load', { resource: name, outcome: 'ok', rows: Array.isArray(res.data) ? res.data.length : null });
      }
      return res;
    }).finally(() => { if (inFlightRef.current[name] === p) delete inFlightRef.current[name]; });
    inFlightRef.current[name] = p;
    return p;
  }
  const asResult = ({ data, error, status }) => (error ? { ok: false, error, status } : { ok: true, data: data || [] });

  function fetchQuotes(userId, opts) {
    const richSelect = `*, clients ( company_name, email, phone, client_type, tax_id, address, terms, notes ), quote_items ( *, quote_item_measurements ( * ) ), quote_sections ( * )`;
    const flatSelect = `*, clients ( company_name, email, phone, client_type, tax_id, address, terms, notes ), quote_items ( * )`;
    return loadResource('quotes', userId, async () => {
      let res = await supabase
        .from('quotes')
        .select(richSelect)
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      if (res.error && isMissingProfessionalRelationError(res.error)) {
        res = await supabase
          .from('quotes')
          .select(flatSelect)
          .eq('user_id', userId)
          .order('created_at', { ascending: false });
      }
      if (res.error) console.error('Error fetching quotes:', res.error.message);
      return asResult(res);
    }, (data) => setQuotes(data), opts);
  }

  function fetchClients(userId, opts) {
    return loadResource('clients', userId, async () => {
      const res = await supabase
        .from('clients')
        .select('id, company_name, email, phone, client_type, created_at, user_id, tax_id, address, terms, notes')
        .eq('user_id', userId);
      if (res.error) console.error('Error fetching clients:', res.error.message);
      return asResult(res);
    }, (data) => setClients(data), opts);
  }

  function fetchServices(userId, opts) {
    return loadResource('services', userId, async () => {
      const res = await supabase.from('services').select('*').eq('user_id', userId).order('created_at', { ascending: true });
      if (res.error) console.error('Error fetching services:', res.error.message);
      return asResult(res);
    }, (data) => setServices(data), opts);
  }

  function fetchExpenses(userId, opts) {
    return loadResource('expenses', userId, async () => {
      const res = await supabase
        .from('expenses')
        .select('*')
        .eq('user_id', userId)
        .order('expense_date', { ascending: false });
      if (res.error) console.error('Error fetching expenses:', res.error.message);
      return asResult(res);
    }, (data) => setExpenses(data), opts);
  }

  // A failed request no longer empties the attachment list (it used to: undefined data -> []).
  function fetchAllUserAttachments(userId, opts) {
    return loadResource('attachments', userId, async () => {
      const q = await supabase.from('quotes').select('id').eq('user_id', userId);
      if (q.error) return { ok: false, error: q.error, status: q.status };
      const quoteIds = (q.data || []).map((row) => row.id);
      if (quoteIds.length === 0) return { ok: true, data: [] };
      const att = await supabase.from('quote_attachments').select('*').in('quote_id', quoteIds);
      return asResult(att);
    }, (data) => setAllUserAttachments(data), opts);
  }

  async function fetchSettings(userId, userEmail, userMetadata) {
    const nowIso = new Date().toISOString();

    // Owner 2026-10-15: a phone waking up on a weak network used to be SIGNED OUT here (and every list emptied) - a network failure is
    // retried by itself; only an answered error (an invalid / expired session) keeps the sign-out below.
    const settingsGen = loadGenRef.current;
    const settingsRes = await loadWithRetry(async () => {
      // Owner 2026-10-15 ("users get signed out after some time"): no session in memory (a token refresh failed for a moment) is not an
      // answer - an anonymous read would return "no row" and send an existing user to the new-account screen; refresh and retry instead
      const { data: sessionNow } = await supabase.auth.getSession();
      if (!sessionNow?.session) return { ok: false, error: { message: 'no session (jwt)' }, status: 401 };
      const r = await supabase
        .from('business_settings')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      // ANY error is retried (an expired token is refreshed first) - a server error is never read as an invalid session any more
      if (r.error) return { ok: false, error: r.error, status: r.status };
      return { ok: true, data: r };
    }, {
      isCurrent: () => settingsGen === loadGenRef.current,
      refreshAuth: () => supabase.auth.refreshSession(),
      sleep: settingsRetrySleep,
      onRetry: (attempt, err, status) => {
        diagLog('data-load', { resource: 'settings', outcome: 'retry', attempt, status: status ?? null });
        if (attempt >= 5 && settingsGen === loadGenRef.current) setStartupStuck(true);
      },
    });
    setStartupStuck(false);
    if (!settingsRes.ok) return;
    let { data, error } = settingsRes.data;

    if (error) {
      // Auth Final Blockers task (2026-09-09): live-reproduced by corrupting
      // the stored session token and reloading - `error` was previously
      // discarded entirely, so a genuine auth/network failure on this query
      // (data: null, error: set) was indistinguishable from "no row exists
      // yet" (data: null, error: null for .maybeSingle()), incorrectly
      // sending an EXISTING user with a merely-invalid/expired session into
      // the new-account region-choice bootstrap screen below - including a
      // real INSERT attempt via createNewBusinessSettings for an account
      // that already has one. A genuine query error here means the session
      // itself cannot be trusted, not that this is a new user - sign out
      // and let the normal unauthenticated login screen take over, rather
      // than showing a confusing "choose your region" prompt or attempting
      // any account-bootstrap mutation against an unverified session.
      // unreachable since 2026-10-15 (every error is retried above); kept as a guard: never sign out from here, never bootstrap
      console.error('fetchSettings: business_settings query failed:', error.message);
      return;
    }

    if (data) {
      setSettingId(data.id);
      rememberSavedSettings(data);
      setBizName(data.business_name || 'TEKANGO');
      setBizTaxId(data.tax_id || '');
      setBizEmail(data.email || userEmail || '');
      setBizPhone(data.phone || '');
      setBizAddress(data.address || '');
      setBizLogoUrl(data.logo_url || '');
      // OD-20: no fallback Pro - a missing legacy plan value is not an entitlement (legacy record = audit history only)
      setBizPlan(data.plan || null);
      setBizRole(data.role || 'user');
      setBizIsLifetime(data.is_lifetime === true);
      // חוק ברזל (Smart Quote Final UX Simplification task, Part B - "the
      // business type/industry already known from Business Settings MUST
      // influence pricing-method recommendations"): נמצא-חי, נמצא באג אמיתי -
      // SettingsTab.jsx כבר מציג/עורך professionalDomain (setProfessionalDomain
      // כבר מועבר אליו כ-prop), אך fetchSettings מעולם לא קרא את
      // business_settings.professional_domain בפועל - הבחירה של הבעלים
      // הייתה נעלמת בכל טעינה מחדש, למרות שהעמודה עצמה כבר קיימת
      // (migration 20260903000000). data.professional_domain פשוט undefined
      // בסביבה שעדיין לא קיבלה את אותו migration (למשל Production) - נופל
      // בבטחה ל-'' (זהה-בייט ל"לא נבחר"), לא שגיאה.
      setProfessionalDomain(data.professional_domain || '');

      // Owner 2026-10-17 (market detection = the admin's rule): a stored 'Israel' / 'IL' is Local, a stored 'Germany' is International
      // Codex LANG-01 (2026-10-18): an unknown stored country (e.g. 'ZZ') is International everywhere - English, USD, 0% VAT -
      // never USD mixed with a hidden Israeli 18%. The stored value itself is kept (see the save below).
      const countryVal = canonicalMarket(data.country) || 'International';
      // setBizCountry חייב לרוץ תמיד: זו הדרך היחידה שבה bizCountry (ולכן
      // sym/isLocalIsraeliBusiness בהמשך) מתעדכן מהמדינה האמיתית שבמסד
      // הנתונים. גדר ה-?lang= הייתה חוסמת את זה לגמרי בזמן תצוגה מקדימה
      // בשפה השנייה - כלומר bizCountry היה נשאר תקוע לצמיתות על ניחוש
      // הרינדור הראשון (state ה-useState ההתחלתי, שנקרא רק פעם אחת ולפני
      // שההגעתה האמיתית ממסד הנתונים בכלל חוזרת), גם אחרי שההגעתה
      // האמיתית התקבלה. רק כתיבת המטמון proflow_cached_country עצמו
      // נשארת מותנית, כדי שתצוגה מקדימה חד-פעמית לא "תדביק" ביקורים
      // עתידיים בדפדפן הזה.
      storedCountryRef.current = data.country ?? null;
      // Owner 2026-11-11 (IRON-DATE-001 as amended): a business in the United States sees month first, every other business day first
      setInternationalDateOrder(isUsCountry(data.country) ? 'MDY' : 'DMY');
      setBizCountryCode(countryCodeOf(data.country));
      setBizCountry(countryVal);
      if (!isExplicitEnglish && !isExplicitHebrew) {
        localStorage.setItem('proflow_cached_country', countryVal);
      }
      
      const defaultFallbackTerms = (countryVal === 'International') ? DEFAULT_TERMS_ENG : DEFAULT_TERMS_HEB;
      let defTerms = data.default_terms && data.default_terms.trim() !== '' ? data.default_terms : defaultFallbackTerms;
      // Item 23 Warranty: אין תבנית ברירת מחדל קשיחה כמו ב-Terms - שדה ריק
      // הוא מצב תקין ("אין סעיף אחריות"), לא צריך fallback טקסט מומצא.
      let defWarranty = data.default_warranty || '';

      setDefaultTerms(defTerms);
      setDefaultWarranty(defWarranty);
      setTrialEndsAt(data.trial_ends_at !== undefined ? data.trial_ends_at : null);
      
      // כמו ב-isLocalIsraeliBusiness: המטבע נגזר אך ורק מ-countryVal (השדה
      // שהמנהל קובע), ולא מ-isHebrew - אחרת ערך שגוי היה נכתב בחזרה למסד
      // הנתונים בכל התחברות (ראו update מטה) ומשבש את המע"מ/מטבע של העסק.
      // הגנה נוספת: ל-International אסור בהחלט ILS (גם אם הגיע כך ממסד
      // הנתונים ממקור ישן/פגום) - אחרת הערך היה גם מוצג וגם נכתב בחזרה
      // (update מטה) ומנציח את הפגם.
      const dataCurrUpper = (data.currency || '').toUpperCase();
      let userCurr = (countryVal === 'Local' || countryVal === 'LCL')
        ? 'ILS'
        : (['USD', 'EUR', 'GBP'].includes(dataCurrUpper) ? dataCurrUpper : 'USD');

      setCurrency(userCurr);
      setBusinessCurrency(userCurr);
      setSettingsCurrency(userCurr);
      setTerms(defTerms);
      setWarranty(defWarranty);
      // Codex F17: the stored baseline holds what the Settings form shows (the default terms text, the currency, the domain)
      if (savedSettingsRef.current) Object.assign(savedSettingsRef.current, { terms: defTerms, warranty: defWarranty, currency: userCurr, domain: data.professional_domain || '',
        email: data.email || userEmail || '' }); // Codex N17: the email the form shows for the stored row

      await supabase
        .from('business_settings')
        .update({ last_sign_in: nowIso, currency: userCurr })
        .eq('user_id', userId);

      if (data.role === 'super_admin') {
        fetchAllAccounts();
      }
    } else {
      // חוק ברזל: אזור משפטי לחשבון *חדש* חייב לבוא אך ורק מ-(1) signup_market
      // שנשמר ב-user_metadata ברגע ה-signUp() עצמו - זהו הבאנדל שבו המשתמש
      // בפועל נרשם, ואינו תלוי בדפדפן/IP/geo של מי שלוחץ על קישור האימות
      // (יכול להיות מכשיר/דפדפן/מדינה אחרים לגמרי), (2) geo טרי ואמין שנשלף
      // עכשיו ממש מהשרת (api/geo.js - לא מעוגייה/localStorage שהלקוח יכול
      // לשנות) - fallback רק כאשר signup_market אינו זמין (חשבון legacy
      // שנוצר לפני התיקון הזה), או (3) בחירה מפורשת של המשתמש עצמו - לעולם
      // לא ניחוש שקט מבוסס bundleIsHebrew/?lang=/נתיב/localStorage/שפת
      // דפדפן. אם גם signup_market וגם geo טרי אינם זמינים, לא יוצרים עדיין
      // שורת business_settings בכלל - מבקשים מהמשתמש לבחור אזור במפורש (ר'
      // needsRegionChoice / handleRegionChoiceSelect ומסך הבחירה המינימלי
      // ב-return הראשי).
      const signupMarket = userMetadata?.signup_market;
      if (signupMarket === 'Local' || signupMarket === 'International') {
        await setupSignupAccount(userId, userEmail, userMetadata, signupMarket);
      } else {
        const freshGeoCountry = await fetchFreshGeoCountry();
        if (freshGeoCountry) {
          await createNewBusinessSettings(userId, userEmail, freshGeoCountry === 'IL' ? 'Local' : 'International', userMetadata?.business_name);
        } else {
          setPendingNewAccount({ userId, userEmail, businessName: userMetadata?.business_name });
          setNeedsRegionChoice(true);
        }
      }
    }
  }

  // יוצרת בפועל את שורת business_settings הראשונה עבור המשתמש - הנקודה
  // היחידה בקוד שמבצעת INSERT כזה, גם מהנתיב האוטומטי (geo טרי הצליח) וגם
  // מבחירה מפורשת של המשתמש. country חייב להיות בדיוק 'Local' או
  // 'International' - כל ערך אחר נדחה בלי לגעת במסד הנתונים.
  //
  // חוק ברזל - הגנה מפני insert כפול/מרוץ: isCreatingBusinessSettingsRef
  // (ref, לא state) נבדק ונכתב באופן סינכרוני מיד עם הכניסה לפונקציה, לפני
  // כל await - כך שקריאה שנייה (קליק כפול, או קליק על שני הכפתורים
  // ברצף) נחסמת גם אם React עדיין לא הספיק לרנדר מחדש עם ה-state המעודכן.
  // ה-state המקביל (isCreatingBusinessSettings) קיים בנפרד רק כדי להניע
  // את מצב הטעינה/disabled בממשק.
  //
  // חוק ברזל - כישלון: אם ה-insert נכשל או לא מחזיר newData תקין, לעולם
  // לא ממשיכים לרנדר דשבורד חלקי. מעבירים/משאירים את המשתמש במסך בחירת
  // אזור מפורש (גם אם הניסיון הזה היה אוטומטי מ-geo, לא בחירה ידנית) עם
  // הודעת שגיאה מקומית, כדי שיוכל לנסות שוב.
  // Owner 2026-10-15: the optional business name typed at signup (user_metadata) becomes the new account's initial business name
  const cleanSignupText = (v) => (typeof v === 'string' ? v.trim().slice(0, 120) : '');
  async function createNewBusinessSettings(...args) {
    if (isCreatingBusinessSettingsRef.current) return businessSettingsCreationRef.current ?? 'busy';
    const creation = createNewBusinessSettingsOnce(...args);
    businessSettingsCreationRef.current = creation;
    try { return await creation; } finally { if (businessSettingsCreationRef.current === creation) businessSettingsCreationRef.current = null; }
  }
  async function createNewBusinessSettingsOnce(userId, userEmail, country, signupBusinessName = null, { fromSignup = false } = {}) {
    if (country !== 'Local' && country !== 'International') {
      console.error('createNewBusinessSettings: invalid country', country);
      return false;
    }
    if (isCreatingBusinessSettingsRef.current) {
      return 'busy';
    }
    isCreatingBusinessSettingsRef.current = true;
    setIsCreatingBusinessSettings(true);
    setRegionChoiceError(null);

    const nowIso = new Date().toISOString();

    const detectedTerms = country === 'Local' ? DEFAULT_TERMS_HEB : DEFAULT_TERMS_ENG;
    const detectedCurr = country === 'Local' ? 'ILS' : 'USD';

    const defaultPayload = {
      user_id: userId,
      email: userEmail,
      business_name: cleanSignupText(signupBusinessName) || (country === 'Local' ? 'עסק חדש' : 'New Business'),
      country,
      currency: detectedCurr,
      // OD-01 / OD-15: no 'pro' plan and no 14-day trial at signup. plan / trial_ends_at are omitted, so the legacy record
      // gets its DB defaults (audit history only); the new plan system treats this account as unprovisioned (no Free
      // balance, no paid plan) until the approved server-side provisioning maps it.
      role: 'user',
      default_terms: detectedTerms,
      last_sign_in: nowIso
    };

    const { data: newData, error: insertError } = await supabase
      .from('business_settings')
      .insert([defaultPayload])
      .select()
      .maybeSingle();

    if (insertError || !newData) {
      console.error("Auto-init error:", insertError);
      // Owner 2026-10-15: refused because the row already exists (another tab of the same sign-in created it a moment earlier) -
      // that row is the account; load it instead of showing an error that every retry repeats
      const rowExists = insertError?.code === '23505';
      if (fromSignup || rowExists) {
        isCreatingBusinessSettingsRef.current = false;
        setIsCreatingBusinessSettings(false);
        if (rowExists && !fromSignup) {
          setNeedsRegionChoice(false);
          setPendingNewAccount(null);
          setRegionChoiceError(null);
          await fetchSettings(userId, userEmail, null);
        }
        return rowExists ? 'exists' : false;
      }
      setPendingNewAccount({ userId, userEmail, businessName: signupBusinessName });
      setNeedsRegionChoice(true);
      setRegionChoiceError(isHebrew ? 'לא הצלחנו ליצור את החשבון כרגע. נסו שוב.' : "We couldn't create your account right now. Please try again.");
      isCreatingBusinessSettingsRef.current = false;
      setIsCreatingBusinessSettings(false);
      return false;
    }

    setSettingId(newData.id);
    rememberSavedSettings(newData);
    setBizName(newData.business_name);
    setBizEmail(newData.email);
    setBizPhone(newData.phone || '');
    setBizAddress(newData.address || '');
    setBizPlan(newData.plan);
    setBizRole(newData.role);
    // ר' הערה מקבילה למעלה - setBizCountry לא מותנה בגדר lang=, רק כתיבת
    // המטמון המשותף.
    storedCountryRef.current = newData.country || country;
    setBizCountry(newData.country || country);
    if (!isExplicitEnglish && !isExplicitHebrew) {
      localStorage.setItem('proflow_cached_country', newData.country || country);
    }
    setDefaultTerms(newData.default_terms || detectedTerms);
    setTrialEndsAt(newData.trial_ends_at);
    setCurrency((newData.country === 'Local' || newData.country === 'LCL') ? 'ILS' : (newData.currency || detectedCurr));
    setBusinessCurrency((newData.country === 'Local' || newData.country === 'LCL') ? 'ILS' : (newData.currency || detectedCurr));
    setSettingsCurrency((newData.country === 'Local' || newData.country === 'LCL') ? 'ILS' : (newData.currency || detectedCurr));
    setTerms(newData.default_terms || detectedTerms);
    if (savedSettingsRef.current) Object.assign(savedSettingsRef.current, { terms: newData.default_terms || detectedTerms, warranty: newData.default_warranty || '',
      currency: (newData.country === 'Local' || newData.country === 'LCL') ? 'ILS' : (newData.currency || detectedCurr), domain: newData.professional_domain || '' });

    setNeedsRegionChoice(false);
    setPendingNewAccount(null);
    setRegionChoiceError(null);
    isCreatingBusinessSettingsRef.current = false;
    setIsCreatingBusinessSettings(false);
    return true;
  }

  // Owner 2026-10-15 ("this question itself breaks our Iron Laws"): an account that signed up on the site has its market from the
  // signup (signup_market) and is never asked for it. A failed creation shows a setup line in that market's language and retries by
  // itself; a creation refused because the row exists (another tab) loads that row. Sign-out / another user stops the retries.
  // Only the first attempt is awaited: the sign-in then finishes and the setup line is on screen while the next attempts run.
  async function setupSignupAccount(userId, userEmail, userMetadata, market, attempt = 0) {
    const gen = loadGenRef.current;
    const outcome = await createNewBusinessSettings(userId, userEmail, market, userMetadata?.business_name, { fromSignup: true });
    if (outcome === true || outcome === 'busy') { setAccountSetup(null); return; }
    if (outcome === 'exists') {
      const { data: existing } = await supabase.from('business_settings').select('id').eq('user_id', userId).maybeSingle();
      if (existing && gen === loadGenRef.current) { setAccountSetup(null); await fetchSettings(userId, userEmail, userMetadata); return; }
    }
    if (gen !== loadGenRef.current) return;
    // R-13 (Owner-approved L-16): after about half a minute of failed attempts the setup line tells the truth and offers a way out
    setAccountSetup({ market, stuck: attempt + 1 >= 5 });
    if (accountSetupRetryRef.current) return; // another caller of the same failed creation already scheduled the retry
    accountSetupArgsRef.current = { userId, userEmail, userMetadata, market, attempt: attempt + 1 };
    diagLog('data-load', { resource: 'account-setup', outcome: 'retry', attempt });
    accountSetupRetryRef.current = setTimeout(() => {
      accountSetupRetryRef.current = null;
      if (gen === loadGenRef.current) setupSignupAccount(userId, userEmail, userMetadata, market, attempt + 1);
    }, Math.min(20000, 1500 * 2 ** Math.min(attempt, 4)));
  }

  // מופעלת רק ע"י לחיצה מפורשת של המשתמש על "ישראל"/"בינלאומי" במסך
  // הבחירה. createNewBusinessSettings עצמה כבר מגנה מפני הפעלה כפולה/
  // מקבילה (ref סינכרוני) - אין צורך בבדיקה נוספת כאן.
  async function handleRegionChoiceSelect(country) {
    if (!pendingNewAccount) return;
    await createNewBusinessSettings(pendingNewAccount.userId, pendingNewAccount.userEmail, country, pendingNewAccount.businessName);
  }

  // admin redesign part A review (2026-10-16): after a completed protected action the admin lists reload in place (silent - the admin
  // screen stays mounted; a failed reload keeps the current list)
  async function refreshAllAccounts() {
    try {
      const { data, error } = await supabase.from('business_settings').select('*').order('created_at', { ascending: false });
      if (!error && Array.isArray(data)) { setAllAccounts(data); return true; }
      return false;
    } catch { return false; /* keep the current list */ }
  }

  // L-22 supervisor: the accounts list loads only for a supervisor holding a screen that reads it (the server allows exactly these).
  useEffect(() => {
    if (isSuperAdmin || !adminGrants.loaded || adminGrants.permissions.length === 0) return;
    if (adminGrants.permissions.some((p) => p === 'overview.view' || p === 'users.view' || p === 'plans.view')) fetchAllAccounts();
    else { setAllAccounts([]); setAdminAccountsStatus('ready'); }
  }, [isSuperAdmin, adminGrants]);

  async function fetchAllAccounts() {
    setAdminAccountsStatus('loading');
    try {
      const { data, error } = await supabase.from('business_settings').select('*').order('created_at', { ascending: false });
      if (!error && Array.isArray(data)) {
        setAllAccounts(data);
        setAdminAccountsStatus('ready');
      } else {
        setAdminAccountsStatus('unavailable');
      }
    } catch {
      setAdminAccountsStatus('unavailable');
    }
  }

  // חוק ברזל (Explicit Lifetime Entitlement Model, 2026-09-08): הפונקציה
  // handleToggleLifetime הישנה שהייתה כאן הוסרה - היא כתבה רק trial_ends_at
  // לפי ניחוש-ternary, אף פעם לא plan, מה שהיה השורש המוכח של הבאג "Lifetime
  // גרגה מוענק בפועל אך מוצג כ-FREE" (ר' PROFLOW_PROJECT_CONTEXT.md §204).
  // הענקה/ביטול Lifetime עכשיו פעולה מוגנת עצמאית בתוך AdminUsersTab.jsx
  // עצמו (אישור-סיסמה + כתיבת is_lifetime מפורש בלבד + קריאה-חוזרת לאימות),
  // לא עוד callback דרך Dashboard.jsx.

  // TEKANGO Admin V1 (Task 3.4): this direct, un-authenticated
  // business_settings.trial_ends_at write is removed - it had no re-auth
  // at all (a real gap versus Reset/Delete/Lifetime, which already required
  // a password). Trial extension now goes through AdminUsersTab's own
  // handleExecuteTrialExtension, which calls the admin-reauth-verify +
  // admin-extend-trial Edge Functions (server-side password check, proof
  // binding, server-enforced 14-day/expired-only policy, authoritative
  // read-back, audit log) - see AdminUsersTab.jsx.

  // Owner 2026-10-25 (typed L-12): the ONE permissive check (utils/emailAddress.js) - every real ending (.net.il, .ac.il, .co.uk, .de ...)
  function emailEmailValidation(email) {
    return isValidEmailAddress(email);
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    if (!session?.user?.id) return;

    const enforcedCurrency = isLocalIsraeliBusiness ? 'ILS' : settingsCurrency;

    const payload = {
      business_name: bizName,
      tax_id: bizTaxId,
      email: bizEmail,
      phone: bizPhone,
      address: bizAddress,
      logo_url: bizLogoUrl,
      default_terms: defaultTerms,
      default_warranty: defaultWarranty,
      // the market rule reads a stored country; a save never rewrites it (a stored 'Germany' stays 'Germany' while the market is unchanged)
      // Owner 2026-11-11 (IRON-DATE-001 as amended): a business abroad that chose its country stores that country's code (never Israel)
      country: !isLocalIsraeliBusiness && bizCountryCode ? bizCountryCode
        : (storedCountryRef.current && (canonicalMarket(storedCountryRef.current) || 'International') === bizCountry ? storedCountryRef.current : bizCountry),
      currency: enforcedCurrency,
      user_id: session.user.id
    };

    if (settingId) {
      // חוק ברזל (Smart Quote Final UX Simplification task, Part B):
      // professional_domain נכתב כעת בפועל (לא רק נקרא ל-state מקומי) -
      // אותו עיקרון-fallback-מדויק בדיוק כמו isMissingAttnColumnError
      // (Dashboard.jsx, handleSaveQuote) - עמודה שעדיין לא קיימת בסביבה
      // מסוימת (למשל Production) לא תפיל את כל שמירת ההגדרות, רק תיפול
      // חזרה לניסיון-בלי-השדה הזה.
      let { error } = await supabase.from('business_settings').update({ ...payload, professional_domain: professionalDomain || null }).eq('id', settingId);
      if (error && String(error.message || '').includes('professional_domain')) {
        ({ error } = await supabase.from('business_settings').update(payload).eq('id', settingId));
      }
      if (error) {
        console.error('Error updating settings:', error);
        alertWithBlocker(blockerCodeForActionError('update_settings', error.message), { scope: 'surface', surface: 'settings' }, classifyDashboardActionError(error.message, isHebrew, 'update_settings'));
      }
      else {
        localStorage.setItem('proflow_cached_country', bizCountry);
        storedCountryRef.current = payload.country;
        setInternationalDateOrder(!isLocalIsraeliBusiness && isUsCountry(payload.country) ? 'MDY' : 'DMY');
        rememberSavedSettings(payload);
        savedSettingsRef.current.domain = professionalDomain || '';
        setBusinessCurrency(enforcedCurrency); // Codex F18: the plans window and new quotes use the saved currency at once
        setStatusMsg({ text: isHebrew ? 'הגדרות העסק עודכנו בהצלחה!' : 'Business settings updated successfully!', type: 'success' });
        resolveBlockers(['SETTINGS_SAVE_FAILED']);
        // Owner 2026-10-24 (typed L-15): the details a quote was waiting for are complete -> back to where the user was
        const resume = profileResumeRef.current;
        const stillMissing = getBusinessProfileGateMessage({ ...savedProfile(), isLocalIsraeliBusiness, isHebrew });
        // Owner 2026-10-25 (typed L-15): a save that still leaves a required detail empty says which one
        if (resume && stillMissing) setAlertModalMsg(stillMissing);
        if (resume && !stillMissing) {
          profileResumeRef.current = null;
          if (resume.kind === 'resume_save' && showQuoteForm) {
            setActiveTab('main');
            setStatusMsg({ text: isHebrew ? 'פרטי העסק נשמרו. חזרתם להצעה - אפשר לשמור אותה עכשיו.' : 'Business details saved. You are back in your quote - you can save it now.', type: 'success' });
          } else if (resume.kind === 'new_quote') {
            const open = resume.variant === 'ai' ? handleCreateAiQuoteClick : resume.variant === 'file' ? handleCreateFileQuoteClick : resume.variant === 'structured' ? handleCreateStructuredQuoteClick : resume.variant === 'template' ? handleCreateTemplateQuoteClick : handleCreateNewQuoteClick;
            open();
            setStatusMsg({ text: isHebrew ? 'פרטי העסק נשמרו. אפשר להתחיל בהצעה החדשה.' : 'Business details saved. You can start your new quote.', type: 'success' });
          }
        }
      }
    } else {
      // חוק ברזל: createNewBusinessSettings() היא הנקודה היחידה בקובץ הזה
      // שמורשית ליצור שורת business_settings חדשה - עם אזור שכבר אומת
      // (geo טרי או בחירה מפורשת של המשתמש). לא יוצרים כאן שורה חדשה
      // בעצמנו בשום מקרה - זה היה עוקף את חוזה האזור המאומת ומאפשר יצירת
      // חשבון עם אזור מנוחש. אם settingId חסר בזמן שמירת הגדרות, זהו מצב
      // לא-תקין (הוא אמור כבר להיות מוגדר ע"י fetchSettings/
      // createNewBusinessSettings לפני שהדשבורד בכלל נגיש) - נכשלים
      // בבטחה במקום לנחש/ליצור.
      console.error('handleSaveSettings: missing settingId - refusing to insert a new business_settings row (see createNewBusinessSettings).');
      alertWithBlocker('SETTINGS_SAVE_FAILED', { surface: 'settings' }, isHebrew ? 'לא ניתן לשמור את ההגדרות כרגע. טענו מחדש את העמוד ונסו שוב.' : 'Settings cannot be saved right now. Please reload the page and try again.');
    }
  }

  // QA 2026-10-25 (C1): returns whether it was saved - the client window closes only on true
  async function handleSaveUpdatedClient(updatedClient) {
    if (updatedClient.email && updatedClient.email.trim() !== '' && !emailEmailValidation(updatedClient.email)) {
      setAlertModalMsg(isHebrew ? 'כתובת המייל אינה תקינה.' : 'The email address is invalid.');
      return false;
    }

    const { error } = await supabase
      .from('clients')
      .update({
        company_name: updatedClient.company_name,
        email: updatedClient.email ? updatedClient.email.trim() : '',
        phone: updatedClient.phone,
        client_type: updatedClient.client_type,
        tax_id: updatedClient.tax_id,
        address: updatedClient.address,
        notes: updatedClient.notes
      })
      .eq('id', updatedClient.id);

    if (error) {
      alertWithBlocker(blockerCodeForActionError('update_client', error.message), { surface: 'clients' }, isHebrew ? 'שגיאה בעדכון הלקוח: ' + error.message : 'Error updating client: ' + error.message);
      return false;
    }
    setStatusMsg({ text: isHebrew ? 'הלקוח עודכן בהצלחה!' : 'Client updated successfully!', type: 'success' });
    if (session?.user?.id) fetchClients(session.user.id);
    return true;
  }

  // חוק ברזל (Consolidated Open UI Corrections task, §G1): "New Client"
  // הוא יכולת אמיתית שלא הייתה קיימת קודם באפליקציה כפעולה עצמאית - לקוחות
  // עד כה נוצרו רק באופן עקיף דרך יצירת הצעת-מחיר חדשה (ר' handleSaveQuote,
  // supabase.from('clients').insert(...) שם). זו לא "המצאת סמנטיקה עסקית
  // חדשה" - רק השלמת CRUD קיים-בחלקו (Read/Update/Delete כבר קיימים,
  // Create חסר) תוך שימוש באותם שדות/ולידציה/טבלה בדיוק שכבר קיימים,
  // באותו payload שכבר מוכר משני מקומות אחרים בקובץ הזה (fetchClients
  // מרעננת את הרשימה בסוף, זהה לחלוטין ל-handleSaveUpdatedClient). מודל-
  // ה-EditClientModal הקיים משמש מחדש (לא רכיב-מודל שני מקביל) - ר' ה-prop
  // isNew החדש שלו.
  async function handleCreateClient(newClient) {
    if (newClient.email && newClient.email.trim() !== '' && !emailEmailValidation(newClient.email)) {
      setAlertModalMsg(isHebrew ? 'כתובת המייל אינה תקינה.' : 'The email address is invalid.');
      return false;
    }
    if (!session?.user?.id) return false;

    const { error } = await supabase.from('clients').insert([{
      company_name: newClient.company_name,
      email: newClient.email ? newClient.email.trim() : '',
      phone: newClient.phone,
      client_type: newClient.client_type,
      tax_id: newClient.tax_id,
      address: newClient.address,
      notes: newClient.notes,
      user_id: session.user.id
    }]);

    if (error) {
      alertWithBlocker(blockerCodeForActionError('create_client', error.message), { surface: 'clients' }, isHebrew ? 'שגיאה ביצירת הלקוח: ' + error.message : 'Error creating client: ' + error.message);
      return false;
    }
    setStatusMsg({ text: isHebrew ? 'הלקוח נוצר בהצלחה!' : 'Client created successfully!', type: 'success' });
    fetchClients(session.user.id);
    return true;
  }

  // Owner 2026-11-13 (answer 3 "א", the demo's "שמירת הלקוח והמשך"): a NEW client of the client step is saved to the client list at once.
  // The same table and fields as handleCreateClient; a client already in the list (same name) is never added twice.
  async function handleSaveClientFromQuote(newClient) {
    if (!session?.user?.id) return false;
    const name = String(newClient?.company_name || '').trim();
    if (!name) return false;
    if (clients.some((c) => String(c.company_name || '').trim().toLowerCase() === name.toLowerCase() && c.user_id === session.user.id)) return true;
    const email = String(newClient.email || '').trim();
    const { error } = await supabase.from('clients').insert([{
      company_name: name,
      email: email && emailEmailValidation(email) ? email : '',
      phone: newClient.phone || '',
      client_type: newClient.client_type || null,
      tax_id: newClient.tax_id || '',
      address: newClient.address || '',
      user_id: session.user.id,
    }]);
    if (error) {
      alertWithBlocker(blockerCodeForActionError('create_client', error.message), { surface: 'clients' }, isHebrew ? 'שגיאה ביצירת הלקוח: ' + error.message : 'Error creating client: ' + error.message);
      return false;
    }
    // the simplify sketch (Owner 22/11, item 6): no message after adding - the client is saved quietly and the editor opens
    await fetchClients(session.user.id);
    return true;
  }

  async function handleSaveUpdatedExpense(updatedExpense) {
    const { error } = await supabase
      .from('expenses')
      .update({
        description: updatedExpense.description,
        amount: updatedExpense.amount,
        category: updatedExpense.category,
        is_recurring: updatedExpense.is_recurring
      })
      .eq('id', updatedExpense.id);

    if (error) {
      alertWithBlocker(blockerCodeForActionError('update_expense', error.message), { surface: 'finances' }, isHebrew ? 'שגיאה בעדכון ההוצאה: ' + error.message : 'Error updating expense: ' + error.message);
      return false;
    }
    setStatusMsg({ text: isHebrew ? 'ההוצאה עודכנה בהצלחה!' : 'Expense updated successfully!', type: 'success' });
    if (session?.user?.id) fetchExpenses(session.user.id);
    return true;
  }

  async function handleAddExpense(e) {
    e.preventDefault();
    if (!session?.user?.id) return false;

    const { error } = await supabase.from('expenses').insert([{
      user_id: session.user.id,
      description: expenseDesc,
      amount: Number(expenseAmount),
      category: expenseCategory,
      is_recurring: isRecurring,
      // Codex N15 (IRON-DATE-001): today on the account market's calendar (Local: Jerusalem, International: UTC), never the device's
      expense_date: marketCalendarDate(new Date(), isLocalIsraeliBusiness ? 'Local' : 'International')
    }]);

    if (error) {
      alertWithBlocker(blockerCodeForActionError('add_expense', error.message), { surface: 'finances' }, isHebrew ? 'שגיאה בהוספת ההוצאה: ' + error.message : 'Error adding expense: ' + error.message);
      return false;
    }
    setExpenseDesc('');
    setExpenseAmount('');
    setIsRecurring(false);
    fetchExpenses(session.user.id);
    setStatusMsg({ text: isHebrew ? 'ההוצאה נוספה בהצלחה!' : 'Expense added successfully!', type: 'success' });
    return true;
  }

  // חוק ברזל: כל ארבע זרימות המחיקה (הוצאה/הצעה/לקוח/שירות) פוצלו לזוג
  // פונקציות - request* (בונה טקסט דינמי ופותח את DeleteConfirmModal, לא
  // נוגע במסד הנתונים) ו-execute* (לוגיקת המחיקה המקורית, ללא שום שינוי,
  // שרצה אך ורק מתוך handleConfirmDelete בלחיצה על אישור). window.confirm()
  // הוא סינכרוני; מודאל הוא א-סינכרוני מטבעו, ולכן לא ניתן להחליף inline -
  // סדר הקריאות/השאילתות/הבדיקות המקוריות בכל execute* נשאר זהה לחלוטין.
  async function executeDeleteExpense(expenseId) {
    const { error } = await supabase.from('expenses').delete().eq('id', expenseId);
    if (error) alertWithBlocker(blockerCodeForActionError('delete_expense', error.message), { surface: 'finances' }, isHebrew ? 'שגיאה במחיקת ההוצאה: ' + error.message : 'Error deleting expense: ' + error.message);
    else fetchExpenses(session.user.id);
  }

  function requestDeleteExpense(expenseId, description) {
    const trimmed = (description || '').trim();
    setPendingDelete({
      type: 'expense',
      id: expenseId,
      title: isHebrew ? 'למחוק את ההוצאה?' : 'Delete this expense?',
      message: trimmed
        ? (isHebrew ? `"${trimmed}" תימחק מרשימת ההוצאות.` : `"${trimmed}" will be removed from your expenses.`)
        : (isHebrew ? 'ההוצאה תימחק מרשימת ההוצאות.' : 'This expense will be removed from your expenses.'),
      confirmLabel: isHebrew ? 'מחיקה' : 'Delete',
    });
  }

  // OD-2: open a persisted attachment through an authorized, 60-second signed URL - FAIL CLOSED (2026-09-25, same code as the rollback
  // artifact 8a13066): only this project's signed URL of a proven owner storage path is ever opened (resolveEditorAttachmentOpen); a row with a
  // missing / malformed / foreign storage_path is refused and its stored file_url is never navigated to.
  // The tab is opened synchronously (popup blockers allow it inside the click) and pointed at the URL once it has been minted.
  async function openQuoteAttachment(file) {
    const win = window.open('about:blank', '_blank');
    if (win) win.opener = null;
    const r = await resolveEditorAttachmentOpen({ client: supabase, attachment: file, supabaseUrl: import.meta.env.VITE_SUPABASE_URL });
    if (r.state !== 'redirect') {
      if (win) win.close();
      setAlertModalMsg(r.state === 'unavailable'
        ? (isHebrew ? 'הקובץ אינו זמין לפתיחה. רעננו את הדף ונסו שוב.' : 'This file is not available. Reload the page and try again.')
        : (isHebrew ? 'לא ניתן לפתוח את הקובץ כרגע. נסו שוב.' : 'The file cannot be opened right now. Please try again.'));
      return;
    }
    if (win) win.location.href = r.url; else window.location.assign(r.url);
  }

  async function executeDeleteQuote(quoteId) {
    const targetQuote = quotes.find(q => q.id === quoteId);
    if (isQuoteImmutable(targetQuote)) {
      alertWithBlocker('QUOTE_IMMUTABLE_SIGNED', { surface: 'main' }, 
        isHebrew
          ? 'לא ניתן למחוק הצעה חתומה.'
          : 'Cannot delete a signed quote.'
      );
      return;
    }
    // IRON-QUOTE-005: the quote row goes first (items/sections/measurements/attachment rows cascade); storage objects are removed
    // only after that authoritative delete succeeded (deleteQuoteWithAttachments). A failed delete never touches storage.
    const delResult = await deleteQuoteWithAttachments(supabase, quoteId);
    const error = delResult.ok ? null : delResult.error;
    if (delResult.cleanupPending?.length) console.warn('[IRON-QUOTE-005] storage cleanup pending after quote delete', delResult.cleanupPending);
    if (error) {
      alertWithBlocker(blockerCodeForActionError('delete_quote', error.message), { surface: 'main' }, isHebrew ? 'שגיאה במחיקת ההצעה: ' + error.message : 'Error deleting quote: ' + error.message);
    } else {
      setStatusMsg({ text: isHebrew ? 'הצעת המחיר נמחקה בהצלחה!' : 'Quote deleted successfully!', type: 'success' });
      if (session?.user?.id) {
        fetchQuotes(session.user.id);
        fetchAllUserAttachments(session.user.id);
      }
    }
  }

  function requestDeleteQuote(quoteId, { number, clientName } = {}) {
    const targetQuote = quotes.find(q => q.id === quoteId);
    if (isQuoteImmutable(targetQuote)) {
      alertWithBlocker('QUOTE_IMMUTABLE_SIGNED', { surface: 'main' }, 
        isHebrew
          ? 'לא ניתן למחוק הצעה חתומה.'
          : 'Cannot delete a signed quote.'
      );
      return;
    }
    // חוק ברזל (Quote Number Mobile/Surface Consistency, סבב זה): ה-fallback
    // הפנימי כאן היה slice(0,6) גולמי - פורמט שונה מ-formatQuoteFallback
    // הקנוני (8 תווים) שכל שאר האפליקציה כבר מאוחדת עליו. בפועל הקורא
    // היחיד הקיים (QuotesTab.jsx) כבר מעביר number=formatQuoteFallback(quote)
    // תמיד-אמיתי, כך שה-fallback הזה כבר לא הופעל בפועל - אבל תוקן בכל
    // זאת להיות עקבי (משתמש ב-targetQuote שכבר נשלף למעלה) כדי שקורא
    // עתידי כלשהו לא ייצור בטעות פורמט שלישי שונה.
    //
    // עדכון 2026-08-28 (Pre-Commit Release-Candidate Audit, HIGH-1 fix):
    // idLabel כבר תמיד מגיע מפורמט מלא של formatQuoteFallback (או ישירות
    // מ-number שכבר עבר דרכה ב-QuotesTab.jsx) - "A123" (מספר אמיתי) או
    // "#abcd1234" (fallback) - שני המקרים כבר כוללים את התו הפותח שלהם.
    // ה-"#" הקבוע שהיה כאן בתבנית ההודעה הוסיף תו כפול: "#A123" (שגוי) או
    // "##abcd1234" (האש כפול) - בכל מחיקת הצעה, בשתי השפות. הוסר; ה-
    // הודעה צורכת את idLabel בדיוק כפי שכבר מפורמט, בלי תו קידומת נוסף.
    const idLabel = number || formatQuoteFallback(targetQuote || { id: quoteId });
    const message = isHebrew
      ? (clientName ? `${idLabel} · ${clientName} — ההצעה תימחק לצמיתות.` : `${idLabel} — ההצעה תימחק לצמיתות.`)
      : (clientName ? `${idLabel} · ${clientName} — this quote will be permanently deleted.` : `${idLabel} — this quote will be permanently deleted.`);
    setPendingDelete({
      type: 'quote',
      id: quoteId,
      title: isHebrew ? 'למחוק את ההצעה?' : 'Delete this quote?',
      message,
      confirmLabel: isHebrew ? 'מחיקה' : 'Delete',
    });
  }

  // Owner 2026-10-25 ("הצעה שאושרה או נחתמה אפשר לסמן כשולמה (רק המצב)"): the status only, asked first (no way back to approved);
  // the database allows exactly approved -> paid on a locked quote (guard_quote_immutability, 20261025100000).
  function requestMarkQuotePaid(quote, { number, clientName } = {}) {
    if (!canMarkQuotePaid(quote)) return;
    const idLabel = number || formatQuoteFallback(quote);
    const lead = clientName ? `${idLabel} · ${clientName}` : idLabel;
    setPendingDelete({
      type: 'mark_paid',
      tone: 'paid',
      id: quote.id,
      title: isHebrew ? 'לסמן את ההצעה כשולמה?' : 'Mark this quote as paid?',
      message: isHebrew
        ? `${lead} — אחרי הסימון אי אפשר לחזור למצב "אושרה". הסימון לא גובה תשלום.`
        : `${lead} — after marking it you cannot go back to "Approved". Marking does not collect a payment.`,
      confirmLabel: isHebrew ? 'סימון כשולמה' : 'Mark as paid',
    });
  }

  async function executeMarkQuotePaid(quoteId) {
    const { data, error } = await supabase.from('quotes').update({ status: 'paid' }).eq('id', quoteId).select('id');
    if (error || !data?.length) {
      alertWithBlocker(error ? blockerCodeForActionError('mark_quote_paid', error.message) : 'QUOTE_IMMUTABLE_SIGNED', { surface: 'main' }, isHebrew
        ? 'לא ניתן היה לסמן את ההצעה כשולמה. רעננו את הדף ונסו שוב.'
        : 'The quote could not be marked as paid. Reload the page and try again.');
    } else {
      setStatusMsg({ text: isHebrew ? 'ההצעה סומנה כשולמה.' : 'The quote was marked as paid.', type: 'success' });
    }
    if (session?.user?.id) fetchQuotes(session.user.id);
  }

  async function executeDeleteClient(clientId) {
    const { data: clientQuotes, error: fetchErr } = await supabase
      .from('quotes')
      .select('status, signature')
      .eq('client_id', clientId);

    if (fetchErr) {
      alertWithBlocker('DATA_LOAD_FAILED', { surface: 'clients' }, isHebrew ? 'שגיאה בבדיקת הצעות הלקוח: ' + fetchErr.message : 'Error checking client quotes: ' + fetchErr.message);
      return;
    }

    const hasSignedOrApproved = clientQuotes && clientQuotes.some(q =>
      (q.status && (q.status.toLowerCase() === 'approved' || q.status.toLowerCase() === 'paid' || q.status.toLowerCase() === 'signed')) ||
      (q.signature && q.signature.trim() !== '')
    );

    if (hasSignedOrApproved) {
      alertWithBlocker('CLIENT_DELETE_HAS_QUOTES', { surface: 'clients' }, isHebrew ? 'לא ניתן למחוק לקוח שיש לו הצעה חתומה או מאושרת במערכת.' : 'A client who has a signed or approved quote cannot be deleted.');
      return;
    }

    if (clientQuotes && clientQuotes.length > 0) {
      alertWithBlocker('CLIENT_DELETE_HAS_QUOTES', { surface: 'clients' }, isHebrew ? 'לא ניתן למחוק לקוח שיש לו הצעות מחיר במערכת.' : 'A client who has quotes in the system cannot be deleted.');
      return;
    }

    const { error } = await supabase.from('clients').delete().eq('id', clientId);
    if (error) {
      alertWithBlocker(blockerCodeForActionError('delete_client', error.message), { surface: 'clients' }, isHebrew ? 'שגיאה במחיקת הלקוח: ' + error.message : 'Error deleting client: ' + error.message);
    } else {
      setStatusMsg({ text: isHebrew ? 'הלקוח נמחק בהצלחה!' : 'Client deleted successfully!', type: 'success' });
      if (session?.user?.id) fetchClients(session.user.id);
    }
  }

  function requestDeleteClient(clientId, clientName) {
    const trimmed = (clientName || '').trim();
    setPendingDelete({
      type: 'client',
      id: clientId,
      title: isHebrew ? 'למחוק את הלקוח?' : 'Delete this client?',
      message: trimmed
        ? (isHebrew ? `"${trimmed}" יימחק מהמערכת.` : `"${trimmed}" will be removed from your system.`)
        : (isHebrew ? 'הלקוח יימחק מהמערכת.' : 'This client will be removed from your system.'),
      confirmLabel: isHebrew ? 'מחיקה' : 'Delete',
    });
  }

  async function handleConfirmDelete() {
    if (!pendingDelete || isDeleting) return;
    setIsDeleting(true);
    try {
      if (pendingDelete.type === 'quote') await executeDeleteQuote(pendingDelete.id);
      else if (pendingDelete.type === 'mark_paid') await executeMarkQuotePaid(pendingDelete.id);
      else if (pendingDelete.type === 'client') await executeDeleteClient(pendingDelete.id);
      else if (pendingDelete.type === 'expense') await executeDeleteExpense(pendingDelete.id);
      else if (pendingDelete.type === 'service') await executeDeleteService(pendingDelete.id);
    } finally {
      setIsDeleting(false);
      setPendingDelete(null);
    }
  }

  // Owner console 2026-12-06 (typed: "מאשר שחרור ממצא 4 ... כולל שינוי ב-L-23 ו-L-26 ..."): the CSV export (exportToCSV) is gone - the
  // expenses, the last list it served, go to Excel (handleExportExpenses). Its SEC-FE-04 guard now checks the Excel path (src/utils/csvCell.test.js).

  const handleExportQuotes = async () => {
    if (!filteredQuotes || filteredQuotes.length === 0) {
      setAlertModalMsg(isHebrew ? 'אין נתונים לייצוא.' : 'No data to export.');
      return;
    }

    const INTL_CURRENCY_SYMBOLS = { USD: '$', EUR: '€', GBP: '£' };
    const localStatusLabels = { draft: 'טיוטה', sent: 'נשלחה', approved: 'אושרה', paid: 'שולמה' };
    const intlStatusLabels = { draft: 'Draft', sent: 'Sent', approved: 'Approved', paid: 'Paid' };

    const reportBizName = bizName || 'TEKANGO';
    const align = isLocalIsraeliBusiness ? 'right' : 'left';

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet(isLocalIsraeliBusiness ? 'הצעות מחיר' : 'Quotes', {
      views: [{ rightToLeft: isLocalIsraeliBusiness }]
    });

    const headers = isLocalIsraeliBusiness
      ? ['מספר הצעה', 'שם לקוח', 'כתובת מייל', 'מצב', 'סכום', 'בתוקף עד', 'תאריך יצירה']
      : ['Quote Number', 'Client', 'Email', 'Status', 'Amount', 'Valid Until', 'Created At'];

    sheet.columns = [16, 26, 28, 14, 16, 16, 16].map(width => ({ width }));

    sheet.mergeCells(1, 1, 1, headers.length);
    const titleCell = sheet.getCell(1, 1);
    titleCell.value = isLocalIsraeliBusiness
      ? `${reportBizName} – דוח הצעות מחיר`
      : `${reportBizName} – Quotes Report`;
    titleCell.font = { bold: true, size: 14, color: { argb: 'FF000000' } };
    titleCell.alignment = { horizontal: align, vertical: 'middle' };

    sheet.mergeCells(2, 1, 2, headers.length);
    const dateCell = sheet.getCell(2, 1);
    dateCell.value = isLocalIsraeliBusiness
      ? `תאריך הפקה: ${formatShortDate(deviceCalendarDate(), 'Local')}`
      : `Export Date: ${formatShortDate(deviceCalendarDate(), 'International')}`;
    dateCell.font = { size: 10, color: { argb: 'FF000000' } };
    dateCell.alignment = { horizontal: align, vertical: 'middle' };

    const headerRow = sheet.getRow(4);
    headers.forEach((h, idx) => {
      const cell = headerRow.getCell(idx + 1);
      cell.value = h;
      cell.font = { bold: true, color: { argb: 'FF000000' } };
      cell.alignment = { horizontal: align, vertical: 'middle' };
    });

    filteredQuotes.forEach((quote, i) => {
      const row = sheet.getRow(5 + i);
      const statusKey = quote.status ? quote.status.toLowerCase() : 'draft';
      const quoteNumber = formatQuoteFallback(quote);
      const clientName = quote.clients?.company_name || '';
      const clientEmail = quote.clients?.email || '';

      let statusLabel, amountText, validUntilText, createdAtText;

      if (isLocalIsraeliBusiness) {
        statusLabel = localStatusLabels[statusKey] || statusKey;
        amountText = `₪${formatMoneyForCurrency(quote.total, 'ILS')}`;
        validUntilText = quote.valid_until ? formatShortDate(quote.valid_until, 'Local') : '';
        createdAtText = quote.created_at ? formatShortDate(quote.created_at, 'Local') : '';
      } else {
        statusLabel = intlStatusLabels[statusKey] || statusKey;
        const quoteCurrency = (quote.currency || '').toUpperCase();
        const accountCurrency = (currency || '').toUpperCase();
        const safeCurrency = INTL_CURRENCY_SYMBOLS[quoteCurrency]
          ? quoteCurrency
          : (INTL_CURRENCY_SYMBOLS[accountCurrency] ? accountCurrency : 'USD');
        amountText = `${INTL_CURRENCY_SYMBOLS[safeCurrency]}${formatMoneyForCurrency(quote.total, safeCurrency)}`;
        validUntilText = quote.valid_until ? formatShortDate(quote.valid_until, 'International') : '';
        createdAtText = quote.created_at ? formatShortDate(quote.created_at, 'International') : '';
      }

      [quoteNumber, clientName, clientEmail, statusLabel, amountText, validUntilText, createdAtText].forEach((v, idx) => {
        const cell = row.getCell(idx + 1);
        cell.value = v;
        cell.font = { color: { argb: 'FF000000' } };
        cell.alignment = { horizontal: align, vertical: 'middle' };
      });
    });

    const bufferData = await workbook.xlsx.writeBuffer();
    const blob = new Blob([bufferData], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'quotes_report.xlsx');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // 2026-11-13 (Owner console, typed: "כן מאשר את שלושת החלקים"): the clients and the catalog to Excel - the same sheet as the quotes
  // export (business name, export date, headers); the market decides the language and the date order, as in the quotes export
  const exportHeader = (titleHe, titleEn) => ({
    rtl: Boolean(isLocalIsraeliBusiness),
    title: isLocalIsraeliBusiness ? `${bizName || 'TEKANGO'} – ${titleHe}` : `${bizName || 'TEKANGO'} – ${titleEn}`,
    dateLine: isLocalIsraeliBusiness ? `תאריך הפקה: ${formatShortDate(deviceCalendarDate(), 'Local')}` : `Export Date: ${formatShortDate(deviceCalendarDate(), 'International')}`,
  });
  const handleExportClients = async (list) => {
    const rows = Array.isArray(list) ? list : [];
    if (!rows.length) { setAlertModalMsg(isHebrew ? 'אין נתונים לייצוא.' : 'No data to export.'); return; }
    const local = Boolean(isLocalIsraeliBusiness);
    const type = (c) => (c.client_type === 'business' ? (local ? 'לקוח עסקי' : 'Business client') : c.client_type === 'private' ? (local ? 'לקוח פרטי' : 'Private client') : '');
    await downloadListXlsx({
      ...exportHeader('רשימת לקוחות', 'Clients'),
      fileName: 'clients_report.xlsx', sheetName: local ? 'לקוחות' : 'Clients',
      headers: local ? ['שם הלקוח', 'סוג הלקוח', 'כתובת מייל', 'טלפון', 'ח״פ / ת״ז', 'כתובת', 'הערות', 'תאריך יצירה'] : ['Client', 'Client type', 'Email', 'Phone', 'Tax ID', 'Address', 'Notes', 'Created At'],
      widths: [26, 14, 28, 16, 16, 30, 30, 16],
      rows: rows.map((c) => [c.company_name || '', type(c), c.email || '', c.phone || '', c.tax_id || '', c.address ? formatClientAddress(c.address, local) : '', c.notes || '',
        c.created_at ? formatShortDate(c.created_at, local ? 'Local' : 'International') : '']),
    });
  };
  const handleExportCatalog = async (list) => {
    const rows = Array.isArray(list) ? list : [];
    if (!rows.length) { setAlertModalMsg(isHebrew ? 'אין נתונים לייצוא.' : 'No data to export.'); return; }
    const local = Boolean(isLocalIsraeliBusiness);
    await downloadListXlsx({
      ...exportHeader('קטלוג שירותים ומוצרים', 'Services & Products Catalog'),
      fileName: 'catalog_report.xlsx', sheetName: local ? 'קטלוג' : 'Catalog',
      headers: local ? ['שם הפריט', 'מחיר', 'איך מחשבים', 'תיאור'] : ['Item', 'Price', 'How it is priced', 'Description'],
      widths: [30, 16, 18, 40],
      rows: rows.map((s) => [s.name || '', s.price == null || s.price === '' ? '' : `${sym}${formatMoneyDisplay(Number(s.price))}`,
        catalogBasisLabel(catalogBasisForSave(s.price_basis) || 'unit', local), typeof s.description === 'string' ? s.description.trim() : '']),
    });
  };

  // Owner console 2026-12-05 (5/12 round finding 4 "א", typed: "... כפתור "ייצוא לאקסל" בהוצאות ..."): the expenses to Excel like the clients
  // and the catalog - the business name, "דוח הוצאות" / "Expenses Report", the export date, the columns in the account's language, the
  // account's date order, amounts with the currency, כן / לא; the technical ID column is gone. The market decides, as in the other exports.
  const handleExportExpenses = async () => {
    const rows = Array.isArray(filteredExpensesForReport) ? filteredExpensesForReport : [];
    if (!rows.length) { setAlertModalMsg(isHebrew ? 'אין נתונים לייצוא.' : 'No data to export.'); return; }
    const local = Boolean(isLocalIsraeliBusiness);
    await downloadListXlsx({
      ...exportHeader('דוח הוצאות', 'Expenses Report'),
      fileName: 'expenses_report.xlsx', sheetName: local ? 'הוצאות' : 'Expenses',
      headers: local ? ['תיאור', 'קטגוריה', 'סכום', 'תאריך', 'חוזרת'] : ['Description', 'Category', 'Amount', 'Date', 'Recurring'],
      widths: [32, 22, 16, 14, 10],
      rows: rows.map((e) => [typeof e.description === 'string' ? e.description : '', expenseCategoryLabel(e.category, local),
        e.amount == null || e.amount === '' ? '' : `${sym}${formatMoneyDisplay(Number(e.amount))}`,
        e.expense_date ? formatShortDate(e.expense_date, local ? 'Local' : 'International') : '', e.is_recurring ? (local ? 'כן' : 'Yes') : (local ? 'לא' : 'No')]),
    });
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    // Rapid double-submit fix (Auth Audit Completion, 2026-09-09): unlike
    // its sibling handlers (handleResetSubmit/handleUpdatePasswordFromRecovery,
    // both already loading-guarded), this handler had no loading flag at
    // all - live-reproduced a real triple-click sending 3 separate
    // /auth/v1/token requests. authLoading also gates re-entrancy here
    // since the function itself is not otherwise reentrancy-safe.
    if (authLoading) return;
    setAuthLoading(true);
    setAuthError('');
    setAuthSuccess('');
    setVerifyResendEmail(null);
    setVerifyResendState('idle');

    // Auth Lifecycle Forensic Audit (2026-09-09): every message in this
    // function now consistently uses `bundleIsHebrew`, not the local
    // `isHebrew` - this function only ever runs pre-authentication or
    // during the sign-up/sign-in transition itself, when `isHebrew`
    // (derived from bizCountry/session, see its own definition above) is
    // meaningless: bizCountry is still its unauthenticated default and
    // session is null. This exact split already existed correctly in one
    // place below (the pre-existing "typeof bundleIsHebrew !== 'boolean'"
    // comment explains why) but was never applied to the sibling branches
    // in this same function - found via a real reproduced defect this
    // task: requesting a password reset on the real `/dashboard?lang=he`
    // route rendered the English success text, not Hebrew.
    if (!emailEmailValidation(emailInput)) {
      setAuthError(bundleIsHebrew ? 'כתובת המייל אינה תקינה או אינה כתובת אמיתית.' : 'Invalid email address.');
      setAuthLoading(false);
      return;
    }

    try {
    if (isSignUp) {
      // Codex SEC-FE-05 (Owner console 2026-10-30, L-12 / L-15): no lookup of who is registered, and the same answer whether the
      // address is new or already has an account (the sign-up form never tells a stranger that an address exists)

      // signup_market נשמר ב-user_metadata ברגע ה-signUp() עצמו - מקור האמת
      // היחיד לאזור המשפטי של החשבון החדש ל-Tier 2 (ר' fetchSettings למעלה),
      // בלתי-תלוי לחלוטין בדפדפן/IP/geo של מי שילחץ בהמשך על קישור האימות
      // במייל. bundleIsHebrew (prop שמגיע מ-AppLocal/AppGlobal, שתי הקריאות
      // החיות היחידות ל-<Dashboard>) הוא המקור היחיד שמותר כאן - fail-closed
      // בכוונה: אם איכשהו לא הגיע כ-boolean אמיתי (למשל קורא עתידי ששכח
      // להעביר אותו), אין שום ניחוש חלופי (לא isHebrew המקומי - שנגזר
      // מ-bizCountry/session ומיועד לתצוגת חשבון *קיים* בלבד, לא localStorage,
      // לא שפת דפדפן, לא geo) - פשוט לא נרשמים, ומוצגת שגיאה כללית. emailRedirectTo
      // מוצמד לדומיין הקנוני המפורש בכוונה (לא window.location.origin), כדי
      // שהאימות תמיד יחזור ל-www.tekango.com גם אם ההרשמה בוצעה
      // דרך quotecode.vercel.app - **בפרודקשן בלבד, ר' isLocalTestMode למטה**.
      if (typeof bundleIsHebrew !== 'boolean') {
        // Genuinely can't know the language here (the one signal this
        // whole function trusts is itself missing) - a hardcoded English
        // fallback is honest about that, not a guess dressed up as
        // `isHebrew`.
        setAuthError('Configuration error: unable to determine account region. Please refresh the page and try again.');
        return;
      }

      // Signup Callback Fix (2026-09-16, TEST-only task): the Production-pinned
      // emailRedirectTo above previously ran unchanged in TEST too, where
      // https://www.tekango.com/dashboard is not on the TEST project's own
      // redirect allow-list - Supabase silently fell back to the TEST
      // site_url's bare root, landing a successfully-confirmed signup on the
      // public marketing page instead of the authenticated app (root cause
      // confirmed via a fresh, read-only `supabase config diff`, see
      // PROFLOW_CODEX_CHECKPOINT.md). isLocalTestMode (src/shared/supabase.js)
      // is the same live/TEST discriminator that module's own fail-closed
      // guard already uses. In TEST this mirrors handleResetSubmit's own
      // dynamic-origin + explicit ?lang= pattern below (same reasoning:
      // preserves market/language across the redirect, not just the origin).
      // Production behavior is completely unchanged.
      // Owner 2026-10-15: no signup without an explicit (never pre-ticked) Terms of Use + Privacy Policy consent
      if (!signupTermsAccepted) {
        setAuthError(bundleIsHebrew ? 'כדי להירשם יש לאשר את תנאי השימוש ואת מדיניות הפרטיות.' : 'To sign up, please accept the Terms of Use and the Privacy Policy.');
        setAuthLoading(false);
        return;
      }
      const emailRedirectTo = isLocalTestMode
        ? window.location.origin + '/dashboard?lang=' + (bundleIsHebrew ? 'he' : 'en')
        : 'https://www.tekango.com/dashboard';

      const { data, error } = await supabase.auth.signUp({
        email: emailInput.trim(), // Owner 2026-10-25 (L-12): never a stray space into Auth
        password: passwordInput,
        options: {
          emailRedirectTo,
          // Owner console 2026-10-20 (L-12): the robot check token (verified by Supabase Auth once captcha is enabled there)
          captchaToken: takeCaptchaToken('auth'),
          data: {
            signup_market: bundleIsHebrew ? 'Local' : 'International',
            // Owner 2026-10-15: optional name fields + the consent record (document versions = their 'last updated' date, and the time)
            ...(cleanSignupText(signupFullName) ? { full_name: cleanSignupText(signupFullName) } : {}),
            ...(cleanSignupText(signupBusinessName) ? { business_name: cleanSignupText(signupBusinessName) } : {}),
            // 2026-10-20: the Terms state the free plan as 10 quotes or 7 days (IRON-LANDING-001 amended)
            // 20261029000000 (Codex F19, L-12): the version of the documents linked at signup (both last updated 25/10/2026); earlier
            // consent records keep their own versions
            terms_version: '2026-11-03', // Owner 2026-11-03 (L-12, L-14): the quote-from-file quota in section 7; Owner 2026-11-01: purchase open abroad (USD); Owner 2026-10-25: payments in Israel (before: 2026-10-24 a quote counts at its first save; 2026-10-23 the Free plan's 7 days)
            // 2026-10-20: the Privacy Policy gained the robot check line (L-12)
            privacy_version: '2026-11-12', // Owner 2026-11-11 (L-12, released 2026-11-12): the measurement question for visitors from Israel too; 2026-11-03 (L-12): reading a quote from a file; 2026-11-01 (L-12): the one sign-up event; 2026-11-02 payments abroad (USD) (before: 2026-10-30 Codex release 9, L-12: optional help emails need separate consent; before: 2026-10-25 the payments section; 2026-10-23 consent by location + the Hebrew opt-out)
            terms_accepted_at: new Date().toISOString(),
          }
        }
      });
      if (error) {
        // Auth Lifecycle Forensic Audit (2026-09-09): this branch previously
        // reported "email already registered" for EVERY signUp() error
        // unconditionally - a weak password, a rate limit, or a genuine
        // server error were all misreported as a duplicate-account
        // problem, sending the user toward the wrong fix. normalizeAuthError
        // classifies the real cause instead (see authErrorClassification.js).
        const signUpError = normalizeAuthError(error, bundleIsHebrew);
        // Codex SEC-FE-05: an existing address looks exactly like a new sign-up (same text, same success styling)
        if (signUpError.category === 'already_registered') setAuthSuccess(signUpError.message);
        else setAuthError(signUpError.message);
      } else {
        // Owner console 2026-11-01 (L-12): one sign_up event for a NEW account only; an address that already has an account comes back with no identities
        if (data?.user && !(data.user.identities && data.user.identities.length === 0)) fetchFreshGeoCountry().then((country) => reportSignup({ isHebrew: bundleIsHebrew, region: inConsentRegion(country) }));
        // Owner P0 (Task 38 finding): when email confirmation is required there is no session yet - say so plainly; an address that
        // already has an account gets the very same answer (Codex SEC-FE-05)
        setAuthSuccess(data?.session && !(data?.user?.identities && data.user.identities.length === 0)
          ? (bundleIsHebrew ? 'ההרשמה הצליחה! מאתחל את החשבון...' : 'Sign up successful! Setting up your account...')
          : (bundleIsHebrew ? 'אם הכתובת עוד לא רשומה, שלחנו אליה מייל לאימות - פתחו את הקישור שבו כדי להפעיל את החשבון. אם כבר יש לכם חשבון, התחברו או אפסו את הסיסמה.' : 'If this address is not registered yet, we sent it a verification email - open the link in it to activate your account. If you already have an account, sign in or reset your password.'));
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email: emailInput.trim(), password: passwordInput, options: { captchaToken: takeCaptchaToken('auth') } });
      if (error && isEmailNotConfirmed(error)) {
        // Owner 2026-10-25 (typed L-12): the account exists but its e-mail was not verified yet - say so, and offer to send it again
        setAuthError(bundleIsHebrew
          ? 'המייל עדיין לא אומת. פתחו את הקישור במייל האימות ששלחנו (כדאי לבדוק גם בתיקיית הספאם), או שלחו אותו שוב.'
          : 'Your email is not verified yet. Open the link in the verification email we sent (check your spam folder too), or send it again.');
        setVerifyResendEmail(emailInput.trim());
      } else if (error) {
        // Owner console 2026-10-20 (L-12): a failed robot check says so, never "check your credentials"
        setAuthError(isCaptchaError(error) ? normalizeAuthError(error, bundleIsHebrew).message : (bundleIsHebrew ? 'לא הצלחנו להתחבר. בדקו את הפרטים או אפסו את הסיסמה.' : 'Login error: check your credentials or reset password.'));
      } else {
        setStatusMsg({ text: bundleIsHebrew ? 'התחברת בהצלחה' : 'Logged in successfully', type: 'success' });
      }
    }
    } catch (thrown) {
      // A genuine network/DNS/CORS failure can make signUp()/signInWithPassword()
      // throw instead of resolving with {error} - without this catch (mirroring
      // the identical fix already applied to handleResetSubmit this same task),
      // the exception propagated uncaught and authLoading was never cleared,
      // leaving the submit button stuck disabled forever with no visible error.
      setAuthError(normalizeAuthError(thrown, bundleIsHebrew).message);
    } finally {
      setAuthLoading(false);
    }
  };

  // Owner 2026-10-25 (typed L-12): sends the sign-up verification e-mail again (Supabase Auth resend; the same return address as sign-up)
  const handleResendVerification = async () => {
    if (!verifyResendEmail || verifyResendState === 'sending') return;
    setVerifyResendState('sending');
    try {
      const emailRedirectTo = isLocalTestMode
        ? window.location.origin + '/dashboard?lang=' + (bundleIsHebrew ? 'he' : 'en')
        : 'https://www.tekango.com/dashboard';
      const { error } = await supabase.auth.resend({ type: 'signup', email: verifyResendEmail, options: { emailRedirectTo, captchaToken: takeCaptchaToken('auth') } });
      if (error) { setVerifyResendState('failed'); setAuthError(normalizeAuthError(error, bundleIsHebrew).message); }
      else setVerifyResendState('sent');
    } catch (thrown) {
      setVerifyResendState('failed');
      setAuthError(normalizeAuthError(thrown, bundleIsHebrew).message);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    setResetLoading(true);
    setResetMsg('');
    setResetMsgIsError(false);
    let error;
    try {
      // חוק ברזל (Password Recovery End-to-End Fix, Wave 1, §227/§228): היה
      // redirectTo: window.location.origin (שורש חשוף, בלי /dashboard ובלי
      // ?lang=) - מפנה את הקישור לדף הנחיתה השיווקי, לא ל-Dashboard.jsx, כי
      // אף אחד מ-AppLocal.jsx/AppGlobal.jsx (הראוטרים החיים בפועל - App.jsx
      // עצמו הוא קוד מת, לא מיובא ע"י main.jsx) אינו מיירט type=recovery
      // בנתיב השורש. לכן אירוע PASSWORD_RECOVERY נורה לריק (לאף מאזין לא היה
      // סיכוי להירשם, כי Dashboard.jsx - המקום היחיד עם isPasswordRecoveryMode
      // - מעולם לא היה מורכב) וההצעה-בפועל להצגת "קבע סיסמה חדשה" מעולם לא
      // הופעלה בזמן. שורש-הבעיה האמיתי: לא חוסר-לוגיקה (isPasswordRecoveryMode
      // קיים ותקין, ר' למטה) אלא ניתוב שגוי של הקישור עצמו. התיקון: להפנות
      // ישירות ל-/dashboard עם ?lang= מפורש (תיקון-שורש כפול - גם מיירט נכון
      // ל-Dashboard.jsx שכבר יודע לזהות type=recovery בעצמו [synchronous hash
      // check + PASSWORD_RECOVERY listener, שניהם קיימים כבר], וגם פותר את
      // ה-SIDE_TASK הנפרד של אובדן שפה/שוק ב-redirectTo - בלי ?lang= מפורש,
      // main.jsx היה בוחר AppLocal/AppGlobal לפי storedLang/geo/browserLang,
      // לא לפי השוק האמיתי של החשבון ששלח את הבקשה).
      ({ error } = await supabase.auth.resetPasswordForEmail(resetEmail, {
        redirectTo: window.location.origin + '/dashboard?lang=' + (bundleIsHebrew ? 'he' : 'en'),
        captchaToken: takeCaptchaToken('reset'),
      }));
    } catch (thrown) {
      // A genuine network/DNS/CORS failure can make this call throw instead
      // of resolving with `{error}` - without this catch, that exception
      // propagated uncaught, resetLoading was never cleared, and the button
      // stayed stuck on "sending" forever with no visible error at all
      // (found this task, not previously handled by any of the 4 duplicate
      // implementations this flow used to have).
      error = thrown;
    }
    setResetLoading(false);
    if (error) {
      // bundleIsHebrew, not the account-derived isHebrew (which is
      // meaningless before login - see handleAuth's own comment above for
      // the full reasoning). This is the exact fix for a live-reproduced
      // defect this task: requesting a reset on the real
      // `/dashboard?lang=he` route rendered the English text.
      const { message } = normalizeAuthError(error, bundleIsHebrew);
      setResetMsg(message);
      setResetMsgIsError(true);
    } else {
      setResetMsg(bundleIsHebrew ? 'קישור לאיפוס סיסמה נשלח בהצלחה לאימייל שלך!' : 'Password recovery link sent successfully to your email!');
      setResetMsgIsError(false);
      setTimeout(() => {
        setForgotOpen(false);
        setResetMsg('');
        setResetEmail('');
      }, 3000);
    }
  };

  const handleUpdatePasswordFromRecovery = async (e) => {
    e.preventDefault();
    setRecoveryUpdateMsg('');
    setRecoveryUpdateMsgIsError(false);

    // Password Recovery End-to-End Fix, Wave 1, §227/§228: client-side
    // non-empty/match validation, checked before ever calling Supabase -
    // matches this task's own explicit required behavior. Minimum password
    // strength itself is intentionally NOT duplicated here as a separate
    // client-side rule - Supabase's own server-side check is already
    // correctly classified into a curated bilingual message by
    // normalizeAuthError()'s existing weak_password branch, so re-declaring
    // a second, possibly-inconsistent client-side rule here would risk the
    // two disagreeing later.
    if (!newPasswordInput || !confirmPasswordInput) {
      setRecoveryUpdateMsg(bundleIsHebrew ? 'יש למלא את שני שדות הסיסמה.' : 'Please fill in both password fields.');
      setRecoveryUpdateMsgIsError(true);
      return;
    }
    if (newPasswordInput !== confirmPasswordInput) {
      setRecoveryUpdateMsg(bundleIsHebrew ? 'הסיסמאות אינן תואמות.' : 'Passwords do not match.');
      setRecoveryUpdateMsgIsError(true);
      return;
    }

    setRecoveryUpdateLoading(true);
    let error;
    try {
      ({ error } = await supabase.auth.updateUser({ password: newPasswordInput }));
    } catch (thrown) {
      error = thrown;
    }
    setRecoveryUpdateLoading(false);
    if (error) {
      // bundleIsHebrew: this handler runs from the recovery-link screen,
      // which (like the rest of AuthScreen) displays in the language the
      // real link/route requested, not the not-yet-fully-loaded account's
      // own business region.
      const { message } = normalizeAuthError(error, bundleIsHebrew);
      setRecoveryUpdateMsg(message);
      setRecoveryUpdateMsgIsError(true);
    } else {
      setRecoveryUpdateMsg(bundleIsHebrew ? 'הסיסמה עודכנה. עוברים למסך ההתחברות…' : 'Password updated successfully! Redirecting you to sign in...');
      setRecoveryUpdateMsgIsError(false);
      // חוק ברזל (Password Recovery End-to-End Fix, Wave 1, §227/§228): לפני
      // התיקון, ההפניה הייתה ל-window.location.origin (שורש חשוף) תוך השארת
      // ה-session-שנוצר-מהשחזור פעיל - כלומר "המשך שקט כמחובר" בלי אימות
      // אמיתי שהסיסמה החדשה בפועל עובדת. זה הפר את הדרישה המפורשת של §227:
      // "new password successfully logs in" חייב להיות שלב נפרד ומוכח, לא
      // תוצאה משתמעת מהמשך session ישן. התיקון: signOut מפורש (מנקה את
      // ה-session-שחזור בבטחה, בלי דו-משמעות אם מותר להתייחס אליו כ-session
      // רגיל) ואז הפניה למסך ההתחברות עם ?lang= הנכון (לא לשורש) - "asked to
      // log in again", האפשרות הבטוחה יותר מבין השתיים שהמשימה עצמה מתירה,
      // ומספקת את ההוכחה הנפרדת שהמשימה דורשת: התחברות מפורשת עם הסיסמה
      // החדשה, לא session שרד מלפני העדכון.
      //
      // Root-cause correction (EN Matrix Closure follow-up task): the ORDER
      // above - setIsPasswordRecoveryMode(false) BEFORE awaiting signOut() -
      // created a genuine race, confirmed by source tracing and a real
      // reproduction, not guessed. The pre-existing, unrelated
      // getMarketRoutingCorrection effect (Item 25, src/utils/regionConfig.js)
      // also depends on isPasswordRecoveryMode and is deliberately designed to
      // stay inert (return null) WHILE it is true - but the instant it flips
      // to false, that effect re-evaluates using the session/account data
      // that has already been loaded in the background throughout the whole
      // recovery flow. Whenever the recovering account's real registered
      // market (business_settings.country, reflected in `isHebrew`) does NOT
      // match the recovery link's own bundle (`bundleIsHebrew` - e.g. a
      // Local-market account completing recovery via an ?lang=en link), that
      // effect fires ITS OWN competing `window.location.href` navigation -
      // which, firing synchronously off a state update, wins the race against
      // the still in-flight `await supabase.auth.signOut()` below and aborts
      // it before the session is actually cleared from storage. This is not
      // an EN-only defect - it is a market-mismatch race, and the single-line
      // fix is ordering: signOut() must fully resolve (clearing storage and
      // dispatching its own SIGNED_OUT event) BEFORE isPasswordRecoveryMode
      // is ever flipped, so the correction effect never finds a mismatched,
      // still-authenticated state to react to. No new mechanism, no broad
      // auth-state change - only the order of two pre-existing steps.
      setTimeout(async () => {
        try {
          await supabase.auth.signOut();
        } catch {
          // best-effort - even if signOut itself throws, the redirect below
          // still takes the user to the login screen, which is the safe
          // outcome either way.
        }
        setIsPasswordRecoveryMode(false);
        // Post-Recovery Login Routing Fix: bundleIsHebrew here only reflects
        // whichever anonymous bundle happened to handle the *original*
        // reset request (itself decided by main.jsx's geo/browser-language
        // fallback for a not-yet-authenticated visitor) - it has no
        // reliable connection to the account's real registered market, and
        // was the actual root cause of recovery landing on the wrong-
        // language login. getPostRecoveryLoginLang applies the same known-
        // market precedence getMarketRoutingCorrection above already uses
        // (isHebrew wins once settingId confirms business_settings loaded;
        // bundleIsHebrew only as a fallback) - never a geo/browser-language
        // guess.
        window.location.href = window.location.origin + '/dashboard?lang=' + getPostRecoveryLoginLang({ settingId, isHebrew, bundleIsHebrew });
      }, 2000);
    }
  };

  const handleSignOut = async () => {
    setInternationalDateOrder('DMY'); // the next account sets its own order
    const uid = session?.user?.id;
    explicitLogoutRef.current = true;
    if (uid) {
      suppressDraftWrites(uid); // the unmounting editor must not re-write what we are about to purge
      const { draftIds } = quoteDraft.store.purgeUser(uid);
      purgePendingPresentations(uid); // Task 16: pending presentation choices never outlive an explicit logout
      await getBlobStore().purgeUser(uid);
      diagLog('draft-purge', { outcome: 'explicit-logout', count: draftIds.length });
    }
    setEditingQuoteId(null);
    setIsCreatingQuote(false);
    resetQuoteFormFields();
    setRecoveredDraftInfo(null);
    setDraftConflict(null);
    setNewDraftUuid(null);
    restoreAttemptedForRef.current = null;
    editorOwnerRef.current = null;
    // Owner 2026-10-15: Sign out ends THIS device's session only (the global default also ended every other device of the user)
    await supabase.auth.signOut({ scope: 'local' });
    explicitLogoutRef.current = false;
  };

  const handleItemChange = (index, field, value) => {
    const newItems = [...items];
    newItems[index][field] = value;
    setItems(newItems);
  };

  const addItem = (sectionKey = null) => setItems([...items, { description: '', quantity: '1', unit_price: '', isFromCatalog: false, section_key: sectionKey }]);

  // חוק ברזל (§168 - Project/Section hierarchy, PROFLOW_TODO.md 30.C):
  // section.key הוא tempKey חדש בלבד (מזהה-לקוח, לעולם לא uuid אמיתי) עד
  // לשמירה - בדיוק כמו שפריט/מדידה חדשים לא נושאים id עד שהשרת מקצה אחד.
  // sort_order נגזר מהמיקום בזמן-שמירה (ר' handleSaveQuote), לא נשמר כאן.
  const addSection = () => {
    const key = `tmp_section_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    setSections(prev => [...prev, { key, name: '', sort_order: prev.length }]);
    return key;
  };

  const renameSection = (key, name) => {
    setSections(prev => prev.map(s => (s.key === key ? { ...s, name } : s)));
  };

  // מסיר section - הפריטים ששייכים אליו לא נמחקים, רק "יוצאים" מהקטגוריה
  // (section_key מתאפס), זהה למשמעות ON DELETE SET NULL בסכימה עצמה.
  const removeSection = (key) => {
    // 2026-11-13 (heading tree): the sub-headings of a removed heading move up to its own parent (never lost, never orphaned)
    setSections(prev => { const gone = prev.find(s => s.key === key); return prev.filter(s => s.key !== key).map(s => (s.parent_key === key ? { ...s, parent_key: gone?.parent_key || null } : s)); });
    setItems(prev => prev.map(it => (it.section_key === key ? { ...it, section_key: null } : it)));
  };

  const handleAddFromCatalog = (e) => {
    const sId = e.target.value;
    if (!sId) return;
    const svc = services.find(s => s.id.toString() === sId);
    if (svc) {
      if (items.length === 1 && items[0].description === '' && items[0].unit_price === '') {
        setItems([{ description: svc.name, quantity: '1', unit_price: svc.price, isFromCatalog: true }]);
      } else {
        setItems([...items, { description: svc.name, quantity: '1', unit_price: svc.price, isFromCatalog: true }]);
      }
    }
    e.target.value = ''; 
  };

  const removeItem = (index) => {
    if (items.length > 1) setItems(items.filter((_, i) => i !== index));
  };

  // חוק ברזל (Professional Quotes Stage F - Advanced Reuse, PROFLOW_PROJECT_CONTEXT.md
  // §155.18 שורה F, §165): "שכפול פריט מקצועי" - מרחיב את דפוס-השכפול הקיים כבר
  // (handleDuplicateQuote, keepId:false) לרמת-פריט-בודד בתוך הטופס הנוכחי, לא
  // הצעה שלמה. מוסיף עותק מיד אחרי הפריט המקורי (לא בסוף הרשימה) - כדי שהעותק
  // יישאר הגיוני-מבחינה-קונטקסטואלית לצד המקור. id מוסר לגמרי (גם ברמת-הפריט
  // וגם בכל measurement) - זו תמיד שורה חדשה שתיווצר מחדש בשמירה הבאה, בדיוק
  // כמו כל שכפול אחר בקוד הזה. entitlement.professionalQuoteReuse (PRO+, לא
  // professionalQuotes/Core) הוא השער - הכפתור עצמו תמיד גלוי לפריט מקצועי
  // (Visible-but-Locked, §155.14) כדי ש-BASIC יידע שהיכולת קיימת.
  const duplicateItem = (index) => {
    setItems(prev => {
      const original = prev[index];
      const copy = { ...original, measurements: (original.measurements || []).map(m => ({ ...m })) };
      delete copy.id;
      delete copy.price_link_id; // stage 3: a manual copy starts with its own price
      copy.measurements.forEach(m => delete m.id);
      const next = [...prev];
      next.splice(index + 1, 0, copy);
      return next;
    });
  };

  // חוק ברזל (Professional Quotes Stage C, §158): התנהגות ברמת-פריט בלבד -
  // אין מצב-הצעה גלובלי (§3/§25/§26 בעלים). בחירת יחידה ריקה חוזרת לפריט
  // Simple רגיל (מוחקת את כל השדות המקצועיים, לא רק pricing_unit). מעבר
  // ל-m² מאתחל שורת-מידה ריקה אחת אם עדיין אין; מעבר ליחידה אחרת לא מוחק
  // מדידות קיימות (רק לא נעשה בהן שימוש) - "לא לאבד נתונים בשקט" (§22).
  const handleProfessionalUnitChange = (index, unitId) => {
    setItems(prev => prev.map((it, i) => {
      if (i !== index) return it;
      if (!unitId) {
        return {
          ...(it.id !== undefined ? { id: it.id } : {}),
          description: it.description,
          quantity: it.quantity,
          unit_price: it.unit_price,
          isFromCatalog: it.isFromCatalog,
          section_key: it.section_key,
        };
      }
      const next = { ...it, pricing_unit: unitId };
      if (unitId !== (it.pricing_unit || null)) delete next.price_link_id; // stage 3: another billing basis leaves the shared-price group
      // חוק ברזל (§168 - real calculation-method framework, 30.B/30.E):
      // isMeasurableUnit/resolveCalculationMethod מחליפים את הבדיקה
      // הבודדת-לקבוע-אחד הקודמת (unitId === MEASURABLE_UNIT_ID) - יחידה
      // עתידית-נמדדת = רשומה חדשה ב-UNIT_CALCULATION_METHOD בלבד.
      if (isMeasurableUnit(unitId)) {
        const method = resolveCalculationMethod(unitId, 'calculated');
        const existingMeasurements = (it.measurements && it.measurements.length > 0)
          ? it.measurements
          : [{ width: '', height: '', unit: 'm', calculated_area: null, label: '', is_pricing_driving: true }];
        next.measurements = existingMeasurements;
        next.quantity_source = 'calculated';
        next.calculation_method = method;
        const sum = sumMeasurementAreas(existingMeasurements, method);
        next.calculated_quantity = sum != null ? sum : '';
      } else {
        next.quantity_source = 'manual';
        next.calculation_method = resolveCalculationMethod(unitId, 'manual');
        if (next.calculated_quantity == null) next.calculated_quantity = '';
      }
      return next;
    }));
  };

  const addMeasurementRow = (itemIndex) => {
    setItems(prev => prev.map((it, i) => i === itemIndex
      ? { ...it, measurements: [...(it.measurements || []), { width: '', height: '', unit: 'm', calculated_area: null, label: '', is_pricing_driving: true }] }
      : it));
  };

  const removeMeasurementRow = (itemIndex, rowIndex) => {
    setItems(prev => prev.map((it, i) => {
      if (i !== itemIndex) return it;
      const rows = (it.measurements || []).filter((_, ri) => ri !== rowIndex);
      const sum = sumMeasurementAreas(rows, it.calculation_method);
      return { ...it, measurements: rows, calculated_quantity: it.quantity_source === 'calculated' ? (sum != null ? sum : '') : it.calculated_quantity };
    }));
  };

  const handleMeasurementChange = (itemIndex, rowIndex, field, value) => {
    setItems(prev => prev.map((it, i) => {
      if (i !== itemIndex) return it;
      const rows = (it.measurements || []).map((m, ri) => {
        if (ri !== rowIndex) return m;
        const updated = { ...m, [field]: value };
        if (field === 'width' || field === 'height') {
          updated.calculated_area = computeMeasurementValue(it.calculation_method, updated.width, updated.height);
        }
        return updated;
      });
      const sum = sumMeasurementAreas(rows, it.calculation_method);
      return { ...it, measurements: rows, calculated_quantity: it.quantity_source === 'calculated' ? (sum != null ? sum : '') : it.calculated_quantity };
    }));
  };

  // חוק ברזל (§168 - specification-vs-pricing-driving, 30.E "Pricing Unit
  // ≠ Specification Data"): הופך שורת-מידה בין "משפיעה על מחיר" (ברירת
  // מחדל) ל"מוצג ללקוח בלבד" - הנתון עצמו (width/height/label) לעולם לא
  // נמחק, רק מוצא/נכנס לסכום calculated_quantity.
  const toggleMeasurementPricingDriving = (itemIndex, rowIndex) => {
    setItems(prev => prev.map((it, i) => {
      if (i !== itemIndex) return it;
      const rows = (it.measurements || []).map((m, ri) => (ri === rowIndex ? { ...m, is_pricing_driving: m.is_pricing_driving === false } : m));
      const sum = sumMeasurementAreas(rows, it.calculation_method);
      return { ...it, measurements: rows, calculated_quantity: it.quantity_source === 'calculated' ? (sum != null ? sum : '') : it.calculated_quantity };
    }));
  };

  // חוק ברזל (§8 בעלים - Manual Override): החזרה ל"כמות מחושבת" משחזרת
  // מהמדידות הקיימות ב-state (לעולם לא נמחקות כשעוברים לידני) - "כשהמשתמש
  // חוזר לכמות מחושבת, חישוב המדידה חייב להישאר זמין".
  const toggleManualQuantityOverride = (itemIndex) => {
    setItems(prev => prev.map((it, i) => {
      if (i !== itemIndex) return it;
      if (it.quantity_source === 'manual') {
        const method = resolveCalculationMethod(it.pricing_unit, 'calculated');
        const sum = sumMeasurementAreas(it.measurements, method);
        return { ...it, quantity_source: 'calculated', calculation_method: method, calculated_quantity: sum != null ? sum : '' };
      }
      return { ...it, quantity_source: 'manual', calculation_method: 'manual' };
    }));
  };

  const handleManualQuantityChange = (itemIndex, value) => {
    setItems(prev => prev.map((it, i) => i === itemIndex ? { ...it, calculated_quantity: value } : it));
  };

  // חוק ברזל (§168 - specification-only data, 30.E "generic JSONB bag"):
  // רשימת {label,value} חופשית-לחלוטין - התוויות עצמן הן נתון-משתמש, לא
  // רשימת-שדות קבועה של האפליקציה. לעולם לא משפיעה על calculated_quantity/
  // total_price - תצוגה בלבד (עריכה + Public Quote).
  const addSpecificationRow = (itemIndex) => {
    setItems(prev => prev.map((it, i) => i === itemIndex
      ? { ...it, specification: [...(it.specification || []), { label: '', value: '' }] }
      : it));
  };

  const handleSpecificationChange = (itemIndex, rowIndex, field, value) => {
    setItems(prev => prev.map((it, i) => {
      if (i !== itemIndex) return it;
      const rows = (it.specification || []).map((s, ri) => (ri === rowIndex ? { ...s, [field]: value } : s));
      return { ...it, specification: rows };
    }));
  };

  const removeSpecificationRow = (itemIndex, rowIndex) => {
    setItems(prev => prev.map((it, i) => (i === itemIndex ? { ...it, specification: (it.specification || []).filter((_, ri) => ri !== rowIndex) } : it)));
  };

  // 2026-11-12 (unified quote, spec 5): priceBasis = the optional "how is it priced" (null = per item, as every existing item)
  async function handleAddService(e, priceBasis = null) {
    e.preventDefault();
    if (!session?.user?.id) return false;
    const { error } = await supabase.from('services').insert([{ name: newServiceName, price: Number(newServicePrice), user_id: session.user.id, ...(priceBasis ? { price_basis: priceBasis } : {}) }]);
    if (error) {
      alertWithBlocker(blockerCodeForActionError('add_service', error.message), { surface: 'catalog' }, isHebrew ? 'שגיאה בהוספת השירות: ' + error.message : 'Error adding service: ' + error.message);
      return false;
    }
    setNewServiceName('');
    setNewServicePrice('');
    fetchServices(session.user.id);
    setStatusMsg({ text: isHebrew ? 'השירות נוסף לקטלוג בהצלחה!' : 'Service added to catalog successfully', type: 'success' });
    return true;
  }

  // 2026-11-13 (Owner: the manual quote of the 13/11 spec): "save to the catalog" from the add form - a NEW product only (a name already in the
  // catalog is never added twice); the method is stored as the catalog's own price basis. Returns { ok } / { duplicate } - the form shows the result.
  async function saveQuoteRowToCatalog({ name, price, method, international }) {
    if (!session?.user?.id) return { ok: false };
    const clean = String(name || '').trim();
    if (!clean) return { ok: false };
    if ((services || []).some((sv) => String(sv?.name || '').trim().toLowerCase() === clean.toLowerCase())) return { ok: false, duplicate: true };
    const basis = { units: 'unit', area: international ? 'sq_ft' : 'm2', linear: international ? 'linear_ft' : 'linear_meter', hour: 'hour', day: 'day', kg: 'kg', fixed: 'fixed' }[method] || null;
    const num = Number(price);
    const { error } = await supabase.from('services').insert([{ name: clean, price: Number.isFinite(num) ? num : 0, user_id: session.user.id, ...(basis ? { price_basis: basis } : {}) }]);
    if (error) return { ok: false };
    fetchServices(session.user.id);
    return { ok: true };
  }

  async function handleSaveEditedService(serviceId, priceBasis = null) {
    if (!session?.user?.id) return;
    const { error } = await supabase
      .from('services')
      .update({ name: editServiceName, price: Number(editServicePrice), price_basis: priceBasis || null })
      .eq('id', serviceId);

    if (error) {
      alertWithBlocker(blockerCodeForActionError('update_service', error.message), { surface: 'catalog' }, isHebrew ? 'שגיאה בעדכון השירות: ' + error.message : 'Error updating service: ' + error.message);
    } else {
      setEditingServiceId(null);
      setEditServiceName('');
      setEditServicePrice('');
      fetchServices(session.user.id);
      setStatusMsg({ text: isHebrew ? 'השירות עודכן בהצלחה!' : 'Service updated successfully!', type: 'success' });
    }
  }

  async function executeDeleteService(id) {
    const { error } = await supabase.from('services').delete().eq('id', id);
    if (error) alertWithBlocker(blockerCodeForActionError('delete_service', error.message), { surface: 'catalog' }, isHebrew ? 'שגיאה במחיקת השירות: ' + error.message : 'Error deleting service: ' + error.message);
    else fetchServices(session.user.id);
  }

  function requestDeleteService(id, serviceName) {
    const trimmed = (serviceName || '').trim();
    setPendingDelete({
      type: 'service',
      id,
      title: isHebrew ? 'להסיר מהקטלוג?' : 'Remove from catalog?',
      message: trimmed
        ? (isHebrew ? `"${trimmed}" יוסר מהקטלוג ולא ניתן יהיה לשחזר אותו.` : `"${trimmed}" will be removed from your catalog and can't be recovered.`)
        : (isHebrew ? 'השירות יוסר מהקטלוג ולא ניתן יהיה לשחזר אותו.' : 'This service will be removed from your catalog and can\'t be recovered.'),
      confirmLabel: isHebrew ? 'מחיקה' : 'Delete',
    });
  }

  // Task 28: ONE message for every manual share of a quote (WhatsApp + "copy message"): the owner's default text through the shared
  // formatter (supabase/functions/_shared/shareMessage.js, the same one send-quote-email uses), else the existing built-in message -
  // unchanged. Language, link route and money follow the QUOTE itself, never the signed-in user's UI language.
  const quoteShareMessage = (proposal, viewLinkOverride = null) => {
    const clientNameVal = proposal.clients?.company_name || (isHebrew ? 'לקוח' : 'Client');
    const proposalCurr = (proposal.currency || currency || 'USD').toUpperCase();
    // הסמל נגזר אך ורק מקוד המטבע השמור על ההצעה עצמה - לא מסיווג העסק
    // הנוכחי (isLocalIsraeliBusiness), כדי שהצעה ישנה ב-ILS תמשיך להציג ₪
    // גם אם סיווג העסק שונה מאז ל-International (ולהפך).
    const proposalSym = proposalCurr === 'ILS' ? '₪' : (proposalCurr === 'EUR' ? '€' : proposalCurr === 'GBP' ? '£' : '$');

    // שפת הקישור נגזרת מנתוני ההצעה עצמה (currency/tax_rate) ולא מהגדרת השפה של המשתמש המחובר
    const isLocalQuote = Number(proposal.tax_rate) > 0 || proposalCurr === 'ILS';
    const quoteViewLink = viewLinkOverride || (isLocalQuote
      ? `${window.location.origin}/public-quote/${proposal.id}`
      : `${window.location.origin}/en/public-quote/${proposal.id}?lang=en`);

    const senderName = bizName || 'TEKANGO';
    // כמו הקישור והסמל למעלה - נוסח ההודעה נגזר מנתוני ההצעה עצמה
    // (isLocalQuote), לא משפת התצוגה הנוכחית של המשתמש המחובר.
    // formatQuoteFallback משתמש ב-quote_number האמיתי כשקיים (יכול כבר
    // להיות ערך אמיתי היום, ממקור global-sequence קיים-מראש - ר'
    // PROFLOW_TODO.md item 17), ונופל בבטחה למספר ה-UUID המקוצר אחרת.
    const proposalNumberDisplay = formatQuoteFallback(proposal);
    const ownerText = buildShareText({
      template: shareTextDefault, link: quoteViewLink, linkLabel: isLocalQuote ? 'לצפייה בהצעה:' : 'View quote:', rtl: isLocalQuote,
      vars: { customer: clientNameVal, business: senderName, number: proposalNumberDisplay, total: `${proposalSym}${formatMoneyForCurrency(proposal.total, proposalCurr)}` },
    });
    // Owner 2026-10-19 (option א): a quote without a validity date says nothing about validity - never 'N/A' / 'ללא הגבלה';
    // a set date is written as a short date in the quote's own market format (never the raw database value)
    const validityDate = proposal.valid_until ? formatShortDate(proposal.valid_until, isLocalQuote ? 'Local' : 'International') : null;
    const validityHe = validityDate ? ` בתוקף עד ${validityDate}.` : '';
    const validityEn = validityDate ? ` Valid until ${validityDate}.` : '';
    // Task 36 (A): a partial total is said in the message itself (its own line, in the quote's language)
    return appendPartialTotalNote(ownerText ?? (isLocalQuote
      ? `הצעת מחיר מאת: ${senderName}

שלום ${clientNameVal}, מצורפת הצעת מחיר מספר ${proposalNumberDisplay} בסך ${proposalSym}${formatMoneyForCurrency(proposal.total, proposalCurr)}.${validityHe}

לצפייה בהצעה:
${quoteViewLink}`
      : `Quote from: ${senderName}\n\nHi ${clientNameVal}, here is your quote ${proposalNumberDisplay} totaling ${proposalSym}${formatMoneyForCurrency(proposal.total, proposalCurr)}.${validityEn}\n\nView quote:\n${quoteViewLink}`), proposal, isLocalQuote);
  };

  // Task 35 (F4): before ANY customer output of a quote with missing prices: one specific notice (which lines, the partial total).
  // Policy = MISSING_PRICE_OUTPUT_POLICY (Owner decision: 'confirm' = explicit confirmation, cancel = nothing is output; 'block').
  const confirmMissingPrices = (quote) => {
    const notice = missingPriceOutputNotice(quote, { isHebrew });
    if (!notice) return true;
    if (notice.blocked) { alertWithBlocker('QUOTE_INCOMPLETE_ITEMS', { surface: 'main' }, notice.text); return false; }
    return askConfirm(notice.text, isHebrew);
  };

  // Owner 2026-10-23 (typed L-13, L-14, L-17, L-25, L-26): before ANY customer output of a quote whose validity has passed - the customer
  // would land on "the validity has ended" and could not approve it. One confirmation; cancel = nothing is sent or copied.
  const confirmExpiredValidity = (quote) => {
    if (!isOpenQuoteExpired(quote)) return true;
    // the date in the account's own order (IRON-DATE-001); the expiry itself follows the quote (quoteValidityMarket)
    const day = formatShortDate(quote.valid_until, isLocalIsraeliBusiness ? 'Local' : 'International');
    return askConfirm(isHebrew
      ? `תוקף ההצעה הסתיים ב-${day}, והלקוח לא יוכל לאשר אותה. אפשר לעדכן את התוקף בעריכת ההצעה.

להמשיך בכל זאת?`
      : `This quote's validity ended on ${day}, so your client won't be able to approve it. You can update the validity by editing the quote.

Continue anyway?`, isHebrew);
  };
  // Owner 2026-10-26 (typed approval of the app's own question window): each answer may be pending - the second asks after the first said yes
  // Owner console 2026-11-02 (typed: "מאשר בניית שלב 1: מסכי ימי החסד ומיילי החיוב שנכשל לפי ההחלטה מ-18/10, כולל שינוי ב-L-02, L-11, L-12, L-13 ו-L-15, עם ההמלצות בהחלטות 1, 2 ו-4, שחרור עד הלייב"): during the grace days a reminder before every send; the send stays allowed
  const confirmGraceBeforeSend = () => (billingNotice?.state === 'grace' ? askConfirm(sendReminderText(billingNotice, Date.now(), isHebrew), isHebrew) : true);
  // Owner console 2026-11-10 (typed: "מאשר פתיחת דף התשלום של פיי פלוס כחלון מעל האפליקציה (כולל חזרה אוטומטית, ופתיחה רגילה אם החלון
  // לא נטען), כולל שינוי ב-L-01 ו-L-22, שחרור עד הלייב"): a PayPlus payment page opens in a window above the app; any other address
  // (and the window's fallback) leaves as a full page, as before
  const [paymentUrl, setPaymentUrl] = useState(null);
  const leaveForPayment = (url) => { if (framedPaymentUrl(url)) setPaymentUrl(url); else window.location.assign(url); };
  const closePaymentWindow = useCallback(() => { setPaymentUrl(null); window.dispatchEvent(new CustomEvent(PAYMENT_FRAME_CLOSED)); }, []);
  const paymentWindowFallback = useCallback((url) => { setPaymentUrl(null); window.location.assign(url); }, []);
  const paymentWindowReturn = useCallback((kind) => {
    setPaymentUrl(null);
    window.dispatchEvent(new CustomEvent(PAYMENT_FRAME_RETURN, { detail: { kind } }));
  }, []);

  const confirmBeforeCustomerOutput = (quote) => andAllowed(confirmGraceBeforeSend(), () => andAllowed(confirmMissingPrices(quote), () => confirmExpiredValidity(quote)));

  // Task 28: "copy message" - the same message as WhatsApp, copied for the owner to paste and send HIMSELF (nothing is sent). It shares
  // the quote link, so it passes the same output gate as a public share (enforced phase: the server authorizes 'public_share' first and
  // the capability link is copied; refused / cancelled -> nothing is copied). "Copy link" semantics are not changed anywhere.
  // PRODUCT_TRUTH_CAPABILITY: owner_whatsapp_share
  const copyQuoteMessage = async (proposal) => {
    if (draftOutputBlocked(proposal)) return;
    if (isUnfinishedSavedQuote(proposal)) {
      alertWithBlocker('QUOTE_INCOMPLETE_ITEMS', { surface: 'main' }, isHebrew ? 'ההצעה עדיין לא גמורה (אין בה מוצר או עבודה עם מחיר). השלימו אותה לפני שליחה ללקוח.' : 'This quote is not finished yet (no product or work with a price). Complete it before sending it to a customer.');
      return;
    }
    if (!(await confirmBeforeCustomerOutput(proposal))) return;
    let viewLink = null;
    const gate = outputGate('public_share', outputPhase);
    if (gate.mode === 'authority_required') {
      const auth = await authorizeWithNotice({ channel: 'public_share', quoteId: proposal.id, invoke: (name, opts) => invokeWithFreshSession(name, opts), importLogo: importLogoForOutput, confirm: (t) => askConfirm(t, isHebrew), isHebrew: isHebrew });
      if (!auth.proceed) {
        if (auth.mode !== 'cancelled') setStatusMsg({ text: outputBlockedMessage(auth.code, isHebrew, accountSummary?.state === 'ready' ? accountSummary.free10 : null, accountSummary?.state === 'ready' ? accountSummary.billing : null), type: 'error' });
        if (FREE10_END_CODES.has(auth.code)) setFree10Window(true);
        refreshAccountSummaryQuiet(); // Owner 2026-11-11 (finding 8): never a "not yet active" flash
        return;
      }
      viewLink = `${window.location.origin}${auth.publicPath}`;
      refreshAccountSummaryQuiet(); // Owner 2026-11-11 (finding 8): never a "not yet active" flash
    } else if (!gate.proceed) return;
    const message = quoteShareMessage(proposal, viewLink);
    try {
      await navigator.clipboard.writeText(message);
      setStatusMsg({ text: isHebrew ? 'ההודעה הועתקה. הדביקו אותה ושלחו בעצמכם.' : 'Message copied. Paste it and send it yourself.', type: 'success' });
    } catch {
      // the browser refused the clipboard: show the exact text to copy by hand (never a false "copied")
      showCopyText(message, isHebrew, isHebrew ? 'ההעתקה האוטומטית לא הותרה בדפדפן. העתיקו את ההודעה מכאן:' : 'The browser did not allow copying. Copy the message from here:');
    }
    // Owner 2026-10-25 (typed L-13): the message is copied to be sent (SMS, Messenger ...) - a Draft is marked Sent, as WhatsApp / email do
    // (in the enforced phase the server already marked it at authorization)
    if (gate.mode !== 'authority_required') markSentAfterShare(proposal);
  };

  // Owner 2026-10-15: a WhatsApp / email share marks a Draft quote Sent in the legacy output phase (see utils/quoteSentMark.js);
  // when the phase is enforced the server marks it at authorization, so these paths never write the status then.
  const markSentAfterShare = async (proposal) => {
    const r = await markQuoteSentAfterShare(supabase, session?.user?.id, proposal);
    if (r.ok) setQuotes((prev) => prev.map((q) => (q.id === proposal.id ? { ...q, status: 'sent' } : q)));
  };

  // PRODUCT_TRUTH_CAPABILITY: owner_whatsapp_share
  const sendWhatsApp = (proposal, authorized = null) => {
    // OD-02: the ONE output-authority gate (off = unchanged synchronous behavior; any other phase fails closed until wired).
    // OD-02: the ONE output-authority gate, phase = the SERVER output phase (account summary). Not enforced -> unchanged
    // legacy behavior. Enforced -> the server authorizes first (reservation -> snapshot -> finalize) and only then is the
    // capability link handed to WhatsApp; the quote id alone is never sent to a client.
    if (!authorized && draftOutputBlocked(proposal)) return; // Owner 2026-11-11 (finding 7): a draft goes out to no customer after the end
    if (!authorized) {
      const gate = outputGate('send', outputPhase);
      if (gate.mode === 'authority_required') { authorizeAndSendWhatsApp(proposal); return; }
      if (!gate.proceed) return;
    }
    // SMART-QUOTE-01: an unfinished draft is never sent as if it were a ready quote.
    if (isUnfinishedSavedQuote(proposal)) {
      alertWithBlocker('QUOTE_INCOMPLETE_ITEMS', { surface: 'main' }, isHebrew ? 'ההצעה עדיין לא גמורה (אין בה מוצר או עבודה עם מחיר). השלימו אותה לפני שליחה ללקוח.' : 'This quote is not finished yet (no product or work with a price). Complete it before sending it to a customer.');
      return;
    }
    // Owner 2026-10-26: the questions are the app's own window - WhatsApp opens once they were answered
    const openWhatsApp = () => {
      let rawPhone = proposal.clients?.phone ? proposal.clients.phone.trim() : '';
    
      let cleanPhone = rawPhone.replace(/[^\d+]/g, '');

      if (cleanPhone.startsWith('00')) {
        cleanPhone = '+' + cleanPhone.slice(2);
      } else if (cleanPhone.startsWith('0') && !cleanPhone.startsWith('00')) {
        cleanPhone = '+972' + cleanPhone.slice(1);
      } else if (/^\d{9,15}$/.test(cleanPhone)) {
        cleanPhone = '+' + cleanPhone;
      }
    
      const phoneForUrl = cleanPhone.replace('+', '');

      const text = quoteShareMessage(proposal, authorized?.viewLink || null);
    
      const url = phoneForUrl 
        ? `https://api.whatsapp.com/send?phone=${phoneForUrl}&text=${encodeURIComponent(text)}`
        : `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
      
      if (authorized?.win && !authorized.win.closed) authorized.win.location.href = url;
      else window.open(url, '_blank');
      if (!authorized) markSentAfterShare(proposal); // legacy phase: WhatsApp opened with the quote message = sent
    };
    if (!authorized) whenAllowed(confirmBeforeCustomerOutput(proposal), openWhatsApp);
    else openWhatsApp();
  };

  // Enforced phase only: authorize on the server, then hand the capability link to WhatsApp. The blank tab is opened inside
  // the user gesture (popup blockers) and closed again if the server refuses; nothing is sent and nothing is consumed then.
  const authorizeAndSendWhatsApp = async (proposal) => {
    if (isUnfinishedSavedQuote(proposal)) {
      alertWithBlocker('QUOTE_INCOMPLETE_ITEMS', { surface: 'main' }, isHebrew ? 'ההצעה עדיין לא גמורה (אין בה מוצר או עבודה עם מחיר). השלימו אותה לפני שליחה ללקוח.' : 'This quote is not finished yet (no product or work with a price). Complete it before sending it to a customer.');
      return;
    }
    if (!(await confirmBeforeCustomerOutput(proposal))) return;
    const win = window.open('', '_blank');
    // Owner 2026-10-23: a window the browser blocked (e.g. after a long confirmation) stops here - before the output is authorized / used
    if (!win) {
      setStatusMsg({ text: isHebrew ? 'הדפדפן חסם את פתיחת הוואטסאפ. לחצו שוב על השליחה. אם זה חוזר, אפשרו חלונות קופצים לאתר.' : 'Your browser blocked the WhatsApp window. Click send again. If it keeps happening, allow pop-ups for this site.', type: 'error' });
      return;
    }
    const auth = await authorizeWithNotice({ channel: 'send', quoteId: proposal.id, invoke: (name, opts) => invokeWithFreshSession(name, opts), importLogo: importLogoForOutput, confirm: (text) => askConfirm(text, isHebrew), isHebrew: isHebrew });
    if (!auth.proceed) {
      if (win && !win.closed) win.close();
      if (auth.mode !== 'cancelled') setStatusMsg({ text: outputBlockedMessage(auth.code, isHebrew, accountSummary?.state === 'ready' ? accountSummary.free10 : null, accountSummary?.state === 'ready' ? accountSummary.billing : null), type: 'error' });
      if (FREE10_END_CODES.has(auth.code)) setFree10Window(true); // a first output after Free-10: the paid action itself
      refreshAccountSummaryQuiet(); // Owner 2026-11-11 (finding 8): never a "not yet active" flash
      return;
    }
    sendWhatsApp(proposal, { viewLink: `${window.location.origin}${auth.publicPath}`, win });
    refreshAccountSummaryQuiet(); // Owner 2026-11-11 (finding 8): never a "not yet active" flash
  };

  // SMART-QUOTE-01: an unfinished draft is stopped BEFORE the send confirmation (executeEmailSend re-checks as a second guard).
  const requestEmailSend = (quote) => {
    if (quote && draftOutputBlocked(quote)) return;
    if (quote && isUnfinishedSavedQuote(quote)) {
      alertWithBlocker('QUOTE_INCOMPLETE_ITEMS', { surface: 'main' }, isHebrew ? 'ההצעה עדיין לא גמורה (אין בה מוצר או עבודה עם מחיר). השלימו אותה לפני שליחה ללקוח.' : 'This quote is not finished yet (no product or work with a price). Complete it before sending it to a customer.');
      return;
    }
    // QA 2026-10-25: no confirmation with an empty address - say at once where the address is added (the send itself still checks again)
    const emailOnQuote = quote?.clients?.email || quote?.client_email || '';
    if (quote && (!emailOnQuote || !emailEmailValidation(emailOnQuote))) {
      alertWithBlocker('EMAIL_CLIENT_NO_EMAIL', { surface: 'main' }, isHebrew
        ? 'ללקוח של ההצעה אין כתובת מייל תקינה. מוסיפים אותה במסך „לקוחות” (עריכת הלקוח), או שולחים בוואטסאפ או ב„העתקת הודעה”.'
        : 'The client of this quote has no valid email address. Add it on the “Clients” screen (edit the client), or send by WhatsApp or “Copy message”.');
      return;
    }
    setPendingEmailQuote(quote);
  };

  const executeEmailSend = async (quote, { newSend = false } = {}) => {
    // OD-02: the ONE output-authority gate (server output phase; not enforced = unchanged behavior). Enforced: the server
    // authorizes right before the email is sent (below, after every local check) and the email carries the capability link.
    const sendGate = outputGate('send', outputPhase);
    if (!sendGate.proceed && sendGate.mode !== 'authority_required') return;
    if (isUnfinishedSavedQuote(quote)) {
      alertWithBlocker('QUOTE_INCOMPLETE_ITEMS', { surface: 'main' }, isHebrew ? 'ההצעה עדיין לא גמורה (אין בה מוצר או עבודה עם מחיר). השלימו אותה לפני שליחה ללקוח.' : 'This quote is not finished yet (no product or work with a price). Complete it before sending it to a customer.');
      return;
    }
    // Task 35 (F4): the ONE point every email path reaches (list chip + statistics) - the missing-price notice before the send
    if (!(await confirmBeforeCustomerOutput(quote))) return;
    const clientEmailVal = quote.clients?.email || quote.client_email || '';
    
    if (!clientEmailVal || !emailEmailValidation(clientEmailVal)) {
      setEmailStatuses(prev => ({ ...prev, [quote.id]: 'failed' }));
      alertWithBlocker('EMAIL_CLIENT_NO_EMAIL', { surface: 'main' }, isHebrew ? 'לא ניתן לשלוח את המייל: כתובת המייל של הלקוח חסרה או אינה תקינה.' : 'The email cannot be sent: the client email address is missing or invalid.');
      return;
    }

    // Owner 2026-11-11 (finding 10): ONE message - "sending the email…" while it goes, then "the email was sent to <address>" (no "via the cloud")
    setStatusMsg({ text: isHebrew ? 'שולחים את המייל…' : 'Sending the email…', type: 'success' });

    try {
      const quoteCurr = (quote.currency || currency || 'USD').toUpperCase();
      // ראו הערה המקבילה ב-sendWhatsApp למעלה - הסמל נגזר מהמטבע השמור
      // על ההצעה, לא מסיווג העסק הנוכחי.
      const quoteSym = quoteCurr === 'ILS' ? '₪' : (quoteCurr === 'EUR' ? '€' : quoteCurr === 'GBP' ? '£' : '$');
      // שפת הקישור נגזרת מנתוני ההצעה עצמה (currency/tax_rate) ולא מהגדרת השפה של המשתמש המחובר
      const isLocalQuote = Number(quote.tax_rate) > 0 || quoteCurr === 'ILS';
      const quoteLink = isLocalQuote
        ? `${window.location.origin}/public-quote/${quote.id}`
        : `${window.location.origin}/en/public-quote/${quote.id}?lang=en`;
      
      const clientNameVal = quote.clients?.company_name || quote.client_name || 'Client';

      let capabilityToken = null;
      if (sendGate.mode === 'authority_required') {
        const auth = await authorizeWithNotice({ channel: 'send', quoteId: quote.id, invoke: (name, opts) => invokeWithFreshSession(name, opts), importLogo: importLogoForOutput, confirm: (text) => askConfirm(text, isHebrew), isHebrew: isHebrew });
        if (!auth.proceed) {
          setEmailStatuses(prev => ({ ...prev, [quote.id]: 'failed' }));
          if (auth.mode !== 'cancelled') setStatusMsg({ text: outputBlockedMessage(auth.code, isHebrew, accountSummary?.state === 'ready' ? accountSummary.free10 : null, accountSummary?.state === 'ready' ? accountSummary.billing : null), type: 'error' });
          if (FREE10_END_CODES.has(auth.code)) setFree10Window(true);
          refreshAccountSummaryQuiet(); // Owner 2026-11-11 (finding 8): never a "not yet active" flash
          return;
        }
        capabilityToken = capabilityTokenFromPath(auth.publicPath);
      }

      const payload = {
        to: clientEmailVal,
        clientName: clientNameVal,
        quoteId: quote.id,
        total: formatMoneyForCurrency(quote.total, quoteCurr),
        currencySymbol: quoteSym,
        quoteLink: quoteLink,
        businessName: bizName,
        logoUrl: bizLogoUrl,
        businessLogo: bizLogoUrl,
        logo: bizLogoUrl,
        isHebrew: isHebrew,
        // enforced phase only: the server verifies this token is bound to this quote and this account before using it
        ...(capabilityToken ? { capabilityToken } : {}),
        // Codex review 2026-10-31 F03 (decision a): only after the user confirmed "send anyway" below - never automatically
        ...(newSend ? { newSend: true } : {})
      };

      const { data, error } = await invokeWithFreshSession('send-quote-email', {
        body: payload
      });

      if (error) {
        throw error;
      }
      
      if (data && data.error) {
        throw new Error(data.error);
      }

      // Codex review 2026-10-31 F05: the server clears an OLDER bounce mark when it records this send (quote_email_settle) - the browser
      // no longer clears it after the answer (a bounce that arrived first was erased). The screen reads the mark back as it now stands.
      const { data: bounceNow } = await supabase.from('quotes').select('email_bounced, email_bounce_reason, email_bounced_at').eq('id', quote.id).maybeSingle();
      if (bounceNow) setQuotes(prev => prev.map(q => q.id === quote.id ? { ...q, email_bounced: bounceNow.email_bounced === true, email_bounce_reason: bounceNow.email_bounce_reason ?? null, email_bounced_at: bounceNow.email_bounced_at ?? null } : q));

      setEmailStatuses(prev => ({ ...prev, [quote.id]: 'success' }));
      resolveBlockers(['EMAIL_SEND_FAILED', 'EMAIL_SEND_NETWORK', 'EMAIL_CLIENT_NO_EMAIL']);
      setStatusMsg({ text: isHebrew ? `המייל נשלח אל ⁦${clientEmailVal}⁩` : `Email sent to ⁦${clientEmailVal}⁩`, type: 'success' }); // EMAIL_SENT_TO_ADDRESS
      if (sendGate.mode !== 'authority_required') markSentAfterShare(quote); // legacy phase: the email went out = sent
    } catch (err) {
      // חוק ברזל (LIVE Admin Email Failure root-cause task, 2026-09-08):
      // לפני התיקון, כל כשל (session פגה/בעלות שגויה/כשל-תצורת-שולח/דחיית-
      // Resend/כשל-רשת) הוצג באותה הודעה גנרית אחת בדיוק - בלתי-ניתן-
      // לאבחון מצד המשתמש/מהדוח שהוא מדווח. getFunctionErrorMessage (אותו
      // מנגנון בדיוק כמו AdminUsersTab.jsx, ר' functionError.js) מחלץ את
      // ה-message האמיתי שהפונקציה כתבה ל-response body; classifyQuoteEmailError
      // (quoteEmailErrorClassification.js) ממפה אותו לקטגוריה בטוחה-להצגה.
      // ה-console.error עדיין מקבל את האובייקט הגולמי + ה-message שנפתר,
      // לאבחון מפתחים - אף פעם לא נחשף כפי-שהוא למשתמש.
      const hadReadableServerResponse = !!(err?.context && typeof err.context.json === 'function');
      const rawMessage = await getFunctionErrorMessage(err, isHebrew ? 'שליחת המייל נכשלה' : 'Email sending failed');
      console.error("Email send error:", err, "| resolved server message:", rawMessage);
      setEmailStatuses(prev => ({ ...prev, [quote.id]: 'failed' }));
      const { category, userMessage } = classifyQuoteEmailError(rawMessage, isHebrew, { hadReadableServerResponse });
      // Codex review 2026-10-31 F02 / F03 (decisions a + b): an earlier send was never confirmed - a new send only on the user's explicit "send anyway"
      if (!newSend && SEND_ANYWAY_CATEGORIES.has(category)) {
        const again = await askConfirm(`${userMessage}

${isHebrew ? 'לשלוח את ההצעה שוב בכל זאת?' : 'Send the quote again anyway?'}`, isHebrew,
          { yes: isHebrew ? 'לשלוח בכל זאת' : 'Send anyway' });
        if (again) { await executeEmailSend(quote, { newSend: true }); return; }
      }
      alertWithBlocker(blockerCodeForEmailError(rawMessage, hadReadableServerResponse), { surface: 'main' }, userMessage);
    }
  };

  // חוק ברזל (Entitlement/Quota Centralization, §150, סעיף 4 - Capability
  // Centralization): קורא ישירות ל-entitlement.editDuplicate/whatsappDelete
  // (resolveAccountEntitlement, למעלה) במקום isBasicOrAbove/isPro שנגזרו
  // בנפרד - אותה עובדה בפועל בכל מקרה רגיל (שתי הנוסחאות מבוססות tier זהה),
  // אבל עכשיו נקודת-אמת אחת שגם מוכנה-מראש עבור תיקון-Lifetime עתידי.
  const handleProtectedAction = (quoteId, actionType, callback) => {
    if (actionType === 'edit' || actionType === 'duplicate') {
      if (!canUseCapability('quote.edit_duplicate')) {
        publishBlocker('PLAN_FEATURE_LOCKED', { scope: 'surface', surface: 'main' });
        setLockedCapability('quote.edit_duplicate');
        return;
      }
    }
    if (actionType === 'whatsapp' || actionType === 'delete') {
      if (!canUseCapability('quote.whatsapp_delete')) {
        publishBlocker('PLAN_FEATURE_LOCKED', { scope: 'surface', surface: 'main' });
        setLockedCapability('quote.whatsapp_delete');
        return;
      }
    }
    callback();
  };

  // תצוגה (preview) בלבד - לעולם לא מקור אמת לשמירה. handleSaveQuote (Step
  // 1-3) שולף מחדש מהשרת ומחשב בנפרד את הערכים שבאמת נשמרים; שינוי כאן
  // משפיע רק על מה שהמשתמש רואה בטופס לפני לחיצה על "שמור". אותה
  // calculateQuoteFinancials בדיוק (ללא נוסחת מע"מ עצמאית נוספת) כדי
  // שהתצוגה תתאים ל-total שבאמת יישמר: להצעה חדשה - אזור/תעריף נגזרים
  // מ-bizCountry הנוכחי (כמו שהיה גם קודם); לעריכת הצעה קיימת - אזור נגזר
  // ממטבע ההצעה הקיימת ו-tax_rate ההיסטורי שלה משמש override, בדיוק לפי
  // אותו עיקרון fail-closed שכבר אושר ב-Step 2 (לעולם לא לגזור tax_rate
  // מחדש מהגדרות האזור הנוכחיות של החשבון עבור הצעה קיימת).
  const editingOriginalQuote = editingQuoteId ? quotes.find(q => q.id === editingQuoteId) : null;

  const previewRegionCountry = editingOriginalQuote
    ? ((editingOriginalQuote.currency || '').toUpperCase() === 'ILS' ? 'Local' : 'International')
    : bizCountry;

  const previewTaxRateOverride = (editingOriginalQuote
    && typeof editingOriginalQuote.tax_rate === 'number'
    && Number.isFinite(editingOriginalQuote.tax_rate)
    && editingOriginalQuote.tax_rate >= 0)
    ? editingOriginalQuote.tax_rate
    : undefined;

  // חוק ברזל (Professional Quotes Stage C, §158): calculateQuoteFinancials
  // עצמה (regionConfig.js) לא נגעה - עדיין קוראת item.quantity ישירות, כפי
  // שהייתה תמיד. withActiveQuantities מנרמל עותק-items לפני הקריאה כך
  // שפריט מקצועי מתומחר לפי calculated_quantity (כשקיים), לא ה-quantity
  // הגולמי (שנשאר 1/integer, לא נוגע בו כלל - ר' Stage A/§155.8).
  // Owner 2026-10-23: an unchanged shekel quote saved before the amendment keeps its stored amounts in the preview too (the save does
  // not recalculate it); a new quote or a changed price / quantity / discount gets the rounding (storedQuoteFinancials.js)
  const previewFinancials = financialsMatchingStored({
    country: previewRegionCountry,
    // IRON-ILS-001 (2026-10-23): a shekel quote's agorot after the discount go to the discount (the quote's own currency when editing)
    currency: editingOriginalQuote ? editingOriginalQuote.currency : (isLocalIsraeliBusiness ? 'ILS' : currency),
    clientType,
    // Owner console 2026-11-08 (stage 3 of the one quote builder, typed incl. L-09 / L-17): each row weighted by its unit's identical-copy count
    items: withWeightedActiveQuantities(items, sections),
    discount,
    taxRateOverride: previewTaxRateOverride,
  }, editingOriginalQuote && !isFinancialChange({ items: excludeUntouchedPlaceholderItems(items), discount, clientType, savedItems: editingOriginalQuote.quote_items || [], savedDiscount: editingOriginalQuote.discount,
    savedClientType: editingOriginalQuote.client_type, sections, savedSections: editingOriginalQuote.quote_sections || [] }).changed ? editingOriginalQuote.total : undefined, { editing: true });

  const subtotal = previewFinancials.enteredSubtotal;
  const discountAmount = previewFinancials.discountAmount;
  // clientTypeAmbiguous (הצעה מקומית חדשה לפני שנבחר סוג לקוח): מציגים 0%
  // מע"מ כברירת מחדל ניטרלית עד שהמשתמש יבחר בפועל - לא מנחשים Business
  // ולא Private. handleSaveQuote חוסם בכל מקרה שמירה במצב הזה (fail-closed).
  const taxRate = previewFinancials.taxRate ?? 0;
  const taxAmount = previewFinancials.taxAmount ?? 0;
  const totalAmount = previewFinancials.total ?? (subtotal - discountAmount);

  // OD-01 / OD-20: the legacy client monthly counter (5/20/∞ per calendar month) is retired. It cannot represent Free-10 and
  // no client count is a quota: the Free-10 balance is the server ledger (account summary) and is enforced by the server at
  // the first client output, never at draft creation.

  // חוק ברזל (Entitlement/Quota Centralization, §150, סעיף 3 - Fix Item 50):
  // מקור יחיד קנוני - entitlement.monthlyQuoteLimit (resolveAccountEntitlement,
  // למעלה) - במקום נוסחת-ternary עצמאית שהוכפלה כאן ובשער האכיפה למטה
  // (handleSaveQuote) בנפרד. תיקון-חיווט בלבד, לא נוסחה חדשה - ר' התיעוד
  // המלא ב-PROFLOW_PROJECT_CONTEXT.md §149/§150.

  const totalQuotesCount = quotes.length;
  // IRON-MARKET-004: revenue (approved/paid - the unchanged definition) is totalled per persisted quote currency; amounts in
  // different currencies are never added, converted or relabelled with the account currency (which only sets display order).
  const isRevenueQuote = (q) => q.status?.toLowerCase() === 'approved' || q.status?.toLowerCase() === 'paid';
  // Codex N14 (L-23, IRON-MARKET-004): the saved business currency, never the currency of the quote opened last
  const accountCurrency = isLocalIsraeliBusiness ? 'ILS' : (businessCurrency || currency);
  const accountSym = accountCurrency === 'ILS' ? '₪' : accountCurrency === 'EUR' ? '€' : accountCurrency === 'GBP' ? '£' : '$';
  const formatAccountMoney = (val, cur) => formatMoneyForCurrency(val, cur || accountCurrency);
  const revenueTotals = totalsByQuoteCurrency(quotes, { include: isRevenueQuote, accountCurrency });
  const revenueMulti = revenueTotals.groups.length > 1 || revenueTotals.unknownCount > 0;

  const reportYear = now.getFullYear();
  const reportMonth = now.getMonth();

  const filteredQuotesForReport = quotes.filter(q => {
    if (!(q.status?.toLowerCase() === 'approved' || q.status?.toLowerCase() === 'paid')) return false;
    const qDate = new Date(q.created_at);

    if (financeReportType === 'custom') {
      if (!startDate && !endDate) return true;
      const start = startDate ? new Date(startDate) : new Date(0);
      const end = endDate ? new Date(endDate) : new Date();
      end.setHours(23, 59, 59, 999);
      return qDate >= start && qDate <= end;
    }

    if (qDate.getFullYear() !== reportYear) return false;

    if (financeReportType === 'monthly') {
      return qDate.getMonth() === reportMonth;
    } else if (financeReportType === 'quarterly') {
      const currentQuarter = Math.floor(reportMonth / 3);
      const qQuarter = Math.floor(qDate.getMonth() / 3);
      return qQuarter === currentQuarter;
    } else if (financeReportType === 'half-yearly') {
      const currentHalf = reportMonth < 6 ? 0 : 1;
      const qHalf = qDate.getMonth() < 6 ? 0 : 1;
      return qHalf === currentHalf;
    } else {
      return true;
    }
  });

  // QA 2026-10-25 (C5): a recurring expense counts for each month of the period from the month it started (utils/recurringExpense.js)
  const expenseReportRange = reportMonthRange({ type: financeReportType, year: reportYear, month: reportMonth, startDate, endDate });
  const expenseFactor = (exp) => (exp.is_recurring ? recurringMonthsInRange(exp, expenseReportRange) : 1);
  const filteredExpensesForReport = expenses.filter(exp => {
    const expDate = calendarDateOf(exp.expense_date); // Codex F21: the day written, in every time zone
    if (exp.is_recurring) return recurringMonthsInRange(exp, expenseReportRange) > 0;

    if (financeReportType === 'custom') {
      if (!startDate && !endDate) return true;
      const start = startDate ? calendarDateOf(startDate) : new Date(0);
      const end = endDate ? calendarDateOf(endDate) : new Date();
      end.setHours(23, 59, 59, 999);
      return expDate >= start && expDate <= end;
    }

    if (expDate.getFullYear() !== reportYear) return false;

    if (financeReportType === 'monthly') {
      return expDate.getMonth() === reportMonth;
    } else if (financeReportType === 'quarterly') {
      const currentQuarter = Math.floor(reportMonth / 3);
      const expQuarter = Math.floor(expDate.getMonth() / 3);
      return expQuarter === currentQuarter;
    } else if (financeReportType === 'half-yearly') {
      const currentHalf = reportMonth < 6 ? 0 : 1;
      const expHalf = expDate.getMonth() < 6 ? 0 : 1;
      return expHalf === currentHalf;
    } else {
      return true;
    }
  });

  const adminTotalQuotesCount = filteredQuotesForReport.length;
  const adminRevenueTotals = totalsByQuoteCurrency(filteredQuotesForReport, { accountCurrency });
  const adminTotalExpenses = filteredExpensesForReport.reduce((sum, exp) => sum + Number(exp.amount || 0) * expenseFactor(exp), 0);
  // Expenses have no currency column (they are entered in the account currency). Net profit is therefore defined only when every
  // revenue amount of the period is in that same currency; otherwise it is NOT computable without conversion (null - shown as such).
  const accountCurrencyCode = normalizeQuoteCurrency(accountCurrency);
  const adminNetProfit = adminRevenueTotals.unknownCount === 0 && adminRevenueTotals.groups.every((g) => g.currency === accountCurrencyCode)
    ? (adminRevenueTotals.groups[0]?.total || 0) - adminTotalExpenses
    : null;

  // חוק ברזל (Task F item 2, real defect found+fixed): monthNames היה קבוע-
  // אנגלי-בלבד ('Jan'..'Dec') ומועבר כ-name לכל נקודת-chartData ללא תלות
  // בשפה - כך שבדף ה-Finances העברי הופיעו קיצורי-חודש אנגליים גולמיים
  // (למשל "Oct") על ה-XAxis. תוקן: קיצורים עבריים כש-isHebrew===true
  // (המשתנה הקיים כבר בהיקף-הפונקציה, ר' שורה 141), אנגליים אחרת. לא נוגע
  // בשום דבר אחר בלוגיקת-הצבירה שמתחת (income/expense נשארים זהים).
  const monthNames = isHebrew
    ? ['ינו', 'פבר', 'מרץ', 'אפר', 'מאי', 'יונ', 'יול', 'אוג', 'ספט', 'אוק', 'נוב', 'דצמ']
    : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // IRON-MARKET-004: one income series per persisted quote currency (Income_ILS / Income_USD / ...), never one mixed series.
  const inReportMonth = (q, month) => { const d = new Date(q.created_at); return d.getFullYear() === reportYear && (month === undefined || d.getMonth() === month); };
  const chartIncomeCurrencies = totalsByQuoteCurrency(quotes, { include: (q) => isRevenueQuote(q) && inReportMonth(q), accountCurrency }).groups.map((g) => g.currency);
  const chartData = monthNames.map((name, index) => {
    const income = totalsByQuoteCurrency(quotes, { include: (q) => isRevenueQuote(q) && inReportMonth(q, index), accountCurrency });
    let expense = 0;

    expenses.forEach(exp => {
      const d = calendarDateOf(exp.expense_date);
      if (exp.is_recurring) {
        expense += Number(exp.amount || 0) * recurringMonthsInRange(exp, reportMonthRange({ type: 'monthly', year: reportYear, month: index }));
      } else if (d.getFullYear() === reportYear && d.getMonth() === index) {
        expense += Number(exp.amount || 0);
      }
    });

    return { name, ...Object.fromEntries(income.groups.map((g) => [`Income_${g.currency}`, g.total])), Expenses: expense };
  });

  const showQuoteForm = isCreatingQuote || editingQuoteId !== null;

  // ---- Durable local quote drafts (see src/utils/quoteDraft.js for the contract and laws) ----
  const draftUserId = session?.user?.id || null;
  const draftPayload = {
    clientName, clientEmail, clientPhone, clientType, clientTaxId, clientAddress, quoteSubject, attnName, attnRole, currency,
    quoteStatus, validUntil, discount, terms, warranty, notes, items, sections, quoteStructureMode, projectName, quotePresentation,
  };
  const quoteDraft = useQuoteDraftPersistence({
    // never persist an editor that belongs to a DIFFERENT user than the current session (account-switch isolation)
    enabled: showQuoteForm && !!draftUserId && (!editorOwnerRef.current || editorOwnerRef.current === draftUserId) && (editingQuoteId !== null || !!newDraftUuid),
    userId: draftUserId,
    businessId: settingId || null,
    locale: isHebrew ? 'he' : 'en',
    market: bizCountry,
    mode: editingQuoteId ? 'edit' : 'new',
    quoteId: editingQuoteId,
    draftId: newDraftUuid,
    payload: draftPayload,
    wizard: wizardDraft,
    files: quoteFiles,
    pendingRemovals: pendingAttachmentRemovals,
    baseServerFingerprint: editBaselineFingerprint,
    cleanFormHash: editCleanHash,
    defaults: { defaultTerms, defaultWarranty },
  });

  // Task 16: presentation controller (context/tier, saved record, thumbnails, preview, post-save sync). The network is
  // only reached through utils/quotePresentationClient.js.
  const latestDraftPayloadRef = useRef(draftPayload);
  latestDraftPayloadRef.current = draftPayload;
  const presentationEditor = useQuotePresentationEditor({
    enabled: !!draftUserId,
    userId: draftUserId,
    isHebrew,
    editingQuoteId,
    presentation: quotePresentation,
    setPresentation: setQuotePresentation,
    shouldHydrateFromServer: () => presentationSourceRef.current === 'server',
    onHydrate: (loaded) => {
      const cur = latestDraftPayloadRef.current;
      setQuotePresentation(loaded);
      // the saved presentation belongs to the clean edit baseline - loading it is never an unsaved change
      setEditCleanHash((h) => (h != null && h === formHash(cur) ? formHash({ ...cur, quotePresentation: loaded }) : h));
    },
  });

  // AI Chat workflow-awareness snapshot (Track B/C) - a small, pure,
  // derived-only-when-on-the-quote-editor-screen object; never sent for any
  // other tab, never containing client name/email/financial totals/item
  // descriptions, see src/utils/quoteWorkflowContext.js for the full
  // contract and its own dedicated tests.
  const quoteWorkflowContext = computeQuoteWorkflowContext({
    showQuoteForm, editingQuoteId, clientName, projectName, sections, quoteStructureMode, items, itemWizardState,
  });

  // AI HELP V4 §5: blockers whose truth is a STATE the draft engine / entitlement / profile already own. Published while true,
  // resolved when the owner confirms it is no longer true; the editor scope is cleared when the editor closes (context transition).
  const draftStorageFailed = showQuoteForm && (!!draftStorageProbe || quoteDraft.status === 'error');
  const draftAttachmentsMissing = showQuoteForm && Array.isArray(quoteDraft.attachmentsWarning) && quoteDraft.attachmentsWarning.length > 0;
  const missingProfileKey = getMissingBusinessProfileFields({ phone: bizPhone, taxId: bizTaxId, isLocalIsraeliBusiness }).join(',');
  useEffect(() => {
    const sync = (code, on, opts) => (on ? publishBlocker(code, opts) : resolveBlockers([code]));
    sync('DRAFT_RECOVERED_UNSAVED', showQuoteForm && !!recoveredDraftInfo, { scope: 'editor', persistence: 'local_only' });
    sync('DRAFT_CONFLICT_SERVER_CHANGED', !!draftConflict, { scope: 'editor', persistence: 'local_only' });
    sync('DRAFT_STORAGE_FAILED', draftStorageFailed, { scope: 'editor', persistence: 'local_write_failed' });
    sync('DRAFT_ATTACHMENTS_MISSING', draftAttachmentsMissing, { scope: 'editor', persistence: 'local_only' });
    sync('ATTACHMENT_REMOVAL_PENDING', showQuoteForm && pendingAttachmentRemovals.length > 0, { scope: 'editor', persistence: 'not_persisted' });
    // profile blockers are only ever raised by the save gate; the saved profile being complete is their confirmed resolution
    const missing = missingProfileKey.split(',');
    if (!missing.includes('phone')) resolveBlockers(['PROFILE_MISSING_PHONE']);
    if (!missing.includes('taxId')) resolveBlockers(['PROFILE_MISSING_TAX_ID']);
  }, [showQuoteForm, recoveredDraftInfo, draftConflict, draftStorageFailed, draftAttachmentsMissing, pendingAttachmentRemovals.length, missingProfileKey]);
  useEffect(() => { if (!showQuoteForm) clearScope('editor'); }, [showQuoteForm]);
  // Owner 2026-10-15 (scroll position on every screen switch): the workspace scrolls inside .dash-main-content (the editor) or a tab's
  // own body (.quote-modern-body / .pf-screen-body), never the window. A new screen / editor / other quote opens at its TOP; going back
  // from the editor to the quote list returns to where the list was (recorded while the user scrolls it).
  const mainScrollRef = useRef(null);
  const quoteListScrollRef = useRef(0);
  const scrollStateRef = useRef({ showQuoteForm, activeTab });
  scrollStateRef.current = { showQuoteForm, activeTab };
  const quoteListScroller = () => { const root = mainScrollRef.current; return root?.querySelector('.quote-modern-body') || root?.querySelector('.pf-screen > .pf-screen-body') || null; };
  useEffect(() => {
    const root = mainScrollRef.current;
    if (!root) return undefined;
    const onScroll = (e) => {
      const st = scrollStateRef.current;
      if (!st.showQuoteForm && st.activeTab === 'main' && e.target === quoteListScroller()) quoteListScrollRef.current = e.target.scrollTop;
    };
    root.addEventListener('scroll', onScroll, true); // capture: scroll events of the inner list bodies do not bubble
    return () => root.removeEventListener('scroll', onScroll, true);
  }, []);
  const editorIdentity = showQuoteForm ? `${editingQuoteId || 'new'}:${editingQuoteId ? '' : (newDraftUuid || '')}` : null;
  const prevEditorIdentityRef = useRef(null);
  useLayoutEffect(() => {
    const before = prevEditorIdentityRef.current;
    prevEditorIdentityRef.current = editorIdentity;
    const root = mainScrollRef.current;
    if (!root || before === editorIdentity) return;
    if (editorIdentity) { root.scrollTop = 0; return; } // an editor opened, or another quote replaced the open one
    if (scrollStateRef.current.activeTab !== 'main') return;
    root.scrollTop = 0;
    const y = quoteListScrollRef.current;
    const apply = () => { const el = quoteListScroller(); if (el) el.scrollTop = y; };
    apply();
    requestAnimationFrame(apply); // the list may switch between table and cards on its first frame
  }, [editorIdentity]);
  useLayoutEffect(() => { if (mainScrollRef.current) mainScrollRef.current.scrollTop = 0; }, [activeTab]);
  aiNavStateRef.current = { showQuoteForm, isDirty: () => quoteDraft.isDirty(), isSuperAdmin };
  useEffect(() => { if (needsRegionChoice) publishBlocker('REGION_NOT_SELECTED', { scope: 'session' }); else resolveBlockers(['REGION_NOT_SELECTED']); }, [needsRegionChoice]);
  useEffect(() => { clearScope('surface'); }, [activeTab]);
  useEffect(() => { if (activeTab !== 'main') setSavedScreen(null); }, [activeTab]);

  // חוק ברזל (Professional Quotes Stage C, §158): נקודת-מיפוי משותפת אחת
  // מ-quote_items(+quote_item_measurements) הגולמיים (כפי שנשלפים כבר
  // מ-fetchQuotes, ר' quote_item_measurements(*) שנוסף לשם) אל צורת ה-item
  // שה-form state (items) משתמש בה - נקראת גם מ-handleEditClick וגם
  // מ-handleDuplicateQuote כדי שלא תהיה שתי נוסחאות-מיפוי בלתי-תלויות.
  // keepId=true (עריכה): שומר את quote_item.id האמיתי (נדרש לנתיב עדכון-
  // description-בלבד הקיים) ואת quote_item_measurements[].id (לא בשימוש-
  // ישיר כרגע אך משומר לעקביות). keepId=false (שכפול): לעולם לא סוחב id
  // ישן - שורות חדשות לגמרי ייווצרו בשמירה הבאה, בדיוק כמו שהתנהגות-
  // השכפול הקיימת כבר עושה עבור quote_items עצמם.
  const mapQuoteItemToFormItem = (item, { keepId }) => ({
    ...(keepId ? { id: item.id } : {}),
    description: item.description,
    quantity: item.quantity || '1',
    unit_price: formPriceFromSavedItem(item), // Task 35 (F4): a saved missing price returns as '' (missing), never as a free 0
    isFromCatalog: false,
    pricing_unit: item.pricing_unit || null,
    calculated_quantity: (item.calculated_quantity !== undefined && item.calculated_quantity !== null) ? item.calculated_quantity : '',
    quantity_source: item.quantity_source || null,
    specification: normalizeSpecificationRows(item.specification),
    // חוק ברזל (§168 - Project/Section hierarchy, 30.C): section_key
    // מנורמל ל-section_id האמיתי (keepId:true, עריכה) - נקודת-הצטרפות
    // יציבה מול ה-sections שנטענו במקביל (ר' handleEditClick/
    // handleDuplicateQuote). keepId:false (שכפול): section_key מסופק
    // בנפרד ע"י הקורא (מיפוי id-ישן→tempKey-חדש), לא כאן.
    section_key: keepId ? (item.section_id || null) : undefined,
    calculation_method: item.calculation_method || null,
    // Owner console 2026-11-08 (stage 3 of the one quote builder, typed incl. L-09 / L-17): the internal shared-price group (a duplicate maps it to a new id)
    price_link_id: item.price_link_id || null,
    // Owner console 2026-11-09 (item 08): the stored choice between a fixed amount and units reopens as the user chose it
    ...(item.billing_method === 'fixed' || item.billing_method === 'units' ? { _billing: item.billing_method } : {}),
    // 2026-11-13 (Owner: "מוצר מוגמר"): the saved room tag reopens - without it the next save sent room: null and erased it
    ...(typeof item.room === 'string' && item.room ? { room: item.room } : {}),
    measurements: (item.quote_item_measurements || [])
      .slice()
      .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
      .map(m => ({
        ...(keepId ? { id: m.id } : {}),
        width: m.width !== undefined && m.width !== null ? m.width : '',
        height: m.height !== undefined && m.height !== null ? m.height : '',
        unit: m.unit || 'm',
        calculated_area: m.calculated_area,
        label: m.label || '',
        is_pricing_driving: m.is_pricing_driving !== false,
      })),
  });

  // חוק ברזל (Smart Quote Structure-First UX Correction task, Locked
  // Decision 9 - "legacy quotes / default state"): הצעה קיימת (עריכה או
  // שכפול) לעולם לא מציגה מחדש את בורר-המבנה ("איך תרצו לבנות את
  // ההצעה?") - המצב נגזר-אוטומטית מהנתונים שכבר נשמרו, פעם אחת, כאן.
  // יש quote_sections אמיתיות (שם לא-ריק) => divided; אין אף אחת => regular.
  // רק הצעה חדשה-ריקה-לגמרי (handleCreateNewQuoteClick) מתחילה ב-null.
  const inferStructureModeFromQuote = (quote) => {
    const realSections = (quote?.quote_sections || []).filter(s => (s?.name || '').trim() !== '');
    return realSections.length > 0 ? 'divided' : 'regular';
  };

  const handleEditClick = async (quote) => {
    setQuoteFlowStep('editor'); // 2026-11-12 (unified quote): an existing quote / draft / copy opens at the work screen
    setSavedScreen(null);
    if (isQuoteImmutable(quote)) {
      alertWithBlocker('QUOTE_IMMUTABLE_SIGNED', { surface: 'main' }, isHebrew ? 'לא ניתן לערוך הצעה מאושרת/חתומה.' : 'Cannot edit an approved/signed quote.');
      return;
    }
    // Owner 2026-11-11 (finding 7, option א): after the free quotes / days end (and a limited paid account), editing opens the plans window
    if (free10Blocked()) return;

    captureCleanRef.current = true; // the clean baseline hash is captured on the render right after this state batch
    setEditBaselineFingerprint(serverFingerprintFromQuote(quote));
    setEditCleanHash(null);
    setPendingAttachmentRemovals([]);
    setWizardDraft(null);
    setWizardResume(null);
    setRecoveredDraftInfo(null);
    setNewDraftUuid(null);
    presentationSourceRef.current = 'server'; // Task 16: the saved presentation of this quote is loaded by presentationEditor
    presentationEditor.cancelCopy();
    setQuotePresentation(createPristinePresentation());
    setEditingQuoteId(quote.id);
    setIsCreatingQuote(false);
    setClientName(quote.clients?.company_name || '');
    setClientEmail(quote.clients?.email || '');
    setClientPhone(quote.clients?.phone || '');
    setClientType(quote.client_type || quote.clients?.client_type || '');
    setClientTaxId(quote.clients?.tax_id || '');
    setClientAddress(quote.clients?.address || '');
    setQuoteSubject(quote.subject || quote.quote_subject || '');
    setAttnName(quote.attn_name || '');
    setAttnRole(quote.attn_role || '');
    setProjectName(quote.project_name || '');
    // חוק ברזל (§168 - Project/Section hierarchy, 30.C): sections נטענות
    // עם key===id (מזהה-הצטרפות אמיתי ויציב, ר' mapQuoteItemToFormItem
    // למעלה שכבר ממפה item.section_id ל-section_key בדיוק לאותו ערך).
    setSections((quote.quote_sections || [])
      .slice()
      .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
      .map(s => ({ key: s.id, id: s.id, name: s.name, sort_order: s.sort_order || 0, repeat_count: normalizeRepeatCount(s.repeat_count),
        // 2026-11-13: the group word and the parent heading reopen as saved (key === id, so a parent's key is its id); without the kind
        // the next save sent kind: null and erased it ("דירה" became "חלק")
        ...(s.kind ? { kind: s.kind } : {}), ...(s.parent_section_id ? { parent_key: s.parent_section_id } : {}) })));
    setQuoteStructureMode(inferStructureModeFromQuote(quote));
    setMeasuredQuoteEntry(false); setShowAiQuoteDraft(false); // Task 21: an existing quote is never a fresh measured / AI entry

    const quoteCurr = quote.currency || (isLocalIsraeliBusiness ? 'ILS' : (currency || 'USD'));
    setCurrency(quoteCurr);

    setQuoteStatus(quote.status ? quote.status.charAt(0).toUpperCase() + quote.status.slice(1) : 'Draft');
    setValidUntil(quote.valid_until || '');
    setDiscount(quote.discount || ''); 

    let editTerms = quote.terms || (isHebrew ? DEFAULT_TERMS_HEB : DEFAULT_TERMS_ENG);
    let editNotes = quote.notes || '';
    let editWarranty = quote.warranty || '';

    setTerms(editTerms);
    setNotes(editNotes);
    setWarranty(editWarranty);

    if (quote.quote_items && quote.quote_items.length > 0) {
      // שומרים את ה-id האמיתי של כל quote_item בזמן טעינת עריכה - זהו המזהה
      // היחיד שמאפשר בהמשך (handleSaveQuote) לבצע UPDATE ממוקד ובטוח של
      // description בלבד על עריכה לא-פיננסית, בלי DELETE+INSERT ובלי להסתמך
      // על סדר המערך. פריטים חדשים שנוספים אחר-כך (addItem/מקטלוג) נשארים
      // בלי id בכוונה - הוספת/הסרת פריט היא ממילא שינוי פיננסי.
      // Overnight Test Hardening + Priority-1 Completion Pack, Night Task B
      // (2026-09-16): quote.quote_items comes straight from the fetch with
      // no guaranteed row order (Postgres/PostgREST never promises one
      // without an explicit ORDER BY) - sections (above) and each item's
      // own measurements (mapQuoteItemToFormItem) were already correctly
      // sorted by sort_order before this task; the items array itself was
      // the one remaining unsorted spot, the exact root cause of a real,
      // reproduced item-order flip after edit/resave/refetch. Same
      // established sort pattern as sections/measurements - no new sort
      // semantics invented.
      setItems(quote.quote_items
        .slice()
        .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
        .map(item => mapQuoteItemToFormItem(item, { keepId: true })));
    } else {
      setItems([{ description: '', quantity: '1', unit_price: '', isFromCatalog: false }]);
    }

    const { data: attData } = await supabase.from('quote_attachments').select('*').eq('quote_id', quote.id);
    setQuoteFiles(attData ? attData.map(f => ({ ...f, size: f.file_size })) : []);

    window.scrollTo({ top: 0, behavior: 'smooth' });
    setStatusMsg({ text: isHebrew ? `עורך הצעה ${formatQuoteFallback(quote)}…` : `Editing Quote ${formatQuoteFallback(quote)}...`, type: 'success' });
  };

  // Owner console 2026-11-05 (typed, L-07 / L-09 / L-29): "עריכה חכמה" from the quote row - open THIS quote for editing and immediately
  // open the smart-quote AI dialog pointed at it (the dialog's edit copy names the quote and adds the AI's lines to it). A signed /
  // approved quote is immutable: handleEditClick shows the blocker and no dialog opens.
  const handleAiEditClick = async (quote) => {
    // L-05 (Owner console 2026-10-25; release B 2026-11-06): SMART PACK is checked at the click, before the quote or the dialog opens
    if (!smartPackAllowed) { setLockedCapability('smart_pack'); return; }
    if (isQuoteImmutable(quote)) { handleEditClick(quote); return; }
    await handleEditClick(quote);
    setShowAiQuoteDraft(true);
  };

  // חוק ברזל (תיקון בעלים מאושר): setActiveTab('main') נוסף כאן כי ה-CTA
  // "הצעת מחיר חדשה" הוא פעולת-על גלובלית של הדשבורד, נגישה מתוך כל טאב
  // (Clients/Finances/Settings/Catalog) - אך טופס ההצעה עצמו מוצג רק תחת
  // activeTab === 'main' (ר' showQuoteForm למטה). בלי השורה הזו, לחיצה
  // מטאב שאינו 'main' עדכנה state פנימי (isCreatingQuote) בלי לרנדר שום
  // דבר גלוי - זה היה הפער שדווח ותוקן כאן, לא מומש טופס נפרד/כפול.
  // ONE reset for every "start clean" path (new quote / cancel / after save / logout / account switch). Previously each path
  // re-listed the fields by hand and two of them forgot quoteStatus and quoteStructureMode (state leaked between quotes).
  // Task 27: the work date follows the open editor - an existing quote loads its saved value, a new quote starts empty. A late answer for
  // a previous editor is ignored (token). 'unavailable' (no table on this server) and 'error' (value unknown) disable the field.
  useEffect(() => {
    const token = ++serviceScheduleTokenRef.current;
    serviceScheduleBaselineRef.current = { date: '', time: '' };
    setServiceSchedule({ date: '', time: '' });
    const uid = session?.user?.id;
    if (!uid || (!editingQuoteId && !isCreatingQuote)) { setServiceScheduleState('ready'); return; }
    if (!editingQuoteId && serviceScheduleAvailableRef.current !== null) { setServiceScheduleState(serviceScheduleAvailableRef.current ? 'ready' : 'unavailable'); return; }
    setServiceScheduleState(editingQuoteId ? 'loading' : 'ready');
    (async () => {
      const r = editingQuoteId ? await loadServiceSchedule(supabase, uid, editingQuoteId) : await probeServiceSchedule(supabase, uid);
      if (token !== serviceScheduleTokenRef.current) return;
      if (r.ok) {
        serviceScheduleAvailableRef.current = true;
        if (editingQuoteId) { serviceScheduleBaselineRef.current = r.value; setServiceSchedule(r.value); }
        setServiceScheduleState('ready');
      } else if (r.error.code === 'unavailable') { serviceScheduleAvailableRef.current = false; setServiceScheduleState('unavailable'); }
      else setServiceScheduleState(editingQuoteId ? 'error' : 'ready');
    })();
  }, [editingQuoteId, isCreatingQuote, session?.user?.id]);

  const resetQuoteFormFields = () => {
    // Codex F18: a new quote starts in the business currency, never the last opened quote's
    const pr = getPristineQuoteFormState({ defaultTerms, defaultWarranty, isLocalIsraeliBusiness, currency: businessCurrencyRef.current || businessCurrency || currency });
    setClientName(pr.clientName); setClientEmail(pr.clientEmail); setClientPhone(pr.clientPhone); setClientType(pr.clientType);
    setClientTaxId(pr.clientTaxId); setClientAddress(pr.clientAddress); setQuoteSubject(pr.quoteSubject); setAttnName(pr.attnName);
    setAttnRole(pr.attnRole); setValidUntil(pr.validUntil); setDiscount(pr.discount); setCurrency(pr.currency);
    setTerms(pr.terms); setWarranty(pr.warranty); setNotes(pr.notes); setQuoteFiles([]); setItems(pr.items); setSections(pr.sections);
    setProjectName(pr.projectName); setQuoteStatus(pr.quoteStatus); setQuoteStructureMode(pr.quoteStructureMode);
    setPendingAttachmentRemovals([]); setWizardDraft(null); setWizardResume(null); setEditBaselineFingerprint(null); setEditCleanHash(null);
    setItemWizardState(null);
    setQuotePresentation(createPristinePresentation()); presentationSourceRef.current = 'server'; presentationEditor.cancelCopy();
    setMeasuredQuoteEntry(false); setShowAiQuoteDraft(false);
  };

  // Owner 2026-10-25 (typed L-15 + L-01): what is STORED in business_settings (the gate reads it, never unsaved typing) and the unsaved
  // changes of the Settings form (a warning before leaving it, and leaving without saving puts the stored values back)
  const savedSettingsRef = useRef(null);
  function rememberSavedSettings(row) {
    savedSettingsRef.current = { name: row?.business_name ?? '', taxId: row?.tax_id ?? '', email: row?.email ?? '', phone: row?.phone ?? '',
      address: row?.address ?? '', logo: row?.logo_url ?? '', terms: row?.default_terms ?? '', warranty: row?.default_warranty ?? '',
      currency: row?.currency ?? '', domain: row?.professional_domain ?? '',
      // Codex R08 (Owner 2026-10-29, L-01/L-15): the STORED business email, kept apart from the form baseline above (which shows the
      // sign-in email when none is stored) - the business-details gate reads only what is really saved
      storedEmail: row?.email ?? '', countryCode: countryCodeOf(row?.country) };
  }
  const savedProfile = () => {
    const s = savedSettingsRef.current || {};
    return { phone: s.phone ?? '', taxId: s.taxId ?? '', name: s.name ?? '', email: s.storedEmail ?? '' };
  };
  // Codex F17: every field the form saves (utils/settingsBaseline.js)
  const settingsDirty = activeTab === 'settings' && settingsFormDirty({ name: bizName, taxId: bizTaxId, phone: bizPhone, address: bizAddress, logo: bizLogoUrl,
    email: bizEmail, terms: defaultTerms, warranty: defaultWarranty, currency: settingsCurrency, domain: professionalDomain, country: bizCountryCode }, savedSettingsRef.current, { isLocalIsraeliBusiness });
  const revertUnsavedSettings = () => {
    const s = savedSettingsRef.current;
    if (!s) return;
    setBizName(s.name || 'TEKANGO'); setBizTaxId(s.taxId || ''); setBizPhone(s.phone || ''); setBizAddress(s.address || ''); setBizLogoUrl(s.logo || '');
    setBizEmail(s.email ?? '');
    setDefaultTerms(s.terms || ''); setDefaultWarranty(s.warranty || ''); setProfessionalDomain(s.domain || '');
    if (s.currency) setSettingsCurrency(s.currency);
    setBizCountryCode(s.countryCode || '');
  };
  const leaveSettingsMsg = isHebrew ? 'יש שינויים בהגדרות העסק שלא נשמרו. לצאת בלי לשמור?' : 'Your business settings have unsaved changes. Leave without saving?';
  // Owner 2026-10-26 (typed L-01 / L-15 approval): the app's own question (pending until answered); "leave" undoes the unsaved edits
  const mayLeaveSettings = () => {
    if (!settingsDirty) return true;
    return askConfirm(leaveSettingsMsg, isHebrew, leaveLabels(isHebrew)).then((ok) => {
      if (ok) revertUnsavedSettings();
      return ok;
    });
  };
  // Owner console 2026-10-25, typed: "מאשר שינוי ב-L-15, L-01, L-09: חזרה במסכי המשנה ובעורך לפי ההמלצה" - an open settings sub-screen
  // (Reminders / Sharing & thank-you / Business card) registers its own unsaved-changes question; every way out asks it first
  const subLeaveGuardRef = useRef(null);
  const registerLeaveGuard = useCallback((fn) => { subLeaveGuardRef.current = fn; return () => { if (subLeaveGuardRef.current === fn) subLeaveGuardRef.current = null; }; }, []);
  const mayLeaveSettingsScreen = () => andAllowed(subLeaveGuardRef.current ? subLeaveGuardRef.current() : true, mayLeaveSettings);

  // Owner 2026-10-24 (typed L-15, Doron's report: "after I finished the quote it sent me to the business details - why not earlier?
  // and after filling them it did not return me to the quote"): the business details a quote needs (phone, tax id) are asked BEFORE a new
  // quote opens, and after they are saved in Settings the user returns to where they were (the new quote, or the quote being saved).
  const profileResumeRef = useRef(null);
  // leaving Settings without completing them forgets the pending return (a later settings save never opens a quote by surprise)
  useEffect(() => { if (activeTab !== 'settings') profileResumeRef.current = null; }, [activeTab]);
  // Owner 2026-11-11 (finding 1, option ב; typed L-15): the missing details are asked in a small window ON this screen (no trip to
  // Settings, so no stale "back to Business settings" either - finding 41); "Continue" saves them and resumes where the user was.
  // gateMessage stays the one rule's message (it is no longer shown: the window lists the same fields).
  const [profileGate, setProfileGate] = useState(null); // { missing, resume }
  const openProfileGate = (gateMessage, resume) => {
    const missingProfile = getMissingBusinessProfileFields({ ...savedProfile(), isLocalIsraeliBusiness });
    if (missingProfile.includes('phone')) publishBlocker('PROFILE_MISSING_PHONE', { scope: 'profile' });
    if (missingProfile.includes('taxId')) publishBlocker('PROFILE_MISSING_TAX_ID', { scope: 'profile' });
    if (!missingProfile.length || !gateMessage) return;
    setProfileGate({ missing: missingProfile, resume });
  };
  const saveProfileFromGate = async (f) => {
    if (!settingId) return false;
    const patch = {
      ...(f.phone !== undefined ? { phone: f.phone } : {}), ...(f.taxId !== undefined ? { tax_id: f.taxId } : {}),
      ...(f.name !== undefined ? { business_name: f.name } : {}), ...(f.email !== undefined ? { email: f.email } : {}),
    };
    if (!Object.keys(patch).length) return false;
    const { error } = await supabase.from('business_settings').update(patch).eq('id', settingId);
    if (error) return false;
    if (f.phone !== undefined) setBizPhone(f.phone);
    if (f.taxId !== undefined) setBizTaxId(f.taxId);
    if (f.name !== undefined) setBizName(f.name);
    if (f.email !== undefined) setBizEmail(f.email);
    const s = savedSettingsRef.current || {};
    savedSettingsRef.current = { ...s, ...(f.phone !== undefined ? { phone: f.phone } : {}), ...(f.taxId !== undefined ? { taxId: f.taxId } : {}),
      ...(f.name !== undefined ? { name: f.name } : {}), ...(f.email !== undefined ? { email: f.email, storedEmail: f.email } : {}) };
    resolveBlockers(['PROFILE_MISSING_PHONE', 'PROFILE_MISSING_TAX_ID']);
    const resume = profileGate?.resume || null;
    setProfileGate(null);
    if (resume?.kind === 'new_quote') {
      const open = resume.variant === 'ai' ? handleCreateAiQuoteClick : resume.variant === 'file' ? handleCreateFileQuoteClick : resume.variant === 'structured' ? handleCreateStructuredQuoteClick : resume.variant === 'template' ? handleCreateTemplateQuoteClick : handleCreateNewQuoteClick;
      open();
    } else if (resume?.kind === 'resume_save') {
      setStatusMsg({ text: isHebrew ? 'פרטי העסק נשמרו. אפשר לשמור את ההצעה עכשיו.' : 'Business details saved. You can save your quote now.', type: 'success' });
    }
    return true;
  };
  const profileFocusRef = useRef(null);
  useEffect(() => {
    if (activeTab !== 'settings' || alertModalMsg || !profileFocusRef.current) return undefined;
    const target = profileFocusRef.current;
    profileFocusRef.current = null;
    const timer = window.setTimeout(() => {
      const el = document.getElementById(`pf-settings-${target}`);
      if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); const input = el.querySelector('input, textarea, select'); if (input) input.focus({ preventScroll: true }); }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [activeTab, alertModalMsg]);
  const handleCreateNewQuoteClick = (variant) => {
    if (free10Blocked()) return false; // checked BEFORE anything opens or is created; nothing is inserted on a click
    // the business details are checked before the editor opens (only once the settings are loaded; the save keeps its own check)
    if (settingId) {
      const gateMessage = getBusinessProfileGateMessage({ ...savedProfile(), isLocalIsraeliBusiness, isHebrew });
      if (gateMessage) {
        openProfileGate(gateMessage, { kind: 'new_quote', variant: typeof variant === 'string' ? variant : 'plain' });
        return false;
      }
    }
    setActiveTab('main');
    setIsCreatingQuote(true);
    setEditingQuoteId(null);
    resetQuoteFormFields();
    setNewDraftUuid(newDraftId());
    setRecoveredDraftInfo(null);
    setQuoteFlowStep('client');
    setSavedScreen(null);
    setPendingStartSource(null);
    return true;
  };
  // the client step's "להמשך" (or "עריכת הלקוח"); the source the user chose at the start window opens on the work screen
  const handleQuoteFlowStep = (step) => {
    setQuoteFlowStep(step);
    if (step === 'editor' && pendingStartSource) {
      if (pendingStartSource === 'ai') setShowAiQuoteDraft(true);
      else if (pendingStartSource === 'file') setShowFileQuote(true);
      else if (pendingStartSource === 'template') setTemplateDialog('pick');
      setPendingStartSource(null);
    }
  };

  // New-quote menu choices (sidebar row, toolbar, mobile bottom-row sheet). All start from the SAME reset as handleCreateNewQuoteClick:
  //  - measured / profession-aware: marked as a measured entry so the item wizard leads with a measurement method (Task 21). Owner round 1
  //    (2026-10-15, Codex spec A1): it opens as ONE simple list - no rooms / units first; grouping stays an optional link in the form
  //  - AI smart quote (Task 21): the blank quote form plus the AI quote-draft dialog (describe the job -> reviewable draft items the user
  //    applies explicitly to the unsaved form; nothing is saved, issued or sent)
  const handleCreateStructuredQuoteClick = () => {
    if (handleCreateNewQuoteClick('structured') === false) return;
    setMeasuredQuoteEntry(true);
  };
  const handleCreateAiQuoteClickRef = useRef(null);
  const handleCreateFileQuoteClickRef = useRef(null);
  const handleCreateAiQuoteClick = () => {
    // L-05 (2026-10-25): before any form or dialog opens; a Free account at its end sees the Free-10 window first (SMART PACK rides on the package)
    if (!smartPackAllowed) { if (!free10Blocked()) setLockedCapability('smart_pack'); return; }
    if (handleCreateNewQuoteClick('ai') === false) return;
    setPendingStartSource('ai'); // 2026-11-12: opens after the client step
  };
  handleCreateAiQuoteClickRef.current = handleCreateAiQuoteClick;
  // Owner console 2026-11-03 (typed approval incl. L-05, L-17, L-23): "quote from a file" is SMART PACK - the same click-time guard as the AI quote
  const handleCreateFileQuoteClick = () => {
    if (!smartPackAllowed) { if (!free10Blocked()) setLockedCapability('smart_pack'); return; }
    if (handleCreateNewQuoteClick('file') === false) return;
    setPendingStartSource('file'); // 2026-11-12: opens after the client step
  };
  handleCreateFileQuoteClickRef.current = handleCreateFileQuoteClick;
  // the reviewed lines from the file dialog: ONLY the owner's own lines and prices join the form (the untouched blank row is replaced);
  // the subject is never filled from another business's document. Nothing is saved.
  // Owner console 2026-11-10 (G8 "א"): rows from the smart quote / smart edit / a file carry a screen-only review mark (never saved -
  // the save builds its rows field by field); a line that came without a billing unit is marked too
  const markForReview = (drafted, lines) => drafted.map((it, i) => ({ ...it, _review: true, ...(lines && lines[i] && !lines[i].unit ? { _noUnit: true } : {}) }));
  const applyFileQuoteLines = (lines) => {
    const drafted = markForReview(draftLinesToQuoteItems(lines), lines);
    setItems((prev) => [...prev.filter((it) => !isUntouchedPlaceholderItem(it)), ...drafted]);
    setShowFileQuote(false);
  };
  // The user's explicit "add to quote" in the AI draft dialog: the chosen lines join the form's real items (the untouched blank row is
  // replaced, as handleAddFromCatalog does), and the suggested subject fills the subject only while it is still empty. Nothing is saved.
  // Owner console 2026-11-06 (release B): the open quote the AI may change - taken when the request is sent (its lines by ref, never a
  // price), kept to apply the reviewed changes to exactly those lines
  const aiSnapshotRef = useRef({ real: [] });
  const [aiCurrentQuote, setAiCurrentQuote] = useState(null);
  const requestAiDraftForForm = (description) => {
    const s = aiQuoteSnapshot(items, notes, discount, (it) => !isUntouchedPlaceholderItem(it) && !it._localExample);
    aiSnapshotRef.current = s;
    setAiCurrentQuote(s.empty ? null : s.snapshot);
    // 2026-11-13 (Owner: the headings are a TREE, typed and voice alike): a new quote asks for the tree - also after a structure choice or
    // existing headings (the AI headings are appended, never replacing what is there)
    return requestAiQuoteDraft(supabase, description, s.empty ? { structure: true, tree: true } : { quote: s.snapshot });
  };
  const applyAiQuoteDraft = (lines, subject, changes = [], places = []) => {
    let drafted = markForReview(draftLinesToQuoteItems(lines), lines);
    // 2026-11-12 (unified quote, spec 5): the suggested places become groups (only while the quote has none): identical = one group × N,
    // otherwise N groups; a line's work goes to the first group of its place (the "copy from the first" button fills the others)
    if (Array.isArray(places) && places.length && places.some((p) => p && 'parent' in p)) {
      // 2026-11-13 (tree): new headings appended after the existing ones, nested; each line in its own deepest heading; no × N
      const built = aiPlacesToSections(places, lines, drafted, sections || [], { isHebrew, stamp: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}` });
      drafted = built.items;
      setSections((prev) => [...(prev || []), ...built.sections]);
      setQuoteStructureMode('divided');
    } else if (Array.isArray(places) && places.length && !(sections || []).length) {
      const stamp = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const firstKey = new Map();
      const fresh = [];
      for (const p of places) {
        const n = Math.max(1, Math.min(20, Number(p.count) || 1));
        const one = p.identical === 'yes' || n === 1;
        const count = one ? 1 : n;
        for (let i = 0; i < count; i += 1) {
          const key = `tmp_section_${stamp}_${fresh.length}`;
          if (i === 0) firstKey.set(p.key, key);
          fresh.push({ key, kind: p.kind, sort_order: fresh.length,
            name: one ? (p.name || (n > 1 ? groupWord(p.kind, isHebrew) : defaultGroupName(p.kind, 0, isHebrew))) : defaultGroupName(p.kind, i, isHebrew),
            ...(one && n > 1 ? { repeat_count: n } : {}) });
        }
      }
      const only = places.length === 1 ? firstKey.get(places[0].key) : null;
      drafted = drafted.map((it, i) => ({ ...it, section_key: firstKey.get(lines[i] && lines[i].place) || only || null }));
      setSections(fresh);
      setQuoteStructureMode('divided');
    }
    const real = aiSnapshotRef.current?.real || [];
    const updates = new Map(); const deletes = new Set();
    for (const ch of changes) {
      const target = real[ch.ref - 1];
      if (!target) continue;
      if (ch.kind === 'update') updates.set(target, ch);
      if (ch.kind === 'delete') deletes.add(target);
    }
    setItems((prev) => {
      const kept = prev.filter((it) => !deletes.has(it)).map((it) => (updates.has(it) ? applyDraftUpdateToItem(it, updates.get(it)) : it));
      const next = [...kept.filter((it) => !isUntouchedPlaceholderItem(it)), ...drafted];
      return next.length ? next : [{ description: '', quantity: '1', unit_price: '', isFromCatalog: false }];
    });
    const notesChange = changes.find((ch) => ch.kind === 'notes');
    if (notesChange) setNotes((prev) => applyDraftNotes(prev, notesChange));
    const discountChange = changes.find((ch) => ch.kind === 'discount');
    if (discountChange) setDiscount(String(discountChange.percent));
    if (subject) setQuoteSubject((prev) => (String(prev || '').trim() ? prev : subject));
    setShowAiQuoteDraft(false);
  };

  // Task 27 (spec §6): start a NEW quote from a saved template. The Free-10 check runs before the picker opens and again through the
  // normal new-quote path; the template fills only items / sections / texts / presentation - never a customer, number, status or date.
  // 2026-11-12 (unified quote, spec 1 row 2): "מתבנית שמורה" starts like every new quote (the Free-10 check and the business details
  // first); the choice is remembered and the template picker opens right after the client step, filling this open quote
  const handleCreateTemplateQuoteClick = () => {
    if (handleCreateNewQuoteClick('template') === false) return;
    setPendingStartSource('template');
  };

  // Owner console 2026-10-23 ("פופאפ של פעם ביום ... לזהות איפה המשתמש נמצא ולהציע לו ... את התוספת שיכולה לסייע לו"; a small corner card,
  // at most once a day; "ליישם את זה ישר באתר החי"): the daily tip. Only on the quotes list with nothing else open, a quiet moment after
  // arriving there; the tip is chosen from the account's own state (src/utils/dailyTips.js). The per-user "seen / today / off" state lives
  // in this browser only; when the browser storage is unavailable no tip is shown at all (it could never be counted as seen).
  const [dailyTip, setDailyTip] = useState(null);
  const tipUserId = session?.user?.id || null;
  const tipQuiet = !!tipUserId && activeTab === 'main' && !showQuoteForm && !customerTwin && !showPricingModal && !templateDialog && !showAiQuoteDraft && !showFileQuote && !showMobileNewQuoteMenu;
  useEffect(() => {
    if (!tipQuiet || dailyTip) return undefined;
    const timer = setTimeout(() => {
      let state;
      try { state = parseTipState(window.localStorage.getItem(tipStorageKey(tipUserId))); } catch { return; }
      const today = deviceCalendarDate();
      const tip = pickDailyTip({
        quotesCount: quotes.length, unsentQuote: firstUnsentQuote(quotes), voice: voiceSupported(),
        mobile: typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 768px)').matches,
        installable: canOfferInstall(),
      }, state, today);
      if (!tip) return;
      // Owner console 2026-10-23, typed: "מאשר שינוי ב-L-17: כל הפריטים בפעמון ממוינים מהחדש לישן, וטיפ בדיקת הלקוח מציין את ההצעה ופותח אותה": the Customer Twin tip remembers THE quote it shows (its button and its bell item open that quote)
      const tipQuote = tip.action === 'twin' ? firstUnsentQuote(quotes) : null;
      const info = { at: new Date().toISOString(), quoteId: tipQuote?.id || null, quoteLabel: tipQuoteLabel(tipQuote) };
      try { window.localStorage.setItem(tipStorageKey(tipUserId), JSON.stringify(markTipShown(state, tip.id, today, info))); } catch { return; }
      setDailyTip({ ...tip, quoteId: info.quoteId, quoteLabel: info.quoteLabel });
    }, 4000);
    return () => clearTimeout(timer);
  }, [tipQuiet, tipUserId, quotes, dailyTip]);
  const runDailyTip = (tip) => {
    setDailyTip(null);
    // the quote the tip named while it is still unsent; otherwise the first unsent one
    if (tip.action === 'twin') { const q = firstUnsentQuote(quotes.filter((x) => x && x.id === tip.quoteId)) || firstUnsentQuote(quotes); if (q) setCustomerTwin({ mode: 'list', quote: q }); }
    else if (tip.action === 'smart_quote') handleCreateAiQuoteClick();
    else if (tip.action === 'file_quote') handleCreateFileQuoteClick(); // Owner console 2026-11-03: the file tip opens the file dialog (same guard)
    else if (tip.action === 'chat') openAiChat();
    else if (tip.action === 'templates') handleCreateTemplateQuoteClick();
    else if (tip.action === 'install') runInstallApp();
  };
  // Owner console 2026-11-04 (typed: "מאשר את תוכנית ההתקנה, כולל שינוי ב-L-11 ו-L-17"): Chrome's own install window when the browser
  // offered one; otherwise (iPhone / iPad, other browsers) the short explanation. Nothing is offered once the site runs from the icon.
  const [installSheet, setInstallSheet] = useState(null);
  const runInstallApp = async () => {
    const r = await startInstall();
    if (r.result === 'explain') setInstallSheet(r.steps);
  };
  const turnDailyTipsOff = () => {
    setDailyTip(null);
    try { const k = tipStorageKey(tipUserId); window.localStorage.setItem(k, JSON.stringify(turnTipsOff(parseTipState(window.localStorage.getItem(k))))); } catch { /* nothing stored */ }
  };
  // Owner console 2026-10-23 (typed L-11 + L-17): "טיפ יומי שנסגר נשמר בפעמון כנקרא למשך 30 יום עם אותו כפתור פעולה" - the tips already
  // shown (and no longer on screen) join the bell's announcements as read items; the bell's button runs the card's own action here
  const [tipBellState, setTipBellState] = useState(null);
  useEffect(() => {
    if (!tipUserId) { setTipBellState(null); return; }
    try { setTipBellState(parseTipState(window.localStorage.getItem(tipStorageKey(tipUserId)))); } catch { setTipBellState(null); }
  }, [tipUserId, dailyTip]);
  // the install tip leaves the bell once the site runs from the home-screen icon (Owner console 2026-11-04)
  // Owner 2026-11-11 (finding 16): the SMART PACK item follows the account summary (included in the 7 free days, else its price)
  const bellAnnouncements = useMemo(() => {
    const smart = smartPackAnnouncementFor(accountSummary);
    return voiceAnnounce ? [VOICE_ASSISTANT_ANNOUNCEMENT, smart] : [smart];
  }, [voiceAnnounce, accountSummary]);
  const bellItemsWithTips = useMemo(() => [...bellAnnouncements, ...tipBellItems(tipBellState, dailyTip?.id || null).filter((it) => it.tipAction !== 'install' || canOfferInstall())], [bellAnnouncements, tipBellState, dailyTip]);
  // Owner console 2026-11-02 (typed: "מאשר בניית שלב 1: מסכי ימי החסד ומיילי החיוב שנכשל לפי ההחלטה מ-18/10, כולל שינוי ב-L-02, L-11, L-12, L-13 ו-L-15, עם ההמלצות בהחלטות 1, 2 ו-4, שחרור עד הלייב"): until the payment succeeds, whatever the reminder settings
  const bellPinnedItems = useMemo(() => { const item = billingBellItem(billingNotice); return item ? [item] : []; }, [billingNotice]);
  const runDailyTipRef = useRef(runDailyTip);
  runDailyTipRef.current = runDailyTip;
  useEffect(() => {
    const onTipAction = (e) => { if (e?.detail?.action) runDailyTipRef.current({ action: e.detail.action, quoteId: e.detail.quoteId || null }); };
    window.addEventListener(DAILY_TIP_ACTION_EVENT, onTipAction);
    return () => window.removeEventListener(DAILY_TIP_ACTION_EVENT, onTipAction);
  }, []);
  const handleUseTemplate = async (content) => {
    setTemplateDialog(null);
    const f = templateToFormState(content, () => `tmp_section_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
    if (!f) return;
    // Owner round 1 (Codex spec A5): prices kept in another currency are removed only after the user agrees - no exchange rate is invented
    let templateItems = f.items;
    if (templateCurrencyMismatch(f, currency)) {
      const ok = await askConfirm(isHebrew
        ? `התבנית שמורה ב-${f.currency}, וההצעה ב-${currency}. נעתיק את התיאורים והכמויות. המחירים יוסרו ותזינו אותם מחדש, כי אין כאן שער המרה. להמשיך בלי מחירים?`
        : `The template is saved in ${f.currency} and the quote is in ${currency}. Descriptions and quantities are copied; the prices are removed for you to enter again, as no exchange rate is used. Continue without prices?`, isHebrew,
        isHebrew ? { yes: 'להמשיך בלי מחירים' } : { yes: 'Continue without prices' });
      if (!ok) return;
      templateItems = withoutPrices(f.items);
    } else if (templateCurrencyUnknown(f)) {
      // R-20: saved before the template remembered its currency - the user decides whether the prices are in this quote's currency
      // Owner console 2026-10-26 (typed L-17 approval, Codex spec F-08): two named answers and an explicit Cancel - Escape / the backdrop /
      // Back cancel the whole template use (never "without prices")
      const choice = await askChoice(isHebrew
        ? `התבנית נשמרה לפני שנשמר בה המטבע של המחירים. להשתמש במחירים כמו שהם, ב-${currency}? אפשר גם להעתיק רק את התיאורים והכמויות, בלי מחירים.`
        : `This template was saved before it remembered the currency of its prices. Use the prices as they are, in ${currency}? You can also copy only the descriptions and quantities, without prices.`, isHebrew,
        { options: isHebrew ? [{ value: 'with', label: 'להשתמש במחירים' }, { value: 'without', label: 'בלי מחירים' }] : [{ value: 'with', label: 'Use the prices' }, { value: 'without', label: 'Without prices' }],
          cancel: isHebrew ? 'ביטול' : 'Cancel' });
      if (choice === null) return;
      if (choice === 'without') templateItems = withoutPrices(f.items);
    }
    // 2026-11-12 (unified quote, spec 1 row 2 / decision: a template never changes the chosen client type): the template fills the
    // quote that is already open after the client step. Prices with another VAT basis (or an unknown one) are used only after the user
    // chooses - the same question as the unit template; Cancel leaves the quote as it was
    const vatQ = unitTemplatePriceQuestions({ items: templateItems, currency: null, priceBasis: f.priceBasis }, { currency: null, isLocal: isLocalIsraeliBusiness, clientType });
    if (vatQ.basis) {
      const choice = await askChoice(vatQ.basis === 'unknown'
        ? (isHebrew ? 'בתבנית הזו לא נשמר אם המחירים כוללים מע״מ. להשתמש במחירים כמו שהם? אפשר גם להעתיק רק את התיאורים והכמויות, בלי מחירים.'
          : 'This template does not say whether its prices include VAT. Use the prices as they are? You can also copy only the descriptions and quantities, without prices.')
        : f.priceBasis === 'incl_vat'
          ? (isHebrew ? 'המחירים בתבנית כוללים מע״מ, וההצעה לפני מע״מ (לקוח עסקי). להשתמש במחירים כמו שהם? אפשר גם להעתיק בלי מחירים.'
            : 'The template\'s prices include VAT and this quote is before VAT (business client). Use the prices as they are? You can also copy without prices.')
          : (isHebrew ? 'המחירים בתבנית לפני מע״מ, וההצעה כוללת מע״מ (לקוח פרטי). להשתמש במחירים כמו שהם? אפשר גם להעתיק בלי מחירים.'
            : 'The template\'s prices are before VAT and this quote includes VAT (private client). Use the prices as they are? You can also copy without prices.'), isHebrew,
        { options: isHebrew ? [{ value: 'with', label: 'להשתמש במחירים' }, { value: 'without', label: 'בלי מחירים' }] : [{ value: 'with', label: 'Use the prices' }, { value: 'without', label: 'Without prices' }],
          cancel: isHebrew ? 'ביטול' : 'Cancel' });
      if (choice === null) return;
      if (choice === 'without') templateItems = withoutPrices(templateItems);
    }
    if (templateItems) setItems(templateItems);
    setSections(f.sections);
    setQuoteStructureMode(f.quoteStructureMode);
    if (f.quoteSubject) setQuoteSubject(f.quoteSubject);
    if (f.projectName) setProjectName(f.projectName);
    if (f.terms !== null) setTerms(f.terms);
    if (f.warranty !== null) setWarranty(f.warranty);
    if (f.notes !== null) setNotes(f.notes);
    if (f.presentation && hasServerContent(f.presentation)) { presentationSourceRef.current = 'local'; setQuotePresentation(f.presentation); }
  };

  // Owner console 2026-11-08 (stage 4 of the one quote builder, decision 6): a saved unit template adds ONE unit (count 1) with its rows at the end of the open quote - new keys, no ids, no price
  // link. Prices in another currency, or a VAT basis that differs from the chosen client type (or is unknown), are used only after the
  // user chooses; the existing client type is never changed (it is set from the template only when none was chosen yet).
  const handleAddUnitTemplate = async (content) => {
    setTemplateDialog(null);
    const u = unitTemplateToRows(content, () => `tmp_section_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
    if (!u) return;
    // the same plan rule as "duplicate unit": a measured row is reused only with professional reuse (L-05 keeps it open today)
    if (u.items.some((it) => it.pricing_unit) && !canUseCapability('professional_quote.reuse')) { setLockedCapability('professional_quote.reuse'); return; }
    let rows = u.items;
    const q = unitTemplatePriceQuestions(u, { currency, isLocal: isLocalIsraeliBusiness, clientType });
    const priceChoice = async (text) => {
      const choice = await askChoice(text, isHebrew,
        { options: isHebrew ? [{ value: 'with', label: 'להשתמש במחירים' }, { value: 'without', label: 'בלי מחירים' }] : [{ value: 'with', label: 'Use the prices' }, { value: 'without', label: 'Without prices' }],
          cancel: isHebrew ? 'ביטול' : 'Cancel' });
      if (choice === 'without') rows = withoutPrices(rows);
      return choice !== null;
    };
    if (q.currency === 'mismatch') {
      const ok = await askConfirm(isHebrew
        ? `היחידה שמורה ב-${u.currency}, וההצעה ב-${currency}. נעתיק את השורות והכמויות. המחירים יוסרו ותזינו אותם מחדש, כי אין כאן שער המרה. להמשיך בלי מחירים?`
        : `The unit is saved in ${u.currency} and the quote is in ${currency}. The rows and quantities are copied; the prices are removed for you to enter again, as no exchange rate is used. Continue without prices?`, isHebrew,
        isHebrew ? { yes: 'להמשיך בלי מחירים' } : { yes: 'Continue without prices' });
      if (!ok) return;
      rows = withoutPrices(rows);
    } else if (q.currency === 'unknown') {
      if (!(await priceChoice(isHebrew
        ? `ביחידה הזו לא נשמר המטבע של המחירים. להשתמש במחירים כמו שהם, ב-${currency}? אפשר גם להעתיק רק את השורות והכמויות, בלי מחירים.`
        : `This unit does not say the currency of its prices. Use the prices as they are, in ${currency}? You can also copy only the rows and quantities, without prices.`))) return;
    }
    const stillPriced = rows.some((it) => it.unit_price !== '' && it.unit_price != null);
    if (stillPriced && q.basis) {
      if (!(await priceChoice(q.basis === 'unknown'
        ? (isHebrew ? 'ביחידה הזו לא נשמר אם המחירים כוללים מע״מ. להשתמש במחירים כמו שהם? אפשר גם להעתיק רק את השורות והכמויות, בלי מחירים.'
          : 'This unit does not say whether its prices include VAT. Use the prices as they are? You can also copy only the rows and quantities, without prices.')
        : u.priceBasis === 'incl_vat'
          ? (isHebrew ? 'המחירים ביחידה כוללים מע״מ, וההצעה לפני מע״מ (לקוח עסקי). להשתמש במחירים כמו שהם? אפשר גם להעתיק בלי מחירים.'
            : 'The unit\'s prices include VAT and this quote is before VAT (business client). Use the prices as they are? You can also copy without prices.')
          : (isHebrew ? 'המחירים ביחידה לפני מע״מ, וההצעה כוללת מע״מ (לקוח פרטי). להשתמש במחירים כמו שהם? אפשר גם להעתיק בלי מחירים.'
            : 'The unit\'s prices are before VAT and this quote includes VAT (private client). Use the prices as they are? You can also copy without prices.')))) return;
    }
    // Owner console 2026-11-08 (restore item 14 of docs/CODEX_SPEC_DEFAULTS_AND_CHANGES_2026-11-08.md): adding a unit never sets the quote's
    // client type - the client type stays the user's choice (an empty one stays empty)
    // at the end of the quote (after the highest unit order); only the opening blank row with no unit is dropped
    setSections((prev) => [...(prev || []), { ...u.section, sort_order: (prev || []).reduce((m, s) => Math.max(m, Number(s.sort_order) || 0), -1) + 1 }]);
    setItems((prev) => [...(prev || []).filter((it) => !(isUntouchedPlaceholderItem(it) && !it.section_key)), ...rows]);
    setQuoteStructureMode('divided');
  };

  // PRODUCT_TRUTH_CAPABILITY: quote_duplicate
  const handleDuplicateQuote = async (quote) => {
    if (free10Blocked()) return; // a duplicate is a new quote
    setQuoteFlowStep('editor'); // 2026-11-12 (unified quote): an existing quote / draft / copy opens at the work screen
    setSavedScreen(null);
    setNewDraftUuid(newDraftId());
    setPendingAttachmentRemovals([]);
    setWizardDraft(null);
    setWizardResume(null);
    setRecoveredDraftInfo(null);
    setEditBaselineFingerprint(null);
    setEditCleanHash(null);
    setEditingQuoteId(null); 
    setIsCreatingQuote(true);
    // Task 16: the copy starts from the source quote's presentation (issued snapshot, else its draft) - never shared state
    presentationSourceRef.current = 'server';
    setQuotePresentation(createPristinePresentation());
    presentationEditor.copyFromQuote(quote.id);
    setClientName(quote.clients?.company_name || '');
    setClientEmail(quote.clients?.email || '');
    setClientPhone(quote.clients?.phone || '');
    setClientType(quote.client_type || quote.clients?.client_type || '');
    setClientTaxId(quote.clients?.tax_id || '');
    setClientAddress(quote.clients?.address || '');
    setQuoteSubject(quote.subject || quote.quote_subject || '');
    setAttnName(quote.attn_name || '');
    setAttnRole(quote.attn_role || '');
    
    // אם ההצעה המקורית הייתה ILS (למשל מלפני שהעסק סווג כ-International),
    // אין להעתיק זאת להצעה החדשה - מטבע לא חוקי לחשבון International.
    const originalDupCurr = (quote.currency || '').toUpperCase();
    const quoteCurr = isLocalIsraeliBusiness
      ? 'ILS'
      : (['USD', 'EUR', 'GBP'].includes(originalDupCurr) ? originalDupCurr : (currency || 'USD'));
    setCurrency(quoteCurr);

    setQuoteStatus('Draft');
    // Owner 2026-10-23: a duplicate never copies a validity date that has already passed (the new quote starts without one)
    setValidUntil(quote.valid_until && !isQuoteAcceptanceExpired(quote.valid_until, isLocalIsraeliBusiness ? 'Local' : 'International') ? quote.valid_until : '');
    setDiscount(quote.discount || '');

    let dupTerms = quote.terms || (isHebrew ? DEFAULT_TERMS_HEB : DEFAULT_TERMS_ENG);
    let dupNotes = quote.notes || '';
    // Item 23 Warranty: שכפול מעתיק את ה-warranty של הצעת המקור עצמה (בדיוק
    // כמו dupTerms למעלה), לא את ברירת המחדל הנוכחית של העסק - עקבי עם
    // סמנטיקת השכפול הקיימת עבור כל שדה עריכה אחר בהצעה המשוכפלת.
    let dupWarranty = quote.warranty || '';

    setTerms(dupTerms);
    setNotes(dupNotes);
    setWarranty(dupWarranty);
    setQuoteFiles([]);
    setProjectName(quote.project_name || '');

    // חוק ברזל (§168 - Project/Section hierarchy, 30.C, Advanced Reuse
    // §155.18 שורה F): שכפול-הצעה מקצועי - כל section מקבל tempKey חדש
    // לגמרי (לעולם לא סוחב id ישן, זהה לדפוס הקיים כבר לכל quote_item/
    // measurement משוכפלים), ומיפוי old-id→new-tempKey ממופה לכל item
    // ששייך אליו כדי שהמבנה ההיררכי (לא רק הפריטים עצמם) ישוכפל נכון
    // ויישאר עצמאי-לגמרי מהמקור.
    const oldSections = (quote.quote_sections || []).slice().sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    const sectionIdToNewKey = new Map();
    const newSections = oldSections.map((s, idx) => {
      const key = `tmp_section_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 8)}`;
      sectionIdToNewKey.set(s.id, key);
      return { key, name: s.name, sort_order: idx, repeat_count: normalizeRepeatCount(s.repeat_count),
        // 2026-11-13: the copy keeps each heading's kind (its parent is mapped below, once every new key exists)
        ...(s.kind ? { kind: s.kind } : {}), _parentId: s.parent_section_id || null };
    }).map(({ _parentId, ...s }) => (_parentId && sectionIdToNewKey.has(_parentId) ? { ...s, parent_key: sectionIdToNewKey.get(_parentId) } : s));
    setSections(newSections);
    // Owner console 2026-11-08 (stage 3 of the one quote builder, typed incl. L-09 / L-17): a duplicated quote keeps its unit counts and gets a NEW id for every shared-price group
    const priceLinkToNew = new Map();
    setQuoteStructureMode(inferStructureModeFromQuote(quote));
    setMeasuredQuoteEntry(false); setShowAiQuoteDraft(false); // Task 21: an existing quote is never a fresh measured / AI entry

    if (quote.quote_items && quote.quote_items.length > 0) {
      // Same missing-sort root cause and same fix as handleEditClick above -
      // quote.quote_items has no guaranteed fetch order.
      setItems(quote.quote_items
        .slice()
        .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
        .map(item => {
          const mapped = mapQuoteItemToFormItem(item, { keepId: false });
          mapped.section_key = item.section_id ? (sectionIdToNewKey.get(item.section_id) || null) : null;
          if (item.price_link_id) {
            if (!priceLinkToNew.has(item.price_link_id)) priceLinkToNew.set(item.price_link_id, newUuid());
            mapped.price_link_id = priceLinkToNew.get(item.price_link_id);
          }
          return mapped;
        }));
    } else {
      setItems([{ description: '', quantity: '1', unit_price: '', isFromCatalog: false }]);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setStatusMsg({ text: isHebrew ? 'ההצעה נטענה לשכפול.' : 'Quote loaded for duplication.', type: 'success' });
  };

  const handleCancelEdit = () => {
    setEditingQuoteId(null);
    setIsCreatingQuote(false);
    resetQuoteFormFields();
    setRecoveredDraftInfo(null);
    setNewDraftUuid(null);
    setStatusMsg({ text: isHebrew ? 'הפעולה בוטלה.' : 'Action cancelled.', type: 'success' });
  };

  // Cancel with unsaved work asks first; the durable draft is deleted ONLY after this explicit discard.
  const requestCancelEdit = async () => {
    if (quoteDraft.isDirty()) {
      const msg = isHebrew ? 'יש שינויים שלא נשמרו. לבטל ולמחוק את הטיוטה?' : 'You have unsaved changes. Discard them and delete the draft?';
      if (!(await askConfirm(msg, isHebrew, isHebrew ? { yes: 'למחוק את הטיוטה', no: 'להמשיך לערוך', danger: true } : { yes: 'Delete the draft', no: 'Keep editing', danger: true }))) return;
    }
    await quoteDraft.discard();
    handleCancelEdit();
    // Owner 2026-10-19 (Back everywhere): Cancel returns to the screen the editor was opened from
    inAppBack.returnToOrigin();
  };

  // Owner console 2026-10-19, typed: "מאשר שינוי ב-L-15 ואת תוכנית החזרה בכל המסכים" - the in-app back stack (src/hooks/useInAppBack.js)
  const leaveEditorMsg = isHebrew ? 'יש שינויים שלא נשמרו בהצעה. לעזוב את העורך? הטיוטה נשארת שמורה מקומית במכשיר הזה (לא בשרת).' : 'You have unsaved changes in this quote. Leave the editor? The draft stays stored locally on this device (not on the server).';
  const mayLeaveEditor = () => !quoteDraft.isDirty() || askConfirm(leaveEditorMsg, isHebrew, leaveLabels(isHebrew, 'editor'));
  // the sidebar / bottom row / More leave the editor through the same unsaved-work question as Back and the AI navigation
  // L-15 (Owner console 2026-10-22): a menu destination opens a clean screen - no Back button to the screen it was opened from
  // Owner 2026-10-24 (typed L-15, Doron's report): an unsaved quote kept alive behind another screen (e.g. Settings, opened for the
  // business details) asks too - the menu destination would otherwise drop it without a word
  // Owner console 2026-10-25, typed: "מאשר שינוי ב-L-15: כפתור חזרה בנייד לפי ההמלצה" - on a phone (the bottom-row layout) the Quotes
  // list is home: a menu screen gets "Back to Quotes" and the phone Back returns there; the desktop keeps the 22/10 clean screen
  const phoneHome = () => (typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 768px)').matches
    ? { key: 'main|||', tab: 'main', editor: false, editorAlive: false, settingsView: null, adminSection: null, adminUserId: null, search: '', status: 'All' }
    : null);
  // Owner 2026-10-26 (typed L-15 approval): each question may be the app's own window (pending) - the menu step runs once both said yes
  const guardedNav = (go) => whenAllowed(andAllowed(showQuoteForm ? mayLeaveEditor() : true, mayLeaveSettingsScreen), () => { inAppBack.startFresh(phoneHome()); go(); });
  const isAdminTab = String(activeTab).startsWith('admin');
  const navScreen = {
    key: [activeTab, showQuoteForm && activeTab === 'main' ? 'editor' : '', activeTab === 'settings' ? settingsView : '', isAdminTab ? `${adminSection}:${adminSelectedUserId || ''}` : ''].join('|'),
    tab: activeTab, editor: showQuoteForm && activeTab === 'main', editorAlive: showQuoteForm,
    settingsView: activeTab === 'settings' ? settingsView : null, adminSection, adminUserId: adminSelectedUserId,
    search: searchTerm, status: statusFilter,
    // L-15 / L-22 (Owner 2026-10-22): the Admin screen of an account that may not open it was never shown - never a Back target
    notBackTarget: activeTab === 'admin_clients' && !canAdmin,
  };
  const inAppBack = useInAppBack({
    enabled: hasSession,
    resetKey: session?.user?.id || null, // L-15 / L-22 (Owner 2026-10-22): another account = an empty Back history
    screen: navScreen,
    apply: (snap) => {
      if (String(snap.tab).startsWith('admin')) navigateToAdminSection(snap.adminSection, snap.adminUserId || null);
      else setActiveTab(snap.tab);
      if (snap.tab === 'settings') { setSettingsView(snap.settingsView || 'business'); setSettingsViewRequest({ view: snap.settingsView || 'business' }); }
      if (snap.tab === 'main') { setSearchTerm(snap.search || ''); setStatusFilter(snap.status || 'All'); }
    },
    closeTopWindow: (memo) => {
      if (showSignOutModal) { setShowSignOutModal(false); return true; }
      if (showMobileMoreMenu) { setShowMobileMoreMenu(false); return true; }
      // Owner 2026-10-25 (typed L-15, mobile Back): the phone's "New" sheet closes on Back too (a menu, not a dialog)
      if (showMobileNewQuoteMenu) { setShowMobileNewQuoteMenu(false); return true; }
      if (alertModalMsg) { setAlertModalMsg(null); return true; }
      if (pendingDelete) { setPendingDelete(null); return true; }
      if (editingClient || isCreatingClient) { setEditingClient(null); setIsCreatingClient(false); return true; }
      if (showPricingModal) { setShowPricingModal(false); return true; }
      if (closeTopDialogWithEscape(memo)) return true;
      // 2026-11-12 (unified quote): one step back - the work screen of a new quote returns to its client step (nothing is lost)
      if (showQuoteForm && isCreatingQuote && !editingQuoteId && quoteFlowStep === 'editor') { setQuoteFlowStep('client'); return true; }
      // the saved screen goes back to the list
      if (savedScreen && !showQuoteForm) { setSavedScreen(null); return true; }
      return false;
    },
    mayLeaveEditor,
    mayLeaveScreen: () => activeTab !== 'settings' || mayLeaveSettingsScreen(),
    leaveEditor: () => { setEditingQuoteId(null); setIsCreatingQuote(false); },
    onRoot: () => setShowSignOutModal(true),
    scrollRoot: () => mainScrollRef.current,
  });

  // ---- Durable drafts: restore / conflict handling (2026-09-21) ----
  // Owner console 2026-11-07: a quote that is really gone is named without its internal id (the user never sees system codes)
  const draftLabelFor = (q) => (q ? formatQuoteFallback(q) : '');

  const applyDraftPayload = (payload) => {
    const pr = getPristineQuoteFormState({ defaultTerms, defaultWarranty, isLocalIsraeliBusiness, currency: businessCurrencyRef.current || businessCurrency || currency });
    const g = (k) => (payload && payload[k] !== undefined && payload[k] !== null ? payload[k] : pr[k]);
    setClientName(g('clientName')); setClientEmail(g('clientEmail')); setClientPhone(g('clientPhone')); setClientType(g('clientType'));
    setClientTaxId(g('clientTaxId')); setClientAddress(g('clientAddress')); setQuoteSubject(g('quoteSubject')); setAttnName(g('attnName'));
    setAttnRole(g('attnRole')); setCurrency(g('currency')); setQuoteStatus(g('quoteStatus')); setValidUntil(g('validUntil')); setDiscount(g('discount'));
    setTerms(g('terms')); setWarranty(g('warranty')); setNotes(g('notes')); setProjectName(g('projectName'));
    setItems(Array.isArray(payload?.items) && payload.items.length ? payload.items : pr.items);
    setSections(Array.isArray(payload?.sections) ? payload.sections : []);
    setQuoteStructureMode(payload?.quoteStructureMode ?? null);
    // Task 16: a restored presentation with real content (style override / images) wins over the saved record; a pristine or
    // missing one (older schema, detail-only) hydrates from the server - an empty local value never shadows stored content.
    presentationEditor.cancelCopy();
    presentationSourceRef.current = hasServerContent(payload?.quotePresentation) || payload?.quotePresentation?.recordKnown === true ? 'local' : 'server';
    setQuotePresentation(normalizePresentationState(payload?.quotePresentation));
  };

  const openDraftEditor = async (uid, env, { quote = null, asCopy = false, copyLabel = '' } = {}) => {
    setQuoteFlowStep('editor'); // 2026-11-12 (unified quote): an existing quote / draft / copy opens at the work screen
    setSavedScreen(null);
    setActiveTab('main');
    applyDraftPayload(env.payload);
    const blobKey = env.mode === 'edit' ? `edit-${env.quoteId}` : env.draftId;
    let existing = [];
    if (env.mode === 'edit' && quote && !asCopy) {
      const { data: attData } = await supabase.from('quote_attachments').select('*').eq('quote_id', quote.id);
      existing = (attData || []).filter((f) => !(env.pendingAttachmentRemovals || []).includes(f.id)).map((f) => ({ ...f, size: f.file_size }));
    }
    const { files, missing } = await getBlobStore().restoreFiles(uid, blobKey, env.pendingAttachments);
    if (!asCopy) quoteDraft.adopt(files); // the restored files already live in IndexedDB under this draft
    setQuoteFiles([...existing, ...files.map((x) => x.file)]);
    setPendingAttachmentRemovals(asCopy ? [] : (env.pendingAttachmentRemovals || []));
    if (asCopy) {
      // never overwrite the changed saved quote: the recovered edit opens as a NEW quote (copy); the old edit-draft is retired
      quoteDraft.store.removeFor(uid, 'edit', env.quoteId);
      await getBlobStore().deleteDraft(uid, blobKey);
      setEditingQuoteId(null); setIsCreatingQuote(true); setNewDraftUuid(newDraftId());
      setEditBaselineFingerprint(null); setEditCleanHash(null);
    } else if (env.mode === 'edit') {
      captureCleanRef.current = false;
      setNewDraftUuid(null); setEditingQuoteId(quote.id); setIsCreatingQuote(false);
      setEditBaselineFingerprint(env.baseServerFingerprint); setEditCleanHash(env.cleanFormHash);
    } else {
      setEditingQuoteId(null); setIsCreatingQuote(true); setNewDraftUuid(env.draftId);
      setEditBaselineFingerprint(null); setEditCleanHash(null);
    }
    setWizardDraft(null);
    setWizardResume(env.wizard && env.wizard.open ? { ...env.wizard } : null);
    setRecoveredDraftInfo({
      updatedAt: env.updatedAt, mode: env.mode,
      missingAttachments: [...missing.map((m) => m.name), ...(env.attachmentsPersistFailed || [])],
      conflictCopy: asCopy ? { label: copyLabel } : null,
    });
  };

  const topDraftIsEdit = (uid) => {
    try { return quoteDraft.store.listForUser(uid)[0]?.envelope?.mode === 'edit'; } catch { return false; }
  };

  const runDraftRestore = async (uid) => {
    let list;
    try { list = quoteDraft.store.listForUser(uid); } catch { diagLog('draft-restore', { outcome: 'storage-error' }); return; }
    const top = list[0];
    if (!top) { diagLog('draft-restore', { outcome: 'none' }); return; }
    const env = top.envelope;
    const q = env.mode === 'edit' ? quotes.find((x) => x.id === env.quoteId) : null;
    const decision = decideRestore(env, q, { immutable: !!q && isQuoteImmutable(q) });
    diagLog('draft-restore', { outcome: decision });
    // Owner 2026-11-11 (finding 9, option ב): never open the editor by itself - the list shows the draft row; the click opens it
    if (decision === 'restore-new') { setPendingDraft({ env, quote: null }); return; }
    if (decision === 'restore-edit') { setPendingDraft({ env, quote: q }); return; }
    setDraftConflict({ envelope: env, quote: q || null, label: draftLabelFor(q, env), reason: decision === 'conflict-changed' ? 'changed' : (q ? 'immutable' : 'missing') });
  };

  const resolveDraftConflict = async (choice) => {
    const c = draftConflict; const uid = session?.user?.id;
    if (!c || !uid) return;
    setDraftConflict(null);
    if (choice === 'review') { await openDraftEditor(uid, c.envelope, { asCopy: true, copyLabel: c.label }); diagLog('draft-restore', { outcome: 'conflict-review-copy' }); return; }
    quoteDraft.store.removeFor(uid, 'edit', c.envelope.quoteId);
    await getBlobStore().deleteDraft(uid, `edit-${c.envelope.quoteId}`);
    diagLog('draft-restore', { outcome: choice === 'saved' ? 'conflict-use-saved' : 'conflict-discard' });
    if (choice === 'saved' && c.quote && !isQuoteImmutable(c.quote)) handleEditClick(c.quote);
  };

  const continuePendingDraft = async () => {
    const p = pendingDraft; const uid = session?.user?.id;
    if (!p || !uid) return;
    setPendingDraft(null);
    await openDraftEditor(uid, p.env, p.quote ? { quote: p.quote } : {});
  };
  const deletePendingDraft = async () => {
    const p = pendingDraft; const uid = session?.user?.id;
    if (!p || !uid) return;
    if (!(await askConfirm(isHebrew ? 'למחוק את הטיוטה שלא נשמרה? אי אפשר לשחזר אותה.' : 'Delete the unsaved draft? It cannot be restored.', isHebrew,
      isHebrew ? { yes: 'למחוק את הטיוטה', no: 'ביטול', danger: true } : { yes: 'Delete the draft', no: 'Cancel', danger: true }))) return;
    const env = p.env;
    quoteDraft.store.removeFor(uid, env.mode, env.mode === 'edit' ? env.quoteId : env.draftId);
    await getBlobStore().deleteDraft(uid, env.mode === 'edit' ? `edit-${env.quoteId}` : env.draftId);
    setPendingDraft(null);
    setStatusMsg({ text: isHebrew ? 'הטיוטה נמחקה.' : 'Draft deleted.', type: 'success' });
  };
  // Any editor that opens replaces the waiting row (the draft itself stays in storage until saved or deleted)
  useEffect(() => { if (showQuoteForm) setPendingDraft(null); }, [showQuoteForm]);

  // Explicit discard of a restored/current draft from the banner.
  const discardRecoveredDraft = async () => {
    if (!(await askConfirm(isHebrew ? 'למחוק את הטיוטה המשוחזרת ולבטל את העריכה?' : 'Delete the recovered draft and close the editor?', isHebrew,
      isHebrew ? { yes: 'למחוק את הטיוטה', no: 'ביטול', danger: true } : { yes: 'Delete the draft', no: 'Cancel', danger: true }))) return;
    await quoteDraft.discard();
    handleCancelEdit();
    // Owner 2026-11-11 (finding 9): an explicit draft delete says "the draft was deleted", never "the action was cancelled"
    setStatusMsg({ text: isHebrew ? 'הטיוטה נמחקה.' : 'Draft deleted.', type: 'success' });
  };

  // Restore ONLY after the authenticated identity is known and the quotes are loaded (isInitializing false), once per user.
  // Owner console 2026-11-07 (typed: "...ולתקן את החזרה להצעה קיימת אחרי רענון..."): isInitializing ends before the quotes list arrives
  // (loadData does not await fetchQuotes), so an EDIT draft did not find its quote and showed "no longer exists". An edit draft now waits
  // until the quotes list loaded successfully; a new-quote draft needs no list and restores at once.
  useEffect(() => {
    const uid = session?.user?.id;
    if (!uid || isInitializing) return;
    if (restoreAttemptedForRef.current === uid) return;
    allowDraftWrites(uid);
    if (!showQuoteForm && dataLoad.quotes !== 'ok' && topDraftIsEdit(uid)) return; // the quotes list is still loading
    restoreAttemptedForRef.current = uid;
    if (showQuoteForm) return; // an editor is already open in memory (e.g. re-login after expiry): nothing to restore over it
    runDraftRestore(uid);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user?.id, isInitializing, dataLoad.quotes]);

  // Account switch on a still-mounted dashboard: never render or persist the previous user's editor for the new user.
  useEffect(() => {
    const uid = session?.user?.id || null;
    if (uid && editorOwnerRef.current && editorOwnerRef.current !== uid) {
      setEditingQuoteId(null); setIsCreatingQuote(false); resetQuoteFormFields();
      setRecoveredDraftInfo(null); setDraftConflict(null); setNewDraftUuid(null);
      editorOwnerRef.current = null; restoreAttemptedForRef.current = null;
    } else if (uid && showQuoteForm) {
      editorOwnerRef.current = uid;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user?.id, showQuoteForm]);

  // TTL (30 days) + corruption sweep; also purges the IndexedDB blobs of every draft it removes.
  useEffect(() => {
    if (!session?.user?.id) return;
    try {
      const { entries } = quoteDraft.store.cleanupExpired();
      entries.forEach((e) => getBlobStore().deleteDraft(e.userId, e.draftId));
    } catch { /* never break the dashboard for housekeeping */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user?.id]);

  useEffect(() => {
    if (!showQuoteForm) return;
    const r = quoteDraft.store.probe();
    setDraftStorageProbe(r.ok ? null : r.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showQuoteForm]);

  // Edit mode: capture the "clean" form hash once, on the first render after the server values were loaded into the editor.
  useEffect(() => {
    if (captureCleanRef.current && editingQuoteId) {
      captureCleanRef.current = false;
      setEditCleanHash(formHash(draftPayload));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingQuoteId, editBaselineFingerprint, editCleanHash]);
  // ...and the baseline server fingerprint when the editor started from a just-saved quote (attachment-failure path).
  useEffect(() => {
    if (editingQuoteId && editBaselineFingerprint === null) {
      const q = quotes.find((x) => x.id === editingQuoteId);
      if (q) setEditBaselineFingerprint(serverFingerprintFromQuote(q));
    }
  }, [editingQuoteId, editBaselineFingerprint, quotes]);

  // Task 16 - "Issue quote": confirmed in the presentation panel. Sets the status to Sent and runs the SAME save path the
  // status select uses (handleSaveQuote; no email or message is sent); the save's presentation sync then freezes the
  // presentation (Draft -> Sent). A failed save restores the previous status in the form.
  const requestIssueQuote = () => {
    if (!editingQuoteId || issueRequest) return;
    // Night task 2026-10-16 (R-23): issuing runs the form's own required-field check first (e.g. a business client's Tax ID) - the same
    // check a Save gets - and never issues a quote that still has a line without a price (it could not be sent or printed anyway)
    const editorForm = typeof document !== 'undefined' ? document.querySelector('form[data-quote-form="editor"]') : null;
    if (editorForm && typeof editorForm.reportValidity === 'function' && !editorForm.reportValidity()) return;
    // Owner console 2026-11-08 (restore items 04 / 05): a row holding a value that cannot be stored is reported first, as on Save
    if (items.some((it) => it && it._invalid)) {
      setAlertModalMsg(isHebrew ? 'תקנו את השדות המסומנים ונסו לשמור שוב.' : 'Fix the highlighted fields and try saving again.');
      return;
    }
    if (missingPriceItems(items).length) {
      setAlertModalMsg(isHebrew ? 'יש בהצעה פריטים בלי מחיר. השלימו את המחירים לפני ההנפקה.' : 'Some items in this quote have no price. Enter the prices before issuing it.');
      return;
    }
    setIssueRequest({ quoteId: editingQuoteId, prevStatus: quoteStatus, started: false });
    setQuoteStatus('Sent');
  };
  useEffect(() => {
    if (!issueRequest || issueRequest.started) return;
    if (editingQuoteId !== issueRequest.quoteId) { setIssueRequest(null); return; }
    if (quoteStatus !== 'Sent') return;
    const req = issueRequest;
    setIssueRequest({ ...req, started: true });
    (async () => {
      await handleSaveQuote({ preventDefault() {} });
      if (lastSaveOutcomeRef.current !== 'saved') setQuoteStatus((cur) => (cur === 'Sent' ? req.prevStatus : cur));
      setIssueRequest(null);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [issueRequest, quoteStatus, editingQuoteId]);

  async function handleSaveQuote(e) {
    e.preventDefault();
    lastSaveOutcomeRef.current = null;
    if (!session?.user?.id) return;
    // Owner round 1 (A6): the measured quote's example line is local only - it is never saved as if it were the user's own item
    if (items.some((it) => it && it._localExample)) {
      if (await askConfirm(isHebrew
        ? 'ההצעה עדיין כוללת את שורת הדוגמה. להסיר אותה עכשיו? אחרי ההסרה בדקו את ההצעה ושמרו שוב.'
        : 'The quote still includes the example line. Remove it now? Then check the quote and save again.', isHebrew,
        isHebrew ? { yes: 'להסיר', no: 'להשאיר' } : { yes: 'Remove', no: 'Keep' })) {
        setItems((prev) => {
          const rest = prev.filter((it) => !(it && it._localExample));
          return rest.length ? rest : [{ description: '', quantity: '1', unit_price: '', isFromCatalog: false }];
        });
      }
      return;
    }
    resolveBlockers(SAVE_ATTEMPT_CODES); // a new attempt re-evaluates the previous attempt's blockers (re-published below if still true)
    const saveBlock = (code, msg, opts = {}) => alertWithBlocker(code, { scope: 'editor', ...opts }, msg);
    // Owner console 2026-11-08 (restore items 04 / 05 of docs/CODEX_SPEC_DEFAULTS_AND_CHANGES_2026-11-08.md): a row with an incomplete
    // size, a size that rounds to 0.00, or an invalid price / quantity is never saved with its previous value - nothing is written until
    // the marked fields are fixed (the rows keep what was typed, the local draft too)
    if (items.some((it) => it && it._invalid)) {
      saveBlock('QUOTE_INCOMPLETE_ITEMS', isHebrew ? 'תקנו את השדות המסומנים ונסו לשמור שוב.' : 'Fix the highlighted fields and try saving again.');
      return;
    }
    // SMART-QUOTE-01: an unfinished quote (no real priced item) can only be kept as a Draft - never saved as Sent/Approved/Paid.
    if (editingQuoteId && isUnfinishedQuoteForm({ items, totalAmount }) && String(quoteStatus || '').toLowerCase() !== 'draft') {
      saveBlock('QUOTE_UNFINISHED_NON_DRAFT_STATUS', isHebrew
        ? 'לא ניתן לשמור הצעה לא גמורה במצב נשלחה / אושרה / שולמה. השלימו מוצר או עבודה עם מחיר, או החזירו את המצב לטיוטה.'
        : 'An unfinished quote cannot be saved as Sent / Approved / Paid. Add a product or work item with a price, or set the status back to Draft.');
      return;
    }
    // Codex release 1 (Owner 2026-10-29, typed: "מאשר שחרור 1 של קודקס עכשיו: שער ההפקה למחיר חסר בכל פלט חדש כולל שליחה חוזרת ...", L-09 / L-14 / L-17):
    // leaving Draft is a customer output - a quote with a line without a price is refused BEFORE anything is saved (the server refuses it
    // too), so the sentence is exact: nothing was sent and this action used no additional quote. Saving it as a Draft stays as it is.
    if (editingQuoteId && String(quotes.find((q) => q.id === editingQuoteId)?.status || '').toLowerCase() === 'draft'
        && String(quoteStatus || '').toLowerCase() !== 'draft' && missingPriceItems(items).length) {
      saveBlock('QUOTE_INCOMPLETE_ITEMS', outputBlockedMessage('missing_price', isHebrew));
      return;
    }

    if (clientEmail && clientEmail.trim() !== '' && !emailEmailValidation(clientEmail)) {
      saveBlock('QUOTE_INVALID_CLIENT_EMAIL', isHebrew ? 'כתובת המייל אינה תקינה.' : 'The email address is invalid.');
      return;
    }
    // Task 27 (§253): a NEW quote after Free-10 is exhausted stops here, BEFORE any client or quote row is written; the form keeps every
    // field. (The server refuses the same insert on its own - quotes_free10_creation_guard - so a direct or concurrent path cannot pass.)
    if (!editingQuoteId && free10Blocked()) return;
    // L-05 (Owner console 2026-10-25): new attachments are SMART PACK (the database refuses them too) - e.g. files of a restored draft
    // after SMART PACK ended: the SMART PACK notice, nothing is written; removing the new files lets the quote save
    if (!smartPackAllowed && quoteFiles.some((f) => !f.id)) { setLockedCapability('smart_pack'); return; }
    // Owner 2026-10-15: a discount is a percentage between 0 and 100 - anything else (e.g. the amount typed into it) is never saved
    {
      const d = String(discount ?? '').trim() === '' ? 0 : Number(discount);
      if (!Number.isFinite(d) || d < 0 || d > 100) {
        setAlertModalMsg(isHebrew ? 'ההנחה צריכה להיות בין 0 ל־100 אחוז. את המחיר רושמים במוצר או בעבודה (שלב 2).' : 'The discount must be between 0 and 100 percent. The price goes on the product or work (step 2).');
        return;
      }
    }
    // Task 27 (§6): an incomplete work date is fixed before anything is saved (the field explains what is missing)
    if (serviceScheduleState === 'ready' && !normalizeServiceSchedule(serviceSchedule).ok) {
      setAlertModalMsg(isHebrew ? 'תאריך הביצוע אינו שלם. תקנו אותו או מחקו אותו ונסו לשמור שוב.' : 'The work date is incomplete. Fix it or clear it, then save again.');
      return;
    }

    // Post-LIVE Priority 1, Fix B (business profile completeness gate):
    // narrowest safe point - only the FIRST real NEW quote (never an edit of
    // an already-existing quote, and never account signup itself) is gated.
    // See businessProfileCompleteness.js for the exact market-aware rule.
    if (!editingQuoteId) {
      const gateMessage = getBusinessProfileGateMessage({ ...savedProfile(), isLocalIsraeliBusiness, isHebrew }); // Owner 2026-10-25: the saved values
      if (gateMessage) {
        // the quote stays in the editor (not saved); after the details are saved the user is brought back to it (handleSaveSettings)
        openProfileGate(gateMessage, { kind: 'resume_save' });
        return;
      }
    }

    try {
      // מקור אמת פיננסי אמין לעריכת הצעה קיימת: שולפים מחדש את ההצעה ואת
      // פריטיה ישירות מהשרת - לא מסתמכים על quotes.find (state מקומי שעלול
      // להיות מיושן). זה בדיוק מנגנון הכשל שגרם לתקרית ה-VAT ההיסטורית
      // (עריכה שהתבססה על מצב לקוח לא-רענן ודרסה tax_rate/currency תקינים).
      let authoritativeQuote = null;
      let authoritativeItems = null;
      let authoritativeSections = null;

      if (editingQuoteId) {
        // חוק ברזל (SQ-F05, Codex Smart Quote P0/P1 review - "section/unit
        // changes are not independently classified"): baseline אמין של
        // quote_sections הקיימות בשרת - עד כה מעולם לא נשלף כאן בכלל, כך
        // שלא הייתה שום דרך לדעת אילו יחידות הוסרו-בפועל מול sections
        // הנוכחי ב-state (נדרש כדי למחוק בדיוק את מה שהוסר, לא הכל).
        // Owner console 2026-11-08 (stage 3 of the one quote builder, typed incl. L-09 / L-17): + repeat_count (forward-only column); before the migration the previous select runs
        let { data: fetchedSections, error: fetchSectionsErr } = await supabase
          .from('quote_sections')
          .select('id, name, sort_order, repeat_count')
          .eq('quote_id', editingQuoteId);
        if (fetchSectionsErr && String(fetchSectionsErr.message || '').includes('repeat_count')) {
          ({ data: fetchedSections, error: fetchSectionsErr } = await supabase
            .from('quote_sections')
            .select('id, name, sort_order')
            .eq('quote_id', editingQuoteId));
        }
        if (fetchSectionsErr) {
          saveBlock('QUOTE_SAVE_VERIFY_FAILED', isHebrew
            ? 'לא ניתן היה לאמת את מבנה היחידות הקיים מול השרת. השמירה בוטלה כדי למנוע פגיעה בנתונים.'
            : 'Could not verify the existing unit structure against the server. Save cancelled to protect data.');
          return;
        }
        authoritativeSections = fetchedSections || [];

        const { data: fetchedQuote, error: fetchQuoteErr } = await supabase
          .from('quotes')
          .select('id, currency, client_type, tax_rate, subtotal, discount, total, status')
          .eq('id', editingQuoteId)
          .single();

        // חוק ברזל (Final Smart Quote Correction task - Codex P0-1
        // "STRUCTURED EDIT PERSISTENCE"): נשלף כעת גם כל שדה-Professional
        // עשיר + quote_item_measurements - לא רק ה-4 שדות השטוחים המקוריים.
        // בלעדי זה, אין שום דרך לזהות שהמשתמש שינה מידה/מפרט/שיוך-יחידה,
        // כי ה-authoritative snapshot עצמו לא היה מכיל את השדות האלה כלל.
        // Fallback בטוח (isMissingProfessionalColumnError, אותו עיקרון
        // בדיוק כמו למטה) לסביבה שעדיין לא עברה migration.
        const richItemCols = 'id, description, quantity, unit_price, total_price, pricing_unit, calculated_quantity, quantity_source, specification, section_id, calculation_method, sort_order, quote_item_measurements ( width, height, unit, label, is_pricing_driving )';
        // Task 35 (F4): + price_missing (forward-only column); before the migration exists the previous select runs unchanged
        // Owner console 2026-11-08 (stage 3 of the one quote builder, typed incl. L-09 / L-17): + price_link_id (forward-only column), dropped first if the column is not there yet
        // Owner console 2026-11-09 (item 08): + billing_method (forward-only column), dropped first if the column is not there yet
        let { data: fetchedItems, error: fetchItemsErr } = await supabase
          .from('quote_items')
          .select(`${richItemCols}, price_missing, price_link_id, billing_method, room`)
          .eq('quote_id', editingQuoteId);
        // 2026-11-12 (unified quote): + room (20261112100000), dropped first if the column is not there yet
        if (fetchItemsErr && String(fetchItemsErr.message || '').includes('room')) {
          ({ data: fetchedItems, error: fetchItemsErr } = await supabase
            .from('quote_items')
            .select(`${richItemCols}, price_missing, price_link_id, billing_method`)
            .eq('quote_id', editingQuoteId));
        }
        if (fetchItemsErr && String(fetchItemsErr.message || '').includes('billing_method')) {
          ({ data: fetchedItems, error: fetchItemsErr } = await supabase
            .from('quote_items')
            .select(`${richItemCols}, price_missing, price_link_id`)
            .eq('quote_id', editingQuoteId));
        }
        if (fetchItemsErr && String(fetchItemsErr.message || '').includes('price_link_id')) {
          ({ data: fetchedItems, error: fetchItemsErr } = await supabase
            .from('quote_items')
            .select(`${richItemCols}, price_missing`)
            .eq('quote_id', editingQuoteId));
        }
        if (fetchItemsErr && String(fetchItemsErr.message || '').includes('price_missing')) {
          ({ data: fetchedItems, error: fetchItemsErr } = await supabase
            .from('quote_items')
            .select(richItemCols)
            .eq('quote_id', editingQuoteId));
        }
        if (fetchItemsErr) {
          const msg = String(fetchItemsErr.message || '');
          const isMissingCol = ['pricing_unit', 'calculated_quantity', 'quantity_source', 'specification', 'section_id', 'calculation_method', 'quote_item_measurements']
            .some((col) => msg.includes(col));
          if (isMissingCol) {
            ({ data: fetchedItems, error: fetchItemsErr } = await supabase
              .from('quote_items')
              .select('id, description, quantity, unit_price, total_price')
              .eq('quote_id', editingQuoteId));
          }
        }

        if (fetchQuoteErr || !fetchedQuote || fetchItemsErr || !fetchedItems) {
          saveBlock('QUOTE_SAVE_VERIFY_FAILED', isHebrew
            ? 'לא ניתן היה לאמת את מצב ההצעה הקיים מול השרת. השמירה בוטלה כדי למנוע פגיעה בנתונים פיננסיים.'
            : 'Could not verify the existing quote against the server. Save cancelled to protect financial data.');
          return;
        }

        authoritativeQuote = fetchedQuote;
        authoritativeItems = fetchedItems;

        if (isQuoteImmutable(authoritativeQuote)) {
          saveBlock('QUOTE_IMMUTABLE_SIGNED', isHebrew ? 'לא ניתן לעדכן הצעה מאושרת/חתומה.' : 'Cannot edit an approved/signed quote.');
          return;
        }
      }

      // OD-01 / OD-20: no client monthly quota gate at save time (retired legacy 5/20 model). Free-10 is consumed and
      // enforced by the server output authority at the first client output, not when a draft is saved.

      // --- זיהוי דטרמיניסטי: האם זוהי עריכה פיננסית או לא-פיננסית? ---
      // שדות פיננסיים-סמנטיים בלבד: items/quantities/unit_prices/discount/
      // client_type. שינוי טקסט/סדר מערך/ייצוג string-מול-number שאינו משנה
      // את המשמעות הפיננסית בפועל אינו נספר כשינוי (numKey מנרמל את שניהם;
      // מיון ה-pairs הופך את הבדיקה לבלתי-תלויה בסדר). אם multiset הזוגות
      // (quantity, unit_price) זהה, סכום הביניים המחושב יהיה זהה במדויק בכל
      // מקרה - כך שאין צורך "לתפוס" שינוי קוסמטי כזה כפיננסי.
      let isFinancialEdit = true;
      let itemsStructurallyChanged = false;
      let effectiveClientType = clientType;
      let financialQuotePatch = null;
      let descriptionUpdates = null;
      let newQuoteFinancials = null;

      if (editingQuoteId) {
        const normType = (v) => v || '';

        // חוק ברזל (SQ-F01, Codex Smart Quote P0/P1 review - "stale quote
        // financial totals after measurement-only edits"): משתמשים כאן ב-
        // getActiveQuantity (אותה סמכות קנונית שכבר משמשת בהמשך הפונקציה
        // הזו עצמה, ר' total_price למטה) ולא ב-it.quantity הגולמי - פריט
        // מדוד יכול לשמור quantity שטוח קבוע (למשל 1) בעוד calculated_quantity
        // בפועל משתנה כתוצאה משינוי מידות בלבד. השוואה לפי quantity גולמי
        // הייתה "עיוורת" לשינוי כזה, ומשאירה isFinancialEdit=false כך
        // שסכומי-ההצעה הישנים (subtotal/discount/total) נשמרים כפי שהם -
        // גם כשסכום הפריט עצמו עומד להשתנות. getActiveQuantity הוא superset
        // מדויק: לפריטים לא-מדודים הוא נופל בחזרה בדיוק לאותו quantity
        // שטוח, אז אין כאן שום שינוי-התנהגות לפריטים רגילים/קבועים.
        // Codex review 2026-10-23 R-07: the one shared decision (utils/financialEdit.js) - the editor preview uses it too
        // Owner console 2026-11-08 (stage 2 of the one quote builder, typed incl. L-09): the rows can hold a blank row to type in - it is never
        // saved (excludeUntouchedPlaceholderItems below), so it never makes a save financial or structural either
        const formItems = excludeUntouchedPlaceholderItems(items);
        const fin = isFinancialChange({ items: formItems, discount, clientType, savedItems: authoritativeItems, savedDiscount: authoritativeQuote.discount, savedClientType: authoritativeQuote.client_type,
          sections, savedSections: authoritativeSections });
        isFinancialEdit = fin.changed;
        effectiveClientType = fin.clientTypeChanged ? normType(clientType) : normType(authoritativeQuote.client_type);

        // מיפוי בטוח id-to-id בין הטופס לבין ה-authoritative snapshot -
        // נדרש הן לעדכון-description הממוקד הקיים, הן (חדש) לבדיקת שינוי-
        // מבנה למטה. לעולם לא לפי index.
        const formIds = formItems.map(it => it.id);
        const authoritativeIds = authoritativeItems.map(it => it.id);
        const formIdsMappingSafe =
          formIds.length === authoritativeIds.length &&
          formIds.every(id => id !== undefined && id !== null) &&
          new Set(formIds).size === formIds.length &&
          formIds.every(id => authoritativeIds.includes(id));

        // חוק ברזל (Final Smart Quote Correction task - Codex P0-1
        // "STRUCTURED EDIT PERSISTENCE", Owner law: "If the user changes
        // any persisted Smart Quote item field, Save must persist it or
        // fail visibly"): isFinancialEdit לעיל בודק רק quantity/unit_price -
        // זה נכון ומספיק כדי להחליט על *recalculation פיננסי* (Owner P0-2:
        // "editing a field must not change unrelated saved pricing
        // semantics"), אבל *לא* מספיק כדי להחליט אם מותר לדלג על כתיבת
        // הפריטים העשירים - שינוי מידה/מפרט/שיוך-יחידה/שיטת-תמחור לעיתים
        // קרובות אינו משנה את quantity/unit_price כלל (לדוגמה: פריט מדוד
        // שבו quantity השטוח קבוע על 1 ורק calculated_quantity/measurements
        // משתנים) - וזה בדיוק מה שגרם לאובדן-נתונים השקט שה-audit מצא.
        // בדיקה זו משווה per-id (לא multiset) את כל השדות המקצועיים+מידות,
        // ומופעלת רק כשה-mapping בטוח (אחרת ממילא ניפול-בבטחה למטה).
        const measurementFingerprint = (m) => `${Number(m?.width || 0).toFixed(4)}x${Number(m?.height || 0).toFixed(4)}|${m?.label || ''}|${m?.is_pricing_driving !== false}`;
        const itemStructuralFingerprint = (it) => JSON.stringify({
          pricing_unit: it.pricing_unit || null,
          calculated_quantity: (it.calculated_quantity !== undefined && it.calculated_quantity !== '' && it.calculated_quantity !== null) ? Number(it.calculated_quantity) : null,
          quantity_source: it.quantity_source || null,
          specification: normalizeSpecificationRows(it.specification),
          section: it.section_key ?? it.section_id ?? null,
          calculation_method: it.calculation_method || null,
          price_link_id: it.price_link_id || null, // stage 3: linking / unlinking a row is a saved change
          billing_method: storedBillingMethod(it), // item 08: switching a fixed amount <-> units is a saved change
          room: it.room || null, // 2026-11-12 (unified quote): a room-only change is a saved change
          measurements: (Array.isArray(it.measurements) ? it.measurements : (Array.isArray(it.quote_item_measurements) ? it.quote_item_measurements : []))
            .map(measurementFingerprint).sort(),
        });
        // Owner console 2026-11-08 (stage 2): a row moved up / down is a change of the saved order (sort_order) - saved like any structural change
        const savedOrder = authoritativeItems.slice().sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)).map((a) => a.id);
        const orderChanged = formIdsMappingSafe && authoritativeItems.every((a) => a.sort_order != null) && formIds.join('|') !== savedOrder.join('|');
        itemsStructurallyChanged = formIdsMappingSafe && (orderChanged || formItems.some((formItem) => {
          const authItem = authoritativeItems.find(a => a.id === formItem.id);
          return !authItem || itemStructuralFingerprint(formItem) !== itemStructuralFingerprint(authItem);
        }));

        if (isFinancialEdit) {
          const curr = (authoritativeQuote.currency || '').toUpperCase();
          let region;
          if (curr === 'ILS') region = 'Local';
          else if (curr === 'USD' || curr === 'EUR' || curr === 'GBP') region = 'International';
          else {
            setAlertModalMsg(isHebrew
              ? 'לא ניתן לקבוע אזור/מטבע אמין להצעה זו לצורך חישוב פיננסי. השמירה בוטלה.'
              : 'Could not determine a reliable region/currency for this quote for financial recalculation. Save cancelled.');
            return;
          }

          if (region === 'Local' && effectiveClientType !== 'business' && effectiveClientType !== 'private') {
            setAlertModalMsg(isHebrew
              ? 'יש לבחור סוג לקוח תקין (עסקי/פרטי) כדי לשמור שינוי פיננסי בהצעה מקומית.'
              : 'A valid client type (Business/Private) is required to save a financial change on a Local quote.');
            return;
          }

          // ה-tax_rate ההיסטורי השמור על ההצעה הוא מקור האמת היחיד - לעולם
          // לא לגזור אותו מחדש מאזור/הגדרות החשבון הנוכחיים. אם הוא חסר או
          // לא-תקין (הצעה legacy פגומה), נכשלים בבטחה כאן ולא סומכים על
          // calculateQuoteFinancials שיתייחס אליו כ"לא סופק" ויחזור לברירת
          // מחדל אזורית - זה בדיוק ההתנהגות שהתקרית המקורית נגרמה ממנה.
          const persistedTaxRate = authoritativeQuote.tax_rate;
          const persistedTaxRateValid = typeof persistedTaxRate === 'number' && Number.isFinite(persistedTaxRate) && persistedTaxRate >= 0;
          if (!persistedTaxRateValid) {
            setAlertModalMsg(isHebrew
              ? 'שיעור המע״מ השמור בהצעה זו חסר או לא תקין. לא ניתן לבצע שינוי פיננסי בבטחה. השמירה בוטלה.'
              : 'This quote\'s persisted tax rate is missing or invalid. A financial change cannot be safely saved. Save cancelled.');
            return;
          }

          const result = calculateQuoteFinancials({
            country: region,
            currency: curr, // IRON-ILS-001 (2026-10-23): only a financial edit recalculates a saved quote
            clientType: effectiveClientType,
            items: withWeightedActiveQuantities(items, sections), // stage 3: each row x its unit's count
            discount,
            taxRateOverride: persistedTaxRate,
          });

          if (result.clientTypeAmbiguous || result.taxRateOverrideInvalid) {
            setAlertModalMsg(isHebrew
              ? 'לא ניתן היה לחשב את הנתונים הפיננסיים של ההצעה בבטחה. השמירה בוטלה.'
              : 'Could not safely calculate this quote\'s financial data. Save cancelled.');
            return;
          }

          financialQuotePatch = {
            currency: authoritativeQuote.currency,
            client_type: effectiveClientType,
            tax_rate: result.taxRate,
            subtotal: result.enteredSubtotal,
            discount: Number(discount || 0),
            total: result.total,
          };
        } else {
          // עריכה לא-פיננסית (מבחינת quantity/unit_price/discount/client_type):
          // משמרים במדויק (verbatim) את כל השדות הפיננסיים כפי שנשלפו
          // מהשרת - בלי לגזור currency/client_type/tax_rate מחדש מהגדרות
          // העסק/אזור הנוכחיים. תקף גם כששינוי-מבנה קיים למטה - Owner P0-2:
          // שינוי מידה/שיוך/מפרט לא אמור לשנות סמנטיקת-תמחור.
          financialQuotePatch = {
            currency: authoritativeQuote.currency,
            client_type: authoritativeQuote.client_type,
            tax_rate: authoritativeQuote.tax_rate,
            subtotal: authoritativeQuote.subtotal,
            discount: authoritativeQuote.discount,
            total: authoritativeQuote.total,
          };

          if (itemsStructurallyChanged) {
            // חוק ברזל (Codex P0-1 fix): שינוי-מבנה עשיר בלי שינוי quantity/
            // unit_price - itemsForPersist נשאר על ברירת-המחדל שלו (items
            // המלא, כבר מאותחל למעלה) כדי שה-delete+insert העשיר ירוץ
            // ויכתוב את המידות/מפרט/שיוך-היחידה האמיתיים - לעולם לא נשמט
            // בשקט רק כי quantity/unit_price לא השתנו. אין descriptionUpdates
            // כאן - ה-delete+insert המלא כבר כותב description עדכני לכל פריט.
          } else {
            // מיפוי בטוח של עריכת description בלבד: לעולם לא לפי index (סדר
            // עלול להשתנות) - רק לפי quote_items.id האמיתי שנשמר על כל
            // פריט בזמן טעינת העריכה (ר' handleEditClick). אם המיפוי אינו
            // בדיוק חד-חד-ערכי - נכשלים בבטחה ולא כותבים כלום.
            if (!formIdsMappingSafe) {
              setAlertModalMsg(isHebrew
                ? 'לא ניתן היה למפות בבטחה את פריטי ההצעה לצורך שמירת שינוי בתיאור. השמירה בוטלה כדי למנוע שיוך תיאור לפריט הלא-נכון.'
                : 'Could not safely map this quote\'s items to save a description change. Save cancelled to avoid applying a description to the wrong item.');
              return;
            }

            descriptionUpdates = items
              .filter(formItem => {
                const authItem = authoritativeItems.find(a => a.id === formItem.id);
                return (formItem.description || '') !== (authItem.description || '');
              })
              .map(formItem => ({ id: formItem.id, description: formItem.description || '' }));
          }
        }
      } else {
        // הצעה חדשה: אותה נקודת אמת פיננסית יחידה (calculateQuoteFinancials)
        // כמו בעריכה פיננסית - בלי override (מקבלים tax_rate מהאזור הנוכחי,
        // isLocalIsraeliBusiness/bizCountry, בדיוק כמו שה-currency הקיים כבר
        // נגזר מהם). ל-Local, client_type תקין (business/private) הוא חובה
        // fail-closed לפני כל כתיבה - לא מנחשים Business/Private כברירת מחדל.
        if (isLocalIsraeliBusiness && clientType !== 'business' && clientType !== 'private') {
          setAlertModalMsg(isHebrew
            ? 'יש לבחור סוג לקוח תקין (עסקי/פרטי) כדי ליצור הצעת מחיר מקומית.'
            : 'A valid client type (Business/Private) is required to create a Local quote.');
          return;
        }

        const result = calculateQuoteFinancials({
          country: bizCountry,
          currency: isLocalIsraeliBusiness ? 'ILS' : currency, // the same currency the new quote is saved with
          clientType,
          items: withWeightedActiveQuantities(items, sections), // stage 3: each row x its unit's count
          discount,
        });

        const requiredFieldsValid = [result.enteredSubtotal, result.taxRate, result.total]
          .every(v => typeof v === 'number' && Number.isFinite(v));

        if (result.clientTypeAmbiguous || !requiredFieldsValid) {
          setAlertModalMsg(isHebrew
            ? 'לא ניתן היה לחשב את הנתונים הפיננסיים של ההצעה בבטחה. השמירה בוטלה.'
            : 'Could not safely calculate this quote\'s financial data. Save cancelled.');
          return;
        }

        newQuoteFinancials = {
          subtotal: result.enteredSubtotal,
          tax_rate: result.taxRate,
          total: result.total,
          discount: Number(discount || 0),
        };
      }

      // IRON-QUOTE-001/002/005: the persistence stages live in utils/quoteSaveOrchestrator.js (failure-injection tested). ATOMIC
      // (save_quote_atomic, when the prepared migration is applied) or PHASED (current schema, compensating + truthful reporting).
      // 2026-11-14 (Owner approved): the name without spaces at its ends on both sides - the client step saved "Acme" for "Acme ", and the
      // untrimmed match then added a second client
      const existingClient = clients.find(c => String(c.company_name || '').trim().toLowerCase() === String(clientName || '').trim().toLowerCase() && c.user_id === session.user.id);
      const clientPayload = {
        company_name: String(clientName || '').trim(),
        email: clientEmail ? clientEmail.trim() : '',
        phone: clientPhone,
        client_type: clientType,
        tax_id: typeof clientTaxId === 'string' ? clientTaxId.trim() : clientTaxId, // Codex review 2026-11-09: like the email, no stray spaces
        address: clientAddress,
        notes: notes,
        user_id: session.user.id
      };
      // SMART-QUOTE-03: a NEW quote is always created as Draft; Sent/Approved/Paid are later lifecycle actions (edit only).
      // Free-10 (Owner 2026-10-18): in the enforced phase a quote leaves Draft only through the output authority (one counted
      // output; the server marks it Sent) - the save keeps it Draft, the authority runs right after it; Approved / Paid follow.
      const persistedStatus = editingQuoteId ? quoteStatus.toLowerCase() : 'draft';
      const storedStatus = editingQuoteId ? String(quotes.find((q) => q.id === editingQuoteId)?.status || '').toLowerCase() : 'draft';
      const leaveDraftViaAuthority = outputPhase === 'enforced' && !!editingQuoteId && storedStatus === 'draft' && persistedStatus !== 'draft';
      const writtenStatus = leaveDraftViaAuthority ? 'draft' : persistedStatus;
      // Edits leave the financial fields to the structure call (single financial write path); new quotes insert them.
      const quoteHeader = editingQuoteId
        ? {
            status: writtenStatus,
            valid_until: validUntil || null,
            terms: terms,
            warranty: warranty,
            notes: notes,
            subject: quoteSubject || '',
            quote_subject: quoteSubject || '',
          }
        : {
            client_type: clientType,
            currency: isLocalIsraeliBusiness ? 'ILS' : currency,
            subtotal: newQuoteFinancials.subtotal,
            tax_rate: newQuoteFinancials.tax_rate,
            total: newQuoteFinancials.total,
            discount: newQuoteFinancials.discount,
            status: persistedStatus,
            valid_until: validUntil || null,
            terms: terms,
            warranty: warranty,
            notes: notes,
            subject: quoteSubject || '',
            quote_subject: quoteSubject || '',
          };

      // Post-LIVE Priority 1, Fix A: an untouched default placeholder row is never written (structuredQuoteItemPersistence.js).
      // R-05: a fractional count is stored as a manual calculated quantity (integer quantity column) - never a failed save
      let itemsForPersist = excludeUntouchedPlaceholderItems(items).map(withPersistableQuantity);
      let descriptionUpdatesForPersist = [];
      // Non-financial, non-structural edit: no item rewrite at all, only targeted description updates (Codex P0-1 / SQ-F02).
      if (editingQuoteId && !(isFinancialEdit || itemsStructurallyChanged)) {
        descriptionUpdatesForPersist = descriptionUpdates;
        itemsForPersist = null;
      }
      // item 27: an empty Attn falls back to the client name (a real snapshot value); only a TYPED Attn/role counts as user data.
      const trimmedAttnName = (attnName || '').trim();
      const attnFields = { attn_name: trimmedAttnName || clientName || null, attn_role: attnRole || null };

      // 2026-11-12 (unified quote, spec 8.4): a group without a name is saved under its default name ("דירה 2", "Room 3") - it is never
      // dropped while its rows still point at it (that made the whole save fail with "Unknown section_client_key")
      const currentNamedSections = (sections || []).map((s, idx) => ((s.name || '').trim() !== '' ? s : { ...s, name: defaultGroupName(s.kind, idx, isHebrew) }));
      const currentSectionKeys = new Set(currentNamedSections.map((s) => s.key));
      const authoritativeSectionIds = new Set((authoritativeSections || []).map(s => s.id));
      const currentSectionIds = new Set(currentNamedSections.filter(s => s.id).map(s => s.id));
      const removedSectionIds = [...authoritativeSectionIds].filter(id => !currentSectionIds.has(id));
      const sectionsPayload = currentNamedSections.map((s, idx) => ({
        client_key: s.key,
        id: s.id || null,
        name: s.name,
        sort_order: s.sort_order != null ? s.sort_order : idx,
        repeat_count: normalizeRepeatCount(s.repeat_count), // stage 3
        kind: s.kind || null, // 2026-11-12 (unified quote): the group word the user chose
        // 2026-11-13 (heading tree): the parent heading by its key; a parent no longer in the quote -> top level (as the server trigger does)
        parent_client_key: s.parent_key && s.parent_key !== s.key && currentSectionKeys.has(s.parent_key) ? s.parent_key : null,
      }));
      const authoritativeItemIds = new Set((authoritativeItems || []).map((a) => a.id));
      const itemsPayload = itemsForPersist ? itemsForPersist.map((item, idx) => ({
        client_key: item.id || `new_${idx}`,
        id: item.id || null,
        section_client_key: item.section_key || null,
        description: item.description,
        quantity: Number(item.quantity || 1),
        // Task 35 (F4): a missing price = NOT NULL numeric 0 + price_missing = true (partial totals; never a silent free line)
        ...itemPricePayload(item, getActiveQuantity(item)),
        pricing_unit: item.pricing_unit || null,
        calculated_quantity: (item.calculated_quantity !== undefined && item.calculated_quantity !== '' && item.calculated_quantity !== null) ? Number(item.calculated_quantity) : null,
        quantity_source: item.quantity_source || null,
        specification: normalizeSpecificationRows(item.specification),
        calculation_method: item.calculation_method || null,
        sort_order: idx,
        price_link_id: item.price_link_id || null, // stage 3: the internal shared-price group (null = unlinked)
        billing_method: storedBillingMethod(item), // item 08 (Owner 2026-11-09): fixed / units of a row without a unit; editor only
        room: item.room || null, // 2026-11-12 (unified quote): the room tag ('all' = the whole place)
        measurements: (Array.isArray(item.measurements) ? item.measurements : [])
          .filter((m) => !(m.width === '' && m.height === ''))
          .map((m, mIdx) => ({
            width: m.width !== '' && m.width != null ? Number(m.width) : null,
            height: m.height !== '' && m.height != null ? Number(m.height) : null,
            unit: m.unit || 'm',
            calculated_area: m.calculated_area != null && m.calculated_area !== '' ? Number(m.calculated_area) : null,
            label: m.label || '',
            sort_order: mIdx,
            is_pricing_driving: m.is_pricing_driving !== false,
          })),
      })) : [];
      const currentItemIds = new Set((itemsForPersist || []).filter((it) => it.id).map((it) => it.id));
      const removedItemIds = itemsForPersist ? [...authoritativeItemIds].filter((id) => !currentItemIds.has(id)) : [];
      const financialForRpc = (editingQuoteId && isFinancialEdit) ? {
        currency: financialQuotePatch.currency,
        client_type: financialQuotePatch.client_type,
        tax_rate: financialQuotePatch.tax_rate,
        subtotal: financialQuotePatch.subtotal,
        discount: financialQuotePatch.discount,
        total: financialQuotePatch.total,
      } : null;

      // Staged removals: the authoritative storage paths come from the DB rows themselves (read-only lookup).
      let removedAttachments = [];
      if (editingQuoteId && pendingAttachmentRemovals.length > 0) {
        const { data: removedRows, error: removedLookupErr } = await supabase.from('quote_attachments').select('id, storage_path').in('id', pendingAttachmentRemovals).eq('quote_id', editingQuoteId);
        if (removedLookupErr) throw removedLookupErr;
        removedAttachments = removedRows || [];
      }

      // A new quote's id is its draft id (RFC 4122 v4): retries of the same draft - even after a reload - target the same quote.
      const saveQuoteId = editingQuoteId || (UUID_V4_RE.test(String(newDraftUuid || '')) ? newDraftUuid : newUuid());
      // Task 16: after the quote itself is saved, persist its presentation draft and - on a Draft -> Sent/Approved/Paid
      // transition (status select or "Issue quote") - freeze it. Never blocks or undoes the quote save.
      const presentationAtSave = quotePresentation;
      const presentationStyleAtSave = presentationEditor.effective.style;
      const syncQuotePresentation = async (savedQuoteId) => {
        const outcome = await presentationEditor.afterSave({
          quoteId: savedQuoteId, isNew: !editingQuoteId, previousStatus: authoritativeQuote?.status ?? null, persistedStatus, presentation: presentationAtSave,
        });
        return presentationEditor.describeOutcome(outcome, presentationStyleAtSave);
      };
      // Task 27 (§6): the work date is written after the quote exists; a failure never undoes the quote - it is reported instead.
      const scheduleAtSave = serviceSchedule;
      const scheduleBaselineAtSave = serviceScheduleBaselineRef.current;
      const scheduleWritable = serviceScheduleState === 'ready';
      const syncServiceSchedule = async (savedQuoteId) => {
        if (!scheduleWritable) return null;
        const r = await saveServiceSchedule(supabase, session.user.id, savedQuoteId, scheduleAtSave, scheduleBaselineAtSave);
        if (r.ok) { serviceScheduleBaselineRef.current = r.value; return null; }
        if (r.error.code === 'unavailable') serviceScheduleAvailableRef.current = false;
        return r.error.code === 'unavailable'
          ? (isHebrew ? 'ההצעה נשמרה, אבל תאריך הביצוע לא נשמר - האפשרות עדיין לא זמינה בשרת הזה.' : 'The quote was saved, but the work date was not - this server does not support it yet.')
          : (isHebrew ? 'ההצעה נשמרה, אבל תאריך הביצוע לא נשמר. פתחו את ההצעה ונסו לשמור שוב.' : 'The quote was saved, but the work date was not. Open the quote and save again.');
      };
      const saveResult = await persistQuote(supabase, {
        userId: session.user.id,
        isNew: !editingQuoteId,
        quoteId: saveQuoteId,
        existingClientId: existingClient ? existingClient.id : null,
        clientPayload,
        header: quoteHeader,
        attnFields,
        attnUserEntered: Boolean(trimmedAttnName || attnRole),
        projectName: projectNameForPersist(projectName),
        descriptionUpdates: descriptionUpdatesForPersist,
        structured: { financial: financialForRpc, sections: sectionsPayload, items: itemsPayload, removedSectionIds, removedItemIds },
        newFiles: quoteFiles.filter((f) => !f.id),
        removedAttachments,
        now: () => Date.now(),
      });
      if (saveResult.orphanedUploads?.length || saveResult.cleanupPending?.length) {
        console.warn('[IRON-QUOTE-005] storage cleanup pending', { orphanedUploads: saveResult.orphanedUploads, cleanupPending: saveResult.cleanupPending });
      }

      if (saveResult.outcome === 'failed') {
        // Task 27: the server refused a NEW quote because Free-10 is exhausted (quotes_free10_creation_guard) - show the upgrade window.
        // Owner 2026-10-20: also a counted save (a quote saved with a customer + item) after 10 quotes or 7 days. The window is the
        // whole answer: no second alert with the raw server text on top of it; nothing was saved and the local draft is kept - except
        // when removing the new quote shell also failed: that notice still shows (an empty quote may remain).
        if (FREE10_END_RE.test(String(saveResult.error?.message || ''))) {
          setFree10Window(true); refreshAccountSummary();
          if (!(saveResult.stage === 'structure' && saveResult.compensationFailed)) return;
        }
        // Nothing of the quote was saved; the local draft is kept so the user can retry. `wrote` names anything that remains.
        const clientNote = saveResult.wrote.includes('client')
          ? (isHebrew ? ' שימו לב: פרטי הלקוח כבר עודכנו.' : ' Note: the client details were already updated.')
          : (isHebrew ? ' שום דבר לא נשמר או שונה.' : ' Nothing was saved or changed.');
        const detail = saveResult.error?.message ? (isHebrew ? ` (פירוט: ${saveResult.error.message})` : ` (details: ${saveResult.error.message})`) : '';
        // Owner 2026-10-23 (typed L-09): the server enforces the attachment limits too (20261023310000) - its refusal is said plainly, never
        // as a raw code with "try again" (the same save would be refused again)
        const attachmentLimit = /attachment_(total_exceeded|file_too_large)/.exec(String(saveResult.error?.message || ''));
        if (attachmentLimit) {
          const tooLarge = attachmentLimit[1] === 'file_too_large';
          const limitMsg = isHebrew
            ? `ההצעה לא נשמרה: ${tooLarge ? 'קובץ מצורף גדול מ-3 MB.' : 'הקבצים המצורפים של העסק יעברו את המכסה של 30 MB.'} הסירו קובץ ונסו שוב. הטיוטה נשמרה.`
            : `The quote was not saved: ${tooLarge ? 'an attachment is larger than 3 MB.' : 'your business\'s attachments would exceed the 30 MB limit.'} Remove a file and try again. Your draft is kept.`;
          saveBlock(tooLarge ? 'ATTACHMENT_FILE_TOO_LARGE' : 'ATTACHMENT_TOTAL_EXCEEDED', limitMsg);
          return;
        }
        let msg;
        if (saveResult.stage === 'structure' && saveResult.compensationFailed) {
          msg = isHebrew
            ? 'לא הצלחנו לשמור את מבנה ההצעה החדשה, וגם לא הצלחנו למחוק את ההצעה הריקה שנוצרה בטעות. ייתכן שנשארה הצעה ריקה או שגויה. פנו לתמיכה.'
            : 'Could not save the new quote\'s structure, and cleaning up the accidentally-created quote shell also failed. Please contact support - an empty/invalid quote may remain.';
        } else if (saveResult.stage === 'structure') {
          msg = isHebrew
            ? 'לא ניתן היה לשמור את מבנה ההצעה (יחידות/פריטים/מידות) בסביבה הנוכחית. ההצעה החדשה לא נוצרה - שום שינוי חלקי לא נשמר.'
            : 'Could not save this quote\'s structure (units/items/measurements) in the current environment. The new quote was not created - no partial quote remains.';
        } else if (saveResult.stage === 'upload') {
          msg = isHebrew
            ? `ההצעה לא נשמרה - העלאת הקובץ נכשלה (${saveResult.attachmentFailures.join(', ')}). שום דבר לא נשמר או שונה; הטיוטה נשמרה - אפשר לנסות שוב. אם הכשל חוזר, הסירו את הקובץ וצרפו אותו מחדש.`
            : `The quote was not saved - uploading failed (${saveResult.attachmentFailures.join(', ')}). Nothing was saved or changed; your draft is kept - you can try again. If it keeps failing, remove the file and attach it again.`;
        } else if (saveResult.stage === 'transaction') {
          msg = (isHebrew ? 'ההצעה לא נשמרה - השמירה בוטלה במלואה, שום דבר לא שונה. הטיוטה נשמרה - אפשר לנסות שוב.' : 'The quote was not saved - the save was rolled back completely and nothing changed. Your draft is kept - you can try again.') + detail;
        } else if (saveResult.stage === 'quote' && saveResult.missingColumn === 'project_name') {
          msg = (isHebrew ? 'ההצעה לא נשמרה, כי עדיין אי אפשר לשמור שם פרויקט במערכת הזו. הסירו את שם הפרויקט או נסו שוב מאוחר יותר.' : 'The quote was not saved: this environment cannot store the project name yet. Remove the project name or try again later.') + clientNote;
        } else if (saveResult.stage === 'client') {
          msg = (isHebrew ? 'ההצעה לא נשמרה - שמירת פרטי הלקוח נכשלה.' : 'The quote was not saved - saving the client details failed.') + clientNote + detail;
        } else {
          msg = (isHebrew ? 'ההצעה לא נשמרה.' : 'The quote was not saved.') + clientNote + detail;
        }
        // typed blocker from the orchestrator result (never from the message text shown above)
        if (saveResult.stage === 'structure' && saveResult.compensationFailed) saveBlock('QUOTE_SAVE_RESULT_UNKNOWN', msg, { persistence: 'unknown' });
        else if (saveResult.stage === 'upload') saveBlock('ATTACHMENT_UPLOAD_FAILED_PRE_SAVE', msg, { persistence: 'not_persisted' });
        else {
          const f = blockerCodeForSaveFailure(saveResult.error);
          saveBlock(f.code === 'ATTACHMENT_UPLOAD_FAILED_PRE_SAVE' ? 'QUOTE_SAVE_SERVER_ERROR' : f.code, msg, { persistence: saveResult.wrote.includes('client') ? 'partial' : f.persistence });
        }
        return;
      }

      const quoteId = saveResult.quoteId;
      lastSaveOutcomeRef.current = 'saved';
      if (saveResult.outcome === 'partial' && (saveResult.stage === 'structure' || saveResult.stage === 'items')) {
        // Owner 2026-10-20: the items of an existing draft were refused because the free plan ended - the window too
        if (FREE10_END_RE.test(String(saveResult.error?.message || ''))) { setFree10Window(true); refreshAccountSummary(); }
        saveBlock('QUOTE_SAVE_SERVER_ERROR', isHebrew
          ? 'פרטי ההצעה הכלליים נשמרו, אך מבנה ההצעה (יחידות/פריטים/מידות) לא נשמר ולא שונה. פתחו את ההצעה, בדקו אותה ושמרו שוב.'
          : 'The quote\'s general details were saved, but its structure (units/items/measurements) could not be saved and was left unchanged. Reopen the quote, review it, and save again.', { persistence: 'partial' });
        return;
      }

      if (saveResult.outcome === 'partial') {
        const { attachmentFailures, removalFailed } = saveResult;
        await syncQuotePresentation(quoteId); // Task 16: the quote exists; a presentation failure is kept for retry
        const partialScheduleNote = await syncServiceSchedule(quoteId);
        if (!removalFailed) setPendingAttachmentRemovals([]);
        // Partial save: the quote exists. Leave the NEW-quote draft and continue as an edit of the saved quote so a
        // retry is an UPDATE (never a duplicate); the failed files stay pending for the retry.
        await quoteDraft.discard();
        captureCleanRef.current = true;
        setEditBaselineFingerprint(null);
        setEditCleanHash(null);
        setNewDraftUuid(null);
        setIsCreatingQuote(false);
        setEditingQuoteId(quoteId);
        const { data: attNow } = await supabase.from('quote_attachments').select('*').eq('quote_id', quoteId);
        setQuoteFiles([...(attNow || []).map((f) => ({ ...f, size: f.file_size })), ...quoteFiles.filter((f) => !f.id && attachmentFailures.includes(f.name))]);
        saveBlock('ATTACHMENT_PARTIAL_AFTER_SAVE', (partialScheduleNote ? `${partialScheduleNote} ` : '') + (isHebrew
          ? `ההצעה נשמרה, אך חלק מהצירופים לא הושלמו${attachmentFailures.length ? ` (העלאה נכשלה: ${attachmentFailures.join(', ')})` : ''}${removalFailed ? ' (מחיקת צירוף קיים נכשלה)' : ''}. הטיוטה נשמרה - אפשר לנסות שוב לשמור.`
          : `The quote was saved, but some attachment steps did not complete${attachmentFailures.length ? ` (upload failed: ${attachmentFailures.join(', ')})` : ''}${removalFailed ? ' (removing an existing attachment failed)' : ''}. Your draft is kept - you can try saving again.`), { persistence: 'partial' });
        loadData(session.user.id, session.user.email);
        return;
      }
      setPendingAttachmentRemovals([]);
      const presentationNote = await syncQuotePresentation(quoteId);
      const scheduleNote = await syncServiceSchedule(quoteId);
      // Owner 2026-11-11 (finding 8): a save is where a quote is counted - the medallion counter updates (and pops) right after it
      refreshAccountSummaryQuiet();
      let leaveDraftNote = null;
      let reachedCustomer = !!(editingQuoteId && editingOriginalQuote && (String(editingOriginalQuote.status || '').toLowerCase() === 'sent' || Number(editingOriginalQuote.view_count || 0) > 0));
      if (leaveDraftViaAuthority) {
        const auth = await authorizeWithNotice({ channel: 'send', quoteId, invoke: (name, opts) => invokeWithFreshSession(name, opts), importLogo: importLogoForOutput, confirm: (text) => askConfirm(text, isHebrew), isHebrew });
        if (auth.proceed) {
          reachedCustomer = true;
          if (persistedStatus !== 'sent') await markQuoteStatusAfterOutput(quoteId, persistedStatus);
        } else {
          leaveDraftNote = auth.mode === 'cancelled'
            ? (isHebrew ? 'ההצעה נשמרה כטיוטה. המצב לא שונה ולא נוצלה הצעה.' : 'The quote was saved as a draft. Its status was not changed and no quote was used.')
            : `${isHebrew ? 'ההצעה נשמרה כטיוטה. ' : 'The quote was saved as a draft. '}${outputBlockedMessage(auth.code, isHebrew, accountSummary?.state === 'ready' ? accountSummary.free10 : null, accountSummary?.state === 'ready' ? accountSummary.billing : null)}`;
          if (FREE10_END_CODES.has(auth.code)) setFree10Window(true);
        }
        refreshAccountSummaryQuiet(); // Owner 2026-11-11 (finding 8): never a "not yet active" flash
      }

      // the sketch: a quote that did not reach the customer shows the saved screen, which says it was saved - no toast on top of it
      if (reachedCustomer) setStatusMsg({
        // חוק ברזל (Quote Number Mobile/Surface Consistency, סבב זה):
        // slice(0,6) גולמי הוחלף ב-formatQuoteFallback הקנוני (8 תווים,
        // ומספר אמיתי אוטומטית אחרי migration) - editingOriginalQuote כבר
        // קיים בהיקף (נשלף למעלה), ו-quote_number אינו משתנה בעריכה
        // (immutability trigger), כך שהוא עדיין מייצג את ההצעה הנוכחית.
        // Owner console 2026-11-10 (G9 "א"): a quote whose link already reached the customer (sent, or opened by the customer) says that
        // the customer's link now shows the change (the open link reflects every saved change until signed); any other quote as before
        text: editingQuoteId
          ? ((editingOriginalQuote && (String(editingOriginalQuote.status || '').toLowerCase() === 'sent' || Number(editingOriginalQuote.view_count || 0) > 0))
            ? (isHebrew ? 'השינויים נשמרו והקישור של הלקוח עודכן.' : "Changes saved. The client's link now shows the update.")
            : (isHebrew ? `הצעת מחיר ${formatQuoteFallback(editingOriginalQuote || { id: editingQuoteId })} עודכנה בהצלחה!` : `Quote ${formatQuoteFallback(editingOriginalQuote || { id: editingQuoteId })} successfully updated!`))
          // מציגים את הסכום שבאמת נשמר (newQuoteFinancials.total) ולא את
          // totalAmount המחושב בגוף הקומפוננטה - עבור הצעה מקומית פרטית חדשה
          // הם אינם זהים (totalAmount עדיין מניח "נטו + מע"מ מעליו").
          // Owner round 1 (plan section 4): a new quote saved by the server is a draft in the account - never worded as issued or sent
          : (String(quoteStatus || '').toLowerCase() === 'draft' || !quoteStatus
            ? (isHebrew ? `הטיוטה נשמרה בחשבון. סה״כ: ${sym}${formatMoneyDisplay(newQuoteFinancials.total)}` : `Draft saved to your account. Total: ${sym}${formatMoneyDisplay(newQuoteFinancials.total)}`)
            : (isHebrew ? `ההצעה נשמרה בחשבון. סה״כ: ${sym}${formatMoneyDisplay(newQuoteFinancials.total)}` : `Quote saved to your account. Total: ${sym}${formatMoneyDisplay(newQuoteFinancials.total)}`)),
        type: 'success',
        hold: 8000, // Owner 2026-11-09: the quote-saved message stays 8 seconds, with a close button
      });
      if (presentationNote.kind === 'alert') setAlertModalMsg(scheduleNote ? `${presentationNote.text}\n${scheduleNote}` : presentationNote.text);
      else if (scheduleNote) setAlertModalMsg(scheduleNote);
      else if (presentationNote.kind === 'info') setStatusMsg({ text: presentationNote.text, type: 'success' });
      if (leaveDraftNote) setStatusMsg({ text: leaveDraftNote, type: 'error' });

      // Owner 2026-11-22 (the simplify sketch, item 9): no template question after a save - "Save as a template" is in the editor ⋯ menu
      await quoteDraft.discard(); // the draft is removed only after ALL required save stages succeeded
      clearScope('editor'); // confirmed resolution: every save stage succeeded
      setEditingQuoteId(null);
      setIsCreatingQuote(false);
      resetQuoteFormFields();
      setRecoveredDraftInfo(null);
      setNewDraftUuid(null);
      // 2026-11-12 (unified quote, spec 1 row 8): saving is not sending - a quote that did not reach the customer shows the saved screen
      if (!reachedCustomer) setSavedScreen({ quoteId, link: getQuoteViewLink({ id: quoteId, tax_rate: isLocalIsraeliBusiness ? taxRate : 0, currency: isLocalIsraeliBusiness ? 'ILS' : currency }) });
      loadData(session.user.id, session.user.email);
      window.scrollTo({ top: 0, behavior: 'smooth' });

    } catch (err) {
      console.error(err);
      const f = blockerCodeForSaveFailure(err);
      quoteDraft.flush?.();
      const keptLocally = quoteDraft.status === 'saved';
      saveBlock(f.code, keptLocally
        ? (isHebrew ? `לא הצלחנו לשמור בחשבון. הטקסט נשמר במכשיר; נסו שוב.\n(${err.message})` : `Could not save to your account. Your text is kept on this device; try again.\n(${err.message})`)
        : (isHebrew ? 'שגיאה בשמירת ההצעה: ' : 'Error saving quote: ') + err.message, { persistence: f.persistence });
    }
  }

  // חוק ברזל (Quote History Search root-cause task, 2026-09-08 - שורש-
  // הבעיה שהבעלים דיווח עליו): "מס' הצעה" בחיפוש היה quote.id הגולמי
  // (UUID פנימי, ללא שום קשר למספר-ההזמנה המוצג בפועל, "A57") - אותו
  // class-of-bug שכבר תוקן פעם אחת עבור המיון למטה (getQuoteOrderSortKey)
  // אבל מעולם לא הוחל כאן. quoteMatchesSearch (quoteSearch.js) הוא עכשיו
  // מקור-האמת היחיד לחוזה-החיפוש - נבדק ישירות (בדיקות טהורות משלו), לא
  // רק דרך המסך.
  // Quote list order: one pure typed-key sort shared with the list itself (utils/quoteListSort.js; stable, localized collation,
  // numeric amounts/views, timestamp dates, logical status/action order, getQuoteOrderSortKey for quote numbers).
  const filteredQuotes = sortQuotes(quotes.filter(quote => {
    const matchesSearch = quoteMatchesSearch(quote, searchTerm);
    const matchesStatus = matchesQuoteFilter(quote, statusFilter); // R-07: by the shown status (utils/quoteStatusDisplay.js)
    return matchesSearch && matchesStatus;
  }), quoteSortField, quoteSortDirection, isHebrew ? 'he' : 'en');

  const filteredClients = clients.filter(client => {
    const term = clientSearchTerm.toLowerCase();
    return (client.company_name && client.company_name.toLowerCase().includes(term)) ||
           (client.email && client.email.toLowerCase().includes(term)) ||
           (client.tax_id && client.tax_id.toLowerCase().includes(term));
  }).sort((a, b) => compareClients(a, b, { field: clientSortField, direction: clientSortDirection, isHebrew }));

  // Admin Users Table - Truthful Data Only (Owner-binding V1 rule): the
  // prior default sort ('default_online') ranked accounts by last-sign-in
  // recency, an "active now" inference the Owner's Admin V1 spec explicitly
  // forbids ("no active-now from weak timestamps", "no untrustworthy
  // last-login/online indicators"). Default sort is now created_at desc
  // (newest registration first, per spec §2.2) - plain string comparison
  // below already sorts ISO 8601 timestamps correctly with no special case.
  const filteredAdminAccounts = allAccounts.filter(acc => {
    const term = adminSearchTerm.toLowerCase();
    return (acc.email && acc.email.toLowerCase().includes(term)) ||
           (acc.business_name && acc.business_name.toLowerCase().includes(term));
  }).sort((a, b) => {
    let aVal = a[sortField];
    let bVal = b[sortField];

    if (aVal === null || aVal === undefined) aVal = '';
    if (bVal === null || bVal === undefined) bVal = '';

    if (sortField === 'last_sign_in' || sortField === 'trial_ends_at') {
      const timeA = aVal ? new Date(aVal).getTime() : 0;
      const timeB = bVal ? new Date(bVal).getTime() : 0;
      return sortDirection === 'asc' ? timeA - timeB : timeB - timeA;
    }

    if (sortField === 'trial_ends_at_status') {
      const statusA = (a.trial_ends_at === null || a.trial_ends_at === undefined) ? '1' : '0';
      const statusB = (b.trial_ends_at === null || b.trial_ends_at === undefined) ? '1' : '0';
      return sortDirection === 'asc' ? statusA.localeCompare(statusB) : statusB.localeCompare(statusA);
    }

    if (sortField === 'country') {
      const aValStr = a.country || 'Local';
      const bValStr = b.country || 'Local';
      return sortDirection === 'asc' ? aValStr.localeCompare(bValStr) : bValStr.localeCompare(aValStr);
    }

    if (typeof aVal === 'string') aVal = aVal.toLowerCase();
    if (typeof bVal === 'string') bVal = bVal.toLowerCase();

    if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
    if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
    return 0;
  });

  if (isInitializing || isPasswordRecoveryMode || !session) {
    return (
      <AuthScreen
        bundleIsHebrew={bundleIsHebrew}
        isInitializing={isInitializing}
        startupStuck={startupStuck && !!session}
        onStartupRetry={retryStartupNow}
        onStartupSignOut={handleSignOut}
        isPasswordRecoveryMode={isPasswordRecoveryMode}
        newPasswordInput={newPasswordInput}
        setNewPasswordInput={setNewPasswordInput}
        confirmPasswordInput={confirmPasswordInput}
        setConfirmPasswordInput={setConfirmPasswordInput}
        handleUpdatePasswordFromRecovery={handleUpdatePasswordFromRecovery}
        recoveryUpdateLoading={recoveryUpdateLoading}
        recoveryUpdateMsg={recoveryUpdateMsg}
        recoveryUpdateMsgIsError={recoveryUpdateMsgIsError}
        isSignUp={isSignUp}
        setIsSignUp={setIsSignUp}
        authSuccess={authSuccess}
        authError={authError}
        verifyResendEmail={verifyResendEmail}
        verifyResendState={verifyResendState}
        onResendVerification={handleResendVerification}
        handleAuth={handleAuth}
        authLoading={authLoading}
        emailInput={emailInput}
        setEmailInput={setEmailInput}
        passwordInput={passwordInput}
        setPasswordInput={setPasswordInput}
        signupFullName={signupFullName}
        setSignupFullName={setSignupFullName}
        signupBusinessName={signupBusinessName}
        setSignupBusinessName={setSignupBusinessName}
        signupTermsAccepted={signupTermsAccepted}
        setSignupTermsAccepted={setSignupTermsAccepted}
        forgotOpen={forgotOpen}
        setForgotOpen={setForgotOpen}
        resetMsg={resetMsg}
        resetMsgIsError={resetMsgIsError}
        handleResetSubmit={handleResetSubmit}
        resetEmail={resetEmail}
        setResetEmail={setResetEmail}
        resetLoading={resetLoading}
      />
    );
  }

  // חוק ברזל: מסך זה חוסם את הדשבורד המלא רק ברגע החד-פעמי שבו מתגלה
  // חשבון חדש לגמרי שעבורו geo טרי מהשרת נכשל - הוא לא יופיע לחשבון קיים
  // (ה-if הזה כלל לא נבדק אחרי שנוצרה שורת business_settings), לא בכל
  // כניסה רגילה, ולא בעמודי נחיתה/הצעות ציבוריות (הרכיב הזה קיים רק בתוך
  // Dashboard.jsx המאומת). שפת הטקסט/כיוון כאן היא תצוגה בלבד (isHebrew) -
  // הערך שנשמר בפועל נקבע אך ורק ע"י הכפתור שנלחץ (ר' handleRegionChoiceSelect).
  const pricedItemCount = showQuoteForm ? items.filter((it) => Number(it?.unit_price) > 0 && String(it?.description || '').trim()).length : 0;
  // Task 34: the open form for the chat's explicit "Improve this quote" review - read at click time (unsaved edits included); the identity
  // tells one draft from another (a review answer never lands on a different quote).
  const getAiReviewSnapshot = () => ({ identity: editingQuoteId || newDraftUuid || 'new-quote', snapshot: buildQuoteDraftSnapshot({ items, subject: quoteSubject, sections }) });
  const aiHelpSources = {
    authenticated: !!session?.user?.id,
    regionChoice: !!needsRegionChoice,
    wizard: itemWizardState ? { open: true, step: itemWizardState.step || null, action: itemWizardState.action, pricingMethod: itemWizardState.pricingMethod || null, measurementCount: itemWizardState.measurementCount, hasQuantity: itemWizardState.hasQuantity, hasUnitPrice: itemWizardState.hasUnitPrice, hasSpecification: itemWizardState.hasSpecification } : null,
    editor: showQuoteForm ? {
      open: true, mode: editingQuoteId ? 'edit' : 'new', quoteId: editingQuoteId, serverFingerprint: editBaselineFingerprint || null,
      immutable: editingOriginalQuote ? isQuoteImmutable(editingOriginalQuote) : false, hasClientType: !!clientType,
      pricedItemCount, unpricedItemCount: Math.max(0, (quoteWorkflowContext?.itemCount || 0) - pricedItemCount),
      attachmentCount: quoteFiles.filter((q) => q.id).length, pendingAttachmentCount: quoteFiles.filter((q) => !q.id).length, pendingRemovalCount: pendingAttachmentRemovals.length,
    } : null,
    workflow: quoteWorkflowContext,
    draft: showQuoteForm ? {
      localDraftId: editingQuoteId ? null : (newDraftUuid || null), dirty: quoteDraft.isDirty(),
      localWriteStatus: draftStorageFailed ? 'failed' : quoteDraft.status === 'saved' ? 'written' : 'none',
      lastLocalWriteAt: typeof quoteDraft.lastSavedAt === 'number' ? quoteDraft.lastSavedAt : null, conflict: !!draftConflict, recovered: !!recoveredDraftInfo,
    } : null,
    pricingOpen: showPricingModal,
    activeTab,
    history: { searchActive: !!String(searchTerm || '').trim(), filterStatus: statusFilter, visible: filteredQuotes.length, total: quotes.length, selectedQuoteId: null },
    plan: {
      state: accountSummary.state,
      planId: accountSummary.state === 'ready' ? accountSummary.planId : null,
      // findings 1-13 (2026-10-25): the 7 free days ended = nothing left (the same fact as the server chat context)
      free10: accountSummary.state === 'ready' && accountSummary.free10 ? { limit: accountSummary.free10.limit, remaining: accountSummary.free10.periodEnded ? 0 : accountSummary.free10.remaining } : null,
      phase: outputPhase,
    },
    profile: { phoneComplete: !missingProfileKey.split(',').includes('phone'), taxIdComplete: !missingProfileKey.split(',').includes('taxId'), taxIdRequired: isLocalIsraeliBusiness },
    lists: { clientCount: clients.length, serviceCount: services.length, expenseCount: expenses.length, clientSearchActive: !!String(clientSearchTerm || '').trim() },
    finance: { range: financeReportType },
    admin: activeTab === 'admin_clients' ? { section: adminSection } : null,
    modal: alertModalMsg ? 'alert' : draftConflict ? 'draft_conflict' : editingClient ? 'edit_client' : pendingEmailQuote ? 'email_confirm' : null,
    section: pendingEmailQuote ? 'share_email' : null,
  };

  // Owner 2026-10-15: the new-account setup line (an account with a signup market whose first creation failed - it retries by itself)
  // shares this early return; it speaks the signup market language (never the browser / link / cached language) and asks nothing
  const setupMode = !!(accountSetup && !settingId);
  if (setupMode || needsRegionChoice) {
    const screenHe = setupMode ? accountSetup.market === 'Local' : isHebrew;
    return (
      <div dir={screenHe ? 'rtl' : 'ltr'} lang={setupMode ? (screenHe ? 'he' : 'en') : undefined} data-testid={setupMode ? 'account-setup' : undefined} style={{ fontFamily: screenHe ? FONT_HE : FONT_EN, background: NEON.bg, minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
        <div style={{ background: NEON.bgCard, border: `1px solid ${NEON.border}`, borderRadius: '14px', padding: '32px', width: '100%', maxWidth: '380px', textAlign: 'center', boxShadow: '0 20px 40px -12px rgba(139,92,246,0.25)' }}>
          <div style={{ marginBottom: '18px', display: 'flex', justifyContent: 'center' }}>
            <ProFlowLogo size={36} rtl={screenHe} />
          </div>
          {setupMode ? (
            <>
              <h2 style={{ marginBottom: '10px', fontWeight: '800', ...neonGlowTextStyle }}>
                {screenHe ? 'מסיימים להקים את החשבון שלך…' : 'Finishing setting up your account…'}
              </h2>
              {!accountSetup.stuck ? (
                <p role="status" style={{ color: NEON.textSecondary, fontSize: '0.85rem', margin: 0 }}>
                  {screenHe ? 'החיבור איטי, ממשיכים לנסות אוטומטית. אין צורך לעשות דבר.' : 'The connection is slow - we keep trying automatically. There is nothing you need to do.'}
                </p>
              ) : (
                <>
                  <p role="alert" data-testid="account-setup-stuck" style={{ color: NEON.textSecondary, fontSize: '0.85rem', margin: '0 0 16px' }}>
                    {screenHe ? 'לא הצלחנו להשלים את הקמת החשבון כרגע. אנחנו ממשיכים לנסות; אפשר גם לנסות שוב עכשיו, או להתנתק ולחזור מאוחר יותר. החשבון שלך לא נמחק.' : "We couldn't finish setting up your account right now. We keep trying; you can also try again now, or sign out and come back later. Your account is not deleted."}
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {/* PRODUCT_TRUTH_DECORATIVE: retries the one-time account setup at once, without reloading the page - night task R-13 */}
                    <button type="button" onClick={retryAccountSetupNow} style={{ padding: '12px', borderRadius: '8px', border: 'none', background: NEON.gradient, color: 'white', fontWeight: '700', fontSize: '0.95rem', cursor: 'pointer' }}>
                      {screenHe ? 'לנסות שוב' : 'Try again'}
                    </button>
                    {/* PRODUCT_TRUTH_DECORATIVE: signs out of this device from the stuck account-setup line - night task R-13 */}
                    <button type="button" onClick={handleSignOut} style={{ padding: '12px', borderRadius: '8px', border: `1px solid ${NEON.borderStrong}`, background: 'transparent', color: NEON.textPrimary, fontWeight: '700', fontSize: '0.95rem', cursor: 'pointer' }}>
                      {screenHe ? 'התנתקות' : 'Sign out'}
                    </button>
                  </div>
                </>
              )}
            </>
          ) : (<>
          <h2 style={{ marginBottom: '10px', fontWeight: '800', ...neonGlowTextStyle }}>
            {isHebrew ? 'באיזה אזור פועל העסק שלך?' : 'Where is your business located?'}
          </h2>
          <p style={{ color: NEON.textSecondary, fontSize: '0.85rem', marginBottom: '16px' }}>
            {isHebrew
              ? 'לא הצלחנו לזהות זאת אוטומטית - זה קובע שפה, מטבע ומע״מ עבור החשבון שלך.'
              : "We couldn't detect this automatically - it determines your account's language, currency and VAT."}
          </p>
          {regionChoiceError && (
            <p style={{ color: NEON.red, fontSize: '0.85rem', marginBottom: '16px' }}>
              {regionChoiceError}
            </p>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {/* PRODUCT_TRUTH_DECORATIVE: onboarding 'Local market' choice button; performs the one-time creation of the account's first business_settings row (market/currency/VAT) - a distinct onboarding step, not the ongoing business_settings editing capability - resolved by Claude after an agent flag */}
            <button
              onClick={() => handleRegionChoiceSelect('Local')}
              disabled={isCreatingBusinessSettings}
              style={{ padding: '12px', borderRadius: '8px', border: 'none', background: NEON.gradient, color: 'white', fontWeight: '700', fontSize: '0.95rem', cursor: isCreatingBusinessSettings ? 'default' : 'pointer', opacity: isCreatingBusinessSettings ? 0.6 : 1 }}
            >
              {isHebrew ? 'ישראל' : 'Israel'}
            </button>
            {/* PRODUCT_TRUTH_DECORATIVE: onboarding 'International market' choice button; same one-time business_settings row creation as the Local choice above - resolved by Claude after an agent flag */}
            <button
              onClick={() => handleRegionChoiceSelect('International')}
              disabled={isCreatingBusinessSettings}
              style={{ padding: '12px', borderRadius: '8px', border: `1px solid ${NEON.borderStrong}`, background: 'transparent', color: NEON.textPrimary, fontWeight: '700', fontSize: '0.95rem', cursor: isCreatingBusinessSettings ? 'default' : 'pointer', opacity: isCreatingBusinessSettings ? 0.6 : 1 }}
            >
              {isHebrew ? 'בינלאומי' : 'International'}
            </button>
          </div>
          {isCreatingBusinessSettings && (
            <p style={{ color: NEON.textSecondary, fontSize: '0.8rem', marginTop: '14px' }}>
              {isHebrew ? 'יוצר את החשבון…' : 'Creating your account...'}
            </p>
          )}
          </>)}
        </div>
        {/* AI HELP V4 §15 (region choice): identity is verified but the market is not chosen yet - restricted setup help only
            (the server sees no business row, so it answers market-neutrally; no private business data exists yet). */}
        <AIChatWidget isHebrew={screenHe} isDashboard={true} readUsage={readSmartPackUsage} currentArea="region_choice" helpSources={aiHelpSources} />
      </div>
    );
  }

  return (
    <AccountSummaryContext.Provider value={accountSummaryContextValue}>
    <div className="dash-app-shell" dir={isHebrew ? 'rtl' : 'ltr'} style={{ fontFamily: isHebrew ? FONT_HE : FONT_EN, background: NEON.bg, color: NEON.textPrimary, minHeight: '100vh', display: 'flex', flexDirection: 'column', letterSpacing: '-0.01em', overflowX: 'clip' }}>
      <BillingNoticeBar model={billingNotice} isHebrew={isHebrew} userId={session?.user?.id} onPay={() => setShowPricingModal(true)} onEnded={refreshAccountSummaryQuiet} />
      {/* Owner 2026-11-11 (finding 7): after the 10 free quotes / 7 free days, a fixed bar on every screen with "choose a subscription" */}
      <Free10EndedBar summary={accountSummary} isLifetime={isLifetimeAccount} isHebrew={isHebrew}
        onChoose={() => (packageCheckoutAvailable(accountSummary, isLifetimeAccount) ? setShowPricingModal(true) : setFree10Window(true))} />

      <style>{`
        @keyframes popupBounce {
          0% { transform: scale(0.6) translateY(8px); opacity: 0; }
          70% { transform: scale(1.05) translateY(-2px); opacity: 1; }
          100% { transform: scale(1) translateY(0); opacity: 1; }
        }
        @keyframes trialSlideInRTL {
          from { transform: translateX(110%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        @keyframes trialSlideOutRTL {
          from { transform: translateX(0); opacity: 1; }
          to { transform: translateX(110%); opacity: 0; }
        }
        @keyframes trialSlideInLTR {
          from { transform: translateX(-110%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        @keyframes trialSlideOutLTR {
          from { transform: translateX(0); opacity: 1; }
          to { transform: translateX(-110%); opacity: 0; }
        }
        @keyframes trialSlideCenterRTL {
          0%   { left: 160%; }
          16%  { left: 50%; }
          85%  { left: 50%; }
          100% { left: -60%; }
        }
        @keyframes trialSlideCenterLTR {
          0%   { left: -60%; }
          16%  { left: 50%; }
          85%  { left: 50%; }
          100% { left: 160%; }
        }
        @media (prefers-reduced-motion: reduce) {
          .dash-trial-ticker-text {
            animation: none !important;
            position: static !important;
            transform: none !important;
          }
        }
        .feature-lock-tooltip {
          animation: popupBounce 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
        }
        .mobile-bottom-nav {
          display: none !important;
        }
        .dash-trial-compact {
          display: none;
        }
        @media (max-width: 768px) {
          .mobile-bottom-nav {
            display: flex !important;
          }
        }
        /* חוק ברזל (Authenticated UI Coherence task, Desktop Header
           Position Correction): רשת-3-עמודות סימטרית לדסקטופ - עמודות-
           הקצה השוות (1fr) מבטיחות שעמודת-האמצע (auto, הסטטיסטיקות)
           תמיד ממורכזת ביחס לרוחב-השורה כולו. justify-self:start על
           הכותרת ו-justify-self:end על שני עטיפות-הבאדג' קובעים מיקום-
           קצה מדויק בתוך העמודה שלהם - direction (יורש מהאב, rtl/ltr)
           קובע אוטומטית איזו עמודה פיזית היא "start"/"end", בלי תנאי
           isHebrew. */
        .dash-header-row {
          display: grid;
          grid-template-columns: 1fr auto 1fr;
          align-items: center;
          position: relative;
        }
        /* Task 20 Continuation 2 (Owner 2026-10-10): the AI chat launcher, horizontally centered on the header's first line. Absolute, so it
           takes no grid cell / flex slot and adds no row; the stats strip it overlays is hidden at >=769px and on the phone quotes screen. */
        .dash-header-ai-center {
          position: absolute;
          top: 0;
          left: 50%;
          transform: translateX(-50%);
          height: 100%;
          display: flex;
          align-items: center;
          pointer-events: none;
          z-index: 1;
        }
        .dash-header-ai-center > .dash-header-ai-btn { pointer-events: auto; }
        @media (max-width: 768px) {
          /* first line = the 34px title slot (the stats strip, when shown, wraps to line 2 below it) */
          .dash-header-ai-center { height: 34px; }
          .dash-header-ai-center .dash-header-ai-btn { height: 30px; padding: 0 9px; gap: 4px; font-size: 0.75rem; }
        }
        .dash-header-row > .dash-header-title {
          justify-self: start;
        }
        .dash-header-row > .dash-header-stats {
          justify-self: center;
        }
        .dash-header-row > .dash-header-badge-desktop,
        .dash-header-row > .dash-header-badge-mobile {
          justify-self: end;
        }
        /* TEKANGO — Dynamic Greeting + Inner Table Scrollbar Top-Anchor
           task (2026-09-18), Part 1 (Owner-corrected round): a real CSS
           keyframes entrance, not a React-state-driven opacity transition
           (the earlier attempt's own transition-based version compressed
           into a single frame in practice and was never visibly
           perceptible - a genuine timing race between React's commit and
           requestAnimationFrame, not a CSS defect). This class is applied
           unconditionally to whichever phase's span is currently mounted
           (see the key-based remount in the JSX below) - a real
           DOM-insertion event every time, which the browser's own
           animation engine always starts from 0%, independent of React's
           own render/commit timing. display:inline-block is required for
           transform to actually apply to inline text content. 520ms,
           ease-out-quint-shaped cubic-bezier (soft settle, zero bounce/
           overshoot) - within the Owner's own 350-650ms recommended
           range. The "both" fill-mode holds the 100% (settled) state after
           the animation completes, rather than snapping back to the
           un-animated default. */
        @keyframes dashHeaderGreetingEnter {
          from { opacity: 0; transform: translateY(-14px) scale(0.95); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .dash-header-greeting-text {
          display: inline-block;
          animation: dashHeaderGreetingEnter 520ms cubic-bezier(0.16, 1, 0.3, 1) both;
        }
        /* Stacked date/time: DATE (DD.MM.YYYY or MM.DD.YYYY, full year) on the
           top line, TIME below it, both smaller than the greeting. The block
           stays inside the same header title slot - no extra header row. */
        .dash-header-datetime {
          display: inline-flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          line-height: 1.1;
          font-variant-numeric: tabular-nums;
        }
        .dash-header-datetime .dash-header-date {
          font-size: 0.86rem;
          font-weight: 800;
          white-space: nowrap;
        }
        /* weekday + separator exist for the one-line desktop header only (shown in the min-width:769px block) */
        .dash-header-datetime .dash-header-when { display: block; white-space: nowrap; line-height: 1.15; }
        .dash-header-datetime .dash-header-sep { display: inline; margin-inline: 0.3em; font-size: 0.7rem; opacity: 0.8; }
        /* Owner 2026-10-14: phones show the greeting on the top line, then the date, then the time (three compact lines, same slot) */
        .dash-header-datetime .dash-header-mgreet { font-size: 0.8rem; font-weight: 800; white-space: nowrap; line-height: 1.15; }
        .dash-header-datetime .dash-header-date { font-size: 0.7rem; font-weight: 700; line-height: 1.15; }
        .dash-header-datetime .dash-header-time { line-height: 1.15; }
        /* the narrowest phones: the longest greeting (EN "Good afternoon") must clear the centred AI Chat button */
        @media (max-width: 360px) { .dash-header-datetime .dash-header-mgreet { font-size: 0.7rem; letter-spacing: -0.01em; } }
        @media (max-width: 340px) { .dash-header-datetime .dash-header-mgreet { font-size: 0.64rem; } }
        .dash-header-datetime .dash-header-time {
          font-size: 0.75rem;
          font-weight: 700;
          opacity: 0.8;
          white-space: nowrap;
        }
        /* Narrow desktop/tablet (769-1000px): the 3-column header grid cannot
           fit badge + KPI block + full-year date side by side (the columns
           overflow into each other), so this band uses the same wrapped
           composition as mobile: date + Chat + badge on row 1, KPI block
           on row 2. Wide desktop (>1000px) keeps the original grid. */
        @media (min-width: 768.02px) and (max-width: 1000px) {
          .dash-header-row {
            display: flex;
            flex-wrap: wrap;
            column-gap: 10px;
            row-gap: 8px;
          }
          /* Zero geometry jump: the title slot always reserves the stacked
             date/time block's height, so greeting -> date/time never resizes the row. */
          .dash-header-title { order: 1; flex: 0 0 auto; min-height: 34px; display: flex; align-items: center; }
          .dash-header-badge-desktop { order: 2; margin-inline-start: auto; }
          .dash-header-stats { order: 3; flex-basis: 100%; justify-content: flex-start; }
        }
        /* 1001-1180px keeps the 3-column grid, but with an 8-digit revenue and a two-line trial badge the grid needs
           title 141.7 + stats 345 + badges 230 + gaps 28 = 745px > the 689px row at 1024 (EN): the title painted OVER
           "Total Quotes:" (measured 2026-10-05; base c65f742 has the same overlap with that data). Here the revenue stat stacks its
           label above its value (40.2px <= the 44px row min-height, so the card does not grow): stats 256px, title column 175px.
           Same text, sizes and weights; nothing hidden or truncated. */
        @media (min-width: 1001px) and (max-width: 1180px) {
          .dash-header-stats .dash-header-stat--revenue {
            flex-direction: column;
            align-items: flex-start;
            gap: 0 !important;
            line-height: 1.25;
          }
        }
        /* חוק ברזל (Authenticated UI Coherence task, Mobile Dashboard
           Header Recomposition, Owner mid-task correction): מובייל חוזר
           ל-flex+order (הרשת-3-העמודות היא אך ורק לדסקטופ) - כרטיס-סיכום
           מובייל בעל 3 שורות מכוונות: שורה 1 = כותרת+באדג'-קומפקטי (יחד,
           ממורכזים אנכית, order 1/2); שורה 2 = dash-header-stats (order 3,
           flex-basis:100% - "שבירה נקייה" לשורה נפרדת); שורה 3 = Hot
           Quote (מותנה, יליד נפרד אחרי השורה הזו ב-JSX). breakpoint אחיד
           (768px) - זהה בדיוק ל-.mobile-bottom-nav/.dash-topbar הקיימים
           כבר, כדי שכל רכיבי-המובייל יתחלפו יחד באותו רוחב. */
        @media (max-width: 768px) {
          .dash-header-row {
            display: flex;
            flex-wrap: wrap;
          }
          .dash-header-badge-desktop {
            display: none !important;
          }
          .dash-header-badge-mobile {
            display: flex !important;
            order: 2;
            justify-self: auto;
          }
          /* Mobile ONE-ROW contract: date/time (title) + AI Chat + plan
             badge share ONE row; stats stay on their own row below (the
             old separate badge row is gone). Sizes tighten, nothing wraps
             or truncates. */
          .dash-header-row {
            flex-wrap: wrap;
            column-gap: 6px !important;
            row-gap: 8px;
            align-items: center;
          }
          .dash-header-title {
            order: 1;
            flex: 0 0 auto;
            overflow: visible !important;
            /* Zero geometry jump: reserve the stacked date/time height from the start. */
            min-height: 34px;
            display: flex;
            align-items: center;
          }
          .dash-header-title .dash-header-datetime .dash-header-date { font-size: 0.76rem; }
          .dash-header-title .dash-header-datetime .dash-header-time { font-size: 0.75rem; }
          .dash-header-badge-mobile {
            margin-inline-start: auto;
            gap: 4px !important;
            min-width: 0;
          }
          .dash-header-badge-mobile .dash-header-ai-btn {
            height: 30px;
            padding: 0 6px;
            gap: 3px;
            font-size: 0.75rem;
          }
          .dash-header-badge-mobile .dash-header-ai-btn > span:first-child {
            width: 18px;
          }
          .dash-header-badge-mobile > span,
          .dash-header-badge-mobile > button > span {
            padding: 4px 5px !important;
            gap: 3px !important;
            min-height: 26px !important;
          }
          .dash-header-badge-mobile > span span,
          .dash-header-badge-mobile > button > span span {
            font-size: 0.75rem !important;
            gap: 3px !important;
          }
          .dash-header-stats {
            order: 3;
            flex-basis: 100%;
            justify-content: flex-start;
            justify-self: auto;
            margin-top: 6px;
            /* corrected mobile geometry gate (2026-09-22): an 8-digit revenue painted past the Header at 320px - the stats may
               wrap onto a second line instead of overflowing (never clipped, never shrunk below legibility). */
            flex-wrap: wrap;
            row-gap: 2px;
            /* Codex/TEST 2026-10-05 (8-digit revenue): a tighter gap keeps "Total Quotes: nn  Total Revenue: $12,345,678.00" on
               ONE line from 360px (EN 360: 101.3 + 8 + 219.6 = 328.9 <= 330px); same fonts, nothing hidden or truncated. Every
               part is narrower than base c65f742 (600 vs 800 weight, 8/4px vs 18/5px gaps), so whenever base fits one line this
               fits too, and a wrap costs a 2px row-gap instead of 18px. */
            column-gap: 8px !important;
          }
          .dash-header-stats .dash-header-stat {
            gap: 4px !important;
          }
        }
        /* ONE-ROW contract at the narrowest phones (measured 2026-10-05, EN 320: title 136 + gap 6 + actions 150 =
           292 > row 290, so AI Chat + plan badge wrapped onto a second row and the greeting card grew 44px; base was
           289). The 12px label floor stays (no font change); only the horizontal padding of the two pills tightens. */
        @media (max-width: 360px) {
          .dash-header-badge-mobile .dash-header-ai-btn {
            padding: 0 4px;
          }
          .dash-header-badge-mobile > span,
          .dash-header-badge-mobile > button > span {
            padding: 4px 4px !important;
          }
        }
        /* ONE-ROW contract up to 420px with every plan badge (measured 2026-10-05, EN 390 FREE (TRIAL) badge at the 12px label
           floor: title 141.7 (base 800 weight) + 6 + AI Chat 87.8 + 4 + badge 142.5 = 382 > row 360, so the badges wrapped and
           the greeting card grew 44px vs base c65f742, which fits with its 9.9px labels). No label is hidden, truncated or set
           below 12px: on phones the greeting/date title steps from 20px to 18px (still the largest text in the card) and the
           pills / gaps tighten. */
        @media (max-width: 420px) {
          .dash-header-row > .dash-header-title {
            font-size: 1.125rem !important;
          }
          .dash-header-row {
            column-gap: 4px !important;
          }
          .dash-header-badge-mobile {
            gap: 3px !important;
          }
          .dash-header-badge-mobile .dash-header-ai-btn {
            padding: 0 4px;
          }
          .dash-header-badge-mobile > span,
          .dash-header-badge-mobile > button > span {
            padding: 4px 4px !important;
            gap: 2px !important;
          }
          .dash-header-badge-mobile > span span,
          .dash-header-badge-mobile > button > span span {
            gap: 2px !important;
          }
        }
        /* 8-digit revenue on ONE stats line at 360px (Codex/TEST 2026-10-05: EN 360 base 386 vs candidate 343). With the base
           800 weight, "Total Quotes: 16" (100) + 8 + "Total Revenue: $12,345,678.00" (226.2) = 334 > 330px row; the two stat
           VALUES step from 16.8px to 16px on the narrowest phones (labels stay 12px, nothing hidden or truncated). */
        @media (max-width: 380px) {
          .dash-header-stats .dash-header-stat-value {
            font-size: 1rem !important;
          }
        }
        .dash-neon-btn {
          transition: transform 0.15s ease, filter 0.15s ease;
        }
        .dash-neon-btn:hover {
          filter: brightness(1.08);
        }
        .dash-tab-btn {
          transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease;
        }
        {/* V2 Visual Completion Pass: the .dash-header-bar/.dash-header-logo-wrap/
            .dash-header-actions/.dash-header-profile/.dash-header-plan-badge-center/
            .dash-header-plan-badge-mobile-row/.dash-email-text/.dash-admin-badge-text
            rules that used to live here were dead CSS (UI-specialist-flagged) -
            the purple header-bar those classNames styled was already removed
            from the JSX in the Phase 1 sidebar/topbar pass; nothing in the
            current tree still uses those selectors (confirmed by a fresh grep
            before deleting). .dash-admin-logs-text is the one still-live
            selector from that old block (used by dash-topbar's AI Support Logs
            button) - its rule is preserved on its own below. */}
        @media (max-width: 640px) {
          .dash-admin-logs-text {
            display: none;
          }
        }
        /* חוק ברזל (תיקון בעלים מאושר - צפיפות מובייל): שינויים מתחת
           נכנסים אך ורק מתחת ל-768px - הדסקטופ נשאר בדיוק כפי שהיה, בלי
           שום שינוי לרוחב/ריווח/עוצמת הצפיפות שלו. כרטיסי ה-KPI/הצעה חמה
           מוקטנים כאן כ-30% (padding/gap/גודל אייקון/גודל טקסט הערך) -
           הערכים והתוויות עצמם נשארים קריאים ולא משתנים בחישוב. */
        @media (max-width: 768px) {
          /* חוק ברזל (תיקון בעלים - רוחב אפליקציה מאומתת במובייל): ה-
             padding הקבוע 10px של מעטפת התוכן הראשית (.dash-main-content)
             היה זהה בדסקטופ ובמובייל - במדידה חיה ב-390px נתן רוחב תוכן
             370px (94.9%), מחוץ ליעד הבעלים 4-8px לצד (376-382px רוחב
             תוכן). הוקטן כאן ל-6px רק מתחת ל-768px, בלי לגעת בערך
             הדסקטופ המקורי (10px, לא במדיה query זו). */
          .dash-main-content {
            padding: var(--pf-mobile-workspace-inset, 6px) !important;
          }
          .dash-kpi-grid {
            gap: 8px !important;
            margin-bottom: 10px !important;
            /* חוק ברזל (תיקון בעלים - העברה 2): grid-template-columns של
               הדסקטופ (repeat(auto-fit, minmax(200px, 1fr))) קרס לעמודה
               בודדת במובייל כי הרוחב הזמין (~370px) לא מספיק לשתי עמודות
               של 200px+gap. כפיית 2 עמודות שוות כאן פותרת זאת - "הצעה
               חמה" נשאר ברוחב מלא (span שתי העמודות) ע"י dash-kpi-hot
               למטה, בעוד סה"כ הצעות/הכנסות חולקות את השורה השנייה. */
            grid-template-columns: repeat(2, 1fr) !important;
          }
          .dash-kpi-hot {
            grid-column: 1 / -1 !important;
          }
          .dash-kpi-card {
            padding: 10px !important;
            gap: 8px !important;
            border-radius: 10px !important;
          }
          .dash-kpi-icon {
            width: 32px !important;
            height: 32px !important;
          }
          .dash-kpi-icon svg {
            width: 15px !important;
            height: 15px !important;
          }
          .dash-kpi-value {
            font-size: 1.15rem !important;
          }
          .dash-kpi-label {
            font-size: 0.75rem !important;
          }
          .dash-kpi-sub {
            font-size: 0.75rem !important;
          }
          /* חוק ברזל (Option B - Dashboard Section Boundary task, מובייל):
             אותו עיקרון-צפיפות כמו יתר הכרטיסים מתחת ל-768px - padding
             מוקטן, לא מבנה שונה. הגבול עצמו (border/radius/background)
             לא נגוע - זהה בכל רוחב, רק המרווח הפנימי מצטמצם. */
          .dash-upper-section {
            padding: 8px !important;
          }
          /* מרווח תחתון מספיק כדי שהתוכן האחרון בכל טאב (כולל שורת ההצעה
             האחרונה בהיסטוריה) יוכל לגלול לגמרי מעל אזור כפתור צאט ה-AI
             הצף וניווט התחתון הקבועים - בלי זה, תוכן בתחתית העמוד יכול
             להישאר "תקוע" מאחורי הכפתור הצף לצמיתות. גובה מדוד בפועל:
             ניווט תחתון ~58px + כפתור AI Chat יושב כ-85px מהתחתית - 100px
             נוסף מבטיח מרווח בטוח. */
          /* MOBILE WORKSPACE PRIORITY LAW (TEKANGO_AI_ARCHITECTURE.md §44): measured 178px (21% of an 844px
             viewport) for ~38px of text - 30px top padding + a marketing tagline + 100px bottom reserve. On mobile the
             authenticated workspace keeps ONLY the accessibility link (the tagline is redundant inside the signed-in
             app and stays on desktop), with small top/bottom padding: clearance of the fixed bottom nav is already provided ONCE by
             .dash-main-content's padding-bottom (the single mobile bottom inset), so the old 100px footer reserve
             was a duplicate. */
          .dash-footer {
            padding: 4px 12px 12px !important;
            border-top: none !important;
          }
          .dash-footer-brand {
            display: none !important;
          }
          .dash-footer button {
            min-height: 32px;
          }
          /* חוק ברזל (תיקון בעלים - העברה 2): הודעת "תקופת ניסיון" נמדדה
             בפועל בגובה 67px עם flex-wrap ל-2 שורות ב-390px, כי הטקסט
             המלא ארוך מדי לרוחב הזמין. nowrap + טקסט מקוצר ייעודי
             (dash-trial-compact) במקום הטקסט המלא (dash-trial-full)
             מצמצם לשורה אחת קומפקטית בלי לאבד מידע חשוב. */
          .dash-trial-alert {
            flex-wrap: nowrap !important;
            padding: 6px 10px !important;
          }
          .dash-trial-full {
            display: none !important;
          }
          .dash-trial-compact {
            display: inline !important;
          }
        }

        /* ProFlow V2 Phase 1 — shared shell: sidebar (desktop/tablet-landscape)
           + light topbar. Sidebar/topbar are new; every element they contain
           reuses pre-existing state/handlers only (see JSX above) - this
           block is pure presentation. Breakpoint (768px) intentionally
           matches .mobile-bottom-nav's own existing breakpoint above, so
           there is no width range where neither nav is visible. */
        /* OWNER CORRECTION (RTL/LTR Sidebar Position task, supersedes the
           "sidebar always physically LEFT in both languages" rule stated in
           every prior V2 round from the Visual Transformation Pass onward):
           that rule was introduced by mistake and is EXPLICITLY CORRECTED
           here, not merely revisited. The historical rounds that built and
           relied on it (documented in PROFLOW_PROJECT_CONTEXT.md/HANDOFF.md)
           are preserved as an accurate record of what was implemented and
           why at the time - they are not deleted or rewritten - but the
           rule itself no longer governs. New canonical rule: Hebrew/RTL ->
           sidebar physically RIGHT, workspace physically LEFT of it;
           English/LTR -> sidebar physically LEFT, workspace physically
           RIGHT of it (i.e. the sidebar now sits at the natural inline-start
           edge of each language, matching ordinary RTL/LTR product
           convention, rather than being pinned to one physical side
           regardless of language). Mechanism: this container's own
           direction now tracks the real page language instead of being
           permanently forced to ltr - since the sidebar (<aside>) is still
           the first DOM child before .dash-shell-main, a flex row's first
           child sits at the container's own inline-start, which is now
           correctly the physical right under Hebrew's dir:rtl and the
           physical left under English's dir:ltr. No language-specific
           duplicate markup/pages were introduced - this is the same single
           JSX tree for both languages, mirrored automatically by dir, per
           the project's own established directional-mirroring convention
           used everywhere else in this file. */
        .dash-shell-body {
          display: flex;
          flex-direction: row;
          direction: ${isHebrew ? 'rtl' : 'ltr'};
          flex: 1 1 auto;
          min-height: 0;
        }
        /* V2 Dark Sidebar (Owner-approved direction, this round): the light/
           white sidebar from the immediately-prior round is superseded -
           the Owner confirmed the dark-navy concept discussed earlier in
           this V2 effort is the actual target. Colors only vs. the
           immediately-prior structure. */
        /* Internal content direction (UNCHANGED by the physical-position
           correction above): the sidebar's own direction has always tracked
           isHebrew independently of its physical placement, and still does
           - Hebrew sidebar content is genuinely RTL (right-aligned text,
           icon right-of-label), English content is genuinely LTR. What
           changed is only WHERE the sidebar physically sits (see
           .dash-shell-body above), never how its own content reads.
           border-inline-end below (changed from a hardcoded border-right)
           is now a logical property so it resolves to the correct physical
           edge automatically as the sidebar's own side changes with
           language: right-edge border when the sidebar direction is ltr
           (English, sidebar physically left, content area to its right),
           left-edge border when rtl (Hebrew, sidebar physically right,
           content area to its left) - a hardcoded border-right would have
           put the seam on the wrong edge for Hebrew after this correction. */
        .dash-sidebar {
          direction: ${isHebrew ? 'rtl' : 'ltr'};
          width: 180px;
          flex-shrink: 0;
          background: ${SIDEBAR.sidebarBg};
          border-inline-end: 1px solid ${SIDEBAR.sidebarBorder};
          display: flex;
          flex-direction: column;
          padding: 20px 14px;
          box-sizing: border-box;
          /* Sidebar/Header Top Alignment Polish (Owner-approved, this round):
             top corners only, matching .dash-upper-section's own RADIUS.lg -
             physical top-left/top-right (not inline-start/end), since "top"
             is a vertical concept unaffected by RTL/LTR mirroring. Bottom
             corners stay square (0, unchanged) - the sidebar still meets the
             shell's own bottom edge flush, only its new top edge (see the
             margin-top/height pair below, desktop-only) floats and needs
             rounding to read as one composition with the header. */
          border-top-left-radius: ${RADIUS.lg};
          border-top-right-radius: ${RADIUS.lg};
        }
        /* Sidebar Branding Hierarchy (Owner-authorized reversal): the
           business identity is the PRIMARY brand element at the top of the
           sidebar - "my business running on ProFlow", not "ProFlow, with my
           business name somewhere below." This is a deliberate, scoped
           exception to ProFlowLogo.jsx's own general "the platform brand in
           every header is always the uniform ProFlow logo, never a
           business-uploaded image" comment - that rule is about customer-
           facing/system chrome in general; the Owner has explicitly
           authorized business-logo-primary specifically for this
           authenticated sidebar, in writing.
           Desktop Header Removal task (further prominence increase): mark
           38px->52px, name 0.98rem->1.1rem, more breathing room (padding/
           gap increased), and a border-bottom separator - all deliberately
           modest (not doubled/tripled) to stay "balanced" and not consume
           excessive sidebar height, per the Owner's own explicit constraint.
           Long names now wrap up to 2 lines (-webkit-line-clamp) instead of
           a hard single-line ellipsis, so a genuinely long business name
           degrades gracefully without breaking the sidebar's own layout -
           still safely bounded (clamped, not unbounded growth).
           Final Dashboard/Sidebar Polish task, §A (logo-first refinement):
           when a valid logo exists, this block now renders ONLY the light-
           canvas logo image (see .dash-sidebar-brand-logo-canvas below) -
           the owner already knows their own business name, so repeating it
           in text beside a real uploaded logo was redundant. The mark+name
           fallback (unchanged) still renders exactly as before whenever
           there is no logo, the URL is empty, or the image genuinely fails
           to load (onError-driven, not a guess - see sidebarLogoFailed
           state above the component's return statement). align-items/gap
           below still work correctly for both the single-child (logo) and
           two-child (mark+name) cases without any conditional CSS. */
        .dash-sidebar-brand {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 2px 6px 16px;
          margin-bottom: 10px;
          border-bottom: 1px solid ${SIDEBAR.sidebarBorder};
        }
        .dash-sidebar-brand-mark {
          width: 52px;
          height: 52px;
          border-radius: ${RADIUS.md};
          background: ${NEON.violet};
          color: #ffffff;
          font-weight: 800;
          font-size: 1.3rem;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          overflow: hidden;
        }
        /* Final Dashboard/Sidebar Polish task, §A (valid-logo case): when a
           real business logo exists and loads, it is now the ONLY identity
           element shown (no repeated bizName text beside/beneath it, per
           the Owner's explicit instruction) - so it needs real presence, a
           light neutral canvas so a black/dark-transparent logo doesn't
           disappear against the dark sidebar (the exact failure mode a
           plain img on ${SIDEBAR.sidebarBg} would have), and object-fit:
           contain (never cover/crop) so the uploaded file's own aspect
           ratio is always fully preserved - square/wide/tall logos all
           fit safely without stretching or cropping.
           Authenticated UI Coherence task, §Business Logo: stage enlarged
           further (76px->92px height, 10px->7px padding) so the logo uses
           nearly all available stage width, per the Owner's own explicit
           "larger, more intentional... nearly all available stage width"
           requirement - still bounded (a fixed maximum height, not
           unbounded growth) so no upload can break the sidebar's layout.
           Border opacity raised (0.14->0.55) so the required "subtle 1px
           white border" genuinely reads as a border against the dark
           sidebar backdrop, not just an invisible near-transparent line.
           Consolidated Open UI Corrections task, §E (real defect found +
           fixed): the canvas above was a FIXED-size box (width:100%,
           height:92px) with the image centered inside via object-fit:
           contain - correct for preventing crop/stretch, but for any logo
           whose own aspect ratio doesn't happen to match the box's own
           (e.g. a compact/near-square mark, or a wide-but-short lockup),
           this left large areas of the box's own white background fill
           visible around a comparatively small rendered image - exactly
           the Owner's own "small logo inside a large solid-white card"
           finding, not a false complaint. Fixed by making the canvas
           SHRINK-WRAP to the image's own actual rendered size (bounded by
           max-width/max-height, not a fixed width/height) - width:100%
           replaced with max-width:100% + margin:0 auto (auto-margin
           centering is a standard, reliable flex-item technique - .dash-
           sidebar-brand is already display:flex, so the canvas centers
           within its row's available space with zero free height/width
           remaining once it shrinks to content); height:92px replaced
           with max-height. The net effect: a genuinely wide/lockup-style
           logo still uses nearly all available width (unchanged from
           before, since a wide image's OWN natural size already approaches
           the max-width bound); a compact/near-square logo now renders in
           a correspondingly compact frame - the white area always hugs
           the actual image, never balloons into an oversized card around
           it. Border changed from white (which was only ever visible
           against the dark sidebar, and became largely redundant once the
           box tightly hugs the image) to a subtle dark tint
           (rgba(0,0,0,0.10)) so it reads as a genuine frame against the
           white padding fill itself, exactly the Owner's "border must
           visually read as a border, not as a white background panel"
           requirement - the box-shadow (unchanged) still provides
           separation from the dark sidebar. Padding reduced 7px->5px, per
           the Owner's own explicit "approximately 4-6px" spec. The
           whitespace-trim mechanism (trimmedLogoSrc/logoTrim.js) is
           completely unaffected by this change - it operates on the image
           source before this CSS ever sees it, and continues to be used
           exactly as before (see the img src below).
           Whitespace investigation finding (recorded, not guessed): the
           visible empty space around a real uploaded logo can come from
           either (a) this canvas's own CSS padding (now minimal, 7px) or
           (b) transparent pixels baked into the uploaded PNG/SVG file
           itself, which no CSS change can ever remove - only pixel-level
           inspection of the actual file can distinguish these. Since no
           TEST account available to this task has an uploaded logo with
           baked-in whitespace to inspect empirically, a conservative,
           non-destructive, fail-safe automatic trim was implemented
           instead of guessing: trimmedLogoSrc (state above, computed by
           computeTransparentTrimBounds in utils/logoTrim.js) reads the
           real uploaded image via an offscreen <canvas>, finds the
           bounding box of only genuinely transparent (alpha===0) border
           pixels - never "white" pixels, so a logo with an intentional
           white background is never miscropped - and renders a cropped
           data URL in place of the raw file for the sidebar's own display
           only. The original bizLogoUrl/stored file is never read-modified
           or re-uploaded; any failure (CORS-tainted canvas, unsupported
           format, no transparency to trim) silently falls back to the
           exact prior raw-image behavior via trimmedLogoSrc staying null -
           see the useEffect above the component's return statement. */
        .dash-sidebar-brand-logo-canvas {
          max-width: 100%;
          max-height: 92px;
          margin: 0 auto;
          background: #ffffff;
          border-radius: ${RADIUS.md};
          border: 1px solid rgba(0,0,0,0.10);
          box-shadow: 0 2px 8px -2px rgba(0,0,0,0.35);
          padding: 5px;
          box-sizing: border-box;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
        }
        .dash-sidebar-brand-logo-img {
          max-width: 100%;
          max-height: 82px;
          width: auto;
          height: auto;
          object-fit: contain;
          display: block;
        }
        .dash-sidebar-brand-name {
          min-width: 0;
          flex: 1 1 auto;
          color: ${SIDEBAR.sidebarTextActive};
          font-size: 1.1rem;
          font-weight: 800;
          line-height: 1.25;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
          text-overflow: ellipsis;
          word-break: break-word;
          text-align: ${isHebrew ? 'right' : 'left'};
        }
        /* Brand lockup exception, deliberate: the ProFlow icon-mark +
           wordmark is a logotype (Latin-script brand text), not
           translatable UI copy - conventional RTL products (Hebrew Gmail/
           Slack/Facebook) keep a brand lockup's own internal orientation
           fixed regardless of interface language, the same way this
           project's own ProFlowLogo component already always renders "Pro"
           + "Flow" left-to-right. Only the ProFlowLogo element itself is
           exempted this way (it self-manages via its own hardcoded internal
           dir="ltr" span, confirmed from its own source); the "Powered by"
           label is real translatable UI copy and follows the sidebar's own
           per-language direction like every other row.
           Desktop Header Removal task (Owner correction - relocation, not a
           new decision): this lockup moves from directly beneath the
           business-brand block (top) to the very bottom of the sidebar,
           after the user/plan identity footer, as the final quiet platform
           signature - see the JSX further below where it now renders inside
           .dash-sidebar-footer, last. Centered (was start-aligned) since it
           now terminates the whole sidebar as a signature line rather than
           sitting inside a left-to-right-reading block; a border-top
           separator (was margin-bottom spacing before the nav) marks it as
           its own distinct zone, matching the border-bottom now used on the
           business-brand block above - still deliberately quiet, never
           competing with the business name.
           Final Dashboard/Sidebar Polish task, §F: opacity nudged 0.55->
           0.72 - the Owner's own words were "it must remain quiet and
           secondary, but it must be readable... increase contrast only
           enough to meet that requirement," so this is a small, deliberate
           bump, not a redesign of the lockup's treatment. */
        .dash-sidebar-platform-brand {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          padding: 12px 6px 0;
          margin-top: 10px;
          border-top: 1px solid ${SIDEBAR.sidebarBorder};
          opacity: 0.72;
        }
        /* Owner console 2026-10-18 ("תחזיר רק מועל עי", "האם אפשר שהלוגו יהיה ברור יותר?", "רק עם רקע לבן, אין צרוך ב2 שורות"): one line as
           before; the small symbol on a white square at full strength */
        .dash-sidebar-platform-brand { opacity: 1; }
        .dash-sidebar-platform-brand .dash-sidebar-platform-brand-label { color: #ffffff; }
        .dash-sidebar-platform-brand-logo { display: inline-flex; padding: 2px; background: #ffffff; border-radius: 0; line-height: 0; }
        .dash-sidebar-platform-brand-label {
          font-size: 0.75rem;
          font-weight: 600;
          color: ${SIDEBAR.sidebarTextMuted};
          text-transform: uppercase;
          letter-spacing: 0.04em;
          white-space: nowrap;
        }
        /* Desktop Header Removal task, §E/§G: new sidebar utility zone -
           AI Chat action (all users) + relocated Super Admin "AI Support
           Logs" action - sits after primary navigation, before the user/
           plan/footer identity region, per the Owner's own explicit
           ordering. Deliberately reuses .dash-sidebar-btn's own quiet nav
           language (not the strong-gradient CTA style) so it reads as a
           secondary action, never competing with "New Quote" above it. */
        .dash-sidebar-utility {
          display: flex;
          flex-direction: column;
          gap: 3px;
          padding-top: 10px;
          margin-top: 8px;
          border-top: 1px solid ${SIDEBAR.sidebarBorder};
        }
        .dash-sidebar-nav {
          display: flex;
          flex-direction: column;
          gap: 3px;
          flex: 1 1 auto;
          overflow-y: auto;
        }
        /* Task 16 (restrained authenticated treatment): the CTA is the one SOLID accent element in the shell - no
           gradient, no glow; a hairline inset edge keeps it legible against the #202A34 shell. */
        .dash-sidebar-cta {
          display: flex;
          align-items: center;
          gap: 8px;
          background: ${NEON.violet};
          color: #ffffff;
          border: none;
          border-radius: ${RADIUS.sm};
          padding: 11px 14px;
          font-weight: 800;
          font-size: 0.86rem;
          cursor: pointer;
          box-shadow: inset 0 0 0 1px rgba(255,255,255,0.10);
          margin-bottom: 14px;
          font-family: inherit;
          transition: background 0.15s ease;
        }
        .dash-sidebar-cta:hover {
          background: ${NEON.violetLight};
        }
        .dash-sidebar-btn {
          display: flex;
          align-items: center;
          gap: 11px;
          background: transparent;
          color: ${SIDEBAR.sidebarText};
          border: none;
          border-inline-start: 3px solid transparent;
          border-radius: ${RADIUS.sm};
          padding: 9px 12px;
          font-weight: 600;
          font-size: 0.86rem;
          cursor: pointer;
          text-decoration: none;
          transition: background 0.15s ease, color 0.15s ease;
          font-family: inherit;
        }
        .dash-sidebar-btn:hover {
          background: ${SIDEBAR.sidebarItemHoverBg};
          color: ${SIDEBAR.sidebarTextActive};
        }
        /* Restrained active state - a subtle purple tint + a thin accent
           edge, not a solid-purple block (Owner explicit: "avoid making
           every nav item a large solid-purple button"; the CTA above
           remains the one deliberately strong-purple element). */
        /* Task 16: active item = the refined '.mg-nav .active' (#2a4048 fill + 3px #7fb2ba edge on the inline-start side,
           which follows dir: HE right edge / EN left edge) and white text - never color alone. */
        .dash-sidebar-btn-active {
          background: ${SIDEBAR.sidebarItemActiveBg};
          border-inline-start: 3px solid ${SIDEBAR.sidebarItemActiveEdge};
          color: ${SIDEBAR.sidebarTextActive};
          font-weight: 700;
        }
        .dash-sidebar-btn-active:hover {
          background: #314B55;
        }
        .dash-sidebar-btn-ghost {
          opacity: 0.85;
          font-size: 0.78rem;
        }
        /* Final Dashboard/Sidebar Polish task, §B: restrained purple/pink
           accent - more visible than a plain .dash-sidebar-btn row (a
           subtle gradient wash + a matching 1px border), but deliberately
           NOT another solid-fill button like .dash-sidebar-cta ("New
           Quote") - that CTA must stay the one visually strongest action.
           font-weight bumped 600->700 for a touch more presence, matching
           the slightly stronger visual weight without changing size/scale
           relative to the other nav icons (still 17px, same stroke width). */
        .dash-sidebar-btn-ai {
          background: rgba(255,255,255,0.04);
          border: 1px solid rgba(255,255,255,0.12);
          color: ${SIDEBAR.sidebarText};
          font-weight: 700;
        }
        .dash-sidebar-btn-ai:hover {
          background: ${SIDEBAR.sidebarItemHoverBg};
          border-color: rgba(255,255,255,0.20);
          color: ${SIDEBAR.sidebarTextActive};
        }
        /* Task 16: one visible focus ring geometry (3px, offset 2px) whose COLOUR follows the adjacent surface (WCAG
           1.4.11 >= 3:1): the refined amber #efb75d on the dark side navigation / dark topbar (9:1 on #152229), the
           accent #0f6672 on the light business header (6.6:1 on white - amber there would be ~1.8:1). */
        .dash-sidebar-btn:focus-visible,
        .dash-sidebar-cta:focus-visible,
        .dash-sidebar-btn-ai:focus-visible,
        .dash-sidebar-signout:focus-visible,
        .dash-drawer-toggle:focus-visible,
        .dash-topbar-ghost-btn:focus-visible,
        .dash-topbar-ai-btn:focus-visible {
          outline: ${APP_FOCUS.width} solid ${SIDEBAR.focusRing};
          outline-offset: ${APP_FOCUS.offset};
        }
        .dash-upper-section button:focus-visible {
          outline: ${APP_FOCUS.width} solid ${APP_FOCUS.ring};
          outline-offset: ${APP_FOCUS.offset};
        }
        /* Items inside the scrolling .dash-sidebar-nav: an outset ring would be clipped by the nav's own overflow
           box, so the same ring is drawn just inside the item edge there. */
        .dash-sidebar-nav .dash-sidebar-btn:focus-visible,
        .dash-sidebar-nav .dash-sidebar-cta:focus-visible {
          outline-offset: -3px;
        }
        .mobile-bottom-nav button:focus-visible,
        div[role="menu"] > button[role="menuitem"]:focus-visible {
          outline: ${APP_FOCUS.width} solid ${APP_FOCUS.ring};
          outline-offset: ${APP_FOCUS.offset};
        }
        .dash-sidebar-footer {
          border-top: 1px solid ${SIDEBAR.sidebarBorder};
          padding-top: 12px;
          margin-top: 10px;
        }
        .dash-sidebar-admin-badge {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          background: rgba(255,255,255,0.08);
          color: ${SIDEBAR.sidebarText};
          font-size: 0.75rem;
          font-weight: 800;
          padding: 3px 7px;
          border-radius: 4px;
          margin-bottom: 8px;
          border: 1px solid ${SIDEBAR.sidebarBorder};
        }
        .dash-sidebar-user {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .dash-sidebar-avatar {
          width: 32px;
          height: 32px;
          border-radius: 50%;
          background: ${NEON.violet};
          color: #ffffff;
          font-weight: 800;
          font-size: 0.8rem;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .dash-sidebar-user-text {
          min-width: 0;
          flex: 1 1 auto;
        }
        .dash-sidebar-user-name {
          color: ${SIDEBAR.sidebarTextActive};
          font-size: 0.78rem;
          font-weight: 700;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          text-align: ${isHebrew ? 'right' : 'left'};
        }
        .dash-sidebar-signout {
          background: none;
          border: none;
          color: ${SIDEBAR.sidebarTextMuted};
          cursor: pointer;
          flex-shrink: 0;
          padding: 5px;
          border-radius: ${RADIUS.sm};
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .dash-sidebar-signout:hover {
          background: ${SIDEBAR.sidebarItemHoverBg};
          color: ${SIDEBAR.sidebarTextActive};
        }
        /* Task G (Owner-authorized, Mobile Sign Out): mobile counterpart of
           the desktop .dash-sidebar-signout button above - same restrained
           destructive red language already used elsewhere in this file for
           the Hot Quote alert (rgba(220,38,38,...) background/border, see
           its own rule further below), same :focus-visible outline token
           (2px solid NEON.violet, 1px offset) already established by
           .dash-sidebar-btn-ai/.dash-topbar-ai-btn above - reused, not
           reinvented. */
        .dash-mobile-signout-btn:hover {
          background: rgba(163,58,58,0.10) !important;
        }
        .dash-mobile-signout-btn:focus-visible {
          outline: ${APP_FOCUS.width} solid ${APP_FOCUS.ring};
          outline-offset: ${APP_FOCUS.offset};
        }
        /* Task 16: mobile navigation touch targets - every bottom-nav item and every "More" menu item is at least
           44x44px. The bar grows to ~54px (+ safe area), still under the 58px the "More" popover anchors above and the
           66px .dash-main-content bottom clearance. */
        @media (max-width: 768px) {
          .mobile-bottom-nav > button {
            min-height: 44px;
            min-width: 44px;
            justify-content: center;
            font-size: 0.75rem !important;
            padding-inline: 2px !important;
          }
          div[role="menu"] > button[role="menuitem"] {
            min-height: 44px;
          }
        }

        .dash-shell-main {
          direction: ${isHebrew ? 'rtl' : 'ltr'};
          flex: 1 1 auto;
          display: flex;
          flex-direction: column;
          min-width: 0;
        }
        /* Desktop Shell Height/Scroll Contract (Owner-approved): the sidebar
           must stay fully visible/fixed while only the main workspace
           scrolls - one intentional primary scroll area, not the whole
           page growing indefinitely as Quote History gains rows. Desktop-
           only (min-width:769px, the exact inverse of the sidebar's own
           existing ≤768px hide breakpoint below) - mobile is completely
           unaffected and keeps its current, already-tested, natural
           whole-page scroll (explicit Owner requirement: "do not force the
           desktop fixed-sidebar pattern onto phones"). min-height:0 on
           every flex link in the chain is required, not decorative - a
           flex item's default min-height:auto is exactly what silently
           breaks nested flex+overflow scrolling (the parent would grow to
           fit content instead of the child scrolling) if omitted. */
        /* ONE responsive static-block / inner-body scroll contract (all
           viewports: desktop, tablet landscape/portrait, mobile). The app
           shell is a fixed-height column; the canonical Header and each
           screen's static block (title/controls/column header) never scroll;
           ONLY the screen's inner body scrolls, and only when it overflows.
           Responsive differences change layout (cards/columns/spacing) - never
           what is sticky or what owns scroll. The former desktop-only media
           query made compact viewports fall back to natural page scroll, which
           let screen controls scroll away under a still-sticky Header.
             .pf-screen       the screen card: flex column under the Header.
             .pf-screen-body  the ONLY vertical scroll owner (begins exactly
                              where the static block ends).
             .pf-head-gutter  static column-header row aligned with the body.
           min-height:0 on every flex link is required (default min-height:auto
           would grow the parent instead of scrolling the child). */
        .dash-app-shell {
          height: 100vh;
          height: 100dvh;
          overflow: hidden;
        }
        .dash-shell-outer {
          min-height: 0;
          height: 100%;
        }
        .dash-shell-body {
          min-height: 0;
        }
        .dash-shell-main {
          min-height: 0;
          height: 100%;
        }
        .dash-main-content {
          flex: 1 1 auto;
          min-height: 0;
          overflow-y: auto;
        }
        .pf-screen {
          display: flex;
          flex-direction: column;
          flex: 1 1 auto;
          min-height: 0;
        }
        .pf-screen > * {
          flex: 0 0 auto;
        }
        .pf-screen > .pf-screen-body {
          flex: 1 1 auto;
          min-height: 0;
          overflow-y: auto;
          scrollbar-gutter: stable;
          padding-top: 12px;
        }
        /* Children of the scroll body never shrink to fit - they scroll. (A flex
           column body would otherwise squash overflow:hidden cards/rows to ~0px
           when the body is height-constrained, making them untappable.) */
        .pf-screen > .pf-screen-body > * {
          flex-shrink: 0;
        }
        /* Content-dependent scrollbar: track always drawn only where a screen
           explicitly opts in (e.g. a short Catalog). */
        .pf-screen > .pf-screen-body.pf-screen-body--track {
          overflow-y: scroll;
        }
        /* The gap between the static block and the body is the body's own
           padding-top (scrolls with content), never a margin on the static
           block - so body top == static block bottom exactly. */
        .pf-screen > :has(+ .pf-screen-body),
        .pf-screen > .pf-head-gutter {
          margin-bottom: 0 !important;
        }
        .pf-screen > .pf-head-gutter + .pf-screen-body {
          padding-top: 0;
        }
        .pf-screen > .pf-head-gutter {
          overflow: hidden;
          scrollbar-gutter: stable;
        }
        /* ===== Quote workspace base (all viewports; phones/cards keep this compact look) ===== */
        .quote-workspace-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 12px;
          flex-wrap: wrap;
          gap: 10px;
        }
        .quote-workspace-heading { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
        .quote-workspace-title { font-size: 1.2rem; font-weight: 800; letter-spacing: normal; margin: 0; }
        .quote-workspace-subtitle { margin: 3px 0 0; color: ${NEON.textMuted}; font-size: 0.78rem; font-weight: 500; }
        .quote-overview {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(132px, 1fr));
          border: 1px solid ${NEON.border};
          border-radius: ${RADIUS.sm};
          background: ${NEON.bgCardAlt};
          margin-bottom: 12px;
          overflow: hidden;
        }
        .quote-overview-cell {
          position: relative;
          min-width: 0;
          min-height: 50px;
          padding: 8px 12px;
          display: flex;
          align-items: baseline;
          justify-content: center;
          gap: 7px;
          border-inline-start: 1px solid ${NEON.border};
        }
        .quote-overview-cell:first-child { border-inline-start: none; }
        .quote-overview-value { color: ${NEON.textPrimary}; font-size: 1.05rem; font-weight: 800; }
        .quote-overview-label { color: ${NEON.textSecondary}; font-size: 0.75rem; font-weight: 600; white-space: nowrap; }
        /* IRON-MARKET-004: several persisted quote currencies share the total cell as separate tokens (never one mixed sum) */
        .quote-overview-cell--multi .quote-overview-value { font-size: 0.85rem; justify-content: center; }

        /* New-quote menu + sidebar account menu popovers (position:fixed, placed from the trigger rect by the components) */
        .pf-newquote-menu { position: relative; }
        .pf-newquote-popover,
        .pf-account-popover {
          position: fixed;
          z-index: 100000;
          box-sizing: border-box;
          min-width: 268px;
          max-width: calc(100vw - 16px);
          padding: 6px;
          display: flex;
          flex-direction: column;
          gap: 2px;
          background: #ffffff;
          color: #0f172a;
          border: 1px solid #dde1e8;
          border-radius: 10px;
          box-shadow: 0 14px 34px -10px rgba(15, 23, 42, 0.32);
        }
        .pf-newquote-popover { min-width: 0; max-width: min(268px, calc(100vw - 24px)); }
        /* Owner console 2026-11-11 (unified quote, item 11): the start window "איך תרצו להתחיל?" - centred, four large choices with their
           explanation line, and Back; it fits a 390px phone (one column) and a desktop (two columns) */
        .pf-newquote-backdrop { position: fixed; inset: 0; z-index: 100000; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(15, 23, 42, 0.45); }
        .pf-newquote-window { box-sizing: border-box; inline-size: min(620px, 100%); max-block-size: calc(100dvh - 32px); overflow-y: auto; padding: 22px; border-radius: 16px; background: #ffffff; color: #0f172a; box-shadow: 0 24px 60px -18px rgba(15, 23, 42, 0.45); }
        .pf-newquote-title { margin: 0 0 6px; font-size: 1.3rem; font-weight: 800; line-height: 1.3; }
        .pf-newquote-sentence { margin: 0 0 16px; color: #475569; font-size: 0.92rem; line-height: 1.5; }
        .pf-newquote-choices { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
        .pf-newquote-window .pf-newquote-item { min-block-size: 76px; padding: 14px; border: 1px solid #dde1e8; border-radius: 12px; }
        .pf-newquote-window .pf-newquote-item svg { color: #102444; }
        .pf-newquote-window .pf-newquote-item:hover, .pf-newquote-window .pf-newquote-item:focus-visible { border-color: #102444; background: #e9edf3; }
        .pf-newquote-back { margin-block-start: 14px; min-block-size: 44px; padding: 0 18px; border: 1px solid #cbd5e1; border-radius: 10px; background: #ffffff; color: #0f172a; font: inherit; font-weight: 700; cursor: pointer; }
        @media (max-width: 560px) { .pf-newquote-choices { grid-template-columns: minmax(0, 1fr); } }
        .pf-newquote-item,
        .pf-account-item {
          display: flex;
          align-items: flex-start;
          gap: 11px;
          inline-size: 100%;
          box-sizing: border-box;
          padding: 9px 10px;
          border: 0;
          border-radius: 8px;
          background: transparent;
          color: inherit;
          font: inherit;
          text-align: start;
          cursor: pointer;
        }
        .pf-newquote-item svg { flex: none; margin-top: 1px; color: #102444; }
        .pf-newquote-item-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
        .pf-newquote-item-text strong { font-size: 14.5px; font-weight: 600; line-height: 1.3; }
        .pf-newquote-item-text small { font-size: 12.5px; color: #475569; line-height: 1.35; }
        .pf-account-item { align-items: center; min-height: 40px; font-size: 14.5px; font-weight: 500; }
        .pf-account-item svg { flex: none; color: #475569; }
        .pf-account-item--danger,
        .pf-account-item--danger svg { color: #b42318; }
        .pf-newquote-item:hover,
        .pf-newquote-item:focus-visible,
        .pf-account-item:hover,
        .pf-account-item:focus-visible { background: #eef3fb; outline: none; }

        /* Hot-quote banner: first child of the quotes workspace, directly under the header band (never inside it). Tinted
           rose/orange, one line (40px), logical properties only so dir=rtl/ltr mirrors it. */
        .quote-hot-banner {
          box-sizing: border-box;
          min-height: 40px;
          display: flex;
          align-items: center;
          gap: 8px;
          margin: 0 0 14px;
          padding-block: 0;
          /* the eye button is the first child (inline-start), the text runs toward inline-end */
          padding-inline: 4px 12px;
          border: 1px solid #fdba74;
          border-radius: 8px;
          background: #fff4ed;
          color: #9a3412;
          font-size: 13px;
          line-height: 1.3;
        }
        /* Owner correction 2026-10-09: the real client name AND the view count must stay readable - a long name wraps onto
           more lines instead of ellipsizing the count away. The 2px block padding lives on the text, so a one-line alert keeps
           the exact bar height (set by the eye button / min-height) on every device. */
        .quote-hot-banner-text {
          flex: 1 1 auto;
          min-width: 0;
          padding-block: 2px;
          white-space: normal;
          overflow-wrap: anywhere;
          color: #9a3412;
          font-weight: 500;
        }
        .quote-hot-banner-name { padding: 0; background: transparent; color: #c2410c; font-weight: 700; }
        /* Owner 2026-10-18 ("להחזיר את כל מה ששונה ללא אישור שלי") #3: the empty state is neutral (no alert colour) */
        .quote-hot-banner.quote-hot-banner--empty { background: #f6f8fb; border-color: #d6dfea; color: #50627a; }
        .quote-hot-banner--empty .quote-hot-banner-hint { font-weight: 500; opacity: 0.85; }
        .quote-hot-banner-action {
          flex: none;
          /* 32px so the 24px illustrated eye (Owner update 2026-10-09) keeps its own clear area inside the 40px banner */
          inline-size: 32px;
          block-size: 32px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 0;
          border: 1px solid #fdba74;
          border-radius: 7px;
          background: #ffedd5;
          color: #9a3412;
          cursor: pointer;
        }
        .quote-hot-banner-action:hover { background: #fed7aa; }
        /* Owner 2026-10-19 (L-25 / L-26 approval): the next-step banner's visible text action, at the inline end of the same banner */
        .quote-hot-banner-cta {
          flex: none;
          min-height: 30px;
          padding: 0 12px;
          border: 1px solid #c2410c;
          border-radius: 999px;
          background: #ffffff;
          color: #9a3412;
          font: inherit;
          font-weight: 700;
          white-space: nowrap;
          cursor: pointer;
        }
        .quote-hot-banner-cta:hover { background: #ffedd5; }
        .quote-hot-banner-cta:focus-visible { outline: 2px solid #102444; outline-offset: 2px; }
        /* Owner 2026-10-19 (L-15 approval, Back everywhere): "Back to <the previous screen>" at the top of the screen (inline-start) */
        .dash-nav-back {
          align-self: flex-start;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          min-height: 36px;
          margin: 0 0 10px;
          padding: 0 14px;
          border: 1px solid #c9d6d3;
          border-radius: 999px;
          background: #ffffff;
          color: #102444;
          font: inherit;
          font-size: 0.84rem;
          font-weight: 700;
          cursor: pointer;
          white-space: nowrap;
        }
        .dash-nav-back:hover { background: #e9edf3; }
        .dash-nav-back:focus-visible { outline: 2px solid #102444; outline-offset: 2px; }
        @media (max-width: 768px) { .dash-nav-back { min-height: 44px; margin-bottom: 8px; } }
        /* Owner 2026-10-19 (L-25 / L-26, "תתקן גם את ההצעה החמה! כמו שאמרת"): phones / tablet portrait keep the banner on ONE line at
           its original height - a short text (only a long name shortens; the count / days always stay visible) and a short button */
        .quote-hot-banner .qhb-short { display: none; }
        @media (max-width: 768px) {
          /* Owner 2026-10-23 (L-25 / L-26): the "no urgent step" note has no short line - it keeps its own text on the phone (it was an empty box) */
          .quote-workspace .quote-hot-banner:not(.quote-hot-banner--empty) .quote-hot-banner-text { display: none; }
          .quote-workspace .quote-hot-banner .qhb-short { display: flex; flex: 1 1 auto; min-width: 0; align-items: baseline; white-space: nowrap; color: #9a3412; font-weight: 500; }
          .quote-workspace .quote-hot-banner .qhb-short-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
          .quote-workspace .quote-hot-banner .qhb-short-rest { flex: none; white-space: pre; }
          .quote-workspace .quote-hot-banner-cta[data-short] { min-height: 36px; padding: 0 12px; font-size: 0; }
          .quote-workspace .quote-hot-banner-cta[data-short]::after { content: attr(data-short); font-size: 12.5px; }
        }
        /* Owner 2026-10-18: the quote list in pages - separate, clearly outlined "previous" / "next" buttons with the highlighted
           "page X of Y" between them (every width; the desktop card adjusts its height below) */
        .quote-modern-pager { flex: none; box-sizing: border-box; display: flex; align-items: center; justify-content: center; gap: 12px; padding: 10px 4px; margin-top: 4px; background: transparent; font-size: 13px; }
        .quote-modern-page-btn { min-height: 40px; padding: 0 16px; border: 1.5px solid #0a55da; border-radius: 8px; background: #ffffff; color: #0a55da; font: inherit; font-weight: 700; cursor: pointer; white-space: nowrap; }
        .quote-modern-page-btn:hover:not(:disabled) { background: #eef4ff; }
        .quote-modern-page-btn:disabled { border-color: #d6dfea; color: #94a3b8; background: #f6f8fb; cursor: default; }
        .quote-modern-page-btn:focus-visible { outline: 2px solid #102444; outline-offset: 2px; }
        .quote-modern-page-info { padding: 6px 12px; border-radius: 999px; background: #eef4ff; color: #0b2a5b; font-weight: 700; white-space: nowrap; }
        .quote-hot-banner-action:focus-visible { outline: 2px solid #102444; outline-offset: 2px; }

        /* Owner superseding responsive correction (2026-10-08 17:19): on mobile / tablet-portrait the top chrome of the
           QUOTES OVERVIEW must not consume the screen before the work list. Nothing required is hidden:
           - the header stats band repeats the quote count that the KPI strip below already shows (the approved desktop
             composition hides the same band), so on the quotes overview only it yields to the KPI strip;
           - spacing tightens, the hot-quote row stays (one line, 44px touch target), the KPI strip becomes ONE compact row
             (3 counts + wider total; below 360px the total takes its own line so long totals never overflow).
           Logical properties only; dir=rtl/ltr mirrors everything. Other tabs keep their header unchanged. */
        @media (max-width: 768px) {
          .dash-upper-section[data-quotes-overview="true"] {
            padding: 10px 12px !important;
            margin-bottom: 8px !important;
          }
          .dash-upper-section[data-quotes-overview="true"] .dash-header-stats { display: none !important; }
          /* IRON-MOBILE-WIDTH-001 (Owner console 2026-10-16): vertical spacing only - a horizontal padding here was a second gutter */
          .quote-workspace.pf-work-screen[data-qh-layout="cards"] { padding: 12px 0 !important; }
          .quote-workspace .quote-hot-banner {
            min-height: 44px;
            margin: 0 0 10px;
            padding-inline: 2px 10px;
            gap: 6px;
            font-size: 12.5px;
          }
          .quote-workspace .quote-hot-banner-action { inline-size: 40px; block-size: 40px; border-radius: 8px; }
          .quote-workspace[data-qh-layout="cards"] .quote-workspace-header { margin-bottom: 10px; gap: 8px; flex-wrap: nowrap; }
          .quote-workspace[data-qh-layout="cards"] .quote-workspace-heading { flex: 1 1 auto; min-width: 0; flex-wrap: nowrap; justify-content: space-between; }
          .quote-workspace[data-qh-layout="cards"] .quote-workspace-subtitle { margin-top: 2px; font-size: 0.75rem; }
          .quote-workspace[data-qh-layout="cards"] .quote-overview {
            grid-template-columns: repeat(3, minmax(0, 1fr)) minmax(0, 1.9fr);
            margin-bottom: 10px;
          }
          .quote-workspace[data-qh-layout="cards"] .quote-overview-cell {
            min-height: 44px;
            padding: 5px 4px;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 1px;
          }
          .quote-workspace[data-qh-layout="cards"] .quote-overview-value { font-size: 0.95rem; line-height: 1.15; white-space: nowrap; }
          .quote-workspace[data-qh-layout="cards"] .quote-overview-label { font-size: 0.72rem; line-height: 1.15; }
          .quote-workspace[data-qh-layout="cards"] .quote-overview-cell--multi .quote-overview-value { white-space: normal; font-size: 0.78rem; }
        }
        /* Phones: the CSV export stays one tap away as a 40px icon button (accessible name = aria-label) so the title
           block stays one line; its visible label returns from 421px. */
        @media (max-width: 768px) {
          .quote-workspace .quote-export-cards { flex: none; min-height: 40px; min-width: 40px; justify-content: center; padding: 0 10px !important; }
        }
        @media (max-width: 420px) {
          .quote-workspace .quote-export-cards { padding: 0 !important; inline-size: 40px; }
          .quote-workspace .quote-export-cards-label {
            position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap;
          }
        }
        /* Touch tablets keep the desktop composition; only the hot-row action grows to a 40px touch target inside the same
           40px row (no geometry change). */
        @media (pointer: coarse), (hover: none) {
          .quote-hot-banner-action { inline-size: 40px; block-size: 40px; border-radius: 8px; }
        }
        @media (max-width: 359px) {
          .quote-workspace[data-qh-layout="cards"] .quote-overview { grid-template-columns: repeat(3, minmax(0, 1fr)); }
          .quote-workspace[data-qh-layout="cards"] .quote-overview-cell--total {
            grid-column: 1 / -1;
            flex-direction: row;
            align-items: baseline;
            gap: 6px;
            border-inline-start: none;
            border-block-start: 1px solid ${NEON.border};
            min-height: 36px;
          }
        }

        /* Owner 2026-11-11 (unified quote release, typed L-01 .. L-04): the desktop blocks start at 768.02px, not 769px - a zoomed browser
           can be 768.5px wide, where neither the phone (max 768px) nor the desktop rules applied (header pill over the stats, wrapped
           "Business Settings", the "$" and amount on two lines at "tablet" width) */
        @media (min-width: 768.02px) {
          /* ===== Approved 980px composition =====
             Shell = one centered 980px column (index.css token). One flat navy band (#11274a, 68px) runs across the sidebar brand
             block and the header; the sidebar body (#102444) and the workspace (#f7f9fc) sit below it. All horizontal geometry
             is logical (inline-start/end, padding-inline, logical borders): dir=rtl/ltr mirrors the whole shell. */
          .dash-sidebar {
            width: 178px;
            height: 100%;
            margin-top: 0;
            border-radius: 0;
            border: 0;
            border-inline-end: 0;
            padding: 0 4px 10px;
            background: #102444 !important;
          }
          .dash-sidebar-brand {
            box-sizing: border-box;
            height: 68px;
            flex: none;
            margin: 0 -4px;
            padding: 10px;
            background: #11274a;
            border: 0;
            display: block;
          }
          .dash-sidebar-brand-card {
            box-sizing: border-box;
            height: 58px;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 10px;
            background: #ffffff;
            overflow: hidden;
          }
          .dash-sidebar-business-logo {
            display: block;
            width: auto;
            height: auto;
            max-width: calc(100% - 16px);
            max-height: 78px;
            object-fit: contain;
          }
          /* Owner 2026-10-14: a business logo gets a taller card (90px, logo up to 78px); the TEKANGO wordmark card keeps 58px */
          .dash-sidebar-brand.dash-sidebar-brand--logo { height: 100px; padding: 5px 10px; }
          .dash-sidebar-brand--logo .dash-sidebar-brand-card { height: 90px; }
          /* Owner console 2026-10-18, typed: "שזה יתנהג כמו זה אבל שהשוליים יהיו צרים יותר ופרופורציונליים ללוגו, הכוונה שהרוחב של השוליים יהיה
             באותו עובי מסביב ללוגו": the white card wraps the logo itself with ONE even 6px frame on every side (it no longer spans the
             sidebar width), centred in the band; the logo keeps its 78px height cap and its proportions */
          .dash-sidebar-brand.dash-sidebar-brand--logo { display: flex; align-items: center; justify-content: center; }
          /* + "גם לא צריך את העיגול של הפינות במסגרת": square corners */
          .dash-sidebar-brand--logo .dash-sidebar-brand-card { height: auto; width: fit-content; max-width: 100%; padding: 6px; border-radius: 0; }
          .dash-sidebar-brand--logo .dash-sidebar-business-logo { max-width: 100%; }
          .dash-sidebar-wordmark {
            color: #0b2a55;
            font-size: 27px;
            font-weight: 800;
            letter-spacing: -0.02em;
            line-height: 1;
            white-space: nowrap;
            direction: ltr;
            unicode-bidi: isolate;
          }
          .dash-sidebar-nav { padding-top: 23px; gap: 4px; }
          .dash-sidebar .pf-newquote-menu { display: block; }
          .dash-sidebar-cta,
          .dash-sidebar-btn {
            box-sizing: border-box;
            inline-size: 100%;
            min-height: 36px;
            margin: 0;
            padding: 0 5px;
            gap: 8px;
            border: 0;
            border-radius: 8px;
            background: transparent;
            box-shadow: none;
            color: #e9eef6;
            font-size: 13.5px;
            font-weight: 400;
            white-space: nowrap;
          }
          .dash-sidebar-cta > span,
          .dash-sidebar-btn > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
          .dash-sidebar-cta:hover,
          .dash-sidebar-btn:hover { background: rgba(255, 255, 255, 0.07); color: #ffffff; }
          .dash-sidebar-btn.dash-sidebar-btn-active {
            border: 0;
            background: rgba(255, 255, 255, 0.11);
            color: #ffffff;
            font-weight: 500;
          }
          .dash-sidebar-btn svg,
          .dash-sidebar-cta svg { flex: none; }
          .dash-sidebar-utility { display: none; }
          .dash-sidebar-footer { border-top: 0; margin: 0; padding: 0; }
          .dash-sidebar-user {
            display: flex;
            align-items: center;
            gap: 6px;
            min-height: 56px;
            padding: 0 4px;
          }
          .dash-sidebar-gear {
            flex: none;
            inline-size: 24px;
            block-size: 28px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 0;
            border: 0;
            border-radius: 8px;
            background: transparent;
            color: #e9eef6;
            cursor: pointer;
          }
          .dash-sidebar-gear:hover { background: rgba(255, 255, 255, 0.09); }
          .dash-sidebar-gear:focus-visible { outline: ${APP_FOCUS.width} solid ${SIDEBAR.focusRing}; outline-offset: 1px; }
          .dash-sidebar-user-text { min-width: 0; flex: 1 1 auto; text-align: start; }
          .dash-sidebar-user-bizname {
            color: #ffffff;
            font-size: 13.5px;
            font-weight: 700;
            line-height: 1.3;
            overflow: hidden;
            white-space: nowrap;
            text-align: start;
          }
          .dash-sidebar-user-name {
            color: #e9eef6;
            font-size: 11px;
            font-weight: 400;
            line-height: 1.35;
            overflow: hidden;
            white-space: nowrap;
            text-align: start;
          }
          /* Owner console 2026-11-19: a long business name / e-mail ends with "…" and shows whole in the bubble on hover (EllipsisText) */

          .dash-main-content {
            padding: 0 22px 40px !important;
            background: #f7f9fc;
          }
          /* Task 30 (Owner addendum, business-settings layout): Business settings scrolls ONE body and ends with the compact footer, so
             the 40px shell reserve below the footer is empty space there - the same scoped 8px the quotes table uses. Other screens keep it. */
          .dash-main-content:has(.pf-settings-screen) { padding-bottom: 8px !important; }
          .dash-upper-section {
            box-sizing: border-box;
            height: 68px;
            flex: none;
            display: flex;
            align-items: center;
            margin: 0 -22px !important;
            border: 0 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            padding-block: 0 !important;
            padding-inline: 28px 22px !important;
            background: #11274a !important;
          }
          .dash-header-row {
            display: flex !important;
            flex-wrap: nowrap;
            align-items: center;
            justify-content: space-between;
            inline-size: 100%;
            min-height: 0 !important;
            gap: 16px !important;
          }
          .dash-header-title {
            order: 0;
            overflow: visible !important;
            min-width: 0;
            min-height: 0;
            font-size: 13.5px !important;
            font-weight: 400 !important;
          }
          .dash-header-datetime {
            /* inline flow (not flex): the spaces around ", " and " | " must survive between the isolated atoms */
            display: inline;
            line-height: 1.25;
            font-size: 13.5px;
            font-weight: 400;
            white-space: nowrap;
          }
          .dash-header-datetime .dash-header-mgreet { display: inline-block; font-size: 13.5px; font-weight: 600; }
          .dash-header-datetime .dash-header-when { display: inline; margin-inline-start: 6px; opacity: 0.8; }
          .dash-header-datetime .dash-header-date { display: inline; }
          .dash-header-datetime .dash-header-sep { display: inline-block; margin-inline: 0.3em; font-size: 13.5px; }
          .dash-header-datetime .dash-header-date,
          .dash-header-datetime .dash-header-time { font-size: 13.5px; font-weight: 400; opacity: 1; }
          .dash-header-badge-desktop {
            display: flex !important;
            min-width: 0;
            order: 1;
            margin-inline-start: 0;
          }
          .dash-header-account {
            display: inline-flex;
            align-items: center;
            gap: 14px;
            min-width: 0;
            color: #ffffff;
          }
          .dash-header-account strong {
            max-width: 220px;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            font-size: 14px;
            font-weight: 700;
            color: #ffffff;
            unicode-bidi: isolate;
          }
          .dash-header-account svg { flex: none; }
          .dash-header-stats { display: none !important; }

          .quote-workspace.pf-work-screen {
            flex: 0 0 auto;
            min-height: auto;
            margin-inline: 0 !important;
            margin-bottom: 0 !important;
            padding: 14px 0 0 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            background: transparent !important;
          }
          .quote-workspace .quote-workspace-header {
            flex-wrap: nowrap;
            align-items: center;
            justify-content: space-between;
            gap: 16px;
            block-size: 40px;
            min-height: 0;
            margin-top: 16px;
            margin-bottom: 16px;
          }
          .quote-workspace .quote-hot-banner + .quote-workspace-header { margin-top: 0; }
          .quote-workspace-heading { flex: 0 1 auto; min-width: 0; }
          .quote-workspace .quote-workspace-title {
            display: block;
            font-size: 20px;
            font-weight: 700;
            line-height: 1.1;
            color: #0f172a !important;
          }
          .quote-workspace .quote-workspace-subtitle {
            margin: 4px 0 0;
            font-size: 12.5px;
            font-weight: 400;
            line-height: 1.2;
            color: #475569;
          }

          /* Toolbar: Sort, Filter, Search, New quote (DOM order). No direction override: dir mirrors it. */
          .quote-workspace-controls {
            display: flex;
            flex: 0 0 auto;
            flex-wrap: nowrap;
            align-items: center;
            gap: 10px;
            min-width: 0;
          }
          .quote-sort-direction,
          .quote-filter-control,
          .quote-search-control,
          .quote-primary-action {
            box-sizing: border-box;
            height: 32px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 6px;
            border-radius: 7px;
            font: inherit;
            font-size: 13px;
            font-weight: 400;
            color: #243a5c;
            white-space: nowrap;
            cursor: pointer;
          }
          .quote-sort-direction,
          .quote-filter-control,
          .quote-search-control {
            padding: 0 8px;
            border: 1px solid #d0d6e1;
            background: #ffffff;
          }
          .quote-sort-direction { min-width: 64px; }
          .quote-filter-control { position: relative; min-width: 66px; }
          .quote-filter-control select {
            position: absolute;
            inset: 0;
            inline-size: 100%;
            block-size: 100%;
            opacity: 0;
            cursor: pointer;
            font: inherit;
          }
          .quote-filter-control[data-active="true"] { border-color: #102444; color: #102444; }
          .quote-search-control {
            flex: 0 0 80px;
            justify-content: flex-start;
            cursor: text;
            transition: flex-basis 0.15s ease;
          }
          .quote-search-control:focus-within { flex-basis: 170px; }
          .quote-search-control input {
            flex: 1 1 auto;
            min-width: 0;
            inline-size: 100%;
            height: 100%;
            padding: 0;
            border: 0;
            outline: 0;
            background: transparent;
            color: #243a5c;
            font: inherit;
            font-size: 13px;
            text-align: start;
          }
          .quote-search-control input::placeholder { color: #243a5c; opacity: 1; }
          .quote-search-control:focus-within input::placeholder { color: #94a3b8; }
          .quote-workspace-controls .pf-newquote-menu { flex: 0 0 168px; }
          .quote-primary-action {
            inline-size: 100%;
            justify-content: space-between;
            padding: 0 14px;
            border: 0;
            background: #102444;
            color: #ffffff;
            font-weight: 700;
          }
          .quote-primary-action:hover { background: #0b1a33; }
          .quote-sort-direction:focus-visible,
          .quote-filter-control:focus-within,
          .quote-search-control:focus-within,
          .quote-primary-action:focus-visible {
            outline: 2px solid #102444;
            outline-offset: 2px;
          }
          /* Owner console 2026-10-18, typed: "להחזיר את כל מה ששונה ללא אישור שלי עכשיו!!!!!!" (docs/OWNER_LOST_BEHAVIOURS_2026-10-18.md) #1: the CSV export is visible on the desktop list again (it was hidden, contrary to its own comment) */
          .quote-export-compact { display: inline-flex; align-items: center; justify-content: center; inline-size: 32px; block-size: 32px; flex: none; border: 1px solid #d6dfea; border-radius: 7px; background: #fff; color: #172d49; cursor: pointer; }
          .quote-export-compact:hover { background: #eef4f8; }
          .quote-export-compact:focus-visible { outline: 2px solid #102444; outline-offset: 2px; }

          /* Overview strip: 4 cells (quotes / awaiting / approved / total), short dividers, number first then label */
          .quote-workspace .quote-overview {
            grid-template-columns: 125fr 150fr 138fr 346fr;
            height: 44px;
            margin-bottom: 12px;
            border: 1px solid #dde1e8;
            border-radius: 8px;
            background: #ffffff;
            overflow: hidden;
          }
          .quote-workspace .quote-overview-cell {
            display: grid;
            grid-auto-flow: column;
            align-items: baseline;
            align-content: center;
            justify-content: center;
            column-gap: 8px;
            min-height: 0;
            height: 100%;
            padding: 0 10px;
            border: 0;
            overflow: hidden;
          }
          .quote-workspace .quote-overview-cell + .quote-overview-cell::before {
            content: "";
            position: absolute;
            inset-inline-start: 0;
            top: 50%;
            height: 25px;
            transform: translateY(-50%);
            border-inline-start: 1px solid #c9cfd9;
          }
          .quote-workspace .quote-overview-value {
            font-size: 16px;
            font-weight: 700;
            line-height: 1.2;
            color: #0f172a;
            white-space: nowrap;
          }
          .quote-workspace .quote-overview-label {
            font-size: 13px;
            font-weight: 400;
            line-height: 1.2;
            color: #1f2937;
          }
          /* IRON-MARKET-004: the per-currency token list wraps inside the fixed 44px total cell instead of being clipped */
          .quote-workspace .quote-overview-cell--multi { grid-template-columns: minmax(0, 1fr) auto; }
          /* ...and the fixed 44px strip may grow ONLY in that case (e.g. the cards list inside the desktop shell at 820px stacks
             the tokens); one currency keeps the exact 44px R5 geometry */
          .quote-workspace .quote-overview--multi { height: auto; min-height: 44px; }
          .quote-workspace .quote-overview--multi .quote-overview-cell { padding-block: 4px; }
          .quote-workspace .quote-overview-cell--multi .quote-overview-value { font-size: 13px; line-height: 1.15; white-space: normal; }

          /* Owner R3 (2026-10-08 18:55) - TABLE layouts (desktop + tablet widths that render the table): the page, dark header,
             hot-quote row, title/toolbar and KPI strip never scroll. The quote list card fills the remaining height (sizing to its
             content when short - no blank area below Show all) and ONLY its body (.quote-modern-body) scrolls; that body begins
             directly below the column-header row, which therefore stays fixed. Card layouts (data-qh-layout="cards") are untouched. */
          .dash-main-content:has(.quote-workspace[data-qh-layout="table"]) { overflow-y: hidden; padding-bottom: 8px !important; }
          .dash-main-content:has(.quote-workspace[data-qh-layout="table"]) .dash-footer {
            flex: none;
            margin-top: 0 !important;
            padding: 6px 0 0 !important;
            border-top: 0 !important;
          }
          /* Task 33 (Owner: compact footer - not the removal of the branding): the brand line was hidden here; it now shares ONE row with
             the accessibility link, so the footer keeps the exact height of that single row and the table keeps its height budget. */
          .dash-main-content:has(.quote-workspace[data-qh-layout="table"]) .dash-footer {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: center;
            column-gap: 14px;
            row-gap: 0;
          }
          .dash-main-content:has(.quote-workspace[data-qh-layout="table"]) .dash-footer-brand { margin-bottom: 0 !important; line-height: 1.2; }
          .quote-workspace.pf-work-screen[data-qh-layout="table"] { flex: 0 1 auto; min-height: 0; }
          /* the static blocks above the list never shrink; only the list card gives up height */
          .quote-workspace.pf-work-screen[data-qh-layout="table"] > :not(.quote-modern-list) { flex-shrink: 0; }
          .quote-workspace > .quote-modern-list {
            /* the gap above the card is a margin-top: the shared screen contract zeroes the margin-bottom of the block before it */
            margin-top: 12px;
            flex: 0 1 auto;
            min-height: 0;
            display: flex;
            flex-direction: column;
            align-self: flex-start;
            inline-size: 100%;
            box-sizing: border-box;
            height: auto;
            padding-top: 0;
            overflow: hidden;
            scrollbar-gutter: auto;
            border: 1px solid #dde1e8;
            border-radius: 8px;
            background: #ffffff;
            /* ONE eight-track grid shared by the header row and every quote row (Owner R3): quote number, client, quote title,
               status, views, date, amount, action. Protected numeric/action tracks carry a px floor; client/title ellipsize. */
            /* Owner 2026-11-11 (finding 24, typed L-07 / L-29): the date track holds its painted words ("Yesterday, 23:59") - floor 64px -> 100px */
            /* Owner console 2026-11-19 (IRON-QH-LAYOUT-001 change, typed: "... והעמודות הקבועות צרות לפי התוכן שלהן"): quote number, status, views and
               date are as wide as their widest content on the list (QuotesTab measures --qm-num-w / --qm-st-w / --qm-vw-w / --qm-dt-w; the old
               floors stay as the fallback before the first measure; the date keeps its 100px floor for "Yesterday, 23:59"); every freed pixel goes
               to client (3 parts) and quote title (2 parts) */
            --qm-cols: var(--qm-num-w, 84px) minmax(0, 3fr) minmax(0, 2fr) var(--qm-st-w, 136px) var(--qm-vw-w, 68px) max(100px, var(--qm-dt-w, 100px)) max(88px, var(--qm-amt-w, 88px));
            /* Owner 2026-11-12: the amount track is never narrower than the widest amount on the list (QuotesTab measures it: --qm-amt-w) */
            --qm-gap: 6px;
          }
          /* selector chain outranks the shared ".pf-screen > .pf-screen-body > * { flex-shrink: 0 }" rule (the card is also a
             .pf-screen-body): the body MUST shrink so it, not the page, scrolls */
          .quote-workspace > .quote-modern-list > .quote-modern-body,
          .quote-modern-body {
            flex: 0 1 auto;
            min-height: 0;
            overflow-x: hidden;
            overflow-y: auto;
            overscroll-behavior: contain;
            /* the header reserves the identical gutter, so header cells and row cells keep the same x coordinates */
            scrollbar-gutter: stable;
            scrollbar-width: thin;
          }
          .quote-modern-item {
            position: relative;
            background: #ffffff;
            border-bottom: 1px solid #e3e6eb;
            border-inline-start: 4px solid transparent;
          }
          .quote-modern-item:last-child,
          .quote-modern-item:has(+ .quote-modern-show-all) { border-bottom: 0; }
          .quote-modern-item.is-hot { border-inline-start-color: #f66a25; }
          .quote-modern-row {
            position: relative;
            box-sizing: border-box;
            min-height: 42px;
            display: grid;
            grid-template-columns: var(--qm-cols);
            column-gap: var(--qm-gap);
            align-items: center;
            padding-block: 5px;
            /* Owner R5: the leading 30px hold the dropdown trigger (24px + 3px each side), outside the quote-number track */
            padding-inline: 30px 16px;
            font-size: 12px;
            line-height: 1.3;
          }
          /* every cell: one value, one line, under its own header (numeric atoms isolated LTR) */
          .quote-modern-row > * { min-width: 0; }
          .quote-modern-title,
          .quote-modern-status,
          .quote-modern-client-name {
            display: block;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            text-align: start;
          }
          /* Owner console 19/11 (IRON-QH-LAYOUT-001 change): a long client name / quote title ends with "…" (the rule above) and shows whole in the
             bubble on hover (EllipsisText) */
          /* Owner R4: the whole quote number is always visible - never ellipsized/clipped (track floor sized for it) */
          .quote-modern-number {
            display: block;
            overflow: visible;
            white-space: nowrap;
            text-align: start;
            /* Owner R5: same 2px inline inset as the header label inside its sort button */
            padding-inline: 2px;
            color: #374151;
            font-size: 11.5px;
            font-weight: 400;
            unicode-bidi: isolate;
            font-variant-numeric: tabular-nums lining-nums;
          }
          .quote-modern-client {
            display: block;
            min-width: 0;
            margin: 0;
            /* Owner R5: plain client cell (the trigger moved to the row edge) - same 2px inset as the header label, no gap */
            padding: 0 2px;
            color: #111827;
            font-size: 12.5px;
            font-weight: 600;
            text-align: start;
          }
          .quote-modern-title { color: #4b5563; font-size: 12px; font-weight: 400; }
          .quote-modern-status { font-size: 12px; font-weight: 400; }
          .quote-modern-status[data-tone="hot"] { color: #f0640f; }
          .quote-modern-status[data-tone="sent"] { color: #0f6672; }
          .quote-modern-status[data-tone="needs-sending"] { color: #1073e0; }
          .quote-modern-status[data-tone="draft"] { color: #8b91a1; }
          .quote-modern-status[data-tone="expired"] { color: #65727a; }
          .quote-modern-status[data-tone="approved"] { color: #0a7d2a; }
          /* Views: a numeric column. Physical LTR atom, right-aligned in BOTH directions (units under units), like Amount. */
          .quote-modern-row > .quote-modern-views {
            direction: ltr;
            unicode-bidi: isolate;
            text-align: right;
            color: #374151;
            font-size: 12px;
            font-variant-numeric: tabular-nums lining-nums;
            white-space: nowrap;
          }
          .quote-modern-date { min-width: 0; display: flex; align-items: center; justify-content: flex-start; text-align: start; }
          .quote-modern-time {
            min-width: 0;
            overflow: hidden;
            text-overflow: ellipsis;
            color: #1f2937;
            font-size: 12px;
            font-weight: 400;
            font-variant-numeric: tabular-nums;
            white-space: nowrap;
          }
          .quote-modern-row > .quote-modern-amount {
            box-sizing: border-box;
            inline-size: 100%;
            min-inline-size: 0;
            max-inline-size: 100%;
            padding: 0;
            direction: ltr;
            unicode-bidi: isolate;
            font-variant-numeric: tabular-nums lining-nums;
            font-feature-settings: "tnum" 1, "lnum" 1;
            text-align: right;
            color: #0f172a;
            font-size: 13px;
            font-weight: 700;
            line-height: 1.25;
            white-space: nowrap;
          }
          /* clear space between the digits and the action button in BOTH directions (padding + column gap >= 12px): the space
             sits on the action side, which the real dir attribute of the list decides (the slot itself is a physical LTR atom) */
          .quote-modern-list[dir="rtl"] .quote-modern-row > .quote-modern-amount { padding-left: 6px; }
          .quote-modern-list[dir="ltr"] .quote-modern-row > .quote-modern-amount { padding-right: 6px; }
          /* Owner 2026-11-12 (ones under ones): a long amount keeps the size of every other amount - its track grows instead */
          /* Owner R5: the quote number is an LTR atom (its own "start" is left), but it must sit at the structural start of its
             column like its header label: right in HE, left in EN (the real dir attribute of the list decides) */
          .quote-modern-list[dir="rtl"] .quote-modern-row > .quote-modern-number { text-align: right; }
          .quote-modern-list[dir="ltr"] .quote-modern-row > .quote-modern-number { text-align: left; }
          /* EN: the right-aligned view count would sit 6px from the start-aligned date - keep clear space before Date (cell and
             header identically, so the count stays under its header). HE needs none: Status text is start (right) aligned. */
          .quote-modern-list[dir="ltr"] .quote-modern-row > .quote-modern-views,
          .quote-modern-list[dir="ltr"] .quote-modern-head-views { padding-right: 10px; }
          /* Owner R4: no Action column - the status-aware primary action lives in the row dropdown (detail panel) */
          /* Owner 2026-11-11 (unified quote release, typed L-07 / L-29): the Send left the rows, so the open arrow stands out instead */
          .quote-modern-chevron { flex: none; color: #102444; transition: transform 0.15s ease; }
          .quote-modern-chevron[data-expanded="true"] { transform: rotate(180deg); }
          /* Owner R5: the trigger sits in the row's leading padding (right in HE, left in EN) - absolutely positioned, so it is
             not a grid track and never moves the quote number. Centered on the row content (the hot row's content starts 9px
             lower because of its badge padding). */
          .quote-modern-toggle {
            position: absolute;
            inset-inline-start: 3px;
            inset-block: 0;
            margin-block: auto;
            box-sizing: border-box;
            inline-size: 24px;
            block-size: 24px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 0;
            border: 1px solid #102444;
            border-radius: 6px;
            background: #e9edf3;
            color: #102444;
            cursor: pointer;
          }
          .quote-modern-toggle:hover { background: #e9edf3; }
          .quote-modern-toggle:focus-visible { outline: 2px solid #102444; outline-offset: 1px; }
          .quote-modern-client-name { min-width: 0; }
          .quote-modern-primary-row { display: flex; justify-content: flex-start; }
          .quote-modern-detail .quote-modern-action {
            box-sizing: border-box;
            min-inline-size: 112px;
            padding-inline: 12px;
            block-size: 32px;
            min-height: 32px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding-block: 0;
            border: 1px solid #243a5c;
            border-radius: 6px;
            background: #ffffff;
            color: #0f172a;
            font: inherit;
            font-size: 11.5px;
            font-weight: 700;
            white-space: nowrap;
            cursor: pointer;
          }
          .quote-modern-action > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
          .quote-modern-action:hover { background: #f1f5fb; }
          .quote-modern-action:focus-visible { outline: 2px solid #102444; outline-offset: 2px; }
          .quote-modern-detail { padding: 10px 16px 14px; background: #f8fafc; border-top: 1px solid #e6e9ef; }
          .quote-modern-empty { padding: 28px 16px; text-align: center; color: #475569; }
          .quote-modern-show-all {
            box-sizing: border-box;
            inline-size: 100%;
            block-size: 36px;
            min-height: 36px;
            border: 0;
            border-top: 1px solid #e3e6eb;
            background: #ffffff;
            color: #0a55da;
            font: inherit;
            font-size: 12.5px;
            font-weight: 700;
            cursor: pointer;
          }
          .quote-modern-show-all:focus-visible { outline: 2px solid #102444; outline-offset: -3px; }
          /* the desktop page bar sits inside the list card: one 44px row under a rule */
          .quote-modern-list > .quote-modern-pager { block-size: 44px; padding: 0 8px; margin: 0; border-top: 1px solid #e3e6eb; }
          .quote-modern-list > .quote-modern-pager .quote-modern-page-btn { min-height: 32px; }

          /* Sortable header strip: a light-grey rounded strip inside the card. It shares the row grid EXACTLY (same --qm-cols and
             --qm-gap): the strip is inset by 10px, so its own inline padding is the row padding (4px list-edge border + 14px / 16px)
             minus that inset, and it reserves the same scrollbar gutter as the scroll body. */
          .quote-modern-head { flex: none; margin: 8px 10px 4px; border-radius: 8px; background: #f1f3f7; overflow: hidden; scrollbar-gutter: stable; scrollbar-width: thin; }
          .quote-modern-head-row {
            box-sizing: border-box;
            min-height: 30px;
            display: grid;
            grid-template-columns: var(--qm-cols);
            column-gap: var(--qm-gap);
            align-items: center;
            /* Owner R5: 24px = the row's 30px leading padding (trigger spacer) + 4px edge border - the strip's 10px inset */
            padding-inline: 24px 6px;
            color: #64748b;
          }
          .quote-modern-head-cell { display: flex; align-items: center; justify-content: flex-start; min-width: 0; }
          .quote-modern-head-views,
          .quote-modern-head-total { justify-content: flex-end; direction: ltr; }
          .quote-modern-list[dir="ltr"] .quote-modern-head-total { padding-right: 6px; }
          .quote-modern-list[dir="rtl"] .quote-modern-head-total { padding-left: 6px; }
          .quote-modern-head-total .quote-modern-head-btn,
          .quote-modern-head-views .quote-modern-head-btn { padding-right: 0; }
          .quote-modern-head-btn {
            box-sizing: border-box;
            min-width: 0;
            max-width: 100%;
            min-height: 24px;
            display: inline-flex;
            align-items: center;
            gap: 3px;
            margin: 0;
            padding: 0 2px;
            border: 0;
            border-radius: 5px;
            background: transparent;
            color: inherit;
            font: inherit;
            font-size: 11.5px;
            font-weight: 600;
            line-height: 1.2;
            white-space: nowrap;
            cursor: pointer;
          }
          .quote-modern-head-btn svg { flex: none; }
          .quote-modern-head-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
          .quote-modern-head-btn:hover { color: #0f172a; }
          .quote-modern-head-cell[data-sort-active="true"] .quote-modern-head-btn { color: #0f172a; }
          .quote-modern-head-btn:focus-visible { outline: 2px solid #102444; outline-offset: 1px; }

          /* AI chat launcher: a compact neutral tab docked at the workspace inline-end bottom corner (below the content, never
             over the toolbar / rows / Show all / sidebar identity). The popup opens inward from the same corner. */
          .dash-ai-chat-mount .ai-chat-container { bottom: 0 !important; }
          .dash-ai-chat-mount .ai-chat-container > div {
            box-sizing: border-box !important;
            max-width: min(980px, 100%) !important;
            padding-inline: 22px !important;
            justify-content: flex-end !important;
          }
          /* Task 20 Continuation 2: the launcher lives in the header center now - the docked tab is not shown (popup unchanged). */
          .dash-ai-chat-mount .ai-chat-container .ai-support-btn {
            display: none !important;
            box-sizing: border-box !important;
            height: 24px !important;
            padding: 0 10px !important;
            gap: 6px !important;
            border: 1px solid #dde1e8 !important;
            border-bottom: 0 !important;
            border-radius: 8px 8px 0 0 !important;
            background: #ffffff !important;
            color: #243a5c !important;
            box-shadow: 0 -2px 8px -4px rgba(15, 23, 42, 0.25) !important;
            font-size: 13px !important;
            font-weight: 600 !important;
            transform: none !important;
          }
          .dash-ai-chat-mount .ai-chat-container .ai-support-btn svg,
          .dash-ai-chat-mount .ai-chat-container .ai-support-btn > span:first-child {
            width: 14px !important;
            height: 14px !important;
          }
          .dash-ai-chat-mount .ai-chat-container .ai-support-btn:focus-visible { outline: 2px solid #102444; outline-offset: 2px; }
          .dash-ai-chat-mount .ai-chat-popup {
            right: auto !important;
            left: auto !important;
            inset-inline-end: 0 !important;
            bottom: calc(100% + 8px) !important;
          }
        }
        /* Owner console 19/11 (L-19 change): the client name in the quote card ends with "…" at every width; a tap shows it whole in the
           bubble (EllipsisText + the shared .pf-ell rule in index.css) */
        /* IRON-MOBILE-WIDTH-001 (see src/index.css): the work screen is FLAT on mobile - no surface and no inline padding - so
           .dash-main-content's --pf-mobile-workspace-inset is the ONLY outer gutter and each primary card/surface carries the ONLY
           inner one (--pf-mobile-surface-pad). The bottom-nav clearance below is VERTICAL only. */
        @media (max-width: 768px) {
          .pf-work-screen {
            padding: 10px 0 0 !important;
            background: transparent !important;
            box-shadow: none !important;
            border-radius: 0 !important;
          }
        }
        @media (max-width: 768px) {
          /* The fixed bottom nav overlays the viewport bottom: keep the
             scroll body's last rows clear of it (the ONLY mobile bottom inset). */
          .dash-main-content {
            padding-bottom: calc(66px + env(safe-area-inset-bottom, 0px)) !important;
          }
        }

        /* Cross-Surface Visual Consolidation (§9): the topbar is the seam
           between the dark sidebar and the light workspace - previously a
           flat white card with a plain grey border, reading as a separate,
           disconnected surface rather than part of one shell. A restrained
           gradient wash ties the two together without turning the topbar
           itself dark or purple-heavy. Restrained: ~6% tint fading to the
           existing white card color by the visual center, one thin colored
           shadow line instead of a flat grey border.
           OWNER CORRECTION (RTL/LTR Sidebar Position task): this gradient's
           direction was previously hardcoded left-to-right and deliberately
           NOT conditioned on isHebrew, because the sidebar itself used to
           be pinned physically left in both languages - that premise is now
           corrected (see .dash-shell-body above: the sidebar is physically
           RIGHT for Hebrew, LEFT for English), so the wash must now follow
           the sidebar's own new per-language physical side instead of
           always starting from the left, or it would visually wash away
           from the sidebar under Hebrew instead of adjacent to it. */
        /* TEKANGO — Critical Header Correction task (2026-09-18): the Owner
           identified this element as reading like a "thin legacy top
           strip" rather than a real business Header, now that it carries
           real content (identity, plan/trial badge, AI Chat, dynamic info -
           see the entitlement/dynamic props wired in the JSX below). The
           gradient-wash/border-bottom "seam" treatment above (Cross-Surface
           Visual Consolidation §9) is left untouched (it is cross-
           referenced by the RTL/LTR sidebar-position logic and by real
           visual-review history this task does not have the Owner's own
           updated reference image to safely re-litigate) - padding is
           increased and a real shadow added instead, the smallest safe
           change that gives this element genuine header-level visual
           weight without touching its established geometry/seam contract.
           Final pixel-level visual acceptance is Owner-pending regardless
           (see this task's own final report), same standing discipline as
           every other UI change in this project. */
        .dash-topbar {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 16px 20px;
          background: ${SIDEBAR.sidebarBg};
          border-bottom: 1px solid ${SIDEBAR.sidebarBorder};
          box-shadow: ${SHADOW.sm};
          flex-wrap: wrap;
          row-gap: 10px;
        }
        .dash-topbar-identity {
          font-weight: 800;
          font-size: 1rem;
          color: ${SIDEBAR.sidebarTextActive};
          min-width: 0;
        }
        .dash-topbar-bizname {
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 260px;
          display: inline-block;
        }
        .dash-topbar-logo-img {
          max-height: 32px;
          max-width: 160px;
          width: auto;
          height: auto;
          object-fit: contain;
          display: block;
        }
        .dash-topbar-actions {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
        }
        .dash-topbar-identity { order:0; }
        .dash-topbar-actions { order:1; margin-inline-start:auto; }
        /* Unified Header + Always-Available AI Chat task, §9 "Header
           Contract": the new optional Dynamic/Entitlement regions, both
           rendered inside the pre-existing .dash-topbar-trailing wrapper
           (see AuthenticatedShellFrames.jsx's own comment on why it exists
           - preserving the 2-region space-between layout regardless of how
           many optional slots are filled). flex-shrink:0 on both matches
           .dash-topbar-actions' own established convention (never let a
           fixed-size chrome element get crushed before the flexible
           identity text does). */
        .dash-topbar-trailing { display:flex; align-items:center; gap:12px; flex-shrink:0; }
        .dash-topbar-dynamic { flex-shrink:0; }
        .dash-topbar-dynamic-text {
          font-size: 0.76rem;
          font-weight: 600;
          color: ${SIDEBAR.sidebarTextMuted || SHELL.sidebarTextActive};
          opacity: 0.75;
          white-space: nowrap;
        }
        .dash-topbar-entitlement { flex-shrink:0; }
        /* §11 "no Header height growth", real-estate discipline: the
           Dynamic (clock/date) slot is the least essential of the new
           regions when width is genuinely tight - hidden below this
           breakpoint so the already-populated Mobile topbar (identity + AI
           entry + entitlement badge) never risks horizontal overflow: the
           Entitlement badge (real product information: plan/trial status)
           and the AI Chat entry both stay visible at every width, only the
           supplementary clock text is width-gated. */
        @media (max-width: 640px) {
          .dash-topbar-dynamic { display: none; }
        }
        .dash-topbar-ghost-btn {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 5px;
          padding: 6px 14px;
          border-radius: ${RADIUS.pill};
          border: 1px solid ${SIDEBAR.sidebarBorder};
          background: rgba(255,255,255,0.06);
          color: ${SIDEBAR.sidebarText};
          font-weight: 700;
          font-size: 0.8rem;
          cursor: pointer;
          white-space: nowrap;
          font-family: inherit;
        }
        /* Already reachable, desktop-only, from the sidebar's own utility
           zone (isSuperAdmin-gated) - hidden here on desktop so it is never
           a second, duplicate "AI Support Logs" control once the topbar
           itself becomes visible at every viewport (see below). */
        @media (min-width: 768.02px) {
          .dash-topbar-ghost-btn {
            display: none;
          }
        }
        /* Desktop Header Removal task, §G (status toast): was position:
           absolute, anchored to .dash-topbar's own position:relative box
           (bottom:-14px, tucked just under the topbar). Now that the
           topbar is hidden on desktop (see the desktop-only display:none
           rule below), that anchor no longer exists there - re-anchored as
           a viewport-fixed overlay instead (like the AI Chat widget/modals
           already are), so it keeps working identically on desktop and
           mobile regardless of the topbar's own visibility. top:16px keeps
           it near the top of the screen without permanently reserving a
           row. Renamed from .dash-topbar-toast since it is no longer
           topbar-scoped - role/aria-live/success-error styling/animation/
           dismissal timing all unchanged.
           Real defect found by the UI specialist's own arithmetic, fixed
           before this could be reported complete: centering on the raw
           viewport (left:50%) ignores that the sidebar occupies a real
           232px on one physical side on desktop - at desktop widths
           between the 769px floor and ~884px, a toast at its own 420px
           max-width would overlap the sidebar by up to ~57px whenever a
           message was long enough to hit that cap (the sidebar sits at
           x:0-232 in English, or at the mirrored right-hand 232px in
           Hebrew - a literal viewport-center does not know either exists).
           Fixed below (desktop-only) by re-centering on the WORKSPACE
           region specifically (viewport minus the 232px sidebar) instead
           of the raw viewport - shifted by half the sidebar's own width
           (116px) toward whichever side the workspace actually occupies,
           per the sidebar's own already-corrected per-language physical
           side. Mobile is unaffected (no sidebar exists there, so raw-
           viewport centering was already correct and remains the base
           rule below 769px). */
        .dash-status-toast {
          position: fixed;
          /* night task 2026-11-16 (Owner typed, L-03 / L-04, item 4): the message sits UNDER the header band (phone band ends at ~88px,
             desktop at 68px) - it covered the clock in English on a computer and the date / greeting on a phone; still centred (L-23 #8) */
          top: 96px;
          left: 50%;
          transform: translateX(-50%);
          z-index: 99999;
          padding: 8px 18px;
          border-radius: 999px;
          font-weight: 700;
          font-size: 0.8rem;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          box-shadow: 0 8px 20px -6px rgba(0,0,0,0.35);
          max-width: min(calc(100% - 24px), 420px);
          text-align: center;
          /* Owner 2026-11-11 (finding 44, typed L-23): a long message wraps to more lines on every width - it was cut on both sides at 1440
             (the text sits in a child span, so the ellipsis never applied and the centred line overflowed both edges) */
          white-space: normal;
          width: max-content;
          overflow: hidden;
          /* Owner console 2026-11-09 ("מאשר למרכז את ההודעה כולל שינוי ב-L-23"): popupBounce replaced the translateX(-50%), so the message
             began at the centre and ran off the right edge; its own entry animation keeps the centring (L-23 #8) */
          animation: statusToastIn 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
        }
        @keyframes statusToastIn {
          0% { transform: translateX(-50%) scale(0.6) translateY(8px); opacity: 0; }
          70% { transform: translateX(-50%) scale(1.05) translateY(-2px); opacity: 1; }
          100% { transform: translateX(-50%) scale(1) translateY(0); opacity: 1; }
        }
        @media (max-width: 768px) {
          /* on a phone a long message wraps to two lines instead of being cut */
          .dash-status-toast { white-space: normal; border-radius: 16px; width: max-content; }
        }
        @media (min-width: 768.02px) {
          .dash-status-toast {
            /* Owner 2026-10-18 ("להחזיר את כל מה ששונה ללא אישור שלי") #8: centred over the workspace again - half of today's 178px sidebar */
            left: calc(50% ${isHebrew ? '- 89px' : '+ 89px'});
            top: 76px;
          }
        }
        /* Desktop Header Removal task, §7 mount-scoping mechanism: hides
           only the AI Chat widget's own floating trigger button when it is
           nested inside .dash-ai-chat-mount specifically (the authenticated
           Dashboard's own mount, added further below) - NOT a global rule
           on .ai-support-btn itself, so Landing/Contact/every other public
           surface's own separate AIChatWidget mount is completely
           unaffected. The popup panel itself is untouched by this rule -
           only the always-visible closed-state trigger is hidden; opening
           it via the new sidebar action (which dispatches the existing
           open-proflow-ai-chat CustomEvent) still works normally since the
           widget itself, its listener, and its popup all remain mounted
           and functional - only its own default trigger button is hidden
           on any viewport. Authenticated UI Coherence task, Mobile
           Navigation - Owner correction: this rule was previously
           desktop-only (>=769px); the mobile floating launcher was found
           to visually obscure Quote History cards in real mobile testing
           and to read as an unclear/retro icon - it is now unconditionally
           hidden on the authenticated Dashboard at every viewport, mobile
           included. Mobile AI access moves to a new compact, stable
           .dash-topbar-ai-btn action in the mobile-visible topbar instead
           (see the JSX further below) - same open-proflow-ai-chat event,
           same AIChatWidget/popup, no second implementation. Landing/
           Contact/every other public surface's own separate AIChatWidget
           mount remains completely unaffected (this selector only ever
           matches inside .dash-ai-chat-mount, the authenticated
           Dashboard's own mount). */
        .dash-ai-chat-mount { direction: ${isHebrew ? 'rtl' : 'ltr'}; }
        .dash-ai-chat-mount .ai-support-btn {
          display: none !important;
        }
        /* TEKANGO — Header + Sidebar Correction task (2026-09-18): the ONE
           AI Chat entry point's own button styling, rendered inside
           dash-upper-section's rich card - the ONE canonical Header, now
           rendered on every business screen (see its own gate below), not
           a second reduced variant.
           Header Package/Chat Order Correction task (2026-09-18): widened
           from a round icon-only 36x36 button into a labeled pill (height
           UNCHANGED at 36px, so the Header's own overall height is
           unaffected - only width grows to fit the now-required visible
           "צ׳אט AI"/"AI Chat" label - "Do not use icon-only Chat in this
           Header"). border-radius switched from a fixed 50% circle to the
           project's own existing pill token (RADIUS.pill, already used by
           this exact same button in its prior, now-retired topbar/sidebar
           locations) since a 36px-tall non-square button cannot be a true
           circle. */
        .dash-header-ai-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          height: 36px;
          padding: 0 12px;
          background: ${NEON.bgCard};
          border: 1px solid ${NEON.borderStrong};
          border-radius: ${RADIUS.pill};
          color: ${NEON.textPrimary};
          font-weight: 700;
          font-size: 0.78rem;
          white-space: nowrap;
          cursor: pointer;
          flex-shrink: 0;
        }
        .dash-header-ai-btn:hover {
          background: ${NEON.bgCardAlt};
        }
        .dash-header-ai-btn:focus-visible {
          outline: ${APP_FOCUS.width} solid ${APP_FOCUS.ring};
          outline-offset: ${APP_FOCUS.offset};
        }
        /* The greeting card is DARK on screen (APP_HEADER, Owner 2026-10-05): every focus ring inside it uses the on-dark
           ring (#EFB75D, 9.0:1 on #152229) - the light-surface ring #0F6672 would be ~2.4:1 there (WCAG 1.4.11). */
        .dash-upper-section :focus-visible {
          outline-color: ${APP_FOCUS.onDark} !important;
        }
        /* TEKANGO Admin V1 (Task 1, shared dark shell - Owner-corrected):
           the prior "Desktop Header Removal" task hid this topbar entirely
           above 768px, so My Business had no persistent Header on desktop
           at all - only the sidebar. The Owner has since explicitly
           corrected this: Admin and My Business must share ONE dark navy
           Header, visible on desktop too ("Desktop: Header remains
           visible. Sidebar remains visible."), not just on mobile. The
           topbar is therefore no longer desktop-hidden - it is recolored
           to the same SHELL navy as the sidebar (above) and stays mounted
           at every viewport. The AIChatWidget mount and the status toast
           remain the separate, position:fixed overlays they already were
           (unaffected by this - they never depended on the topbar's own
           visibility either way). */

        @media (max-width: 768px) {
          .dash-sidebar {
            display: none;
          }
          .dash-topbar-bizname {
            max-width: 140px;
            font-size: 0.9rem;
          }
          /* ONE mobile/tablet-portrait shell top-anchor (root-cause closure):
             the retired fixed .dash-topbar left a 72px spacer here that kept
             reserving space above the canonical Header (a blank band). The
             only external top inset is the real platform safe-area, owned in
             this single place - no screen reserves space above the Header.
             The Header itself is static above the inner scroll body on EVERY
             viewport (see the one responsive scroll contract above). */
          .dash-main-content {
            padding-top: calc(env(safe-area-inset-top, 0px) + 6px) !important;
          }
        }


        .dash-topbar-global { display:flex; align-items:center; justify-content:space-between; gap:10px; width:100%; min-width:0; min-height:31px; }
        .dash-topbar-identity { display:flex; align-items:center; gap:12px; flex:1; overflow:hidden; }
        .dash-topbar-summary { width:100%; min-width:0; display:flex; flex-direction:column; gap:12px; }
        .dash-drawer-toggle,.dash-drawer-close { display:none; }
        @media (min-width:768.02px) { .dash-topbar-actions .dash-topbar-ghost-btn { display:none; } }
        @media (max-width:768px) {
          .dash-drawer-toggle,.dash-drawer-close { display:flex; min-height:44px; min-width:44px; align-items:center; justify-content:center; }
          .dash-operator-sidebar { display:none; position:fixed; inset-block:0; inset-inline-start:0; width:min(280px,calc(100vw - 44px)); height:100dvh; z-index:10001; overflow-y:auto; border-radius:0; }
          .dash-operator-sidebar.dash-sidebar-open { display:flex; }
          .dash-operator-sidebar .dash-sidebar-btn { min-height:44px; }
          .dash-topbar-global { gap:6px; }
          .dash-topbar-identity { gap:6px; }
          .dash-topbar-identity .dash-topbar-bizname { max-width:100%; }
          .dash-topbar-actions { gap:6px; flex-shrink:0; }
          /* Mobile/Tablet AI Entry Discoverability task (Owner correction,
             2026-09-18): the prior rule below forced icon-only by hiding
             the label span - the Owner found this unclear ("not obvious
             it opens AI Chat") and asked for a visible label on Mobile/
             Tablet, matching the Desktop sidebar's own "צ׳אט AI"/"AI Chat"
             text exactly (same JSX span, same text, no new copy). Height
             stays min-height:44px (touch target unchanged); padding grows
             horizontally only, to fit the label - width is intentionally
             no longer pinned to min-width:44px alone since the button now
             needs to be wider than it is tall. .dash-topbar-actions'
             existing flex-shrink:0 (unchanged) already lets .dash-topbar-
             identity's bizname ellipsis absorb the extra width, exactly
             as it already does for the ghost button beside it. */
          .dash-topbar-ai-btn { min-height:44px; padding:6px 12px; }
          .dash-topbar-ghost-btn { min-width:44px; min-height:44px; padding:6px; }
        }
      `}</style>

      {/* חלון צף מודרני (Modal) עבור כל הודעות השגיאה והאזהרות */}
      {alertModalMsg && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 20000, padding: '20px' }} dir={isHebrew ? 'rtl' : 'ltr'}>
          <div style={{ background: NEON.bgCard, border: `1px solid ${NEON.border}`, padding: '28px', borderRadius: '16px', width: '100%', maxWidth: '380px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)', textAlign: 'center', animation: 'popupBounce 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards' }}>
            <div style={{ width: '48px', height: '48px', background: 'rgba(239, 68, 68, 0.12)', color: NEON.red, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
              <AlertTriangle size={24} strokeWidth={2.5} />
            </div>
            <h3 style={{ marginTop: 0, fontSize: '1.1rem', fontWeight: '800', marginBottom: '8px', ...neonGlowTextStyle }}>
              {isHebrew ? 'שים לב' : 'Attention'}
            </h3>
            <p style={{ color: NEON.textSecondary, fontSize: '0.88rem', marginBottom: '20px', lineHeight: '1.4' }}>
              {alertModalMsg}
            </p>
            {/* AI HELP V4 §8: help stays one click away while an action is blocked (the blocker is NOT cleared by closing this). */}
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '10px' }}>
              <AiHelpButton isHebrew={isHebrew} long testId="ai-help-alert" />
            </div>
            {/* PRODUCT_TRUTH_DECORATIVE: OK button dismisses the generic blocked-action alert modal; performs no product action itself */}
            <button
              className="dash-neon-btn"
              onClick={() => setAlertModalMsg(null)}
              style={{ width: '100%', background: NEON.gradient, color: 'white', border: 'none', padding: '10px', borderRadius: '8px', fontWeight: 'bold', fontSize: '0.9rem', cursor: 'pointer', boxShadow: NEON.glow }}
            >
              {isHebrew ? 'הבנתי, סגור' : 'OK'}
            </button>
          </div>
        </div>
      )}

      {/* Desktop Header Removal task, §C/§E/§G: standalone, always-mounted
          shell-level overlays - moved out of the now desktop-hidden
          .dash-topbar so they keep working regardless of its visibility.
          Both use position:fixed internally (like the modals immediately
          below), so their exact DOM location has no visual effect; this is
          simply where the file already mounts this class of element. */}
      {/* AIChatWidget: same real component/props/isDashboard flag as
          before, only its DOM location changed - its own listener for the
          open-proflow-ai-chat CustomEvent (already used by Contact.jsx
          elsewhere in the app) remains active regardless of which trigger
          fires it. .dash-ai-chat-mount is the scoping hook the desktop-only
          CSS rule above uses to hide only this mount's own floating
          trigger button on desktop - Landing/Contact/every other page's
          own separate AIChatWidget mount is untouched. */}
      <div className="dash-ai-chat-mount">
        <AIChatWidget isHebrew={isHebrew} isDashboard={true} readUsage={readSmartPackUsage} currentArea={showPricingModal ? 'plans' : activeTab} businessDisplayName={(bizName && bizName !== 'TEKANGO' && bizName !== 'עסק חדש' && bizName !== 'New Business') ? bizName : null} workflowContext={quoteWorkflowContext} activeEditingQuoteId={showQuoteForm ? (editingQuoteId || null) : null} helpSources={aiHelpSources} getQuoteDraftSnapshot={showQuoteForm ? getAiReviewSnapshot : null} />
      </div>

      {/* Status toast: same statusMsg state/role="status"/aria-live="polite"/
          success-error styling/animation/dismissal lifecycle as before -
          only its container class (.dash-status-toast, was .dash-topbar-
          toast) and positioning (viewport-fixed, was absolute-relative-to-
          the-topbar) changed, since its old anchor point no longer exists
          on desktop. Renders identically on both desktop and mobile now,
          decoupled from the topbar's own visibility either way. */}
      {statusMsg.text && (
        <div
          role="status"
          aria-live="polite"
          className="dash-status-toast no-print"
          style={{
            ...(statusToastTop != null ? { top: `${statusToastTop}px` } : {}),
            background: statusMsg.type === 'success' ? '#ffffff' : '#dc2626',
            color: statusMsg.type === 'success' ? NEON.violet : '#ffffff',
            border: statusMsg.type === 'success' ? `1px solid ${NEON.border}` : 'none',
          }}
        >
          {statusMsg.type !== 'success' && <AlertTriangle size={14} strokeWidth={2.5} />}
          <span>{statusMsg.text}</span>
          {statusMsg.hold && (
            // PRODUCT_TRUTH_DECORATIVE: closes the quote-saved message (no capability)
            <button type="button" data-testid="status-toast-close" onClick={() => setStatusMsg({ text: '', type: 'success' })}
              aria-label={isHebrew ? 'סגירת ההודעה' : 'Close message'}
              style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: '1rem', lineHeight: 1, padding: '2px 4px', minWidth: '24px', minHeight: '24px' }}>×</button>
          )}
        </div>
      )}

      <AccessibilityModal isOpen={showAccessibility} onClose={() => setShowAccessibility(false)} isHebrew={isHebrew} />
      {/* Owner 2026-11-22 (the simplify sketch, item 9): "Save as a template" from the editor ⋯ menu - the open form as it is now (the local example line never) */}
      {templateDialog === 'save' && session?.user?.id && (
        <SaveTemplateDialog isHebrew={isHebrew} client={supabase} userId={session.user.id} formatMoney={(v) => `${sym}${formatMoneyDisplay(v)}`}
          form={{ items: items.filter((it) => it && !it._localExample), sections, quoteStructureMode, quoteSubject, projectName, terms, warranty, notes, quotePresentation, currency, priceBasis: templatePriceBasis(isLocalIsraeliBusiness, clientType) }}
          askPriceBasis={isLocalIsraeliBusiness === true && !templatePriceBasis(isLocalIsraeliBusiness, clientType)}
          rowBilling={(it) => rowEntry(it, isLocalIsraeliBusiness === false).pricingMethod} onClose={() => setTemplateDialog(null)} />
      )}

      {templateDialog === 'pick' && session?.user?.id && (
        <TemplatePickerDialog isHebrew={isHebrew} client={supabase} userId={session.user.id} formatMoney={(v) => `${sym}${formatMoneyDisplay(v)}`}
          onClose={() => setTemplateDialog(null)} onUse={handleUseTemplate} />
      )}
      {/* Owner console 2026-11-08 (stage 4 of the one quote builder, decision 6): a unit template - saved from a unit's menu, added from "from a saved unit" */}
      {templateDialog?.kind === 'save-unit' && session?.user?.id && (
        <SaveTemplateDialog isHebrew={isHebrew} client={supabase} userId={session.user.id} formatMoney={(v) => `${sym}${formatMoneyDisplay(v)}`}
          form={{ items, sections, currency, priceBasis: templatePriceBasis(isLocalIsraeliBusiness, clientType) }}
          askPriceBasis={isLocalIsraeliBusiness === true && !templatePriceBasis(isLocalIsraeliBusiness, clientType)}
          unit={{ sectionKey: templateDialog.section.key, name: templateDialog.section.name, rowBilling: (it) => rowEntry(it, isLocalIsraeliBusiness === false).pricingMethod }}
          onClose={() => setTemplateDialog(null)} />
      )}
      {templateDialog === 'pick-unit' && session?.user?.id && (
        <TemplatePickerDialog isHebrew={isHebrew} client={supabase} userId={session.user.id} formatMoney={(v) => `${sym}${formatMoneyDisplay(v)}`} kind={TEMPLATE_KIND_UNIT}
          onClose={() => setTemplateDialog(null)} onUse={handleAddUnitTemplate} />
      )}
      {dailyTip && tipQuiet && (
        <DailyTipCard tip={dailyTip} isHebrew={isHebrew} onAction={() => runDailyTip(dailyTip)} onDismiss={() => setDailyTip(null)} onTurnOff={turnDailyTipsOff} />
      )}
      {installSheet && <InstallAppSheet steps={installSheet} isHebrew={isHebrew} onClose={() => setInstallSheet(null)} />}
      {/* Owner console 2026-11-27 (help videos): the one floating demo player - opened by a "watch a demo" link */}
      <HelpVideoHost isHebrew={isHebrew} />
      {customerTwin && (() => {
        // the product's market rule (CT-06): Local / LCL / IL / Israel = IL, any other stored country = International
        const twinMarket = isLocalIsraeliBusiness || /^(il|israel)$/i.test(String(bizCountry || '').trim()) ? 'IL' : (String(bizCountry || '').trim() ? 'INTERNATIONAL' : null);
        const listQuote = customerTwin.mode === 'list' ? customerTwin.quote : null;
        // CT-01: the names / contact / address the editor knows never reach the AI, even when typed into a quote text
        const personal = listQuote
          ? [listQuote.clients?.company_name, listQuote.clients?.contact_name, listQuote.clients?.email, listQuote.clients?.phone, listQuote.clients?.address,
            listQuote.client_name, listQuote.attn_name, bizName]
          : [clientName, clientEmail, clientPhone, clientTaxId, clientAddress, attnName, bizName];
        const payload = listQuote ? twinPayloadFromQuoteRow(listQuote, twinMarket, personal)
          : twinPayloadFromEditor({ market: twinMarket, currency: editingOriginalQuote ? editingOriginalQuote.currency : (isLocalIsraeliBusiness ? 'ILS' : currency),
            quoteSubject, items, sections, terms, warranty, validUntil, taxRate, clientType, discount, personal,
            financials: { subtotal, discountAmount, netAmount: previewFinancials.netAmount, taxAmount, total: totalAmount } });
        return (
          <CustomerTwinPanel
            open
            onClose={() => setCustomerTwin(null)}
            isHebrew={isHebrew}
            supabase={supabase}
            market={twinMarket}
            mode={customerTwin.mode}
            quote={payload.quote}
            tooLong={payload.tooLong}
            // every suggestion is added ONLY on the owner's click, one by one, to the open draft (saved as usual)
            onApplyEdit={(edit) => {
              const next = applyTwinEdit({ terms, warranty, items }, edit);
              if (next.terms !== terms) setTerms(next.terms);
              if (next.warranty !== warranty) setWarranty(next.warranty);
              if (next.items !== items) setItems(next.items);
            }}
            onOpenEditor={listQuote && !isQuoteImmutable(listQuote) ? () => { setCustomerTwin(null); handleEditClick(listQuote); } : null}
            onOpenPlans={() => { setCustomerTwin(null); setShowPricingModal(true); }}
          />
        );
      })()}
      <ProfileGateDialog open={!!profileGate} missing={profileGate?.missing || []} isHebrew={isHebrew} isLocalIsraeliBusiness={isLocalIsraeliBusiness}
        currency={businessCurrency || currency} onSave={saveProfileFromGate} onClose={() => setProfileGate(null)} />
      <Free10UpgradeWindow
        open={free10Window}
        onClose={() => setFree10Window(false)}
        isHebrew={isHebrew}
        market={(accountSummary.state === 'ready' && accountSummary.market) || (isLocalIsraeliBusiness ? 'IL' : 'INTERNATIONAL')}
        free10={accountSummary.state === 'ready' ? accountSummary.free10 : null}
        limited={accountSummary.state === 'ready' && accountSummary.billing?.limited === true ? (accountSummary.billing.limitedReason || true) : false}
        // Codex audit 2026-10-21 (Owner "כן, לתקן"): while paying is possible, the choice opens the plans window
        onChoose={packageCheckoutAvailable(accountSummary, isLifetimeAccount) ? () => { setFree10Window(false); setShowPricingModal(true); } : null}
        purchaseOpen={israelPurchaseOpen(accountSummary)}
        // findings 1-13 (2026-10-25): "not open outside Israel" only when the server says so (billing on, market INTERNATIONAL)
        closedAbroad={plansAvailabilityLine(accountSummary, isHebrew)?.kind === 'closed_abroad'}
      />
      {/* Owner console 2026-11-10: the PayPlus payment page in a window above the app (L-01, L-22) */}
      <PaymentFrame url={paymentUrl} isHebrew={isHebrew} onClose={closePaymentWindow} onReturn={paymentWindowReturn} onFallback={paymentWindowFallback} />
      <PricingModal 
        isOpen={showPricingModal} 
        onClose={() => setShowPricingModal(false)} 
        isHebrew={isHebrew} 
        isLocalIsraeliBusiness={isLocalIsraeliBusiness} 
        accountSummary={accountSummary}
        readUsage={readSmartPackUsage}
        isLifetime={isLifetimeAccount}
        // Owner 2026-10-18 ("להחזיר את כל מה ששונה ללא אישור שלי") #17: the account currency reaches the plans window again (the EUR / GBP estimate line)
        currency={currency}
        // Owner console 2026-10-26 (typed L-01 / L-22, item ג): the business-settings currency wins over the open quote's currency
        accountCurrency={businessCurrency}
        statusLine={accountStatusSentence(ownSubscriptionStatus, isHebrew, statusDate)}
        // Owner console 2026-10-22 (typed L-22 approval): the free card only while the free period is running
        freePlanActive={freePeriodActive(ownSubscriptionStatus, accountSummary)}
        // Owner 2026-10-20 (typed L-22 approval): the pay button (shown only while the server billing phase is on) leaves for the server
        // attempt's payment page; the package opens only after a verified payment
        // Owner console 2026-11-04 (typed L-01 / L-22): the same action resumes a stopped renewal - the departure remembers it (nothing charged)
        onPurchase={(choice) => startPackageCheckout({ ...choice, invoke: invokeWithFreshSession }).then((r) => { if (r.ok) { markBillingDeparture(session?.user?.id, Date.now(), r.resume === true, choice.addAfter === true); leaveForPayment(r.redirectUrl); } return r; })}
        // Owner console 2026-10-21 (typed L-22 / L-01 approval): back from the payment page; "confirmed" only from the server summary
        billingReturn={billingReturn.state ? { state: billingReturn.state, onCheckAgain: billingReturn.checkAgain, addOn: isAddOnReturn(billingReturn.kind), resume: billingReturn.resume === true, addAfter: billingReturn.addAfter === true } : null}
        // Owner console 2026-10-25 ("ב: חיוב יחסי עכשיו"): an active subscriber without SMART PACK adds it - the server's pro-rata page
        // Owner console 2026-10-25 (findings 1-13): an account summary that did not load can be read again from the plans window
        onRetrySummary={refreshAccountSummary}
        smartPackAddOn={smartPackAddOnAvailable(accountSummary, isLifetimeAccount)
          ? { invoke: invokeWithFreshSession, onLeave: (url) => { markBillingDeparture(session?.user?.id); leaveForPayment(url); } } : null}
        // Owner console 2026-10-26 (typed SMART PACK removal approval): the subscriber removes SMART PACK; the summary is read again after
        smartPackRemoval={smartPackRemovalAvailable(accountSummary, isLifetimeAccount) ? { invoke: invokeWithFreshSession, onDone: refreshAccountSummaryQuiet } : null}
      />
      <CapabilityUpgradeNotice
        lang={isHebrew ? 'he' : 'en'}
        capabilityId={lockedCapability}
        summary={accountSummary}
        onUpgrade={() => { setLockedCapability(null); setShowPricingModal(true); }}
        onClose={() => setLockedCapability(null)}
      />

      <DraftConflictModal conflict={draftConflict} isHebrew={isHebrew} onReview={() => resolveDraftConflict('review')} onUseSaved={() => resolveDraftConflict('saved')} onDiscard={() => resolveDraftConflict('discard')} />

      <SignOutModal 
        isOpen={showSignOutModal} 
        hasUnsavedDraft={showQuoteForm && quoteDraft.isDirty()}
        onClose={() => setShowSignOutModal(false)} 
        onConfirm={() => {
          setShowSignOutModal(false);
          handleSignOut();
        }}
        isHebrew={isHebrew}
      />
      
      <EditClientModal
        isOpen={editingClient !== null || isCreatingClient}
        onClose={() => { setEditingClient(null); setIsCreatingClient(false); }}
        client={isCreatingClient ? NEW_CLIENT : editingClient}
        onSave={isCreatingClient ? handleCreateClient : handleSaveUpdatedClient}
        isHebrew={isHebrew}
        isNew={isCreatingClient}
        isIsraeliBusiness={isLocalIsraeliBusiness}
        currency={currency}
        businessPhone={bizPhone}
      />

      <EditExpenseModal 
        isOpen={editingExpense !== null}
        onClose={() => setEditingExpense(null)}
        expense={editingExpense}
        onSave={handleSaveUpdatedExpense}
        isHebrew={isHebrew}
      />


      <EmailConfirmModal 
        isOpen={pendingEmailQuote !== null} 
        onClose={() => setPendingEmailQuote(null)} 
        onConfirm={() => {
          const q = pendingEmailQuote;
          setPendingEmailQuote(null);
          executeEmailSend(q);
        }}
        clientEmail={pendingEmailQuote?.clients?.email || ''}
        isHebrew={isHebrew}
      />

      <DeleteConfirmModal
        isOpen={pendingDelete !== null}
        isHebrew={isHebrew}
        title={pendingDelete?.title}
        message={pendingDelete?.message}
        confirmLabel={pendingDelete?.confirmLabel}
        tone={pendingDelete?.tone}
        cancelLabel={isHebrew ? 'ביטול' : 'Cancel'}
        isDeleting={isDeleting}
        onCancel={() => { if (!isDeleting) setPendingDelete(null); }}
        onConfirm={handleConfirmDelete}
      />

      {/* חוק ברזל (Owner Visual QA Correction task, Desktop Width - Balanced
          Geometry, סבב שני): padding נשאר צנוע (16px) בדסקטופ בלבד - העבודה
          המהותית של השוליים המאוזנים עכשיו מתבצעת ע"י --pf-dashboard-
          desktop-content-width עצמו (min(1320px, 72vw), ר' src/index.css) -
          אסטרטגיה יחסית-ל-viewport ששומרת על יחס ניצול-רוחב יציב (~72%)
          בכל הרזולוציות, לא padding קבוע. ה-16px כאן הוא רק "כרית ביטחון"
          צנועה, לא המנגנון העיקרי יותר. Mobile (@media max-width:768px
          למעלה) עדיין דורס ל-6px עם !important - לא נוגע כלל, בלי שינוי. */}
      {/* ProFlow V2 Phase 1 — authenticated User Shell (Owner-approved mockup,
          PROFLOW_PROJECT_CONTEXT.md §V2-1). New sidebar+topbar shell only -
          every destination/handler/state below is the exact same one the
          old purple header-bar + horizontal tab row used to call; nothing
          was renamed, added, or removed functionally. Sidebar hidden ≤768px
          (same breakpoint the pre-existing, untouched .mobile-bottom-nav
          already uses below) - narrow viewports keep using that proven
          mobile nav unchanged, so no new mobile interaction was invented. */}
      {/* V2 Visual Transformation Pass, Round 2 (Owner URGENT width
          correction): the TOTAL shell (sidebar + workspace together) is now
          bounded to --pf-dashboard-shell-total-width (~980px, centered) -
          see src/index.css for the full rationale. This is a NEW outer
          wrapper around .dash-shell-body specifically for this; the page's
          own background (NEON.bg, set on the root div) still extends full
          browser width behind it, so the shell visually "floats" centered,
          the same composition principle Public Quote's own document uses. */}
      <div className="dash-shell-outer" data-creator-open={activeTab === 'main' && showQuoteForm ? 'true' : undefined} style={{ maxWidth: 'var(--pf-dashboard-shell-total-width)', margin: '0 auto', width: '100%', flex: '1 0 auto', display: 'flex', flexDirection: 'column' }}>
      {/* PRODUCT_TRUTH_DECORATIVE: click on the mobile drawer backdrop closes the shell drawer overlay; generic click-outside-to-close chrome */}
      {shellDrawerOpen && <div className="dash-drawer-backdrop no-print" onClick={() => setShellDrawerOpen(false)} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.4)', zIndex:10000 }} />}
      <div className="dash-shell-body">
        {/* Codex verification AV-14 (Owner 2026-10-17): the ONE shared sidebar becomes a drawer for the ADMIN screens on a portrait
            tablet (769-999px); every user screen keeps drawerEnabled false behaviour (no drawer, the fixed sidebar). */}
        <AuthenticatedSidebarFrame drawerEnabled={isAdminMode} drawerQuery={isAdminMode ? '(max-width:999px)' : '(max-width:768px)'} open={shellDrawerOpen} onClose={closeShellDrawer} isHebrew={isHebrew}>
          {/* Sidebar Branding Hierarchy: business identity primary (logo if
              the business uploaded one, else an initial-letter mark in the
              same brand gradient the CTA/avatar already use elsewhere - no
              invented data, bizLogoUrl/bizName are the same real fields the
              topbar/quote documents already use), ProFlow secondary/quiet
              directly beneath it as a restrained "Powered by" platform-brand
              lockup. Both real-data-driven, no placeholder content. */}
          {/* Approved 980px dashboard: the top of the sidebar is the TEKANGO platform logo card (static wordmark), in the same
              flat band as the header - not the business avatar/name (the business identity lives at the sidebar bottom). */}
          <div className={bizLogoUrl && !sidebarLogoFailed ? 'dash-sidebar-brand dash-sidebar-brand--logo' : 'dash-sidebar-brand'}>
            {bizLogoUrl && !sidebarLogoFailed ? (
              <div className="dash-sidebar-brand-card" data-testid="sidebar-business-logo">
                <img key={bizLogoUrl} src={bizLogoUrl} alt={bizName || (isHebrew ? 'לוגו העסק' : 'Business logo')} className="dash-sidebar-business-logo" onError={() => setSidebarLogoFailed(true)} />
              </div>
            ) : (
              <div className="dash-sidebar-brand-card" role="img" aria-label="TEKANGO">
                <span className="dash-sidebar-wordmark" dir="ltr" aria-hidden="true">TEKANGO</span>
              </div>
            )}
          </div>
          <nav className="dash-sidebar-nav">
              <>
            {/* PRODUCT_TRUTH_CAPABILITY: quote_create */}
            <NewQuoteMenu
              isHebrew={isHebrew}
              variant="sidebar"
              onStandard={handleCreateNewQuoteClick}
              onAi={handleCreateAiQuoteClick}
              onStructured={handleCreateStructuredQuoteClick}
              onTemplate={handleCreateTemplateQuoteClick}
              onFile={handleCreateFileQuoteClick}
            />

            {/* חוק ברזל (Functional Parity Across Viewports task, 2026-09-08):
                מקור-האמת עבר ל-getDashboardNavCapabilities (src/utils/
                dashboardNavCapabilities.js) - בדיוק אותה רשימה, מסוננת לפי
                אותו isSuperAdmin, נצרכת גם ע"י Mobile bottom-nav/More למטה.
                סדר/תוכן/onClick זהים-בייט למערך הקודם שהיה מקומי כאן. */}
            {/* PRODUCT_TRUTH_DECORATIVE: generic sidebar nav button template rendered once per nav entry; each real destination (clients/finances/catalog/settings) is independently marked at its own screen, so this shared template control cannot truthfully carry a single capability id - resolved by Claude after an agent flag */}
            {navCapabilities.filter(({ id }) => id !== 'admin_clients').map(({ id, icon: TabIcon, label }) => (
              <button
                key={id}
                className={activeTab === id ? 'dash-sidebar-btn dash-sidebar-btn-active' : 'dash-sidebar-btn'}
                aria-current={activeTab === id ? 'page' : undefined}
                onClick={() => guardedNav(() => { setActiveTab(id); setIsCreatingQuote(false); setEditingQuoteId(null); })}
              >
                <TabIcon size={19} strokeWidth={1.5} />
                <span>{label}</span>
              </button>
            ))}

            {/* TEKANGO — Critical Header Correction task (2026-09-18), §3.A
                "SIDEBAR AI CHAT BUTTON REMOVAL": this sidebar AI Chat action
                (added by the earlier Final Dashboard/Sidebar Polish/
                Authenticated UI Coherence tasks) is retired - the Owner's
                explicit correction is that the canonical business Header
                (not the sidebar) is now the one global Chat entry point
                across every authenticated viewport, including Desktop/
                Tablet Landscape where this was previously the ONLY entry.
                Removed entirely, not hidden/disabled - "no hidden, disabled,
                duplicate, or secondary Sidebar Chat launcher". The
                open-proflow-ai-chat CustomEvent itself, AIChatWidget's own
                mount, and this button's identical admin-mode
                counterpart (see below, also removed by this same task) are
                the only other things this touches - no second chat
                implementation ever existed here to begin with. */}

            {/* The two temporary David Aluminum demo entry points (PROFLOW_TODO.md item 30.F) were removed from the sidebar at the
                Owner's request (2026-10-14, new-interface release). */}
            {canAdmin && (
              <AdminSidebarNav
                section={isAdminMode ? adminSectionShown : null}
                onSelect={(id) => { inAppBack.startFresh(phoneHome()); navigateToAdminSection(id); }}
                isHebrew={isHebrew}
                access={adminAccess}
              />
            )}
              </>
          </nav>

          {/* Desktop Header Removal task, §G, updated by Final Dashboard/
              Sidebar Polish task §B: sidebar utility zone - now holds only
              the relocated Super Admin "AI Support Logs" action (the AI
              Chat action itself moved into the primary nav's own flow
              above, immediately below Catalog - see the comment there for
              the full rationale; it deliberately stayed OUT of the nav's
              own top-down rhythm and was NOT moved, per the Owner's
              explicit "do not move Super Admin utilities... merely to
              achieve this" instruction). */}
          <div className="dash-sidebar-utility">
            {/* Header Correction task, §3.A: the admin-mode sidebar AI Chat
                launcher is retired too - same reasoning as the business-nav
                one removed above, no exception for Admin. */}
            {/* Relocated Super Admin "AI Support Logs" action (was inside
                dash-topbar-actions, itself now hidden on desktop - see
                .dash-topbar's own desktop-only display:none rule above).
                Preserved for mobile in its original topbar location
                (topbar remains visible on mobile, unaffected by this task -
                only its desktop presentation was removed) - this is the
                desktop-only equivalent, mutually exclusive by breakpoint
                with the sidebar itself (display:none below 768px), so
                there is no double-render at any single viewport width.
                Same handler/destination/permission condition, unchanged. */}
            {/* AI Support Logs is a registry destination (Admin group above), not a utility breakout. */}
          </div>

          <div className="dash-sidebar-footer">
            {isSuperAdmin && (
              <span className="dash-sidebar-admin-badge">
                <Shield size={12} strokeWidth={2.5} />
                {isHebrew ? 'מנהל ראשי' : 'SUPER ADMIN'}
              </span>
            )}
            {/* Final Dashboard/Sidebar Polish task, §C: the large standalone
                plan card that used to render here (PlanIdentityBadge
                variant="panel" + a separate "Upgrade Plan" text button) is
                REMOVED - it did not belong in the nav/footer flow, per the
                Owner's explicit instruction. Nothing about plan identity,
                entitlement resolution, trial calculation, upgrade logic, the
                click handler, or the pricing destination was removed or
                changed - the exact same displayIdentity/showUpgradeCta/
                setShowPricingModal now drive the new compact PlanIdentityBadge
                variant="compact" instead, in the dashboard's own greeting
                area (§D, see the greeting JSX further below) - relocated,
                not deleted. See PlanIdentityBadge.jsx's own new "compact"
                variant for the single canonical source of the badge's
                content (still only getDisplayIdentityLabel/Visual, never a
                second, independently-derived plan-state guess). */}
            {/* Business identity (name + email) with the gear in the icon column. The gear opens a small menu with Business
                Settings and Sign out; Sign out still opens the SignOutModal confirmation. */}
            <div className="dash-sidebar-user">
              <SidebarAccountMenu
                isHebrew={isHebrew}
                onSettings={() => { inAppBack.startFresh(phoneHome()); setActiveTab('settings'); setIsCreatingQuote(false); setEditingQuoteId(null); }}
                onSignOut={() => setShowSignOutModal(true)}
              />
              <div className="dash-sidebar-user-text">
                <EllipsisText as="div" className="dash-sidebar-user-bizname" dir={isHebrew ? 'rtl' : 'ltr'} text={bizName || (isHebrew ? 'העסק שלי' : 'My Business')} />
                <EllipsisText as="div" className="dash-sidebar-user-name" text={session.user.email}><bdi dir="ltr">{session.user.email}</bdi></EllipsisText>
              </div>
            </div>
            {/* Owner console 2026-10-18, typed: "תחזיר רק מועל ע\"י": the quiet "Powered by TEKANGO" line under the business identity
                again (as before the new interface); Sign out stays in the gear menu */}
            <div className="dash-sidebar-platform-brand">
              {/* + "להשאיר את הרקע הכהה, לכתוב מופעל על ידי בלבן והלוגו הקטן על רקע לבן": one line on the dark sidebar - the words in
                  white, the small TEKANGO symbol on its own small white square */}
              {/* + "מבית TEKANGO" (in place of "מופעל על ידי"; EN "by TEKANGO") */}
              <span className="dash-sidebar-platform-brand-label">{isHebrew ? 'מבית ' : 'by '}<bdi dir="ltr">TEKANGO</bdi></span>
              <span className="dash-sidebar-platform-brand-logo"><ProFlowLogo size={13} /></span>
            </div>
          </div>
        </AuthenticatedSidebarFrame>

        <div className="dash-shell-main">
          {/* TEKANGO — Owner Header Reference Correction task (2026-09-18),
              §2 "LEGACY TOP STRIP: RETIRE" / "LEGACY TOP STRIP DEPENDENCY:
              ZERO": fully retired for the BUSINESS context - AI Chat, the
              plan badge, and identity all live in the canonical business
              Header now (dash-upper-section's rich card / dash-persistent-
              header's compact one, see below), so this element has nothing
              left to contribute there. Kept mounted for ADMIN ONLY, where
              it still hosts real, not-yet-migrated functionality this
              narrowly-scoped correction did not attempt to move (the Admin
              title/KPI summary and the mobile Admin sidebar-drawer toggle -
              Admin's own shell is a separate, actively-evolving lineage;
              see this task's own final report for this disclosed, deliberate
              scope boundary, not a silent gap). Admin itself is explicitly
              still required to "keep the same outer Header architecture" -
              this remains the same single AuthenticatedHeaderFrame
              component either way, never a second one. */}
          {/* Unified Admin: no Admin-specific Header. The canonical business Header
              (dash-upper-section, below) renders for every authenticated screen,
              Admin destinations included. */}

      <div className="dash-main-content" ref={mainScrollRef} style={{ flex: '1 1 auto', padding: '16px', display: 'flex', flexDirection: 'column' }}>
        {/* Width history (condensed - full narrative now lives in
            PROFLOW_PROJECT_CONTEXT.md §54/§56/§58/§184/§186, not repeated
            in full here across every round): this content wrapper used to
            own its own max-width, aliased at various points to Public
            Quote's 980px, then to an independent 1600px, then (Round 2,
            same day as §186) deliberately removed in favor of the shared
            .dash-shell-outer total-shell cap.
            Desktop Workspace Width task (Owner-authorized, this round):
            the Round 2 total-shell cap (~980px for sidebar+content
            TOGETHER) measured, on real desktop widths, as far too narrow
            for a data-heavy app - tables/filters/financial data were
            compressed while large empty gutters sat outside the whole
            shell. Fix, desktop-only (see the `@media (min-width: 769px)`
            block below): .dash-shell-outer's own max-width is lifted so it
            no longer binds content width at all, and THIS wrapper
            (className dash-content-container) now owns its own fluid
            max-width again (~1200-1280px) with its own 24-32px edge
            padding as the "outer gutter" - fluid below that cap (fills
            whatever the sidebar's fixed 232px leaves), never touching the
            sidebar's own width/side/colors/behavior. Mobile is completely
            untouched: no rule below applies under 769px, so this div keeps
            its plain width:100%/no-max-width/no-padding behavior exactly
            as before. Public Quote's own --pf-desktop-content-width/980px
            remains completely untouched and unreferenced here. */}
        {/* חוק ברזל (UI Stability + Hot Quote Forensic Check task,
            2026-09-08, "FOOTER — ALWAYS AT THE BOTTOM"): זהו ההורה הישיר
            האמיתי של dash-upper-section/כרטיס QuotesTab/ה-footer (לא
            dash-main-content עצמו, למרות השם - ר' ההערה שם) - טריק ה-
            marginTop:'auto' של ה-footer דורש ש*ההורה הישיר* שלו יהיה
            flex-column עם שטח-פנוי אמיתי לספוג, לא הורה רחוק יותר. flex:
            '1 1 auto'+minHeight:0 ממלאים בדיוק את השטח שנותר בתוך
            dash-main-content (שכבר flex-column+overflow-y:auto, קבוע-
            גובה אמיתי מהשרשרת הקיימת) - עכשיו ה-footer באמת נדחף לתחתית
            כשהתוכן קצר, ומופיע אחרי סוף התוכן כשהוא ארוך, בלי מספר-קסם. */}
        <div className="dash-content-container" style={{ width: '100%', display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0 }}>

          {/* TEKANGO — Header + Sidebar Correction task (2026-09-18): the
              earlier "compact fallback header for every screen but
              Overview" attempt (dash-persistent-header) is retired - the
              Owner's explicit correction is that the SAME canonical
              Header (not a reduced variant) must render on every business
              screen. The rich card immediately below (dash-upper-section)
              is now that one header everywhere - see its own gate,
              widened from Overview-only to every non-Admin business
              screen, immediately below this comment. */}

          {/* V2 Visual Completion Pass: greeting banner (Image 1 reference).
              Presentational only - greets the real business name already in
              scope (bizName), no new data fetch, no fabricated content.
              Same visibility gate as the KPI grid below (main tab overview
              only, not inside other tabs or the Create Quote screen) - this
              same gate also covers the compact plan badge added below, so
              no separate !isSuperAdmin check is needed for it.
              Desktop Header Removal task, §D: now the FIRST visible
              workspace element (the topbar that used to sit above it is
              desktop-hidden - see .dash-topbar's own rule). Sizing/spacing
              modestly increased (title 1.25rem->1.4rem, subtitle 0.85rem->
              0.9rem) to read as a genuine compact header replacing the
              removed topbar - targets the Owner's own ~70-80px total
              height figure, still restrained (no background/gradient band
              added - text-only).
              Final Dashboard/Sidebar Polish task, §E: greeting copy
              replaced again, per the Owner's own exact new spec (both
              lines are new text, not a re-wording of the prior "שלום, ברוך
              שובך!" - that itself is now superseded). Uses only the real
              bizName already in scope - never an owner/person name derived
              from email or metadata (this app has no such field). Safe
              market-correct fallback ("העסק שלך"/"your business", second-
              person to agree with "שובך"/"Welcome back") only when bizName
              is genuinely empty - never invented otherwise. Subtitle line
              gets single-line ellipsis truncation (minWidth:0 on its own
              flex child + overflow/textOverflow on the <p> itself) so a
              long business name degrades safely without growing the
              header's own height or pushing the KPI cards down.
              §D (compact plan badge): moved out of the removed sidebar
              plan card (§C) into this same row, opposite the greeting text.
              Physical side is direction-aware via plain DOM order + this
              row's own inherited direction (no isHebrew-conditional
              left/right) - greeting text is the first child (lands at the
              row's inline-start: right for Hebrew, left for English), the
              badge is the second child (inline-end: left for Hebrew, right
              for English) - exactly the Owner's own required placement,
              via the same "single DOM order, mirrored by dir" convention
              used everywhere else in this file. flexWrap lets the badge
              drop beneath the greeting on a narrow/mobile width instead of
              overflowing. Same real displayIdentity/showUpgradeCta/
              setShowPricingModal as the removed sidebar card - only
              relocated, never re-derived (PlanIdentityBadge's own
              variant="compact" still reads only the canonical
              getDisplayIdentityLabel/Visual functions). daysLeft is the
              real trialDaysLeft from computeEffectivePlan() above, passed
              through only when displayIdentity is actually FREE_TRIAL -
              never a separately-computed/guessed value, and never shown
              for any other identity. The whole badge becomes a real
              <button> (upgrade-clickable) only when showUpgradeCta is
              true; otherwise it renders as the same non-interactive badge
              PlanIdentityBadge already produces by default. */}
          {/* חוק ברזל (Owner-Approved Option B Spec Correction task): הבעלים
              שיחזר את ה-reference החזותי המקורי המאושר ל-Option B, ותיקן
              את הביצוע הקודם (שהשתמש ב-NEON.border/#e4e1ee ו-radius 14px -
              לא תואם). הספק המדויק, בלי פרשנות/סובסטיטוציה של טוקן-ערכת-
              נושא: border-color #E9D5FF (ולא NEON.border), 1px solid,
              border-radius 12px (ולא 14px), background #FFFFFF, ללא צל.
              transition 200ms על height (ר' גם על ה-KPI grid/nav-row
              הפנימיים שמפעילים את שינוי-הגובה בפועל) - מעבר חלק כשה-
              layout הפנימי משתנה (למשל רשת ה-KPI קורסת לשתי עמודות
              ב-media query הקיים). הגובה עדיין נגזר מהתוכן בפועל לחלוטין -
              אין height/minHeight/maxHeight קבועים בכל צורה, רק ה-transition
              עצמו נוסף מעל ההתנהגות התוכן-מונעת הקיימת, לא מחליף אותה.
              המבנה עצמו (מה נכלל בתוך המעטפת: כותרת סגולה + שורת ניווט +
              KPI-grid מותנה) לא נגוע - רק הסגנון החזותי של המעטפת עצמה. */}
          {/* חוק ברזל (Trial Bar Zero-Layout-Shift Fix task): position:'relative'
              נוסף כאן (שינוי CSS טהור, ללא השפעה חזותית כלשהי על Frame A
              עצמו) כדי לשמש כ-containing-block ל-Trial Notice, שהפך ליליד
              position:'absolute' בתוך המעטפת הזו (ר' לפני הסגירה למטה) -
              כך שהוא מוצא לחלוטין מזרימת-המסמך הרגילה ותורם 0px לגובה בזרימה,
              בכל מצב (מוצג/מוסתר/במעבר) - הפתרון הקודם (§89, block רגיל
              בזרימה, מרונדר-מותנה) יצר ~44px קפיצת-layout כשה-Trial Notice
              הופיע/נעלם, בדיוק הבעיה שהבעלים דיווח עליה. */}
          {/* V2 Visual passes: border color + shadow + radius changed (radius
              12px->16px, QA-verified as having zero effect on the Trial
              Notice's positioning math below - border-radius doesn't affect
              box height/offset). The actual preservation constraint - the
              ONE thing that must stay byte-identical - is position:'relative'
              + the exact 14px padding + the transition value, since those
              are what the Trial Notice's `top: calc(100% - 6px)` overlay
              (rendered as this div's own last children, further down) is
              measured against. Confirmed still identical below. */}
          {/* חוק ברזל (Consolidated Open UI Corrections task, §F - Blank Top
              Strip root cause + fix): Frame A (dash-upper-section) עצמה
              הייתה מרונדרת ללא-תנאי בכל טאב - רק התוכן שבתוכה (כותרת/
              סטטיסטיקות/באדג'/Hot Quote, ושתי גרסאות Trial Notice) היה
              מותנה ב-activeTab==='main'. בכל טאב אחר (Clients/Finances/
              Catalog/Settings/Admin) זה הציג קופסה לבנה-מעוגלת ריקה
              (padding:14px+border+shadow+radius, ~28px גובה, ללא תוכן) -
              בדיוק ה"רצועה לבנה ריקה שנראית כמו שדה-חיפוש שנכשל בטעינה"
              שהבעלים דיווח עליה. תוקן במקור-המשותף (לא תיקון פר-עמוד): כל
              ה-div עטוף עכשיו באותו תנאי בדיוק שכבר שולט על תוכנו - כשהוא
              false, שום דבר לא מרונדר (לא עוד קופסה-ריקה תופסת מקום), וכש-
              true ההתנהגות זהה ב-100% למה שהייתה. Trial Notice (שני
              הענפים, ילידים אחרונים בתוך ה-div) כבר היו מוגבלים לאותו תנאי
              בעצמם, כך שהעטיפה הזו לא משנה את הנראות שלהם באף מצב - רק
              מסירה את המעטפת-הריקה שהייתה קיימת בלעדם. */}
          {/* חוק ברזל (Header UI Dark-Panel Correction, systemic remediation
              task, 2026-09-09, Owner-requested): the top workspace panel now
              uses the exact same background/border as the sidebar
              (SHELL.sidebarBg/sidebarBorder) instead of white - "the same
              visual language as the sidebar." borderRadius is left
              unchanged (RADIUS.lg, already the app's established radius
              scale) per "preserve rounded corners consistent with the
              sidebar" - not reduced to the sidebar's own edge-to-edge zero-
              radius, which would look wrong on a floating card. Every text/
              icon color inside this section (greeting, stats, Hot Quote,
              plan badge) is updated below to the same SHELL.sidebarText*
              tokens the sidebar itself already uses for its own text -
              readability is proven, not assumed: see the live HE/EN,
              Desktop/Mobile verification in this task's own report. No
              business logic changed anywhere in this block. */}
          {/* TEKANGO — Header + Sidebar Correction task (2026-09-18): gate
              widened from Overview-only (activeTab==='main' && !showQuoteForm)
              to every non-Admin business screen - the Owner's own explicit
              correction that the SAME canonical Header (this exact block,
              not a reduced variant) must appear on every business screen,
              New Quote/Edit Quote/Clients/Settings/Finances/Catalog/Plans
              included. isSuperAdmin is still excluded (Admin's own Header
              treatment is a separate, out-of-scope lineage, unchanged by
              this task). */}
          {(
          <div ref={setUpperSectionNode} className="dash-upper-section" data-quotes-overview={activeTab === 'main' && !showQuoteForm ? 'true' : undefined} style={{ position: 'relative', background: SHELL.sidebarBg, border: `1px solid ${SHELL.sidebarBorder}`, borderRadius: RADIUS.lg, boxShadow: SHADOW.sm, padding: '14px', marginBottom: '16px', transition: 'height 0.2s ease' }}>

          {/* חוק ברזל (Trial Bar Owner-Reference Correction task): מרווח-כותרת
              קבוע (14px) - אין עוד marginBottom מותנה כאן. ה-Trial Notice
              עצמו כבר לא מרונדר בתוך dash-header-bar כלל (לא absolute, לא
              יליד-flex פנימי) - הוא רכיב עצמאי ב"מסלול" (track) הצר בין
              Frame A (dash-upper-section, נסגר למטה) לשורת-הבקרה של Quote
              History, בדיוק לפי הרפרנס החזותי המאושר שהבעלים סיפק. ר' לפני
              הסגירה למטה למיקום ה-DOM/positioning בפועל (עודכן שוב במשימת
              Zero-Layout-Shift Fix - ר' חוק-הברזל למעלה). */}
          {/* ProFlow V2 Phase 1 (Owner-approved mockup, PROFLOW_PROJECT_CONTEXT.md
              §V2-1): the purple gradient header-bar + horizontal tab-pill row
              that used to open dash-upper-section here were moved, not
              deleted - business identity/plan badge/AI entry/upgrade CTA/
              admin logs/sign-out now render in the new light dash-topbar, and
              the tab-navigation + "New Quote" CTA + David-only QA links now
              render as the new dash-sidebar's vertical nav (both new blocks
              sit above dash-shell-body, see the JSX right before
              dash-main-content opens below). dash-upper-section itself is
              intentionally UNTOUCHED as a wrapper (still position:'relative',
              still the same padding) - it now wraps only the KPI grid + the
              Trial Notice absolute-overlay pair, exactly as before, so the
              Trial Notice's tuned `calc(100% - 6px)` offset (measured against
              THIS wrapper's own box) keeps working unmodified. */}
          {/* חוק ברזל (Authenticated UI Coherence task, Dashboard Header
              Compression): הכותרת (h1+badge, שהייתה div נפרד מחוץ ל-Frame
              A) והרשת המקורית של שלושה כרטיסי-KPI גדולים (בתוך Frame A)
              מוזגו לרצועה קומפקטית אחת - "greeting and business identity;
              compact Total Quotes and Total Revenue values; small plan/
              trial badge on the opposite side," בדיוק שלוש הקבוצות
              שהמשימה מפרטת, כל אחת ~80-90px גבוה כולל ריפוד Frame A -
              יעד הגובה הכולל של הבעלים. חשוב: המיזוג נשאר בתוך Frame A
              עצמו (position:'relative', 14px padding, transition - כולם
              ללא שינוי, ר' ההערה מעל פתיחת ה-div) - כי עוגן ה-Trial Notice
              (`top: calc(100% - 6px)`, יליד אחרון בתוך Frame A) הוא
              יחסי-אחוזים לגובה הפנימי של Frame A עצמו, לא לפיקסל קשיח -
              כך שכיווץ תוכן Frame A (במקום להזיז את ה-Trial Notice לרכיב
              חדש/נפרד) משמר את חוזה-המיקום המדויק הזה אוטומטית, בלי
              לגעת במנגנון עצמו כלל. "Greeting and business identity" הוא
              רק שורת ה-h1 עצמה - לא עוד משפט-הסבר נפרד תחתיה (bizName
              כבר מוצג בבירור בכותרת הסיידבר/לוגו, ר' .dash-sidebar-brand
              למעלה - חזרה נוספת עליו כאן במשפט-הסבר שלם הייתה בדיוק
              ה"long redundant explanatory sentence" שהמשימה מבקשת להסיר). */}
          {(() => {
            // חוק ברזל (אותה משימה): רצועת-הסטטיסטיקות (Total Quotes/
            // Total Revenue, תוויות מפורשות) - זהה בין דסקטופ למובייל,
            // רק המיקום החזותי (dash-header-stats, order/flex-basis
            // דרך CSS media query) משתנה בין השניים.
            const statsRow = (
              // columnGap (not the `gap` shorthand): a wrapped mobile stats line keeps the 2px row-gap of the mobile CSS
              // below instead of an 18px one (8-digit revenue at 320px; Codex/TEST 2026-10-05).
              <div className="dash-header-stats" style={{ display: 'flex', alignItems: 'center', columnGap: '18px', flexShrink: 0 }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: isHebrew ? 'flex-end' : 'flex-start' }}>
                  <span className="dash-header-stat" style={{ display: 'inline-flex', alignItems: 'baseline', gap: '5px', whiteSpace: 'nowrap' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: '600', color: SHELL.sidebarText }}>
                      {isHebrew ? 'סה״כ הצעות:' : 'Total Quotes:'}
                    </span>
                    <span className="dash-header-stat-value" style={{ fontSize: '1.05rem', fontWeight: '800', color: SHELL.sidebarTextActive }}>
                      {/* R-10: a dash until the quotes have loaded, never a false 0 */}
                      {dataLoad.quotes !== 'ok' && quotes.length === 0 ? '—' : totalQuotesCount}
                    </span>
                  </span>
                  {(accountSummary.state === 'unavailable' || accountSummary.state === 'invalid' || accountSummary.state === 'unprovisioned') && (
                    // OD-20: the retired monthly usage line slot. Shown only when the server summary failed closed: a retry, never a
                    // client-computed count. lineHeight 14px keeps the base c65f742 line box at the 12px floor.
                    // PRODUCT_TRUTH_DECORATIVE: re-requests the server account summary; changes no data
                    <button type="button" onClick={() => refreshAccountSummary()} data-testid="account-summary-retry"
                      style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontSize: '0.75rem', lineHeight: '14px', color: DARK_ACCENT.amber, fontWeight: '700', whiteSpace: 'nowrap', textDecoration: 'underline' }}>
                      {isHebrew ? 'טעינה מחדש של פרטי המסלול' : 'Reload plan details'}
                    </button>
                  )}
                </div>
                <span className={`dash-header-stat dash-header-stat--revenue${revenueMulti ? ' dash-header-stat--multi' : ''}`} style={{ display: 'inline-flex', alignItems: 'baseline', gap: '5px', whiteSpace: 'nowrap' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: '600', color: SHELL.sidebarText }}>
                    {isHebrew ? 'סך הכנסות:' : 'Total Revenue:'}
                  </span>
                  <CurrencyTotals className="dash-header-stat-value" style={{ fontSize: '1.05rem', fontWeight: '800', color: SHELL.sidebarTextActive }}
                    totals={revenueTotals} formatMoneyDisplay={formatMoneyDisplay} emptyCurrency={accountCurrency} isHebrew={isHebrew} />
                </span>
              </div>
            );
            return (
              <>
                {/* חוק ברזל (אותה משימה): שורה 1 - כותרת+באדג' יחד, ממורכזים
                    אנכית כ"קומפוזיציה אחת" (alignItems:'center' על השורה
                    עצמה - הדרישה המפורשת מהבהרת-הבעלים הקודמת, נשמרת). דסקטופ:
                    dash-header-stats (הילד השני ב-DOM) נשאר על אותה שורה,
                    בין הכותרת לבאדג'. מובייל (≤640px, ר' ה-CSS): dash-header-
                    stats מקבל order+flex-basis:100% שדוחף אותו לשורה נפרדת
                    משלו למטה - הכותרת+הבאדג' (order ברירת-מחדל/מפורש נמוך
                    יותר) נשארים יחד על שורה 1, לא "נשברים" ע"י ה-DOM-order
                    המקורי שלהם (שהיה [כותרת, סטטיסטיקות, באדג'] - אילו
                    הסטטיסטיקות פשוט "נשברו" ל-100% ברוחב בלי order מפורש,
                    הבאדג' (אחריהן ב-DOM) היה נדחק לשורה שלישית נפרדת, לא
                    נשאר עם הכותרת - בדיוק התקלה שהבעלים דיווח עליה). באדג'-
                    המובייל (singleLine, "PLAN · Nימים") ובאדג'-הדסקטופ
                    (דו-שורתי) שניהם מרונדרים תמיד - CSS display:none לפי
                    breakpoint קובע איזה אחד בפועל נראה, לא JS - כך שאין
                    "קפיצת-hydration" בין השניים. */}
                {/* חוק ברזל (Authenticated UI Coherence task, Desktop Header
                    Position Correction, Owner mid-task correction): רשת-3-
                    עמודות אמיתית (1fr auto 1fr) במקום flex+space-between -
                    ה-flex הקודם מיקם את הסטטיסטיקות "במרחב שנותר" בין שני
                    אלמנטים לא-שווים (כותרת רחבה מול באדג' צר), לא במרכז
                    האמיתי של השורה. עמודות-הקצה השוות (1fr, 1fr) מבטיחות
                    שעמודת-האמצע (auto, הסטטיסטיקות) תמיד ממורכזת ביחס
                    לרוחב-השורה כולו, ללא תלות ברוחב-כותרת/באדג' בפועל -
                    בדיוק הדרישה "centered relative to the entire
                    workspace." סדר-ה-DOM שונה בכוונה ל-[כותרת, סטטיסטיקות,
                    באדג'] (היה [כותרת, באדג', סטטיסטיקות]) כדי שמיקום-
                    האוטומטי של הרשת ימקם נכון עמודה-1/2/3 בדסקטופ; במובייל
                    (≤768px, ר' CSS) השורה חוזרת ל-flex+order כמו קודם -
                    סדר-ה-DOM החדש לא משנה שם, order מפורש שולט. dir:rtl/ltr
                    (יורש מהאב) קובע אוטומטית איזו עמודת-קצה היא ימין/שמאל -
                    אין כאן שום תנאי isHebrew על מיקום-פיזי, אותו עיקרון
                    "סדר-DOM יחיד, משתקף ע"י dir" שמשמש בכל הקובץ הזה. */}
                <div className="dash-header-row" style={{ gap: '14px', minHeight: '44px' }}>
                  {/* Dynamic Greeting task (2026-09-18, corrected round):
                      same element/position/reserved grid column as before -
                      the OUTER <h1> never animates and never changes size
                      ("GREETING SLOT: SAME X/Y/WIDTH/HEIGHT"); only the
                      INNER <span>, keyed per phase, actually animates. Each
                      time `key` changes (mount → 'greeting'; swap →
                      'datetime'), React inserts a genuinely NEW DOM node,
                      which the .dash-header-greeting-text CSS class's own
                      @keyframes animation (see the <style> block above)
                      always runs from its real 0% frame - no JS timing
                      race, no dependency on when React happens to commit. */}
                  <h1
                    className="dash-header-title"
                    style={{
                      margin: 0,
                      fontSize: '1.25rem',
                      fontWeight: '800',
                      lineHeight: 1.2,
                      color: SHELL.sidebarTextActive,
                      minWidth: 0,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <span className="dash-header-datetime">
                      {headerDateTimeText}
                    </span>
                  </h1>

                  {statsRow}

                  {/* TEKANGO — Owner Header Reference Correction task
                      (2026-09-18): the Owner's own screenshot confirms THIS
                      dark rounded card (Frame A / dash-upper-section) is the
                      one canonical business Header - AI Chat now renders
                      here, next to the plan badge, inside the SAME grid
                      column (never as a 4th top-level grid child, which
                      would break the "real 3-column grid, centered
                      relative to the entire workspace" contract documented
                      immediately above). Reuses renderHeaderAIChatButton,
                      defined once at the top of this component and shared
                      with every render site - no second implementation.
                      TEKANGO — Header Package/Chat Order Correction task
                      (2026-09-18): DOM order is chat-then-badge, not badge-
                      then-chat - under this row's own inherited RTL
                      direction, the FIRST DOM child lands at the
                      container's own inline-start (physically the RIGHT
                      edge of this small sub-group), so putting the badge
                      SECOND in the DOM places it at the sub-group's
                      inline-end (physically LEFT) - the header's own
                      absolute outermost-left position, exactly the Owner's
                      "PACKAGE BADGE LEFTMOST" requirement, with Chat
                      immediately to its right (physically, between the
                      badge and the rest of the header). Same single DOM
                      order, mirrored by dir, convention used everywhere
                      else in this file - no isHebrew-conditional branch:
                      under EN/LTR the identical order places the badge at
                      this sub-group's own inline-end (physically RIGHT,
                      since LTR flips which physical side "end" is), the
                      logically-equivalent "outermost, farthest from the
                      greeting" position for that language, per the Owner's
                      own explicit "logical/flex ordering, not a hardcoded
                      direction-specific DOM order" instruction. */}
                  <div className="dash-header-badge-desktop">
                    {/* One DOM order [business name, bell, avatar] mirrored by dir: the avatar is the outermost item in HE and EN. */}
                    <div className="dash-header-account">
                      {renderHeaderCalcButton()}
                      {/* Task 20: the bell opens the notification center (same 18px footprint; badge and panel are out of flow). */}
                      <NotificationCenter client={supabase} userId={session?.user?.id} isHebrew={isHebrew} isLocalIsraeliBusiness={isLocalIsraeliBusiness} quotes={quotes} quotesReady={dataLoad.quotes === 'ok' || quotes.length > 0} quotesFresh={dataLoad.quotes === 'ok'} authUser={session?.user} announcements={bellItemsWithTips} pinnedItems={bellPinnedItems} upgradeQuoteId={bellUpgradeQuoteId} />
                      {/* Owner 2026-10-14: the round plan medallion replaces the avatar circle (no sign-in provider ever set a picture) -
                          the account's plan status from the one shared model; it opens the plans window. Not shown to the super admin. */}
                      {!isSuperAdmin && (
                        <HeaderPlanMedallion model={headerPlanBadge} caption={headerCaption} warn={headerWarn} popKey={headerPopKey} isHebrew={isHebrew} onOpen={() => setShowPricingModal(true)} />
                      )}
                    </div>
                  </div>
                  {/* Task 20 Continuation 2 (Owner 2026-10-10): the ONE AI chat launcher sits in the horizontal center of the header row at every
                      device class (out of flow: no grid cell, no row, no geometry change for the title / badges). */}
                  <div className="dash-header-ai-center">
                    {renderHeaderAIChatButton()}
                  </div>
                  <div className="dash-header-badge-mobile" style={{ display: 'none', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                    {/* Task 20 (Owner console instruction 2026-10-09): the plans status indicator is removed from the mobile header and the
                        SAME notification bell takes its slot. The plans feature itself stays (Business settings › My subscription, Task 30). */}
                    {renderHeaderCalcButton()}
                    <NotificationCenter client={supabase} userId={session?.user?.id} isHebrew={isHebrew} isLocalIsraeliBusiness={isLocalIsraeliBusiness} quotes={quotes} quotesReady={dataLoad.quotes === 'ok' || quotes.length > 0} quotesFresh={dataLoad.quotes === 'ok'} authUser={session?.user} announcements={bellItemsWithTips} pinnedItems={bellPinnedItems} upgradeQuoteId={bellUpgradeQuoteId} variant="mobile" />
                    {/* Owner 2026-10-14: the same round plan medallion as on desktop, outermost next to the bell */}
                    {!isSuperAdmin && (
                      <HeaderPlanMedallion model={headerPlanBadge} caption={headerCaption} warn={headerWarn} popKey={headerPopKey} isHebrew={isHebrew} onOpen={() => setShowPricingModal(true)} />
                    )}
                  </div>
                </div>

            </>
            );
          })()}

          {/* חוק ברזל (Trial Bar Zero-Layout-Shift Fix task, 2026-08-31):
              §89's block-in-normal-flow implementation (מרונדר-מותנה,
              marginBottom:16px) יצר ~44px קפיצת-layout אמיתית כשה-Trial
              Notice הופיע/נעלם - נמדד: שורת-הבקרה top:337.39px כשמוצג מול
              293.39px כשמוסתר. הבעלים אישר את המיקום (המסלול בין Frame A
              לשורת-הבקרה) אך דרש 0px תרומת-גובה-בזרימה, ללא יוצא מן הכלל.
              הפתרון: הרכיב עצמו הפך ליליד אחרון בתוך dash-upper-section
              (Frame A, שקיבל position:'relative' למעלה - שינוי CSS טהור),
              עם position:'absolute' משלו (top:'calc(100% - 6px)' - עודכן
              במשימת A1 Trial-Bar-Vertical-Adjustment, ר' חוק-ברזל נפרד
              למטה לפני הרכיב עצמו; היה 'calc(100% + 2px)' לפני כן - שינוי
              בערך ה-offset בלבד, לא במנגנון עצמו. left:0,
              right:0) - כך שהוא מוצא לחלוטין מזרימת-המסמך: תמיד תורם 0px
              לגובה, בכל מצב (מוצג/מוסתר/במעבר-אנימציה), מבלי תלות בהתאמת-
              רוחב-פינוי מדויקת למסלול הטבעי הקיים ממילא (~31px בין תחתית
              Frame A לתחתית ה-margin/padding הקיימים כבר, ללא קשר לרכיב).
              left:0/right:0 כאן מתייחסים ל-padding-box של Frame A עצמו
              (14px padding קיים) - כך שרוחב-הבר תואם את רוחב-התוכן הפנימי
              של Frame A (איפה שהכותרת/ה-KPI בפועל יושבים), לא את הגבול
              החיצוני שלו - עקבי יותר ובלי חשבון אינסטים-שליליים שביר. שני
              המשתנים (dash-trial-slidebar למתקרב-לסיום/פג, dash-trial-
              ticker-lane לניסיון-פעיל-רגיל) עברו לכאן זהים ב-100% בטקסט/
              אנימציות - רק ה-DOM-מיקום/positioning השתנו (בפעם השלישית
              בסשן הזה). marginBottom הוסר (חסר-משמעות ל-position:absolute).
              zIndex:5 מבטיח שהבר מצויר מעל שכניו במקרה של חפיפה חזותית
              קלה בתוך המסלול הצר - "safe overlay strategy" לפי דרישת
              הבעלים המפורשת, לא תקלה. */}
          {/* Trial-warning banner removed (Owner): remaining trial days live in the compact plan badge; no separate row/overlay. */}

          {/* חוק ברזל (Authenticated UI Coherence task, Duplicate Trial
              Messaging Removal): הטיקר של "ניסיון פעיל רגיל" (isPlainActiveTrial)
              הוסר מכאן - הוא היה מציג בדיוק אותו מספר-ימים-שנותרו
              ({isHebrew ? (trialDaysLeft === 1 ? 'נותר יום אחד' : `${trialDaysLeft} ימים נותרו`) : (trialDaysLeft === 1 ? '1 day left' : `${trialDaysLeft} days left`)})
              שהבאדג' הקומפקטי (PlanIdentityBadge variant="compact",
              daysLeft) כבר מציג תמיד למעלה - כפילות אמיתית, לא רק דמיון,
              per the Owner's own explicit "Remove duplicate remaining-
              trial messaging when the compact plan badge already
              communicates the same state" instruction. הענף השני
              (isExpiringSoon/isTrialExpired, למעלה) לא הוסר - הוא נושא
              דחיפות/מעבר-מצב אמיתיים ("מסתיימת בעוד X ימים!"/"הניסיון
              הסתיים, הועברת ל-FREE") שהבאדג' השקט אינו מתקשר, לא רק ספירת-
              ימים. מנגנון-ה-state המשותף (trialNoticeVisible/
              trialNoticeShownRef/הטיימרים ב-useEffect למעלה) לא נגע כלל -
              יש לו כבר timeout ב-JS עצמאי (TRIAL_TICKER_DURATION_MS) שאינו
              תלוי ב-onAnimationEnd של הטיקר שהוסר, כך שההתנהגות של הענף
              האחר (המוצג) נשארת זהה ב-100%. משתנה isPlainActiveTrial עצמו
              הוסר גם הוא (הפך ל-dead code ללא ה-JSX שצרך אותו) - זהו
              שינוי-תצוגה בלבד, לא שינוי בלוגיקת-הזכאות/trialDaysLeft/
              effectivePlan עצמם. */}

          </div>
          )}
          {/* חוק ברזל (Option B task): סוגר כאן את dash-upper-section - הכותרת
              הסגולה + שורת הניווט + רשת ה-KPI (כשקיימת) הם כל התוכן שבתוכה.
              QuotesTab נשאר מחוץ למעטפת בכוונה, כדי שהיסטוריית ההצעות תמשיך
              להיות "כרטיס" עצמאי משלה בדיוק כפי שהייתה (ר' ה-div העוטף
              הקיים בתוך QuotesTab.jsx עצמו, לא נגוע) - שני כרטיסים לבנים
              עם border תואם, לא כרטיס-על אחד ענק. Trial Notice עצמו עבר
              להיות יליד אחרון בתוך dash-upper-section (position:absolute,
              ר' למעלה) - Zero-Layout-Shift Fix task. */}

          {/* חוק ברזל (החלטת בעלים מאושרת): הקטלוג הוצא מהתצוגה הראשית
              של הדשבורד ועבר לטאב עצמאי משלו ("קטלוג" - ר' activeTab
              === 'catalog' למטה). היסטוריית הצעות תופסת כעת את מלוא
              רוחב אזור התוכן הראשי - אין עוד עמודה שנייה/דו-טורי כאן. */}
          {/* Owner 2026-10-19 (L-15 approval, Back everywhere): "Back to <the screen you came from>" on every screen but the editor (it has its own Cancel) */}
          {/* Owner 2026-10-25 (typed L-15 / L-01 / L-09): a settings sub-screen has ONE Back - its own (it asks about unsaved changes) */}
          {!(activeTab === 'main' && showQuoteForm) && !(activeTab === 'settings' && ['reminders', 'shareDefaults', 'businessCard'].includes(settingsView)) && (
            <NavBackBar previous={inAppBack.previous} onBack={inAppBack.back} isHebrew={isHebrew} />
          )}
          {activeTab === 'main' && !showQuoteForm && (
            <RemindersFirstSetupNotice client={supabase} userId={session?.user?.id} isHebrew={isHebrew} />
          )}
          {activeTab === 'main' && !showQuoteForm && (
            <PendingDraftRow draft={pendingDraft ? { updatedAt: pendingDraft.env.updatedAt } : null} isHebrew={isHebrew}
              dateMarket={isLocalIsraeliBusiness ? 'Local' : 'International'} onContinue={continuePendingDraft} onDelete={deletePendingDraft} />
          )}
          {activeTab === 'main' && !showQuoteForm && savedScreen && (
            <QuoteSavedScreen
              isHebrew={isHebrew}
              onPreview={() => { if (typeof window !== 'undefined') window.open(savedScreen.link, '_blank'); }}
              onEdit={(quotes || []).some((q) => q && q.id === savedScreen.quoteId) ? () => handleEditClick(quotes.find((q) => q && q.id === savedScreen.quoteId)) : null}
              onList={() => setSavedScreen(null)}
            />
          )}
          {activeTab === 'main' && !showQuoteForm && !savedScreen && (
              <QuotesTab
                stickyTopBase={upperSectionHeight}
                quotes={filteredQuotes}
                allQuotes={quotes}
                loadState={dataLoad.quotes}
                searchTerm={searchTerm}
                setSearchTerm={setSearchTerm}
                statusFilter={statusFilter}
                setStatusFilter={setStatusFilter}
                quoteSortField={quoteSortField}
                quoteSortDirection={quoteSortDirection}
                handleQuoteSort={handleQuoteSort}
                setQuoteSort={(field, dir) => { setQuoteSortField(field); setQuoteSortDirection(dir); }}
                handleExportQuotes={handleExportQuotes}
                handleEditClick={handleEditClick}
                onAiEdit={handleAiEditClick}
                handleDuplicateQuote={handleDuplicateQuote}
                sendWhatsApp={sendWhatsApp}
                copyQuoteMessage={copyQuoteMessage}
                onOpenCustomerTwin={(q) => setCustomerTwin({ mode: 'list', quote: q })}
                executeEmailSend={executeEmailSend}
                handleMarkQuotePaid={requestMarkQuotePaid}
                handleDeleteQuote={requestDeleteQuote}
                handleProtectedAction={handleProtectedAction}
                activeTooltip={activeTooltip}
                openDropdownId={openDropdownId}
                setOpenDropdownId={setOpenDropdownId}
                dropdownPos={dropdownPos}
                dropdownRef={dropdownRef}
                handleToggleDropdown={handleToggleDropdown}
                isHebrew={isHebrew}
                isLocalIsraeliBusiness={isLocalIsraeliBusiness}
                sym={sym}
                formatMoneyDisplay={formatMoneyDisplay}
                t={t}
                setPendingEmailQuote={requestEmailSend}
                emailStatuses={emailStatuses}
                currency={currency}
                onCreateQuote={handleCreateNewQuoteClick}
                onCreateStructuredQuote={handleCreateStructuredQuoteClick}
                onCreateFromTemplate={handleCreateTemplateQuoteClick}
                onCreateAiQuote={handleCreateAiQuoteClick}
                onCreateFileQuote={handleCreateFileQuoteClick}
                focusQuoteRequest={bellQuoteFocus}
                onFocusQuoteConsumed={() => setBellQuoteFocus(null)}
                tasksClient={supabase}
                userId={session?.user?.id}
              />
          )}

          {activeTab === 'main' && showQuoteForm && (
            <>
            <DraftStorageWarning show={!!draftStorageProbe || quoteDraft.status === 'error'} reason={quoteDraft.error || draftStorageProbe} isHebrew={isHebrew} />
            <DraftAttachmentsWarning names={quoteDraft.attachmentsWarning} isHebrew={isHebrew} />
            <DraftRecoveredBanner info={recoveredDraftInfo} isHebrew={isHebrew} onDiscard={discardRecoveredDraft} onDismiss={() => setRecoveredDraftInfo(null)} />
            <QuoteCreatorLayout
              ctl={presentationEditor}
              previewData={buildPreviewQuoteData({
                editor: {
                  quoteId: editingQuoteId || newDraftUuid, quoteNumber: editingOriginalQuote?.quote_number ?? null, createdAt: editingOriginalQuote?.created_at,
                  clientName, clientEmail, clientPhone, clientType, clientAddress, quoteSubject, attnName, attnRole,
                  currency: isLocalIsraeliBusiness ? 'ILS' : currency, quoteStatus, validUntil, discount, terms, warranty, notes, items, sections, projectName, isHebrew,
                },
                financials: { subtotal, taxRate, total: totalAmount },
                business: { business_name: bizName, logo_url: bizLogoUrl, tax_id: bizTaxId, email: bizEmail, phone: bizPhone, address: bizAddress, currency: isLocalIsraeliBusiness ? 'ILS' : currency },
                presentation: { style: presentationEditor.shownStyle, presentation: quotePresentation, mediaUrls: presentationEditor.urls },
              })}
            >
            <QuoteForm
              flowStep={quoteFlowStep}
              onSaveToCatalog={saveQuoteRowToCatalog}
              onFlowStep={handleQuoteFlowStep}
              businessPhone={bizPhone}
              editingQuoteId={editingQuoteId}
              editingQuoteNumber={editingOriginalQuote?.quote_number ?? null}
              onSave={handleSaveQuote}
              onCancel={requestCancelEdit}
              onBack={inAppBack.back}
              onOpenCustomerTwin={() => setCustomerTwin({ mode: 'editor' })}
              onSaveClientNow={handleSaveClientFromQuote}
              onSaveUnitTemplate={(section) => { if (items.some((it) => it && it._invalid)) { setAlertModalMsg(isHebrew ? 'תקנו את השדות המסומנים ונסו לשמור שוב.' : 'Fix the highlighted fields and try saving again.'); return; } setTemplateDialog({ kind: 'save-unit', section }); }}
              onAddUnitFromTemplate={() => setTemplateDialog('pick-unit')}
              /* Owner 2026-11-22 (the simplify sketch, item 9): the editor ⋯ menu opens the save window for the open form (the quote may be unsaved) */
              onSaveAsTemplate={() => { if (items.some((it) => it && it._invalid)) { setAlertModalMsg(isHebrew ? 'תקנו את השדות המסומנים ונסו לשמור שוב.' : 'Fix the highlighted fields and try saving again.'); return; } setTemplateDialog('save'); }}
              clientName={clientName} setClientName={setClientName}
              clientEmail={clientEmail} setClientEmail={setClientEmail}
              clientPhone={clientPhone} setClientPhone={setClientPhone}
              clientType={clientType}
              /* Owner 2026-11-11 (finding 43): choosing the client type in the editor swaps the untouched built-in Israeli terms to match */
              setClientType={(v) => { setClientType(v); if (isLocalIsraeliBusiness) setTerms((t) => termsForClientType(t, v)); }}
              clientTaxId={clientTaxId} setClientTaxId={setClientTaxId}
              clientAddress={clientAddress} setClientAddress={setClientAddress}
              quoteSubject={quoteSubject} setQuoteSubject={setQuoteSubject}
              attnName={attnName} setAttnName={setAttnName}
              attnRole={attnRole} setAttnRole={setAttnRole}
              currency={currency} setCurrency={setCurrency}
              quoteStatus={quoteStatus} setQuoteStatus={setQuoteStatus}
              validUntil={validUntil} setValidUntil={setValidUntil}
              serviceSchedule={serviceSchedule} setServiceSchedule={setServiceSchedule} serviceScheduleState={serviceScheduleState}
              discount={discount} setDiscount={setDiscount}
              terms={terms} setTerms={setTerms}
              defaultTerms={isLocalIsraeliBusiness ? termsForClientType(defaultTerms, clientType) : defaultTerms}
              defaultWarranty={defaultWarranty}
              warranty={warranty} setWarranty={setWarranty}
              notes={notes} setNotes={setNotes}
              items={items} setItems={setItems}
              sections={sections} setSections={setSections} addSection={addSection} renameSection={renameSection} removeSection={removeSection}
              quoteStructureMode={quoteStructureMode} setQuoteStructureMode={setQuoteStructureMode}
              projectName={projectName} setProjectName={setProjectName}
              services={services}
              clients={clients}
              isHebrew={isHebrew}
              isLocalIsraeliBusiness={isLocalIsraeliBusiness}
              t={t}
              sym={sym}
              formatNum={formatNum}
              formatMoneyDisplay={formatMoneyDisplay}
              subtotal={subtotal}
              discountAmount={discountAmount}
              taxAmount={taxAmount}
              totalAmount={totalAmount}
              taxRate={taxRate}
              addItem={addItem}
              removeItem={removeItem}
              handleItemChange={handleItemChange}
              handleAddFromCatalog={handleAddFromCatalog}
              canUseAttachments={canUseCapability('quote_attachment.upload')}
              smartPackAllowed={smartPackAllowed}
              canUseProfessionalQuotes={canUseCapability('professional_quote.use')}
              recommendedPricingMethod={getEntryRecommendedPricingMethod(professionalDomain, measuredQuoteEntry)}
              isMeasuredEntry={measuredQuoteEntry}
              duplicateItem={duplicateItem}
              canUseProfessionalQuoteReuse={canUseCapability('professional_quote.reuse')}
              accountSummary={accountSummary}
              handleProfessionalUnitChange={handleProfessionalUnitChange}
              addMeasurementRow={addMeasurementRow}
              removeMeasurementRow={removeMeasurementRow}
              handleMeasurementChange={handleMeasurementChange}
              toggleManualQuantityOverride={toggleManualQuantityOverride}
              handleManualQuantityChange={handleManualQuantityChange}
              toggleMeasurementPricingDriving={toggleMeasurementPricingDriving}
              addSpecificationRow={addSpecificationRow}
              handleSpecificationChange={handleSpecificationChange}
              removeSpecificationRow={removeSpecificationRow}
              onOpenPricingModal={() => setShowPricingModal(true)}
              quoteFiles={quoteFiles}
              setQuoteFiles={setQuoteFiles}
              allUserAttachments={allUserAttachments}
              onWizardStateChange={setItemWizardState}
              onStageAttachmentRemoval={(id) => setPendingAttachmentRemovals((prev) => (prev.includes(id) ? prev : [...prev, id]))}
              onOpenAttachment={openQuoteAttachment}
              wizardResume={wizardResume}
              onWizardDraftChange={setWizardDraft}
              presentationController={presentationEditor}
              presentationSavedStatus={editingOriginalQuote?.status ?? null}
              onIssueQuote={requestIssueQuote}
              issueBusy={!!issueRequest}
              onCatalogItemAdded={presentationEditor.onCatalogItemAdded}
            />
            </QuoteCreatorLayout>
            {/* Task 21: AI smart quote - reviewable AI draft lines applied explicitly to the open form (nothing saved / issued / sent).
                Owner console 2026-11-05 (typed, L-09): also available when EDITING a quote that is not yet signed (approved / paid) - the
                same dialog, opened from QuoteForm's "עריכה חכמה" button; applyAiQuoteDraft adds the AI lines to the current quote. */}
            <AiQuoteDraftDialog
              isOpen={showAiQuoteDraft && showQuoteForm && (editingQuoteId === null || !['approved', 'paid'].includes(String(quoteStatus || '').toLowerCase()))}
              isHebrew={isHebrew}
              sym={sym}
              formatMoneyDisplay={formatMoneyDisplay}
              requestDraft={requestAiDraftForForm}
              currentQuote={aiCurrentQuote}
              transcribe={(blob) => transcribeRecording(supabase, blob)}
              readUsage={readSmartPackUsage}
              onOpenChat={openAiChat}
              onClose={() => setShowAiQuoteDraft(false)}
              onApply={applyAiQuoteDraft}
              saveToCatalog={saveQuoteRowToCatalog}
              international={!isLocalIsraeliBusiness}
              editMode={editingQuoteId !== null}
              quoteLabel={editingQuoteId ? formatQuoteFallback({ id: editingQuoteId, quote_number: editingOriginalQuote?.quote_number ?? null }) : ''}
            />
            {/* Owner 2026-11-03: quote from a file - the owner's reviewed lines and own prices only; the file and the document prices never leave the dialog */}
            <QuoteFromFileDialog
              isOpen={showFileQuote && isCreatingQuote && !editingQuoteId}
              isHebrew={isHebrew}
              sym={sym}
              formatMoneyDisplay={formatMoneyDisplay}
              currency={currency}
              catalog={services}
              readFile={(file) => requestQuoteFromFile(supabase, file)}
              readAllowance={() => readQuoteFileAllowance(supabase)}
              onClose={() => setShowFileQuote(false)}
              onApply={applyFileQuoteLines}
              international={!isLocalIsraeliBusiness}
            />
            </>
          )}

          {activeTab === 'clients' && (
            <ClientsTab
              onExportClients={() => handleExportClients(filteredClients)}
              filteredClients={filteredClients}
              clientSearchTerm={clientSearchTerm}
              setClientSearchTerm={setClientSearchTerm}
              clientSortField={clientSortField}
              clientSortDirection={clientSortDirection}
              handleClientSort={handleClientSort}
              setEditingClient={setEditingClient}
              handleDeleteClient={requestDeleteClient}
              onCreateClient={() => setIsCreatingClient(true)}
              quotes={quotes}
              isHebrew={isHebrew}
              t={t}
              // Leads stage 1 (Owner console 2026-11-18): the Leads tab inside Clients loads its own data (L-10: never in loadData)
              leadsApi={leadsApi}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsTab
              t={t}
              bizCountryCode={bizCountryCode}
              setBizCountryCode={setBizCountryCode}
              unsavedChanges={settingsDirty}
              isHebrew={isHebrew}
              handleSaveSettings={handleSaveSettings}
              bizName={bizName}
              setBizName={setBizName}
              bizTaxId={bizTaxId}
              setBizTaxId={setBizTaxId}
              bizEmail={bizEmail}
              setBizEmail={setBizEmail}
              bizPhone={bizPhone}
              setBizPhone={setBizPhone}
              currency={settingsCurrency}
              setCurrency={setSettingsCurrency}
              isLocalIsraeliBusiness={isLocalIsraeliBusiness}
              bizAddress={bizAddress}
              setBizAddress={setBizAddress}
              bizLogoUrl={bizLogoUrl}
              setBizLogoUrl={setBizLogoUrl}
              accountSummary={accountSummary}
              onRetryAccountSummary={refreshAccountSummary}
              isLifetime={isLifetimeAccount}
              logoImportRequired={outputPhase === 'shadow' || outputPhase === 'enforced'}
              onImportLogo={async (dataBase64) => {
                try {
                  const { data, error } = await invokeWithFreshSession('subscription-authority', { body: { action: 'import_logo', dataBase64 } });
                  return !error && data && data.ok === true ? { ok: true, assetId: data.assetId } : { ok: false };
                } catch {
                  return { ok: false };
                }
              }}
              isSuperAdmin={isSuperAdmin}
              defaultTerms={defaultTerms}
              defaultWarranty={defaultWarranty}
              setDefaultWarranty={setDefaultWarranty}
              setDefaultTerms={setDefaultTerms}
              professionalDomain={professionalDomain}
              setProfessionalDomain={setProfessionalDomain}
              canUseProfessionalQuotes={canUseCapability('professional_quote.use')}
              // Owner 2026-10-20: the business LOGO upload is open to every account (never part of SMART PACK, which gates only quote attachments).
              // Today every account already has it (legacy, L-05); this keeps it open once the plan system is enforced.
              canUseAttachments
              onLockedCapability={setLockedCapability}
              presentationController={presentationEditor}
              remindersClient={supabase}
              remindersUserId={session?.user?.id}
              viewRequest={settingsViewRequest}
              onViewRequestDone={() => setSettingsViewRequest(null)}
              onViewChange={setSettingsView}
              businessCardClient={supabase}
              businessCardUserId={session?.user?.id}
              registerLeaveGuard={registerLeaveGuard}
              shareDefaultsClient={supabase}
              shareDefaultsUserId={session?.user?.id}
              onShareDefaultsSaved={(v) => setShareTextDefault(v?.share_text || '')}
              outreachClient={supabase}
            />
          )}

          {activeTab === 'statistics' && (
            <StatisticsTab
              quotes={quotes}
              loadState={dataLoad.quotes}
              isHebrew={isHebrew}
              isLocalIsraeliBusiness={isLocalIsraeliBusiness}
              currency={currency}
              formatMoneyDisplay={formatMoneyDisplay}
              handleProtectedAction={handleProtectedAction}
              sendWhatsApp={sendWhatsApp}
              requestEmailSend={requestEmailSend}
              activeTooltip={activeTooltip}
              onCreateFollowUpTask={(quote) => { const draft = followUpDraftFor(quote); if (draft) { setTaskFollowUpDraft(draft); setActiveTab('tasks'); } }}
            />
          )}
          {activeTab === 'tasks' && (
            <TasksTab
              client={supabase}
              userId={session?.user?.id}
              isHebrew={isHebrew}
              isLocalIsraeliBusiness={isLocalIsraeliBusiness}
              quotes={quotes}
              clients={clients}
              onStatus={setStatusMsg}
              followUpDraft={taskFollowUpDraft}
              onFollowUpConsumed={() => setTaskFollowUpDraft(null)}
              openTaskId={taskOpenId}
              onOpenTaskConsumed={() => setTaskOpenId(null)}
            />
          )}
          {activeTab === 'calendar' && (
            <CalendarTab
              client={supabase}
              userId={session?.user?.id}
              isHebrew={isHebrew}
              isLocalIsraeliBusiness={isLocalIsraeliBusiness}
              quotes={quotes}
              onOpenTask={(taskId) => { setTaskOpenId(taskId); setActiveTab('tasks'); }}
            />
          )}
          {activeTab === 'finances' && (
            <FinancesTab
              financeReportType={financeReportType}
              setFinanceReportType={setFinanceReportType}
              startDate={startDate}
              setStartDate={setStartDate}
              endDate={endDate}
              setEndDate={setEndDate}
              adminTotalQuotesCount={adminTotalQuotesCount}
              adminRevenueTotals={adminRevenueTotals}
              adminTotalExpenses={adminTotalExpenses}
              adminNetProfit={adminNetProfit}
              chartData={chartData}
              chartIncomeCurrencies={chartIncomeCurrencies}
              accountCurrency={accountCurrency}
              reportYear={reportYear}
              expenses={expenses}
              filteredExpensesForReport={filteredExpensesForReport}
              expenseDesc={expenseDesc}
              setExpenseDesc={setExpenseDesc}
              expenseAmount={expenseAmount}
              setExpenseAmount={setExpenseAmount}
              expenseCategory={expenseCategory}
              setExpenseCategory={setExpenseCategory}
              isRecurring={isRecurring}
              setIsRecurring={setIsRecurring}
              handleAddExpense={handleAddExpense}
              handleExportExpenses={handleExportExpenses}
              setEditingExpense={setEditingExpense}
              handleDeleteExpense={requestDeleteExpense}
              isHebrew={isHebrew}
              sym={accountSym}
              formatMoneyDisplay={formatAccountMoney}
              t={t}
            />
          )}

          {activeTab === 'catalog' && (
            <ServicesCatalog
              onExportCatalog={handleExportCatalog}
              t={t}
              isHebrew={isHebrew}
              newServiceName={newServiceName}
              setNewServiceName={setNewServiceName}
              newServicePrice={newServicePrice}
              setNewServicePrice={setNewServicePrice}
              handleAddService={handleAddService}
              services={services}
              editingServiceId={editingServiceId}
              setEditingServiceId={setEditingServiceId}
              editServiceName={editServiceName}
              setEditServiceName={setEditServiceName}
              editServicePrice={editServicePrice}
              setEditServicePrice={setEditServicePrice}
              handleSaveEditedService={handleSaveEditedService}
              international={isLocalIsraeliBusiness === false}
              handleDeleteService={requestDeleteService}
              sym={sym}
              formatMoneyDisplay={formatMoneyDisplay}
              presentationController={presentationEditor}
              accountSummary={accountSummary}
              legacyCapabilities={legacyCapabilities}
              onLockedCapability={setLockedCapability}
            />
          )}

          {/* TEKANGO Admin V1 (Task 2): Admin content router - one section
              renders at a time inside this same light content outlet,
              switched by adminSection (Overview/Users/Plans/Activity), with
              a selected account short-circuiting Users into the
              shell-preserving User Details view instead of a modal. Admin
              destinations never mix in ordinary business tabs (those are
              reachable only via the sidebar's own "My Workspace" exit). */}
          {isAdminMode && adminAccountsStatus !== 'ready' && <p role="status">{adminAccountsStatus === 'loading' ? (isHebrew ? 'טוען נתוני ניהול…' : 'Loading Admin data…') : (isHebrew ? 'נתוני הניהול אינם זמינים כרגע' : 'Admin data currently unavailable')}</p>}
          {isAdminMode && adminAccountsStatus === 'ready' && (
            <ErrorBoundary isHebrew={isHebrew}>
              <AdminDestinationHost
                sectionId={adminSectionShown}
                host={{
                  isHebrew,
                  isSuperAdmin,
                  isOwner: isSuperAdmin,
                  access: adminAccess,
                  can: canAdminPermission,
                  accounts: allAccounts,
                  navigate: navigateToAdminSection,
                  openUser: openAdminUserDetails,
                  selectedUserId: adminSelectedUserId,
                  clearSelectedUser: () => setAdminSelectedUserId(null),
                  refreshAccounts: refreshAllAccounts,
                  usersTabProps: {
                    t,
                    isHebrew,
                    allAccounts,
                    filteredAdminAccounts,
                    adminSearchTerm,
                    setAdminSearchTerm,
                    handleSort,
                    sortField,
                    sortDirection,
                    onAccountsChanged: refreshAllAccounts,
                    canProtect: isSuperAdmin,
                  },
                }}
              />
            </ErrorBoundary>
          )}

          {/* Desktop Shell Height/Scroll Contract: the footer now renders
              here, as the last child of the scrolling content area, instead
              of as a separate flow sibling after the whole shell - with
              .dash-app-shell now height:100vh + overflow:hidden on desktop
              (see the media query above), anything left outside this
              scrolling chain would simply be clipped/invisible. Moving it
              here means it naturally appears when a user scrolls to the
              end of whichever tab's content, on both desktop and mobile
              (mobile is unaffected by the height/overflow change, so this
              is purely a DOM-location change there, not a behavior change -
              the page still scrolls normally as a whole on mobile).

              חוק ברזל (UI Stability + Hot Quote Forensic Check task,
              2026-09-08, "FOOTER — ALWAYS AT THE BOTTOM"): marginTop קבוע
              (30px) לא היה מספיק - ב-.dash-main-content שהוא flex:1 1 auto
              בתוך שרשרת flex-column כבר-קיימת (dash-app-shell→dash-shell-
              outer→dash-shell-body→dash-shell-main, כולן flex-column
              קבועות, לא תלויות-מדיה-query), ה-footer פשוט נדבק מיד אחרי
              תוכן קצר, בלי להידחף לתחתית האזור הזמין - הטופס-הקצר-נראה-
              "צף-באמצע" שהבעלים דיווח עליו. תוקן ללא position:absolute
              (נמנע בכוונה, per Owner's explicit "no brittle absolute
              positioning") - marginTop:'auto' על ה-footer עצמו, בתוך
              .dash-main-content שקיבל display:flex+flexDirection:column
              משלו (למעלה) - טריק flexbox סטנדרטי: שוליים-עליונים אוטומטיים
              סופגים את כל השטח הפנוי הנותר בציר הראשי, ודוחפים לתחתית
              בדיוק כשהתוכן קצר יותר מהגובה הזמין; כשהתוכן ארוך יותר,
              ה-footer פשוט מופיע אחרי סוף התוכן (בזרימה רגילה, לעולם לא
              overlay/clip) - אותו מנגנון עובד גם בדסקטופ (עם overflow-y:
              auto על dash-main-content) וגם במובייל (עם גלילת-עמוד טבעית,
              כי כל השרשרת ההורה כבר flex-column עם minHeight:100vh
              מ-dash-app-shell). */}
          <footer className="no-print dash-footer" style={{ textAlign: 'center', padding: '6px 16px', marginTop: 'auto', borderTop: `1px solid ${NEON.border}`, color: NEON.textMuted, fontSize: '0.8rem' }}>
            {/* Task 30 (Owner addendum): compact desktop footer - only the height its two lines need (was 16px + 30px top padding) */}
            <div className="dash-footer-brand" style={{ marginBottom: '2px' }}>
              {isHebrew ? <>מערכת <BrandName /> - ניהול עסק והצעות מחיר</> : <><BrandName /> - Business & Quoting SaaS Platform</>}
            </div>
            {/* PRODUCT_TRUTH_CAPABILITY: accessibility_tools */}
            <button onClick={() => setShowAccessibility(true)} style={{ background: 'none', border: 'none', color: NEON.button, textDecoration: 'underline', cursor: 'pointer', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <AccessibilityIcon size={14} />
              {isHebrew ? 'הצהרת נגישות' : 'Accessibility Statement'}
            </button>
          </footer>
        </div>
      </div>
        {/* closes dash-shell-main (topbar + dash-main-content) */}
        </div>
        {/* closes dash-shell-body (dash-sidebar + dash-shell-main) */}
      </div>
      </div>
      {/* closes the new ~980px-total-width centering wrapper (Round 2) */}

      {/* V2 Visual Transformation Pass, Round 2 (Owner-flagged remaining gap
          - the mobile nav had been untouched by every prior V2 round -
          reconciled here: active-item treatment now uses the same light-
          purple-tint pill language as the desktop sidebar's active nav
          item, instead of a bare color change. Every onClick/handler/tab-
          key/label/icon is byte-identical to before - visual-only. */}
      {/* V2 Mobile Nav Polish (Owner real-device screenshots) + Authenticated
          App Consolidation task §8 further compaction: compact per-item
          labels (Business Settings -> Settings, mobile-only - the full
          t.settingsNav label is unchanged everywhere else, e.g. the
          sidebar), whiteSpace:'nowrap' on every label to stop awkward
          multi-line wrapping, env(safe-area-inset-bottom) added on top of
          the existing base (not replacing it) so the bar clears a real
          device's home-indicator/gesture-bar area. §8 further reduced the
          bar's own vertical footprint (container padding 6px->5px, button
          padding 5px/8px->4px/6px, icon 17->16px, icon-label gap 2px->1px)
          - a real, additive height reduction (~6px total), not a re-layout:
          the icon-above-label stack itself was deliberately kept (not
          switched to icon-beside-label) because six buttons across a ~360-
          390px viewport have far less horizontal than vertical room to
          spare, and a side-by-side layout risks wrapping the longer HE/EN
          labels ("הגדרות"/"Finances") - verified against the longest labels
          in both languages before choosing this direction, per the task's
          own "check long HE and EN labels" requirement. Every handler/tab-
          key/destination/label-text is unchanged - presentation only. */}
      {/* חוק ברזל (Authenticated UI Coherence task, Mobile Navigation
          Redesign): popover קומפקטי ל-"עוד" (Settings+Catalog) - נפתח מעל
          שורת-הניווט (position:'fixed', bottom מחושב מגובה השורה עצמה +
          safe-area), נסגר אוטומטית בבחירת יעד. role="menu"/aria-orientation
          על המיכל, role="menuitem" על כל כפתור - תבנית-נגישות סטנדרטית
          לתפריט קופץ, לא רק div+onClick סתמי. */}
      {showMobileMoreMenu && (
        <div
          role="menu"
          aria-label={isHebrew ? 'עוד' : 'More'}
          style={{ position: 'fixed', insetInlineStart: '10px', insetInlineEnd: '10px', bottom: 'calc(58px + env(safe-area-inset-bottom, 0px))', background: NEON.bgElevated, border: `1px solid ${NEON.border}`, borderRadius: RADIUS.lg, boxShadow: '0 -6px 20px -4px rgba(31,27,46,0.22)', padding: '8px', display: 'flex', flexDirection: 'column', gap: '4px', zIndex: 9998, maxHeight: '70vh', overflowY: 'auto' }}
        >
          {/* TEKANGO Admin V1 (Task 1, mobile nav parity): when in Admin
              mode, this same, already-proven "More" popover mechanism
              (compact, opens above the bottom nav, closes on selection)
              carries the Admin section list + "My Workspace" instead of the
              ordinary business overflow items - reusing one already-tested
              mobile nav primitive rather than introducing a second,
              parallel drawer implementation. Dark SHELL styling only
              applies while isAdminMode, so the ordinary business "More"
              menu (Settings/Catalog) is completely unchanged. */}
          {
          // PRODUCT_TRUTH_DECORATIVE: generic mobile 'More' popover button template rendered once per nav entry (settings/catalog); each real destination is independently marked at its own screen - resolved by Claude after an agent flag
          navCapabilities
            .filter((cap) => cap.mobileGroup === 'more' && cap.id !== 'admin_clients')
            .map(({ id, icon: TabIcon, label, mobileLabel }) => (
              <button
                key={id}
                role="menuitem"
                onClick={() => guardedNav(() => { setActiveTab(id); setIsCreatingQuote(false); setEditingQuoteId(null); setShowMobileMoreMenu(false); })}
                style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%', boxSizing: 'border-box', background: activeTab === id ? NEON.buttonTint : 'none', border: 'none', borderRadius: RADIUS.sm, padding: '10px 12px', color: activeTab === id ? NEON.button : NEON.textPrimary, cursor: 'pointer', fontSize: '0.85rem', fontWeight: '700', textAlign: isHebrew ? 'right' : 'left' }}
              >
                <TabIcon size={17} strokeWidth={2.2} />
                {mobileLabel || label}
              </button>
            ))}
          {/* PRODUCT_TRUTH_CAPABILITY: admin_console */}
          {canAdmin && ADMIN_NAV_GROUPS.flatMap((group) => group.items).filter(({ id }) => canOpenDestination(ADMIN_DESTINATIONS.find((d) => d.id === id), adminAccess)).map(({ id, icon: AdminIcon, label }) => (
            <button
              key={`admin-${id}`}
              role="menuitem"
              onClick={() => { inAppBack.startFresh(phoneHome()); navigateToAdminSection(id); setShowMobileMoreMenu(false); }}
              style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%', boxSizing: 'border-box', background: isAdminMode && hubOfSection(adminSectionShown) === id ? NEON.buttonTint : 'none', border: 'none', borderRadius: RADIUS.sm, padding: '10px 12px', color: isAdminMode && hubOfSection(adminSectionShown) === id ? NEON.button : NEON.textSecondary, fontWeight: '700', fontSize: '0.85rem', cursor: 'pointer' }}
            >
              <AdminIcon size={17} strokeWidth={2.2} />
              {isHebrew ? label.he : label.en}
            </button>
          ))}
          {/* Owner console 2026-11-04 (typed: "מאשר את תוכנית ההתקנה, כולל שינוי ב-L-11 ו-L-17"): a standing way to install after the tip
              is gone; hidden once the site runs from the home-screen icon. The items above and the sign-out below are unchanged. */}
          {canOfferInstall() && (
            // PRODUCT_TRUTH_DECORATIVE: opens Chrome's install window or the install explanation; changes no data
            <button
              role="menuitem"
              data-testid="mobile-more-install-app"
              onClick={() => { setShowMobileMoreMenu(false); runInstallApp(); }}
              style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%', boxSizing: 'border-box', background: 'none', border: 'none', borderRadius: RADIUS.sm, padding: '10px 12px', color: NEON.textPrimary, cursor: 'pointer', fontSize: '0.85rem', fontWeight: '700', textAlign: isHebrew ? 'right' : 'left' }}
            >
              <img src={INSTALL_APP_ICON} alt="" width={18} height={18} style={{ borderRadius: '5px', flexShrink: 0 }} />
              {isHebrew ? 'התקנת האפליקציה' : 'Install the app'}
            </button>
          )}
          {/* Task G (Owner-authorized, Mobile Sign Out): this menu had no
              account/session action at all before - Settings/Catalog above
              are byte-identical to before, untouched. Identity line reuses
              the exact same real field/derivation the desktop sidebar's own
              dash-sidebar-user block already uses (session.user.email,
              first-letter avatar) - no new/fabricated data. The Sign Out
              button below reuses the EXACT SAME mechanism the desktop
              sidebar's sign-out button already uses: setShowSignOutModal(
              true) opens the one real <SignOutModal/> already rendered once
              near dash-shell-outer, whose onConfirm calls the one real
              handleSignOut (supabase.auth.signOut()) - same confirmation
              UX, same session-clear (the existing SIGNED_OUT branch of
              onAuthStateChange further up this file), same post-logout
              destination as desktop. No second/parallel logout path was
              written. */}
          <div style={{ borderTop: `1px solid ${NEON.border}`, margin: '4px 2px' }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%', boxSizing: 'border-box', padding: '8px 12px' }}>
            <div style={{ width: '26px', height: '26px', borderRadius: '50%', background: NEON.violet, color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.72rem', fontWeight: '800', flexShrink: 0 }}>
              {(session.user.email || '?').trim().charAt(0).toUpperCase()}
            </div>
            <div
              style={{ flex: '1 1 auto', minWidth: 0, fontSize: '0.76rem', fontWeight: '700', color: NEON.textSecondary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: isHebrew ? 'right' : 'left' }}
              title={session.user.email}
            >
              {session.user.email}
            </div>
          </div>
          {/* PRODUCT_TRUTH_DECORATIVE: mobile 'More' popover Sign Out entry; opens the same SignOutModal as the desktop sign-out button */}
          <button
            role="menuitem"
            className="dash-mobile-signout-btn"
            onClick={() => { setShowMobileMoreMenu(false); setShowSignOutModal(true); }}
            aria-label={isHebrew ? 'התנתקות' : 'Sign out'}
            style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%', boxSizing: 'border-box', minHeight: '44px', background: 'rgba(220,38,38,0.06)', border: '1px solid rgba(220,38,38,0.25)', borderRadius: RADIUS.sm, padding: '10px 12px', color: NEON.red, cursor: 'pointer', fontSize: '0.85rem', fontWeight: '700', textAlign: isHebrew ? 'right' : 'left' }}
          >
            <LogOut size={17} strokeWidth={2.2} />
            {isHebrew ? 'התנתקות' : 'Sign out'}
          </button>
        </div>
      )}
      {/* Task 21: the bottom-row "New" sheet - the SAME three choices (newQuoteChoices) and handlers as the desktop NewQuoteMenu, in the
          same compact popover style as "More" (fixed above the bottom row, closes on selection / outside tap / Escape). */}
      {showMobileNewQuoteMenu && (
        <div
          role="menu"
          className="no-print dash-mobile-newquote-menu"
          aria-label={isHebrew ? 'סוג הצעת מחיר חדשה' : 'New quote type'}
          onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); setShowMobileNewQuoteMenu(false); } }}
          style={{ position: 'fixed', insetInlineStart: '10px', insetInlineEnd: '10px', bottom: 'calc(58px + env(safe-area-inset-bottom, 0px))', background: NEON.bgElevated, border: `1px solid ${NEON.border}`, borderRadius: RADIUS.lg, boxShadow: '0 -6px 20px -4px rgba(31,27,46,0.22)', padding: '8px', display: 'flex', flexDirection: 'column', gap: '4px', zIndex: 9998, maxHeight: '70vh', overflowY: 'auto', boxSizing: 'border-box' }}
        >
          {/* Owner console 2026-11-11 (unified quote, item 11): the same start window words as the desktop - title + sentence */}
          <strong style={{ padding: '6px 12px 0', fontSize: '1rem', fontWeight: 800, color: NEON.textPrimary }}>{isHebrew ? 'איך תרצו להתחיל?' : 'How would you like to start?'}</strong>
          <span style={{ padding: '0 12px 6px', fontSize: '0.78rem', color: NEON.textSecondary, lineHeight: 1.45 }}>{isHebrew ? START_SENTENCE.he : START_SENTENCE.en}</span>
          {/* PRODUCT_TRUTH_CAPABILITY: quote_create */}
          {menuChoices(isHebrew, { file: true, template: true }).map(({ id, Icon, label, hint }) => (
            <button
              key={id}
              type="button"
              role="menuitem"
              data-choice={id}
              onClick={() => { setShowMobileNewQuoteMenu(false); ({ standard: handleCreateNewQuoteClick, ai: handleCreateAiQuoteClick, file: handleCreateFileQuoteClick, structured: handleCreateStructuredQuoteClick, template: handleCreateTemplateQuoteClick })[id](); }}
              style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', width: '100%', boxSizing: 'border-box', minHeight: '48px', background: 'none', border: 'none', borderRadius: RADIUS.sm, padding: '10px 12px', color: NEON.textPrimary, cursor: 'pointer', textAlign: isHebrew ? 'right' : 'left' }}
            >
              <Icon size={19} strokeWidth={2} aria-hidden="true" style={{ flexShrink: 0, marginTop: '1px', color: NEON.button }} />
              <span style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
                <strong style={{ fontSize: '0.86rem', fontWeight: '700' }}>{label}</strong>
                <small style={{ fontSize: '0.74rem', color: NEON.textSecondary, lineHeight: 1.35 }}>{hint}</small>
              </span>
            </button>
          ))}
        </div>
      )}
      {/* PRODUCT_TRUTH_DECORATIVE: invisible backdrop closing the mobile 'New' choices sheet on outside tap */}
      {showMobileNewQuoteMenu && (
        <div
          className="no-print dash-mobile-newquote-backdrop"
          onClick={() => setShowMobileNewQuoteMenu(false)}
          style={{ position: 'fixed', inset: 0, zIndex: 9997, background: 'rgba(15, 23, 42, 0.45)' }}
          aria-hidden="true"
        />
      )}
      {/* PRODUCT_TRUTH_DECORATIVE: invisible backdrop closing the mobile 'More' popover on outside click */}
      {showMobileMoreMenu && (
        <div
          className="no-print"
          onClick={() => setShowMobileMoreMenu(false)}
          style={{ position: 'fixed', inset: 0, zIndex: 9997, background: 'transparent' }}
          aria-hidden="true"
        />
      )}

      {/* חוק ברזל (Authenticated UI Coherence task, Mobile Navigation
          Redesign): 6 יעדים -> 5 (Owner-required max), per Owner's own
          explicit suggestion - Settings+Catalog (התדירות-הנמוכה יותר בין
          ששת היעדים המקוריים) אוחדו ל-"עוד" יחיד (popover למעלה). New
          Quote נשאר בדיוק כפי שהיה - הכפתור הבולט, לא הוזז. Quotes/Clients/
          Finances נשארו יעדים ישירים ללא שינוי - שום התנהגות/handler/
          activeTab-target לא השתנו, רק ה-IA (מבנה-הניווט) עצמו. */}
      {/* Owner console 2026-11-20/21 (the simple-quotes sketch): no bottom bar while the quote editor is open - its own bar is at the bottom */}
      {!showQuoteForm && (
      <div className="no-print mobile-bottom-nav" style={{ display: 'flex', position: 'fixed', bottom: 0, left: 0, width: '100%', background: NEON.bgElevated, color: NEON.textPrimary, justifyContent: 'space-around', padding: '5px 4px calc(5px + env(safe-area-inset-bottom, 0px))', zIndex: 9998, boxShadow: '0 -4px 16px -6px rgba(31,27,46,0.12)', borderTop: `1px solid ${NEON.border}`, boxSizing: 'border-box' }}>
        {navCapabilities
            .filter((cap) => cap.mobileGroup === 'bottom')
            .map(({ id, icon: TabIcon, label }) => {
              const isActive = id === 'main' ? (activeTab === 'main' && !showQuoteForm && !savedScreen) : activeTab === id; // the sketch: the saved screen marks no tab
              {/* PRODUCT_TRUTH_DECORATIVE: generic mobile bottom-nav button template rendered once per nav entry (main/clients/finances); each real destination is independently marked at its own screen - resolved by Claude after an agent flag */}
              return (
                <button key={id} data-active={isActive ? 'true' : undefined} onClick={() => guardedNav(() => { setActiveTab(id); setIsCreatingQuote(false); setEditingQuoteId(null); setShowMobileMoreMenu(false); })} style={{ background: isActive ? NEON.buttonTint : 'none', border: 'none', borderRadius: RADIUS.sm, padding: '4px 6px', color: isActive ? NEON.button : NEON.textMuted, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', fontWeight: '700', whiteSpace: 'nowrap' }}>
                  <TabIcon size={16} style={{ marginBottom: '1px' }} />
                  {label}
                </button>
              );
            })}
        {/* "עוד"/"More" מדגיש את עצמו גם כש-activeTab הוא כל יעד מתוך קבוצת
            ה-more (Settings/Catalog/Admin) - נגזר מאותה רשימה, לא רשימת-
            מחרוזות שנייה ונפרדת שהייתה עלולה לצאת מסונכרנת שוב. */}
        {/* PRODUCT_TRUTH_DECORATIVE: toggles the mobile 'More' popover open/closed; the destinations inside are handled separately */}
        <button
          onClick={() => { setShowMobileNewQuoteMenu(false); setShowMobileMoreMenu(prev => !prev); }}
          aria-haspopup="true"
          aria-expanded={showMobileMoreMenu}
          style={{ background: (showMobileMoreMenu || (isAdminMode || navCapabilities.some((cap) => cap.mobileGroup === 'more' && cap.id === activeTab))) ? NEON.buttonTint : 'none', border: 'none', borderRadius: RADIUS.sm, padding: '4px 6px', color: (showMobileMoreMenu || (isAdminMode || navCapabilities.some((cap) => cap.mobileGroup === 'more' && cap.id === activeTab))) ? NEON.button : NEON.textMuted, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', fontWeight: '700', whiteSpace: 'nowrap' }}
        >
          <SketchIcon name="dots" size={19} style={{ marginBottom: '1px' }} />
          {isHebrew ? 'עוד' : 'More'}
        </button>
        {/* חוק ברזל (Functional Parity Across Viewports task, 2026-09-08,
            תיקון פער-פריטי §211): Desktop כבר הסתיר את כפתור "הצעת מחיר
            חדשה" מ-Super Admin ({'{'}!isSuperAdmin &&{'}'} סביב dash-sidebar-cta
            למעלה) - כפתור "חדש" כאן לא נשא תנאי מקביל בכלל, כך שחשבון Super
            Admin ראה יכולת-יצירת-הצעה ב-Mobile שה-Desktop שלו עצמו במפורש
            שולל. אותו isSuperAdmin המשותף בדיוק - לא תנאי-role שני/עצמאי. */}
        {/* PRODUCT_TRUTH_CAPABILITY: quote_create */}
        {(
          <button onClick={() => { setShowMobileMoreMenu(false); setShowMobileNewQuoteMenu((prev) => !prev); }} aria-haspopup="menu" aria-expanded={showMobileNewQuoteMenu} style={{ background: NEON.gradient, border: 'none', borderRadius: RADIUS.sm, padding: '4px 6px', color: '#ffffff', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', fontWeight: '700', boxShadow: NEON.glowSoft, whiteSpace: 'nowrap' }}>
            <PlusCircle size={16} strokeWidth={2.5} style={{ marginBottom: '1px' }} />
            {isHebrew ? 'חדש' : 'New'}
          </button>
        )}
      </div>
      )}
      {/* the one calculator (opened from the header icon) - for calculation only */}
      <DraggableCalculator isOpen={isCalcOpen} onClose={() => setIsCalcOpen(false)} isHebrew={isHebrew} currency={currency} />
    </div>
    </AccountSummaryContext.Provider>
  );
}

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught an error", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '30px', textAlign: 'center', background: 'rgba(239, 68, 68, 0.1)', borderRadius: '12px', border: '1px solid rgba(248, 113, 113, 0.35)', color: NEON.red, margin: '20px 0' }}>
          <h3>{this.props.isHebrew ? 'שגיאה בטעינת הרכיב' : 'Component Loading Error'}</h3>
          <p style={{ fontSize: '0.85rem' }}>{this.props.isHebrew ? 'אירעה שגיאה זמנית בהצגת הנתונים. רעננו את העמוד.' : 'An error occurred while loading. Please refresh the page.'}</p>
        </div>
      );
    }
    return this.props.children;
  }
}
