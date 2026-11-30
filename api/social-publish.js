// The scheduled social posts (Owner console 2026-11-30, typed: "מאשר שינוי ב-L-22: פרסום מתוזמן של פוסטי פייסבוק ואינסטגרם בלי לחיצה - לכל
// פוסט מועד (בארץ ראשון-חמישי 19:00, בחו"ל שני-שישי 16:00 שעון ישראל), פרסום אוטומטי במועד, כפתור "לא לפרסם", מועדים גם לפוסטים שמחכים
// עכשיו, טיקטוק נשאר עם לחיצה אחת, כולל שחרור עד הלייב"). The site cron calls the agents-room Edge Function every hour on the hour; the
// function publishes the Facebook / Instagram posts whose time came (manager.ts publishDue). Same authorization as api/agents-daily.js
// (Vercel Bearer CRON_SECRET); the function gets the shared secret as x-cron-secret.
export async function runSocialPublish({ env, fetchImpl }) {
  const base = env.VITE_SUPABASE_URL || env.SUPABASE_URL;
  if (!base || !env.CRON_SECRET) return { ok: false, status: 500, body: { error: 'not_configured' } };
  const res = await fetchImpl(`${String(base).replace(/\/$/, '')}/functions/v1/agents-room`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-cron-secret': env.CRON_SECRET },
    body: JSON.stringify({ action: 'publish_due' }),
  });
  const body = await res.json().catch(() => null);
  // a post that was not published stays in the list and the Owner gets an email - the run itself still completed
  const outcome = !res.ok || !body || body.ok !== true ? 'failed' : 'completed';
  return { ok: outcome === 'completed', outcome, status: res.status, body };
}

export default async function handler(req, res) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.authorization || req.headers.Authorization;
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return res.status(401).json({ success: false, error: 'Unauthorized' });
  }
  try {
    const r = await runSocialPublish({ env: process.env, fetchImpl: fetch });
    return res.status(r.ok ? 200 : 500).json({ success: r.ok, outcome: r.outcome, result: r.body });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
}
