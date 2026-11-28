// Owner console 2026-11-27, typed: "מאשר לשחרר עד הלייב את סרטוני העזר בתוך המערכת לפי הסקיצה והדמו שאישרתי: ארבעת הסרטונים בעברית ובאנגלית כמו
// בדמו בלי נתוני בדיקה, הקישור צפו בהדגמה בשורת הכותרת של חלון ההצעה החכמה ושל חלון הקובץ, שורה אחרונה בתפריט השליחה, ובעורך ההצעה ליד הכפתור
// חלק קומה דירה חדר; הנגן הצף לפי הסקיצה; כולל הבדל מאושר מסקיצת הפישוט ושינוי ב-L-13". Guards of the help videos, the link and the player.
import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HELP_VIDEOS, HELP_VIDEO_IDS, helpVideo } from './data/helpVideos';
import HelpVideoHost, { HelpVideoLink } from './components/HelpVideoPlayer';
import { HELP_VIDEO_EVENT, openHelpVideo } from './utils/helpVideoEvents';
import AiModalHeader from './components/AiModalHeader';
import QuotesTab from './components/QuotesTab';
import { formatMoneyForCurrency } from './utils/money';

const here = path.dirname(fileURLToPath(import.meta.url));
beforeAll(() => {
  window.HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
  window.HTMLMediaElement.prototype.pause = vi.fn();
});
afterEach(() => { cleanup(); delete window.matchMedia; });

describe('the four help videos (the approved demo, both languages)', () => {
  it('ai, file, send and build exist in Hebrew and English, with their file, steps and captions', () => {
    expect(HELP_VIDEO_IDS).toEqual(['ai', 'file', 'send', 'build']);
    for (const id of HELP_VIDEO_IDS) for (const lang of ['he', 'en']) {
      const v = HELP_VIDEOS[id][lang];
      expect(v.src).toBe(`/assets/help/${id}-${lang}.mp4`);
      const file = path.join(here, '..', 'public', v.src);
      expect(fs.existsSync(file)).toBe(true);
      expect(fs.statSync(file).size).toBeLessThan(3 * 1024 * 1024);
      expect(v.chapters.length).toBeGreaterThanOrEqual(3);
      expect(v.chapters[0].start).toBe(0);
      v.cues.forEach((c, i) => { expect(c.end).toBeGreaterThan(c.start); expect(c.end).toBeLessThanOrEqual(v.duration); if (i) expect(c.start).toBeGreaterThanOrEqual(v.cues[i - 1].end); });
      const text = v.cues.map((c) => c.text).join(' ');
      if (lang === 'en') expect(text).not.toMatch(/[֐-׿]/); else expect(text).toMatch(/[֐-׿]/);
      expect(text).not.toMatch(/TEKANGO\. (מההצעה|From quote)/); // the Owner: no advert ending
    }
    expect(helpVideo('build', true).cues.map((c) => c.text)).toContain('כותבים את שם הלקוח, בוחרים פרטי או עסקי, ולוחצים: שמירת הלקוח והמשך.');
    expect(helpVideo('send', false).cues.map((c) => c.text)).toContain('Types a name and signs the quote...');
  });
});

