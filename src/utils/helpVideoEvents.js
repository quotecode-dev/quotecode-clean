// In-app help videos (Owner console 2026-11-27): the one event that opens the floating player (HelpVideoHost listens in the signed-in app).
export const HELP_VIDEO_EVENT = 'tekango:help-video';

/** opens the floating player with one of the help videos (ai | file | send | build) */
export function openHelpVideo(id) {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(HELP_VIDEO_EVENT, { detail: { id } }));
}

// which help video is open (or minimised) now - its "watch a demo" link is shown filled, as in the approved sketch
let activeId = null;
const subs = new Set();
export function setActiveHelpVideo(id) { activeId = id || null; subs.forEach((f) => f()); }
export function subscribeActiveHelpVideo(f) { subs.add(f); return () => { subs.delete(f); }; }
export function getActiveHelpVideo() { return activeId; }
