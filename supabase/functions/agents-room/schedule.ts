// agents-room - the publication times of the social posts (unit-tested in schedule.test.ts).
// sched1130 (Owner console 2026-11-30, typed: "מאשר שינוי ב-L-22: פרסום מתוזמן של פוסטי פייסבוק ואינסטגרם בלי לחיצה - לכל פוסט מועד (בארץ
// ראשון-חמישי 19:00, בחו"ל שני-שישי 16:00 שעון ישראל), פרסום אוטומטי במועד, כפתור "לא לפרסם", מועדים גם לפוסטים שמחכים עכשיו, טיקטוק נשאר עם
// לחיצה אחת, כולל שחרור עד הלייב"). A Facebook / Instagram post of a connected account carries its time (payload.publish_at); the hourly
// site cron publishes the posts whose time came (manager.ts publishDue). Never two posts of one account on one Israel day. TikTok posts get
// no time: TikTok's rules make the account owner choose each post's privacy, so they keep the one press with TikTok's form.
import { israelParts } from './lib.ts';

export type Market = 'il' | 'intl';
// Israel: Sunday-Thursday at 19:00; international: Monday-Friday at 16:00 (Israel time = 09:00 in New York)
export const SCHEDULE: Readonly<Record<Market, { days: readonly number[]; hour: number }>> = Object.freeze({
  il: Object.freeze({ days: Object.freeze([0, 1, 2, 3, 4]), hour: 19 }),
  intl: Object.freeze({ days: Object.freeze([1, 2, 3, 4, 5]), hour: 16 }),
});
export const SCHEDULED_NETWORKS: readonly string[] = Object.freeze(['facebook', 'instagram']);
// a time closer than this to now is not offered (the hourly run must still find the post waiting)
export const MARGIN_MS = 10 * 60_000;
const DAY_MS = 86_400_000;

export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const weekday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay();
const marketOf = (m: unknown): Market => (m === 'il' ? 'il' : 'intl');

// the instant of an Israel wall-clock hour on an Israel day (Israel is UTC+2 in winter, UTC+3 in summer)
export function israelInstant(day: string, hour: number): Date {
  const hh = String(hour).padStart(2, '0');
  for (const off of [2, 3]) {
    const t = new Date(Date.parse(`${day}T${hh}:00:00Z`) - off * 3_600_000);
    const p = israelParts(t);
    if (p.day === day && Number(p.hour) === hour) return t;
  }
  return new Date(Date.parse(`${day}T${hh}:00:00Z`) - 2 * 3_600_000);
}
const slotOf = (market: Market, day: string) => israelInstant(day, SCHEDULE[market].hour);
// a day of the market whose publication hour is still ahead
const fits = (market: Market, day: string, after: Date) => SCHEDULE[market].days.includes(weekday(day)) && slotOf(market, day).getTime() > after.getTime();

// a post that publishes by itself: Facebook / Instagram (never TikTok)
export const isScheduledNetwork = (payload: Record<string, unknown> | null | undefined) => SCHEDULED_NETWORKS.includes(String(payload?.network ?? ''));

type PostLike = { action_type: string; status: string; payload: Record<string, unknown>; done_at: string | null };
// the account-days already taken: a post with a time (waiting, being published or published), and a post published on that day
export function takenDays(actions: PostLike[]): Set<string> {
  const taken = new Set<string>();
  for (const a of actions) {
    if (a.action_type !== 'social_post' || !['proposed', 'approved', 'done'].includes(a.status)) continue;
    const channel = String(a.payload?.channel ?? '');
    const at = a.payload?.publish_at;
    if (typeof at === 'string' && !a.payload?.auto_off && Number.isFinite(Date.parse(at))) taken.add(`${channel}|${israelParts(new Date(at)).day}`);
    if (a.status === 'done' && a.done_at && Number.isFinite(Date.parse(a.done_at))) taken.add(`${channel}|${israelParts(new Date(a.done_at)).day}`);
  }
  return taken;
}

// the next day of the market from `day` on that fits and is free for the account (the day is then taken)
function nextFree(channel: string, market: Market, day: string, after: Date, taken: Set<string>): string {
  let d = day;
  for (let i = 0; i < 120 && (!fits(market, d, after) || taken.has(`${channel}|${d}`)); i += 1) d = addDays(d, 1);
  taken.add(`${channel}|${d}`);
  return d;
}

// the week's posts of one account: spread over the market's remaining days of this week (Sunday-Saturday, Israel) - extended into the
// next week when fewer days remain than posts; a day the account already has moves the post to the next free day
export function spreadTimes(channel: string, market: unknown, count: number, now: Date, taken: Set<string>): string[] {
  const m = marketOf(market);
  if (count <= 0) return [];
  const after = new Date(now.getTime() + MARGIN_MS);
  const today = israelParts(now).day;
  const weekEnd = addDays(today, 6 - weekday(today));
  const days: string[] = [];
  for (let day = today, i = 0; (days.length < count || day <= weekEnd) && i < 120; day = addDays(day, 1), i += 1) if (fits(m, day, after)) days.push(day);
  return Array.from({ length: count }, (_, i) => {
    const day = nextFree(channel, m, days[Math.min(days.length - 1, Math.floor(((i + 0.5) * days.length) / count))], after, taken);
    return slotOf(m, day).toISOString();
  });
}

// the posts that were already waiting: one by one from tomorrow, each on the account's next free day of its market
export function fillTimes(channel: string, market: unknown, count: number, now: Date, taken: Set<string>): string[] {
  const m = marketOf(market);
  const after = new Date(now.getTime() + MARGIN_MS);
  let day = addDays(israelParts(now).day, 1);
  return Array.from({ length: Math.max(0, count) }, () => {
    const d = nextFree(channel, m, day, after, taken);
    day = addDays(d, 1);
    return slotOf(m, d).toISOString();
  });
}

// "01/12/2026 16:00" - the Israel day and hour of a time, for the Owner's email
export function israelWhen(iso: string): string {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso));
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? '';
  return `${g('day')}/${g('month')}/${g('year')} ${g('hour')}:${g('minute')}`;
}