describe('the "watch a demo" link', () => {
  it('Hebrew and English words; a click opens the player (one event, nothing else)', () => {
    const seen = []; const on = (e) => seen.push(e.detail.id); window.addEventListener(HELP_VIDEO_EVENT, on);
    render(<><HelpVideoLink id="ai" isHebrew /><HelpVideoLink id="file" isHebrew={false} /></>);
    expect(screen.getByTestId('help-video-link-ai').textContent).toBe('צפו בהדגמה');
    expect(screen.getByTestId('help-video-link-file').textContent).toBe('Watch a demo');
    fireEvent.click(screen.getByTestId('help-video-link-file'));
    expect(seen).toEqual(['file']);
    window.removeEventListener(HELP_VIDEO_EVENT, on);
  });
  it('the smart-quote / file window header: the link sits next to Close, only when the window asks for it', () => {
    render(<AiModalHeader title="הצעת מחיר חכמה עם AI" onClose={() => {}} closeLabel="x" closeContent="X" isHebrew testId="ai-quote-draft" aiHelp="link" demo="ai" />);
    const close = document.querySelector('.pf-modal-head-close');
    expect(close.querySelector('[data-testid="ai-quote-draft-demo"]').textContent).toBe('צפו בהדגמה');
    expect(close.lastElementChild.className).toContain('pf-modal-head-close-btn'); // the link first, Close at the edge
    cleanup();
    render(<AiModalHeader title="t" onClose={() => {}} closeLabel="x" closeContent="X" isHebrew={false} testId="other" />);
    expect(document.querySelector('.hv-link')).toBeNull();
  });
  it('both windows and the editor pass it; the send menu ends with it after a line', () => {
    const read = (f) => fs.readFileSync(path.join(here, f), 'utf8');
    expect(read('components/AiQuoteDraftDialog.jsx')).toMatch(/aiHelp="link" demo="ai" \/>/);
    expect(read('components/QuoteFromFileDialog.jsx')).toMatch(/aiHelp="link" demo="file" \/>/);
    expect(read('components/quoteTree/QuoteTreeEditor.jsx')).toMatch(/<HelpVideoLink id="build" isHebrew=\{isHebrew\} testId="qt-demo" \/>/);
    expect(read('pages/Dashboard.jsx')).toMatch(/<HelpVideoHost isHebrew=\{isHebrew\} \/>/);
  });
  it('the send menu: WhatsApp, Email, Copy, a line, then "watch a demo" (Hebrew and English); it opens the send video', () => {
    for (const isHebrew of [true, false]) {
      const seen = []; const on = (e) => seen.push(e.detail.id); window.addEventListener(HELP_VIDEO_EVENT, on);
      const quote = { id: 'q-1', status: 'draft', signature: null, clients: { company_name: 'C', client_type: 'business' }, subtotal: 100, discount: 0, total: 118, currency: isHebrew ? 'ILS' : 'USD', tax_rate: isHebrew ? 18 : 0, view_count: 0, created_at: '2026-11-01T00:00:00.000Z', quote_items: [{ description: 'Item' }], client_type: 'business', email_bounced: false };
      render(<QuotesTab quotes={[quote]} searchTerm="" setSearchTerm={vi.fn()} statusFilter="All" setStatusFilter={vi.fn()} quoteSortField="date" quoteSortDirection="desc" handleQuoteSort={vi.fn()}
        handleCreateNewQuoteClick={vi.fn()} handleExportQuotes={vi.fn()} handleEditClick={vi.fn()} handleDuplicateQuote={vi.fn()} sendWhatsApp={vi.fn()} handleDeleteQuote={vi.fn()}
        handleProtectedAction={(id, a, fn) => fn()} activeTooltip={{ quoteId: null, action: null }} openDropdownId={null} isHebrew={isHebrew} isLocalIsraeliBusiness={isHebrew}
        formatNum={String} formatMoneyDisplay={(v, c) => formatMoneyForCurrency(v, c || (isHebrew ? 'ILS' : 'USD'))} t={{ recentHistory: 'H', quotesNav: 'Q', searchQuote: 'S', filterStatus: 'F' }}
        setPendingEmailQuote={vi.fn()} emailStatuses={{}} currency={isHebrew ? 'ILS' : 'USD'} copyQuoteMessage={vi.fn()} />);
      fireEvent.click(screen.getByLabelText(/הצגת פרטים נוספים|Show more details/));
      fireEvent.click(screen.getByTestId('quote-send-open'));
      const menu = document.querySelector('[data-row-menu]');
      const kids = [...menu.children].map((el) => (el.tagName === 'HR' ? '—' : el.textContent));
      expect(kids).toEqual(isHebrew ? ['וואטסאפ', 'שליחה במייל', 'העתקה', '—', 'צפו בהדגמה'] : ['WhatsApp', 'Email', 'Copy', '—', 'Watch a demo']);
      fireEvent.click(screen.getByTestId('quote-send-demo'));
      expect(seen).toEqual(['send']);
      expect(document.querySelector('[data-row-menu]')).toBeNull(); // the menu closes
      window.removeEventListener(HELP_VIDEO_EVENT, on); cleanup();
    }
  });
});

