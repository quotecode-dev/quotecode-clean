// IRON-ICON-001 (law 45; Owner choices 2026-10-23): the AI chat icon (a glowing head with "AI" in a tile) and the Customer Twin mark
// (two heads and a lens, flat two-tone; white on a blue button).
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import TekangoAiIcon from './TekangoAiIcon';
import CustomerTwinIcon from './CustomerTwinIcon';
import TekangoBotIcon from './TekangoBotIcon';

describe('TEKANGO AI icons', () => {
  it('the AI chat icon: a tile and a head with drawn "AI" letters (no font, no question mark); inline SVG, decorative', () => {
    const { container } = render(<TekangoAiIcon size={22} />);
    const svg = container.querySelector('svg[data-tekango-ai-icon="ai"]');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('width')).toBe('22');
    expect(svg.querySelectorAll('[data-mark="ai"] path')).toHaveLength(3);
    expect(container.querySelector('text, img, image')).toBeNull();
  });
  it('Owner 2026-11-20/21 (L-02 / L-11): the chat icon is the robot with the headset on the blue-teal tile; inline SVG, decorative', () => {
    const { container } = render(<TekangoBotIcon size={22} />);
    const svg = container.querySelector('svg[data-tekango-ai-icon="bot"]');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('width')).toBe('22');
    expect(svg.querySelector('rect[rx="7"]').getAttribute('fill')).toMatch(/^url\(#tkbot-tile-/);
    expect([...svg.querySelectorAll('stop')].map((s) => s.getAttribute('stop-color'))).toEqual(['#1e3a8a', '#0e7490']);
    expect(svg.querySelectorAll('[data-mark="bot"] rect')).toHaveLength(3); // the head and the two ear cups
    expect(container.querySelector('text, img, image')).toBeNull();
  });
  it('the Customer Twin mark: two heads and a lens, two tones; light for a blue button', () => {
    const { container } = render(<><CustomerTwinIcon size={64} /><CustomerTwinIcon size={22} tone="light" /></>);
    const [color, light] = container.querySelectorAll('svg');
    expect(color.dataset.customerTwinIcon).toBe('color');
    expect(light.dataset.customerTwinIcon).toBe('light');
    expect([...color.querySelectorAll('g path')].map((p) => p.getAttribute('fill'))).toEqual(['#2563EB', '#4338CA']);
    expect([...light.querySelectorAll('g path')].map((p) => p.getAttribute('fill'))).toEqual(['#DBE7FF', '#FFFFFF']);
    expect(color.querySelector('circle[r="5.9"]')).toBeTruthy(); // the lens
  });
  it('several icons never share gradient / mask ids', () => {
    const { container } = render(<><TekangoAiIcon /><TekangoAiIcon /><TekangoBotIcon /><TekangoBotIcon /><CustomerTwinIcon /><CustomerTwinIcon /></>);
    const ids = [...container.querySelectorAll('[id]')].map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('Owner 2026-11-20/21 (L-02 / L-11, landing): the robot is the chat icon everywhere - header, notifications, every "Ask AI", the chat window, the landing', () => {
    // Owner console 2026-11-24 (L-02 / L-11, typed): the robot without the blue tile in the chat window header (larger) and on the chat
    // buttons - navy on the white app header button, white on the navy launcher and header; every other use keeps the tile
    // Owner console 2026-11-29 (L-02 / L-11, typed): "להגדיל רק את אייקון הצ׳אט ב-50% בכפתור הצ׳אט בכותרת המערכת ובכפתור הצ׳אט בדפי הנחיתה ... בלי שינוי
    // בגודל הכפתור" - the same icon at the same layout size, drawn 1.5x by a transform on both chat buttons
    expect(readFileSync('src/pages/Dashboard.jsx', 'utf8')).toMatch(/className="dash-header-ai-btn"[\s\S]{0,700}<TekangoBotIcon size=\{22\} plain ink="#102444" face="#FFFFFF" style=\{\{ transform: 'scale\(1\.5\)' \}\} \/>/);
    expect(readFileSync('src/components/NotificationCenter.jsx', 'utf8')).toMatch(/data-testid="notification-welcome-ai"[\s\S]{0,600}<TekangoBotIcon size=\{16\} \/>/);
    expect(readFileSync('src/components/AiChatIcon.jsx', 'utf8')).toMatch(/<TekangoBotIcon size=\{size \+ 2\} \/>/);
    const widget = readFileSync('src/AIChatWidget.jsx', 'utf8');
    expect(widget).toContain('<TekangoBotIcon size={40} plain ink="#FFFFFF" face="#102444" style={{ margin: \'-5px -3px\' }} />');
    expect(widget).toContain(': <TekangoBotIcon size={24} plain ink="#FFFFFF" face="#102444" style={{ transform: \'scale(1.5)\' }} />');
    const showcase = readFileSync('src/components/landing/SmartPackShowcase.jsx', 'utf8');
    expect(showcase).toMatch(/<TekangoBotIcon size=\{48\} \/>/);
    expect(showcase).toMatch(/<TekangoBotIcon size=\{20\} \/>/);
    for (const f of ['src/pages/Dashboard.jsx', 'src/components/NotificationCenter.jsx', 'src/AIChatWidget.jsx', 'src/components/AiChatIcon.jsx', 'src/components/landing/SmartPackShowcase.jsx']) {
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/<TekangoAiIcon/);
    }
    expect(showcase).toMatch(/<CustomerTwinIcon size=\{32\} tone="light" \/>/);
    for (const f of ['src/pages/Dashboard.jsx', 'src/components/NotificationCenter.jsx', 'src/AIChatWidget.jsx', 'src/components/AiChatIcon.jsx', 'src/components/landing/SmartPackShowcase.jsx']) {
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/AiRobotIcon|BrainCircuit|ScanFace|MessageCircleMore|\bBot\b/);
    }
  });
  it('the Customer check entries and panel use the Customer Twin mark (no generic sparkle, not the old robot)', () => {
    for (const f of ['src/components/CustomerTwinPanel.jsx', 'src/components/QuoteForm.jsx', 'src/components/QuotesTab.jsx']) {
      const s = readFileSync(f, 'utf8');
      // explicit size: a number, or the shared chipIcon constant the quote-row chips use (Owner console 2026-11-06, unified chip size)
      expect(s, f).toMatch(/<CustomerTwinIcon size=\{(?:\d+|chipIcon)\}/);
      expect(s, f).not.toMatch(/Sparkles|<AiRobotIcon/);
    }
    // The dedicated customer-check surfaces carry no AI mark at all. QuotesTab is the one exception: Owner console 2026-11-05 moved the
    // smart-edit (AI) action into the quote row, and it uses the one unified TEKANGO AI mark (law 45) - the same mark as the smart-quote
    // entry - never a generic sparkle or robot. The customer-check ("שיפור ההצעה") button in the row still uses the Twin mark (asserted above).
    for (const f of ['src/components/CustomerTwinPanel.jsx', 'src/components/QuoteForm.jsx']) {
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/<TekangoAiIcon/);
    }
  });
});
