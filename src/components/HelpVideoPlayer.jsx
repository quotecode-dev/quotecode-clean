// In-app help videos (3צא) - the floating player and the "watch a demo" link. Owner console 2026-11-27, typed: "מאשר לשחרר עד הלייב את סרטוני
// העזר בתוך המערכת לפי הסקיצה והדמו שאישרתי: ... הנגן הצף לפי הסקיצה; כולל הבדל מאושר מסקיצת הפישוט ושינוי ב-L-13". The approved sketch
// (Downloads/TEKANGO-sketch-help-videos-2026-11-27) + the Owner's player decisions ("שיהיה ניתן לעצור את הסרטון בכל שלב, להריץ אחורה וקדימה,
// למזער ולפתוח חזרה" - no "your turn" pause): on a computer a floating window in the inline-end corner, next to the open window and not over
// it; on a phone a sheet of three quarters of the screen; both minimise to a bar and open again, and close only with X. Nothing is saved.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { CirclePlay, Minus, X, ChevronDown, ChevronUp, ChevronsLeft, ChevronsRight, Play, Pause, Volume2, VolumeX } from 'lucide-react';
import { helpVideo } from '../data/helpVideos';
import { HELP_VIDEO_EVENT, openHelpVideo, setActiveHelpVideo, subscribeActiveHelpVideo, getActiveHelpVideo } from '../utils/helpVideoEvents';
import './helpVideo.css';


const T = (he) => (he ? {
  link: 'צפו בהדגמה', demo: 'הדגמה', step: (n, t) => `שלב ${n} מתוך ${t}`, minimize: 'מזעור', expand: 'פתיחה חזרה', close: 'סגירה',
  play: 'הפעלה', pause: 'עצירה', back: '10 שניות אחורה', fwd: '10 שניות קדימה', mute: 'השתקה', unmute: 'הפעלת הקול', cc: 'כתוביות', player: 'נגן ההדגמה',
} : {
  link: 'Watch a demo', demo: 'Demo', step: (n, t) => `Step ${n} of ${t}`, minimize: 'Minimize', expand: 'Open again', close: 'Close',
  play: 'Play', pause: 'Pause', back: 'Back 10 seconds', fwd: 'Forward 10 seconds', mute: 'Mute', unmute: 'Unmute', cc: 'Captions', player: 'Demo player',
});