describe('the floating player (the approved sketch + the Owner: stop any time, back / forward, minimise and open again, close with X)', () => {
  const phone = (on, tablet = false) => { window.matchMedia = vi.fn().mockImplementation((q) => ({ matches: on || (tablet && q.includes('1399')), media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() })); };
  it.each([[true, 'הדגמה: הצעה חכמה עם AI', 'שלב 1 מתוך 4'], [false, 'Demo: Smart quote with AI', 'Step 1 of 4']])('opens on the link, plays, minimises, opens again and closes (Hebrew %s)', (isHebrew, title, step) => {
    phone(false);
    render(<HelpVideoHost isHebrew={isHebrew} />);
    expect(screen.queryByTestId('help-video-player')).toBeNull();
    act(() => openHelpVideo('ai'));
    const p = screen.getByTestId('help-video-player');
    expect(p.getAttribute('dir')).toBe(isHebrew ? 'rtl' : 'ltr');
    expect(p.className).toContain('hv-desk');
    expect(p.querySelector('.hv-title').textContent).toBe(title);
    expect(screen.getByTestId('help-video-step').textContent).toContain(step);
    expect(p.querySelector('video').getAttribute('src')).toBe(`/assets/help/ai-${isHebrew ? 'he' : 'en'}.mp4`);
    expect(window.HTMLMediaElement.prototype.play).toHaveBeenCalled();
    expect(screen.getAllByRole('button', { name: /שלב|Step/ })).toHaveLength(4); // the steps of the seek bar
    fireEvent.click(screen.getByTestId('help-video-minimize'));
    expect(p.getAttribute('data-mini')).toBe('true');
    expect(p.querySelectorAll('video')).toHaveLength(1); // the same video keeps its place
    fireEvent.click(screen.getByTestId('help-video-expand'));
    expect(p.getAttribute('data-mini')).toBe('false');
    fireEvent.click(screen.getByTestId('help-video-close'));
    expect(screen.queryByTestId('help-video-player')).toBeNull();
  });
  it('a phone gets the three-quarter sheet; captions and sound can be turned off', () => {
    phone(true);
    render(<HelpVideoHost isHebrew />);
    act(() => openHelpVideo('build'));
    const p = screen.getByTestId('help-video-player');
    expect(p.className).toContain('hv-phone');
    const video = p.querySelector('video');
    act(() => { Object.defineProperty(video, 'currentTime', { value: 1, writable: true }); fireEvent.timeUpdate(video); });
    expect(screen.getByTestId('help-video-caption').textContent).toBe('לוחצים על הצעה חדשה, ובוחרים: ממלאים בעצמכם.');
    fireEvent.click(screen.getByTestId('help-video-cc'));
    expect(screen.queryByTestId('help-video-caption')).toBeNull();
    fireEvent.click(screen.getByTestId('help-video-sound'));
    expect(screen.getByTestId('help-video-sound').getAttribute('aria-pressed')).toBe('true');
  });
  it('Owner 2026-11-28: on a phone the player is compact - the step under the title, the time in the one row of controls, no step strip', () => {
    phone(true);
    render(<HelpVideoHost isHebrew />);
    act(() => openHelpVideo('build'));
    const p = screen.getByTestId('help-video-player');
    const head = p.querySelector('.hv-head');
    expect(head.querySelector('.hv-t1').textContent).toBe('הדגמה: בניית הצעה בעצמכם');
    expect(head.contains(screen.getByTestId('help-video-step'))).toBe(true);
    expect(screen.getByTestId('help-video-step').textContent).toMatch(/^שלב 1 מתוך 4 · /);
    expect(p.querySelector('.hv-chap')).toBeNull();
    expect(p.querySelector('.hv-seek .hv-time')).toBeNull();
    const row = p.querySelector('.hv-ctl');
    expect(row.contains(screen.getByTestId('help-video-time'))).toBe(true);
    expect([...row.children].map((c) => c.getAttribute('data-testid') || c.className)).toEqual(['help-video-back', 'help-video-play', 'help-video-forward', 'help-video-time', 'hv-sp', 'help-video-sound', 'help-video-cc']);
    const css = fs.readFileSync(path.join(here, 'components/helpVideo.css'), 'utf8');
    expect(css).toMatch(/\.hv-phone \.hv-ctl \{[^}]*padding: 2px 8px 4px/);
    expect(css).toMatch(/\.hv-phone \.hv-handle \{[^}]*position: absolute/);
    cleanup();
    phone(false, true); // the tablet keeps the sketch layout: step strip, time in the seek row
    render(<HelpVideoHost isHebrew />);
    act(() => openHelpVideo('build'));
    expect(screen.getByTestId('help-video-player').querySelector('.hv-chap')).not.toBeNull();
    expect(screen.getByTestId('help-video-player').querySelector('.hv-seek .hv-time')).not.toBeNull();
  });
  it('a tablet / narrow computer gets the centred sheet (the corner window would cover the open window)', () => {
    phone(false, true);
    render(<HelpVideoHost isHebrew={false} />);
    act(() => openHelpVideo('file'));
    expect(screen.getByTestId('help-video-player').className).toContain('hv-tab');
  });
  it('the sketch: the link of the open video is filled until X; pressing it again opens the minimised video where it was; the bar has the video frame', () => {
    phone(false);
    render(<><HelpVideoHost isHebrew /><HelpVideoLink id="ai" isHebrew testId="l-ai" /><HelpVideoLink id="file" isHebrew testId="l-file" /></>);
    expect(screen.getByTestId('l-ai').className).not.toContain('is-on');
    fireEvent.click(screen.getByTestId('l-ai'));
    expect(screen.getByTestId('l-ai').className).toContain('is-on');
    expect(screen.getByTestId('l-file').className).not.toContain('is-on');
    const p = screen.getByTestId('help-video-player'); const video = p.querySelector('video');
    fireEvent.click(screen.getByTestId('help-video-minimize'));
    expect(p.getAttribute('data-mini')).toBe('true');
    expect(screen.getByTestId('help-video-thumb').tagName).toBe('CANVAS');
    expect(screen.getByTestId('l-ai').className).toContain('is-on'); // still filled while minimised
    fireEvent.click(screen.getByTestId('l-ai'));
    expect(screen.getByTestId('help-video-player')).toBe(p); // the same player (no restart) ...
    expect(p.querySelector('video')).toBe(video);
    expect(p.getAttribute('data-mini')).toBe('false'); // ... opened again
    fireEvent.click(screen.getByTestId('l-file')); // another video replaces it
    expect(screen.getByTestId('l-file').className).toContain('is-on');
    expect(screen.getByTestId('l-ai').className).not.toContain('is-on');
    fireEvent.click(screen.getByTestId('help-video-close'));
    expect(screen.getByTestId('l-file').className).not.toContain('is-on');
    const css = fs.readFileSync(path.join(here, 'components/helpVideo.css'), 'utf8');
    expect(css).toMatch(/\.hv-link\.is-on[^{]*\{[^}]*background: #0F6672[^}]*color: #fff/);
    expect(css).toMatch(/\.hv-thumb-frame \{[^}]*opacity: 0\.7/);
  });
  it('the player sits above every window (z-index over the 10000 dialogs) and its CSS keeps the sketch places', () => {
    const css = fs.readFileSync(path.join(here, 'components/helpVideo.css'), 'utf8');
    expect(css).toMatch(/\.hv-root \{[^}]*z-index: 10050/);
    expect(css).toMatch(/\.hv-desk \.hv-panel \{[^}]*inset-inline-end: 24px; bottom: 84px; width: 340px/);
    // Owner console 2026-11-28: the phone video 20% larger - the sheet calc(90vh - 54px) instead of 75vh (tablet unchanged)
    expect(css).toMatch(/\.hv-phone \.hv-panel \{[^}]*height: calc\(90vh - 54px\)/);
    expect(css).toMatch(/\.hv-tab \.hv-panel \{[^}]*height: 75vh/);
    expect(css).toMatch(/\.hv-phone \.hv-mini \{[^}]*bottom: 72px/);
  });
});
