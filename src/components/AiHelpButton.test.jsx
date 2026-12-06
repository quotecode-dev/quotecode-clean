// §51.15 "AI HELP ENTRY MUST BE SELF-EXPLANATORY": every in-workflow AI entry = the canonical AI Chat icon + a visible label.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import AiHelpButton from './AiHelpButton';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

describe('AiHelpButton', () => {
  it.each([
    [true, false, 'שאלו את ה-AI'], [true, true, 'צריכים עזרה? שאלו את העוזר החכם'], [false, false, 'Ask AI'], [false, true, 'Need help? Ask the smart assistant'],
  ])('isHebrew=%s long=%s shows the visible label "%s" next to the canonical AI Chat icon', (isHebrew, long, label) => {
    render(<AiHelpButton isHebrew={isHebrew} long={long} testId="x" />);
    const btn = screen.getByTestId('x');
    expect(btn.tagName).toBe('BUTTON');
    expect(btn).toHaveTextContent(label);
    expect(btn.querySelector('[data-ai-chat-icon="canonical"]')).not.toBeNull();
    expect(btn.getAttribute('aria-label')).toMatch(isHebrew ? /פתיחת הצ׳אט עם העוזר החכם/ : /Ask AI.*AI Chat/);
    expect(btn.getAttribute('dir')).toBe(isHebrew ? 'rtl' : 'ltr');
  });
  // Owner console 2026-12-06 (findings 1-2 plan + "א"): the long variant carries both labels; the CSS shows the short one at 400px or less
  // (the long label was cut by an ellipsis at 320 HE / 320-390 EN); a press still opens the chat at once
  it.each([[true, 'צריכים עזרה? שאלו את העוזר החכם', 'שאלו את ה-AI'], [false, 'Need help? Ask the smart assistant', 'Ask AI']])('long variant (isHebrew=%s): the long and the short label, the CSS picks by width', (isHebrew, longText, shortText) => {
    const spy = vi.fn(); window.addEventListener('open-proflow-ai-chat', spy);
    render(<AiHelpButton isHebrew={isHebrew} long testId={`l-${isHebrew}`} />);
    const btn = screen.getByTestId(`l-${isHebrew}`);
    expect(btn.className).toContain('pf-ai-help-btn--long');
    expect(btn.querySelector('.pf-ai-label-long').textContent).toBe(longText);
    expect(btn.querySelector('.pf-ai-label-short').textContent).toBe(shortText);
    fireEvent.click(btn);
    window.removeEventListener('open-proflow-ai-chat', spy);
    expect(spy).toHaveBeenCalledTimes(1);
    const css = read('src/index.css');
    expect(css).toMatch(/\.pf-ai-help-btn--long \.pf-ai-label-short \{ display: none; \}/);
    expect(css).toMatch(/@media \(max-width: 400px\) \{\s*\.pf-ai-help-btn--long \.pf-ai-label-long \{ display: none; \}\s*\.pf-ai-help-btn--long \.pf-ai-label-short \{ display: inline; \}\s*\}/);
  });
  it('opens the ONE assistant through the shared event (no second chat instance)', () => {
    const spy = vi.fn(); window.addEventListener('open-proflow-ai-chat', spy);
    render(<AiHelpButton testId="y" />); fireEvent.click(screen.getByTestId('y'));
    window.removeEventListener('open-proflow-ai-chat', spy);
    expect(spy).toHaveBeenCalledTimes(1);
  });
});

describe('one canonical AI Chat entry visual', () => {
  const SITES = ['src/pages/Dashboard.jsx', 'src/components/AddItemWizard.jsx', 'src/components/QuoteDraftNotices.jsx', 'src/components/EditClientModal.jsx', 'src/components/PricingModal.jsx', 'src/components/QuoteForm.jsx'];
  it('the in-workflow entry renders AiChatIcon (one source); the header launcher uses the TEKANGO chat robot (Owner 2026-11-20/21, L-02, law 45)', () => {
    expect(read('src/pages/Dashboard.jsx')).toMatch(/className="dash-header-ai-btn"[\s\S]{0,500}<TekangoBotIcon /);
    expect(read('src/components/AiHelpButton.jsx')).toMatch(/<AiChatIcon /);
    expect(read('src/components/AiHelpButton.jsx')).not.toMatch(/from 'lucide-react'/); // no private icon
  });
  it.each(SITES)('%s: every workflow entry is the labelled AiHelpButton or the shared AiModalHeader (never icon-only / compact)', (p) => {
    const src = read(p);
    const uses = src.match(/<AiHelpButton [^>]*\/>/g) || [];
    const headers = src.match(/<AiModalHeader[\s\S]*?\/>/g) || [];
    expect(uses.length + headers.length).toBeGreaterThan(0);
    for (const u of uses) expect(u).not.toMatch(/\bcompact\b/);
  });
  it('modal/wizard headers use the ONE header primitive (wizard, client editor, plans)', () => {
    for (const p of ['src/components/AddItemWizard.jsx', 'src/components/EditClientModal.jsx', 'src/components/PricingModal.jsx']) expect(read(p)).toMatch(/<AiModalHeader/);
    expect(read('src/components/AiModalHeader.jsx')).toMatch(/<AiHelpButton isHebrew=\{isHebrew\} header /);
  });
  it('the authenticated floating trigger uses the canonical icon too', () => {
    expect(read('src/AIChatWidget.jsx')).toMatch(/isDashboard \? <AiChatIcon /);
  });
});