const clock = (s) => { const v = Math.max(0, Math.floor(s || 0)); return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`; };

/** the teal "watch a demo" pill (header of a window / next to a button) or a menu row */
export function HelpVideoLink({ id, isHebrew, variant = 'pill', testId, onBeforeOpen = null }) {
  const t = T(isHebrew);
  const open = () => { if (onBeforeOpen) onBeforeOpen(); openHelpVideo(id); };
  // the approved sketch: while its video is open or minimised the pill is filled (teal, white text)
  const on = useSyncExternalStore(subscribeActiveHelpVideo, getActiveHelpVideo, () => null) === id && variant !== 'menu';
  return (
    // PRODUCT_TRUTH_DECORATIVE: opens the in-app help video (a floating player); nothing in the account or the quote changes
    <button type="button" className={`${variant === 'menu' ? 'hv-link hv-link--menu' : 'hv-link'}${on ? ' is-on' : ''}`} data-testid={testId || `help-video-link-${id}`} data-on={on ? 'true' : undefined} onClick={open}>
      <CirclePlay size={variant === 'menu' ? 17 : 16} strokeWidth={2} aria-hidden="true" /><span>{t.link}</span>
    </button>
  );
}

// the corner window needs room beside the widest window it plays next to (the file window, 680px): from 1400px. Narrower screens get the sheet
// of the phone (three quarters of the height; centred and at most 520px wide on a tablet) - it never covers a window it cannot sit beside.
const PHONE_Q = '(max-width: 640px)'; const SHEET_Q = '(max-width: 1399px)';
function useLayout() {
  const read = () => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'desk';
    if (window.matchMedia(PHONE_Q).matches) return 'phone';
    return window.matchMedia(SHEET_Q).matches ? 'tab' : 'desk';
  };
  const [mode, setMode] = useState(read);
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const ms = [window.matchMedia(PHONE_Q), window.matchMedia(SHEET_Q)]; const on = () => setMode(read());
    ms.forEach((m) => { if (m.addEventListener) m.addEventListener('change', on); else if (m.addListener) m.addListener(on); });
    return () => ms.forEach((m) => { if (m.removeEventListener) m.removeEventListener('change', on); else if (m.removeListener) m.removeListener(on); });
  }, []);
  return mode;
}

export function HelpVideoPlayer({ id, isHebrew, onClose, wake = 0 }) {
  const v = helpVideo(id, isHebrew);
  const t = T(isHebrew);
  const mode = useLayout(); const phone = mode !== 'desk'; // phone + tablet: the sheet
  // Owner console 2026-11-28, typed: "מאשר לצמצם את הנגן בטלפון ולהגדיל את תמונת המסך: השלב עובר מתחת לכותרת, פס ההתקדמות הזמן והכפתורים בשורה
  // אחת נמוכה, הכותרת והשוליים נמוכים יותר, כולל הבדל מהסקיצה, ושחרור עד הלייב" - on a phone only (tablet / computer as in the sketch)
  const compact = mode === 'phone';
  const ref = useRef(null);
  const thumbRef = useRef(null);
  const [mini, setMini] = useState(false);
  // the link of the open video pressed again: the player opens again where it was (no restart)
  useEffect(() => { if (wake) setMini(false); }, [wake]);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [cc, setCc] = useState(true);
  const duration = v ? v.duration : 0;
  const chapters = v ? v.chapters : [];
  let now = 0; chapters.forEach((c, i) => { if (time >= c.start) now = i; });
  const cue = v ? v.cues.find((c) => time >= c.start && time < c.end + 0.4) : null;
  useEffect(() => { const el = ref.current; if (!el) return; el.play().catch(() => setPlaying(false)); }, [id]);
  // the minimised bar shows the current frame of the video (the approved sketch), drawn from the one <video> after every render while
  // minimised (the time moves ~4 times a second)
  useEffect(() => {
    const c = thumbRef.current; const e = ref.current; if (!mini || !c || !e || !e.videoWidth) return;
    let g; try { g = c.getContext('2d'); } catch { return; } if (!g) return;
    const box = c.width; const pad = 4; const k = Math.min((box - pad * 2) / e.videoWidth, (box - pad * 2) / e.videoHeight);
    const w = e.videoWidth * k; const h = e.videoHeight * k;
    try { g.clearRect(0, 0, box, box); g.drawImage(e, (box - w) / 2, (box - h) / 2, w, h); } catch { /* no frame yet */ }
  });
  if (!v) return null;
  const el = () => ref.current;
  const seek = (s) => { const e = el(); if (e) { e.currentTime = Math.min(Math.max(0, s), duration - 0.05); setTime(e.currentTime); } };
  const toggle = () => { const e = el(); if (!e) return; if (e.paused) e.play().catch(() => {}); else e.pause(); };
  const dir = isHebrew ? 'rtl' : 'ltr';
  const segEnd = (i) => (i + 1 < chapters.length ? chapters[i + 1].start : duration);
  const fill = (i) => { const a = chapters[i].start, b = segEnd(i); return Math.max(0, Math.min(1, (time - a) / (b - a))); };
  const onSeg = (i) => (e) => { const r = e.currentTarget.getBoundingClientRect(); let f = (e.clientX - r.left) / r.width; if (isHebrew) f = 1 - f; seek(chapters[i].start + f * (segEnd(i) - chapters[i].start)); };
  const progress = duration ? time / duration : 0;
  const video = (
    <video ref={ref} className="hv-video" src={v.src} playsInline muted={muted} preload="auto"
      onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
  );
  // one <video> for every state: minimising never restarts or stops it
  return createPortal(
    <div className={`hv-root hv-${mode}${mini ? ' hv-is-mini' : ''}`} dir={dir} data-testid="help-video-player" data-mini={mini ? 'true' : 'false'} role="region" aria-label={`${t.player}: ${v.title}`}>
      {phone && !mini && (
        // PRODUCT_TRUTH_DECORATIVE: the dim layer behind the phone sheet - a tap minimises the video (it keeps its place)
        <div className="hv-dim" aria-hidden="true" onClick={() => setMini(true)} />
      )}
      <div className="hv-panel">
        {phone && <div className="hv-handle" aria-hidden="true" />}
        <div className="hv-head">
          {!phone && <CirclePlay size={18} strokeWidth={2} className="hv-head-ic" aria-hidden="true" />}
          {compact ? (
            <div className="hv-title"><span className="hv-t1">{t.demo}: {v.title}</span><span className="hv-t-step" data-testid="help-video-step">{t.step(now + 1, chapters.length)} · {chapters[now] ? chapters[now].name : ''}</span></div>
          ) : <div className="hv-title">{t.demo}: {v.title}</div>}
          {/* PRODUCT_TRUTH_DECORATIVE: minimises the help video to a bar (it keeps playing / its place) */}
          <button type="button" className="hv-hbtn" aria-label={t.minimize} data-testid="help-video-minimize" onClick={() => setMini(true)}>{phone ? <ChevronDown size={18} /> : <Minus size={18} />}</button>
          {/* PRODUCT_TRUTH_DECORATIVE: closes the help video */}
          <button type="button" className="hv-hbtn" aria-label={t.close} data-testid="help-video-close" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="hv-stage">
          <div className="hv-frame">{video}</div>
          {cc && cue && <div className="hv-sub" data-testid="help-video-caption">{cue.text}</div>}
        </div>
        <div className="hv-seek">
          <div className="hv-bar" data-testid="help-video-bar">
            {chapters.map((c, i) => (
              // PRODUCT_TRUTH_DECORATIVE: a step of the help video - a click jumps to that place in the video
              <button key={c.start} type="button" className="hv-seg" aria-label={`${t.step(i + 1, chapters.length)}: ${c.name}`} onClick={onSeg(i)}>
                <i style={{ width: `${fill(i) * 100}%` }} />
              </button>
            ))}
          </div>
          {!compact && <span className="hv-time" dir="ltr">{clock(time)} / {clock(duration)}</span>}
        </div>
        <div className="hv-ctl">
          {/* PRODUCT_TRUTH_DECORATIVE: help video - 10 seconds back */}
          <button type="button" className="hv-cb" aria-label={t.back} data-testid="help-video-back" onClick={() => seek(time - 10)}>{isHebrew ? <ChevronsRight size={16} /> : <ChevronsLeft size={16} />}<b>10</b></button>
          {/* PRODUCT_TRUTH_DECORATIVE: help video - play / pause */}
          <button type="button" className="hv-cb hv-big" aria-label={playing ? t.pause : t.play} data-testid="help-video-play" onClick={toggle}>{playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}</button>
          {/* PRODUCT_TRUTH_DECORATIVE: help video - 10 seconds forward */}
          <button type="button" className="hv-cb" aria-label={t.fwd} data-testid="help-video-forward" onClick={() => seek(time + 10)}><b>10</b>{isHebrew ? <ChevronsLeft size={16} /> : <ChevronsRight size={16} />}</button>
          {compact && <span className="hv-time hv-time-row" dir="ltr" data-testid="help-video-time">{clock(time)} / {clock(duration)}</span>}
          <span className="hv-sp" />
          {/* PRODUCT_TRUTH_DECORATIVE: help video - sound on / off */}
          <button type="button" className="hv-cb" aria-label={muted ? t.unmute : t.mute} aria-pressed={muted} data-testid="help-video-sound" onClick={() => setMuted((m) => !m)}>{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
          {/* PRODUCT_TRUTH_DECORATIVE: help video - captions on / off */}
          <button type="button" className="hv-cb hv-cc" aria-label={t.cc} aria-pressed={cc} data-testid="help-video-cc" onClick={() => setCc((c) => !c)}>CC</button>
        </div>
        {!compact && <div className="hv-chap" data-testid="help-video-step"><span className="hv-chap-n">{t.step(now + 1, chapters.length)}</span><span className="hv-chap-name">{chapters[now] ? chapters[now].name : ''}</span></div>}
      </div>
      <div className="hv-mini" data-testid="help-video-mini">
        <span className="hv-thumb" aria-hidden="true"><canvas ref={thumbRef} className="hv-thumb-frame" width="88" height="88" data-testid="help-video-thumb" /><span className="hv-thumb-ic"><Play size={16} fill="currentColor" /></span></span>
        <span className="hv-mtxt"><span className="hv-mt1">{v.title}</span><span className="hv-mt2">{t.step(now + 1, chapters.length)}</span></span>
        {/* PRODUCT_TRUTH_DECORATIVE: the minimised help video - play / pause */}
        <button type="button" className="hv-mb hv-mb--play" aria-label={playing ? t.pause : t.play} onClick={toggle}>{playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}</button>
        {/* PRODUCT_TRUTH_DECORATIVE: opens the minimised help video again */}
        <button type="button" className="hv-mb" aria-label={t.expand} data-testid="help-video-expand" onClick={() => setMini(false)}><ChevronUp size={18} /></button>
        {/* PRODUCT_TRUTH_DECORATIVE: closes the help video */}
        <button type="button" className="hv-mb" aria-label={t.close} onClick={onClose}><X size={18} /></button>
        <span className="hv-mprog" style={{ width: `${progress * 100}%` }} />
      </div>
    </div>,
    document.body,
  );
}

/** mounted once (the signed-in app): opens the player when a "watch a demo" link is pressed; a new link replaces the open video */
export default function HelpVideoHost({ isHebrew }) {
  const [open, setOpen] = useState(null);
  useEffect(() => {
    // the same video again: open it where it is (wake); another video: replace it
    const on = (e) => { const id = e?.detail?.id; if (id && helpVideo(id, true)) setOpen((o) => (o && o.id === id ? { ...o, wake: Date.now() } : { id, k: Date.now(), wake: 0 })); };
    window.addEventListener(HELP_VIDEO_EVENT, on);
    return () => window.removeEventListener(HELP_VIDEO_EVENT, on);
  }, []);
  const openId = open ? open.id : null;
  useEffect(() => { setActiveHelpVideo(openId); return () => setActiveHelpVideo(null); }, [openId]);
  if (!open) return null;
  return <HelpVideoPlayer key={open.k} id={open.id} isHebrew={isHebrew} wake={open.wake} onClose={() => setOpen(null)} />;
}
