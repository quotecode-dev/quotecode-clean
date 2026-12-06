// AI HELP V4 §8 + §51.15 (AI-HELP-AVAILABILITY-001, "AI HELP ENTRY MUST BE SELF-EXPLANATORY"): the in-workflow entry to the ONE AI Chat.
// It always shows the canonical AI Chat icon (AiChatIcon - the same one as the header "AI Chat" button) PLUS a visible text label
// ("שאל את AI" / "Ask AI", or "צריך עזרה? שאל את AI" / "Need help? Ask AI" where space allows) - never an icon-only or generic
// sparkle/magic affordance. It never creates a second assistant: it fires the same open-proflow-ai-chat event the header uses, so the
// canonical AIChatWidget opens above the current modal/wizard with the blocker/context the owners already published; the modal/wizard
// underneath is left exactly as it was. Native <button>: keyboard focusable, 44px touch target, visible hover/focus (.pf-ai-help-btn).
import AiChatIcon from './AiChatIcon';

const OPEN_AI_CHAT_EVENT = 'open-proflow-ai-chat';

function openAiHelp(context = null) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(OPEN_AI_CHAT_EVENT, { detail: context ? { source: 'in_context_help', context } : { source: 'in_context_help' } }));
}

// PRODUCT_TRUTH_CAPABILITY: ai_chat
export default function AiHelpButton({ isHebrew = false, long = false, header = false, link = false, style = null, testId = 'ai-help-in-context', context = null }) {
  const longLabel = isHebrew ? 'צריכים עזרה? שאלו את העוזר החכם' : 'Need help? Ask the smart assistant';
  const shortLabel = isHebrew ? 'שאלו את ה-AI' : 'Ask AI'; // 2026-11-14 (Owner "א"): as short as the English - the window title stays on one line
  const accessible = isHebrew ? 'פתיחת הצ׳אט עם העוזר החכם לעזרה במסך הזה' : 'Ask AI - open the AI Chat about this screen';
  // link variant (Owner 2026-11-22, the simplify sketch item 10 - AiModalHeader aiHelp="link", the AI smart quote and quote-from-file windows
  // only): the same ONE assistant as a plain text link with the long label - no pill, no icon; the accessible name is the visible text
  if (link) {
    return (
      // PRODUCT_TRUTH_CAPABILITY: ai_chat
      <button type="button" className="pf-ai-help-link" data-testid={testId} aria-label={longLabel} title={accessible} dir={isHebrew ? 'rtl' : 'ltr'}
        onClick={(e) => { e.stopPropagation(); openAiHelp(context); }} style={style || undefined}>
        {longLabel}
      </button>
    );
  }
  // header variant (AiModalHeader): the long label on desktop, the short one on mobile - chosen by CSS (.pf-ai-help-btn--header), so the
  // visible text always matches the space and is never dropped to icon-only
  if (header) {
    return (
      <button type="button" className="pf-ai-help-btn pf-ai-help-btn--header" data-testid={testId} aria-label={accessible} title={accessible} dir={isHebrew ? 'rtl' : 'ltr'}
        onClick={(e) => { e.stopPropagation(); openAiHelp(context); }} style={style || undefined}>
        <AiChatIcon size={16} rtl={isHebrew} />
        <span className="pf-ai-help-btn-label pf-ai-label-long">{longLabel}</span>
        <span className="pf-ai-help-btn-label pf-ai-label-short">{shortLabel}</span>
      </button>
    );
  }
  // long variant (the alert, file-error, upgrade and draft-conflict windows) - Owner console 2026-12-06, typed: "מאשר תוכנית תיקון ממצאים 1-2
  // (התווית "שאלו את ה-AI" בארבעת החלונות - אפשרות __ ללחיצה, ותשובת הייצוא בדף הבית), כולל הפעלת דוקר וסגירתו, ושחרור עד הלייב ומראה בטסט"
  // + "א" (a press opens the chat at once, as before): the long label where it fits, the short one at 400px or less (CSS .pf-ai-help-btn--long),
  // Hebrew and English alike - the long label was cut by an ellipsis at 320 (HE) and 320-390 (EN)
  if (long) {
    return (
      // PRODUCT_TRUTH_CAPABILITY: ai_chat
      <button type="button" className="pf-ai-help-btn pf-ai-help-btn--long" data-testid={testId} aria-label={accessible} title={accessible} dir={isHebrew ? 'rtl' : 'ltr'}
        onClick={(e) => { e.stopPropagation(); openAiHelp(); }} style={style || undefined}>
        <AiChatIcon size={16} rtl={isHebrew} />
        <span className="pf-ai-help-btn-label pf-ai-label-long">{longLabel}</span>
        <span className="pf-ai-help-btn-label pf-ai-label-short">{shortLabel}</span>
      </button>
    );
  }
  return (
    <button
      type="button"
      className="pf-ai-help-btn"
      data-testid={testId}
      aria-label={accessible}
      title={accessible}
      dir={isHebrew ? 'rtl' : 'ltr'}
      onClick={(e) => { e.stopPropagation(); openAiHelp(); }}
      style={style || undefined}
    >
      <AiChatIcon size={16} rtl={isHebrew} />
      <span className="pf-ai-help-btn-label">{shortLabel}</span>
    </button>
  );
}
